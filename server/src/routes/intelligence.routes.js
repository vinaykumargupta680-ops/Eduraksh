import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { Institution } from "../models/Institution.js";
import { IntelligenceAlert } from "../models/IntelligenceAlert.js";
import { IntelligenceReview } from "../models/IntelligenceReview.js";
import { RiskTrendSnapshot } from "../models/RiskTrendSnapshot.js";
import { SeatIntake } from "../models/SeatIntake.js";
import { buildComplianceSummary } from "../services/complianceService.js";
import { buildMongoScopeFilter, normalizeDatasetScope } from "../services/datasetScopeService.js";
import {
  buildAdminIntelligenceOverview,
  buildInstituteIntelligenceOverview,
  reviewIntelligenceAlert,
  runIntelligenceScan,
  serializeIntelligenceAlert,
} from "../services/intelligenceEngine.js";
import { appendAuditLog, stripMongoMeta } from "../services/studentService.js";
import { createId } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const manualScanLimiter = createRateLimiter({
  keyPrefix: "intelligence-manual-scan",
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: "Too many manual intelligence scans triggered. Please wait a few minutes.",
});

const reviewActionLimiter = createRateLimiter({
  keyPrefix: "intelligence-review-action",
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: "Too many alert review actions. Please wait briefly.",
});

router.get(
  "/admin/overview",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const scope = ["all", "real", "demo", "synthetic_test"].includes(req.query.scope)
        ? req.query.scope
        : "all";
      const data = await buildAdminIntelligenceOverview({
        scope,
        academicYear: req.query.academicYear || null,
        riskCategory: String(req.query.riskCategory || "All"),
        reviewStatus: String(req.query.reviewStatus || "All"),
        category: String(req.query.category || "All"),
        instituteId: String(req.query.instituteId || "All"),
        q: String(req.query.q || ""),
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 10),
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/admin/scan",
  requireAuth,
  requireRole("admin"),
  manualScanLimiter,
  async (req, res, next) => {
    try {
      const scope = ["all", "real", "demo", "synthetic_test", "institution"].includes(req.body?.scope)
        ? req.body.scope
        : "all";
      const targetId = req.body?.targetId ? String(req.body.targetId).trim() : null;
      const scan = await runIntelligenceScan({
        triggerType: "manual",
        scope,
        targetId,
        startedBy: req.user.name,
        throwOnConcurrent: true,
      });
      res.status(201).json({ scan });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/institute/overview",
  requireAuth,
  requireRole("institute", "admin"),
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      const requestedInst = String(req.query.instituteId || "").trim();

      if (!isAdmin && requestedInst && requestedInst !== req.user.instituteId) {
        throw new HttpError(403, "Forbidden: outside your institution scope");
      }

      let targetInst = isAdmin
        ? requestedInst || req.user.instituteId
        : req.user.instituteId;

      if (isAdmin && !targetInst) {
        const firstInst = await Institution.findOne({ status: "approved" })
          .sort({ sortOrder: -1 })
          .select("id")
          .lean();
        targetInst = firstInst?.id || "";
      }

      if (!targetInst) {
        throw new HttpError(403, "No institution assigned to this account");
      }

      const data = await buildInstituteIntelligenceOverview({
        instituteId: targetInst,
        academicYear: req.query.academicYear || null,
        riskCategory: String(req.query.riskCategory || "All"),
        reviewStatus: String(req.query.reviewStatus || "All"),
        q: String(req.query.q || ""),
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 10),
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/institute/scan",
  requireAuth,
  requireRole("institute", "admin"),
  manualScanLimiter,
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      const requestedInst = String(req.body?.instituteId || "").trim();
      if (!isAdmin && requestedInst && requestedInst !== req.user.instituteId) {
        throw new HttpError(403, "Forbidden: cannot run intelligence scans for another institution");
      }
      const targetInst = isAdmin
        ? requestedInst || req.user.instituteId
        : req.user.instituteId;
      if (!targetInst) {
        throw new HttpError(403, "No institution assigned to this account");
      }

      const scan = await runIntelligenceScan({
        triggerType: "manual",
        scope: "institution",
        targetId: targetInst,
        startedBy: req.user.name,
        throwOnConcurrent: true,
      });
      res.status(201).json({ scan });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/alerts/:alertId",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const alert = await IntelligenceAlert.findOne({ id: req.params.alertId }).lean();
      if (!alert) {
        throw new HttpError(404, "Intelligence alert not found.");
      }

      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      if (!isAdmin) {
        if (alert.crossInstitution || alert.instituteId !== req.user.instituteId) {
          throw new HttpError(
            403,
            "Forbidden: cross-institution and external-campus alerts are restricted to authorized Platform Admins."
          );
        }
      }

      const reviews = await IntelligenceReview.find({ alertId: alert.id })
        .sort({ reviewedAt: -1 })
        .lean();

      res.json({
        alert: serializeIntelligenceAlert(stripMongoMeta(alert)),
        reviews: reviews.map(stripMongoMeta),
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/alerts/:alertId/review",
  requireAuth,
  requireRole("admin", "institute"),
  reviewActionLimiter,
  async (req, res, next) => {
    try {
      const newStatus = String(req.body?.status || "").trim();
      const expectedReviewVersion = req.body?.expectedReviewVersion;
      const expectedStatus = req.body?.expectedStatus ? String(req.body.expectedStatus).trim() : null;
      const evidenceSummary = String(req.body?.evidenceSummary || "").trim();
      const reviewNotes = String(req.body?.reviewNotes || "").trim();
      const reasonCode = String(req.body?.reasonCode || "").trim();
      const evidenceRefs = Array.isArray(req.body?.evidenceRefs) ? req.body.evidenceRefs : [];
      const checklist = req.body?.checklist && typeof req.body.checklist === "object" ? req.body.checklist : {};
      const escalatedToAdmin = Boolean(req.body?.escalatedToAdmin);

      const result = await reviewIntelligenceAlert({
        alertId: req.params.alertId,
        newStatus,
        expectedReviewVersion,
        expectedStatus,
        evidenceSummary,
        reviewNotes,
        reasonCode,
        evidenceRefs,
        checklist,
        escalatedToAdmin,
        reviewer: req.user,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/trends",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 16));
      if (!isAdmin) {
        const requestedInst = String(req.query.instituteId || "").trim();
        if (requestedInst && requestedInst !== req.user.instituteId) {
          throw new HttpError(403, "Forbidden: outside your institution scope");
        }
        const docs = await RiskTrendSnapshot.find({
          scope: "institution",
          instituteId: req.user.instituteId,
        })
          .sort({ scannedAt: -1 })
          .limit(limit)
          .lean();
        return res.json({ trends: docs.reverse().map(stripMongoMeta) });
      }

      const scope = normalizeDatasetScope(req.query.scope || "all");
      const instituteId = String(req.query.instituteId || "").trim();
      const filter = instituteId
        ? { scope: "institution", instituteId }
        : { scope, instituteId: null };
      const docs = await RiskTrendSnapshot.find(filter)
        .sort({ scannedAt: -1 })
        .limit(limit)
        .lean();
      return res.json({ trends: docs.reverse().map(stripMongoMeta) });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/compliance",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      if (!isAdmin) {
        const requestedInst = String(req.query.instituteId || "").trim();
        if (requestedInst && requestedInst !== req.user.instituteId) {
          throw new HttpError(403, "Forbidden: outside your institution scope");
        }
        if (!req.user.instituteId) {
          throw new HttpError(403, "No institution assigned to this account");
        }
        const summary = await buildComplianceSummary({
          instituteId: req.user.instituteId,
          includeCrossInstitution: false,
        });
        return res.json(summary);
      }

      const scope = normalizeDatasetScope(req.query.scope || "all");
      const targetInst = String(req.query.instituteId || "").trim();
      const summary = await buildComplianceSummary({
        scope,
        instituteId: targetInst && targetInst !== "All" ? targetInst : null,
        includeCrossInstitution: true,
      });
      return res.json(summary);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/compliance/export",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      const scope = isAdmin ? normalizeDatasetScope(req.query.scope || "all") : "institution";
      const targetInst = isAdmin
        ? String(req.query.instituteId || "").trim()
        : req.user.instituteId;

      if (!isAdmin && req.query.instituteId && req.query.instituteId !== req.user.instituteId) {
        throw new HttpError(403, "Forbidden: outside your institution scope");
      }

      const summary = await buildComplianceSummary({
        scope: isAdmin ? scope : "all",
        instituteId: targetInst && targetInst !== "All" ? targetInst : null,
        includeCrossInstitution: isAdmin,
      });

      const alertsFilter = isAdmin
        ? {
            ...buildMongoScopeFilter(scope),
            ...(targetInst && targetInst !== "All"
              ? { $or: [{ instituteId: targetInst }, { relatedInstituteIds: targetInst }] }
              : {}),
            reviewStatus: {
              $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
            },
          }
        : {
            instituteId: req.user.instituteId,
            crossInstitution: false,
            reviewStatus: {
              $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
            },
          };

      const activeAlerts = await IntelligenceAlert.find(alertsFilter)
        .select("id category riskScore riskCategory reviewStatus escalatedToAdmin detectedAt maskedApaars ruleVersion")
        .sort({ riskScore: -1 })
        .limit(50)
        .lean();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: isAdmin ? "ADMIN" : "INSTITUTE",
        action: "COMPLIANCE_EVIDENCE_EXPORTED",
        target: targetInst && targetInst !== "All" ? targetInst : `Scope:${scope}`,
        details: `Exported zero-PII compliance & intelligence evidence report (${summary.rows.length} campus rows, ${activeAlerts.length} active alert refs).`,
        instituteId: isAdmin ? null : req.user.instituteId,
        isDemo: isAdmin ? scope === "demo" : Boolean(req.user.isDemo),
        auditScope: isAdmin ? scope : "institution",
        dataOrigin: isAdmin
          ? scope === "demo"
            ? "demo"
            : scope === "synthetic_test"
              ? "synthetic_test"
              : scope === "all"
                ? "mixed"
                : "registered"
          : Boolean(req.user.isDemo)
            ? "demo"
            : "registered",
      });

      return res.json({
        generatedAt: new Date().toISOString(),
        ruleVersion: "2.0.0-rules",
        complianceFormulaVersion: "compliance-v2.0",
        officialApisConnected: false,
        piiExposed: false,
        ...summary,
        activeAlertRefs: activeAlerts.map(stripMongoMeta),
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/seat-intake",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      const requestedInst = String(req.query.instituteId || "").trim();
      if (!isAdmin && requestedInst && requestedInst !== req.user.instituteId) {
        throw new HttpError(403, "Forbidden: outside your institution scope");
      }

      const filter = {};
      if (!isAdmin) {
        filter.instituteId = req.user.instituteId;
      } else if (requestedInst) {
        filter.instituteId = requestedInst;
      }
      if (req.query.academicYear) {
        filter.academicYear = Number(req.query.academicYear);
      }

      const items = await SeatIntake.find(filter)
        .sort({ academicYear: -1, course: 1 })
        .lean();
      res.json({ seatIntakes: items.map(stripMongoMeta) });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/seat-intake",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";
      const targetInstId = isAdmin
        ? String(req.body?.instituteId || req.user.instituteId || "").trim()
        : req.user.instituteId;

      if (!targetInstId) {
        throw new HttpError(400, "Target institution ID is required.");
      }

      const inst = await Institution.findOne({ id: targetInstId }).lean();
      if (!inst) {
        throw new HttpError(404, "Target institution not found.");
      }

      const academicYear = Number(req.body?.academicYear || new Date().getFullYear());
      const course = String(req.body?.course || "").trim();
      const branch = String(req.body?.branch || "").trim();
      const approvedSeats = Number(req.body?.approvedSeats);
      const source =
        String(req.body?.source || "").trim() ||
        (isAdmin ? "Admin / AICTE Sanctioned Intake" : "Institution Self-Reported");
      const effectiveFrom = String(req.body?.effectiveFrom || "").trim();
      const effectiveTo = String(req.body?.effectiveTo || "").trim();
      const notes = String(req.body?.notes || "").trim();

      if (!Number.isInteger(academicYear) || academicYear < 1950 || academicYear > 2100) {
        throw new HttpError(400, "Academic year must be a valid integer year.");
      }
      if (!course || course.length > 100) {
        throw new HttpError(400, "Course name is required.");
      }
      if (!Number.isInteger(approvedSeats) || approvedSeats < 1 || approvedSeats > 100000) {
        throw new HttpError(400, "Approved seats must be a positive integer.");
      }

      // Only Platform/AICTE Admin can verify approved seat intake; colleges start Unverified
      const verificationStatus = isAdmin
        ? ["Verified", "Unverified"].includes(req.body?.verificationStatus)
          ? req.body.verificationStatus
          : "Verified"
        : "Unverified";

      const nowIso = new Date().toISOString();
      const existing = await SeatIntake.findOne({
        instituteId: targetInstId,
        academicYear,
        course,
        branch,
      }).lean();

      let saved;
      if (existing) {
        saved = await SeatIntake.findOneAndUpdate(
          { id: existing.id },
          {
            $set: {
              approvedSeats,
              source,
              verificationStatus,
              effectiveFrom,
              effectiveTo,
              notes,
              verifiedBy: verificationStatus === "Verified" ? req.user.name : null,
              verifiedAt: verificationStatus === "Verified" ? nowIso : null,
            },
          },
          { new: true }
        ).lean();
      } else {
        const created = await SeatIntake.create({
          id: createId("intk"),
          instituteId: targetInstId,
          academicYear,
          course,
          branch,
          approvedSeats,
          source,
          verificationStatus,
          effectiveFrom,
          effectiveTo,
          notes,
          verifiedBy: verificationStatus === "Verified" ? req.user.name : null,
          verifiedAt: verificationStatus === "Verified" ? nowIso : null,
          isDemo: Boolean(inst.isDemo),
        });
        saved = created.toObject();
      }

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: isAdmin ? "ADMIN" : "INSTITUTE",
        action: "SEAT_INTAKE_CONFIGURED",
        target: `${inst.name} · ${course} (${academicYear})`,
        details: `Approved seats=${approvedSeats}, verification=${verificationStatus}, source=${source}`,
        instituteId: targetInstId,
        isDemo: Boolean(inst.isDemo),
      });

      res.status(existing ? 200 : 201).json(stripMongoMeta(saved));
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/seat-intake/:id/verify",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const intake = await SeatIntake.findOne({ id: req.params.id }).lean();
      if (!intake) {
        throw new HttpError(404, "Seat intake configuration not found.");
      }

      const nextStatus = ["Verified", "Unverified"].includes(req.body?.verificationStatus)
        ? req.body.verificationStatus
        : "Verified";
      const nowIso = new Date().toISOString();

      const updated = await SeatIntake.findOneAndUpdate(
        { id: intake.id },
        {
          $set: {
            verificationStatus: nextStatus,
            verifiedBy: nextStatus === "Verified" ? req.user.name : null,
            verifiedAt: nextStatus === "Verified" ? nowIso : null,
            notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : intake.notes,
          },
        },
        { new: true }
      ).lean();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "ADMIN",
        action: "SEAT_INTAKE_VERIFICATION_UPDATED",
        target: `${intake.course} (${intake.academicYear})`,
        details: `Updated seat intake verificationStatus to ${nextStatus}`,
        instituteId: intake.instituteId,
        isDemo: Boolean(intake.isDemo),
      });

      res.json(stripMongoMeta(updated));
    } catch (err) {
      next(err);
    }
  }
);

export default router;
