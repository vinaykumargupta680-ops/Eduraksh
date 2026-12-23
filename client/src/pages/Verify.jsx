import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Building2,
  GraduationCap,
  Clock,
  Lock,
  Loader2,
} from "lucide-react";
import { apaarApi } from "../api/client";
import Lazy3DStage from "../components/common/Lazy3DStage";
import { useDynamic3D } from "../utils/useDynamic3D";
import { formatDateTime, maskApaarId } from "../utils/apaar";

/**
 * Public mobile-first APAAR verification result page (/verify/:token).
 * Intentionally rendered without Navbar or authentication wrapper, featuring 3D credential cards.
 */
const inFlightVerifyByToken = new Map();

export default function Verify() {
  const { token } = useParams();
  const verifyRef = useRef(null);
  const [result, setResult] = useState({
    token: null,
    status: "loading",
    data: null,
    errorDetail: "",
  });

  useDynamic3D(verifyRef);

  useEffect(() => {
    let cancelled = false;
    let reqPromise = inFlightVerifyByToken.get(token);
    if (!reqPromise) {
      reqPromise = apaarApi.verifyToken(token).finally(() => {
        setTimeout(() => inFlightVerifyByToken.delete(token), 500);
      });
      inFlightVerifyByToken.set(token, reqPromise);
    }

    reqPromise
      .then((res) => {
        if (cancelled) return;
        setResult({ token, status: "valid", data: res, errorDetail: "" });
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({
          token,
          status: "invalid",
          data: null,
          errorDetail: err.response?.data?.message || err.message || "",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const state = result.token !== token ? "loading" : result.status;
  const { data, errorDetail } = result;

  return (
    <div
      ref={verifyRef}
      className="scene-3d relative flex min-h-screen flex-col items-center justify-center overflow-x-clip bg-[#EDF2FA] px-4 py-8"
    >
      {/* Ambient 3D Spatial Depth Orbs & Rings */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#93C5FD]/30 blur-3xl" />
        <div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-[#1D4ED8]/15 blur-3xl" />
        <div className="animate-orbit-3d absolute top-1/2 left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#1D4ED8]/15" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Minimal trust header (no Navbar) */}
        <div className="animate-fade-slide mb-4 flex flex-col items-center justify-center gap-1.5 text-[#0B1D3A]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="animate-float-3d h-5 w-5 text-[#1D4ED8]" />
            <span className="text-xs font-bold uppercase tracking-widest text-[#0F254A]">
              Eduraksh · APAAR Public Verification
            </span>
          </div>
          <span className="rounded-full border border-[#BFDBFE] bg-white/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8] shadow-2xs backdrop-blur-md">
            {data?.isDemo === false
              ? "Consent-Protected Record · Official APAAR & AICTE Not Connected"
              : "Demo / Simulated Verification View"}
          </span>
        </div>

        {/* LOADING STATE */}
        {state === "loading" && (
          <div className="v22-card animate-card-enter rounded-3xl p-10 text-center shadow-xl">
            <Loader2 className="mx-auto h-14 w-14 animate-spin text-[#1D4ED8]" />
            <h1 className="mt-5 text-xl font-bold text-[#0B1D3A]">Verifying...</h1>
            <p className="mt-2 text-sm text-slate-500">
              Validating cryptographic APAAR credential token and student consent
            </p>
          </div>
        )}

        {/* INVALID / EXPIRED STATE */}
        {state === "invalid" && (
          <div
            data-3d-card="true"
            data-tilt-deg="4"
            data-tilt-z="10"
            className="v22-card animate-card-enter overflow-hidden rounded-3xl border-2 border-red-500 bg-white shadow-xl"
          >
            <div className="bg-red-600 px-6 py-8 text-center text-white">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/30">
                <XCircle className="h-14 w-14 text-white" strokeWidth={2.2} />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
                Verification Failed: Invalid or expired link
              </h1>
              <p className="mt-2 text-sm text-red-100">
                {errorDetail &&
                errorDetail !== "Verification Failed: Invalid or expired link"
                  ? errorDetail
                  : "This QR code or verification token could not be authenticated."}
              </p>
            </div>

            <div className="space-y-3 p-6 text-center">
              <div className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                Possible reasons: token expired, tampered URL, unapproved institute, or student withdrew data-sharing consent.
              </div>
              <p className="font-mono text-[11px] text-slate-400">Token: {token}</p>
            </div>
          </div>
        )}

        {/* VALID STATE */}
        {state === "valid" && data && (
          <div
            data-3d-card="true"
            data-tilt-deg="4.5"
            data-tilt-z="12"
            className="v22-card animate-card-enter overflow-hidden rounded-3xl border-2 border-[#1D4ED8]/70 bg-white shadow-2xl"
          >
            <div className="v22-hero px-6 py-6 text-center text-white">
              <Lazy3DStage
                variant="credential"
                accentRole="Student"
                showHint
                className="mx-auto h-36 w-56"
              />
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-[#93C5FD]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {data.isDemo
                  ? "Demo / Simulated · Verification Result"
                  : "Institution Verified · Official APIs Not Connected"}
              </span>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
                Verified Student
              </h1>
            </div>

            <div className="space-y-4 p-6">
              <div className="v22-subcard rounded-2xl p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Student Name
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">{data.name}</p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 font-mono text-sm font-semibold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                  APAAR ID: {maskApaarId(data.apaarId)}
                </p>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Course &amp; Program
                    </p>
                    <p className="font-semibold text-slate-900">
                      {data.course}
                      {data.branch ? ` · ${data.branch}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Issuing Institute
                    </p>
                    <p className="font-semibold text-slate-900">{data.institute}</p>
                    {data.instituteCode && (
                      <p className="text-xs text-slate-500">Code: {data.instituteCode}</p>
                    )}
                  </div>
                </div>

                {(data.semestersCompleted > 0 || data.cgpa !== "N/A") && (
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-center">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Semesters
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        {data.semestersCompleted}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Avg SGPA
                      </p>
                      <p className="text-base font-bold text-blue-700">{data.cgpa}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Credits
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        {data.totalCredits}
                      </p>
                    </div>
                  </div>
                )}

                {(data.institutionVerificationStatus ||
                  data.officialApaarStatus ||
                  data.apaarVerificationStatus ||
                  data.failedSemesters > 0 ||
                  data.hasAmendedRecords) && (
                  <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-[11px] text-slate-600">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Institution Status:{" "}
                        <strong className="text-[#0F254A]">
                          {data.institutionVerificationStatus ||
                            data.apaarVerificationStatus ||
                            "Not Submitted"}
                        </strong>
                      </span>
                      <span>
                        Official APAAR API:{" "}
                        <strong className="text-amber-800">
                          {data.officialApaarStatus ||
                            "Not Connected (Simulation Only)"}
                        </strong>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {data.aicteStatus && (
                        <span>
                          Institute Onboarding:{" "}
                          <strong className="text-[#0F254A]">
                            {data.aicteStatus}
                          </strong>
                        </span>
                      )}
                      {data.officialAicteStatus && (
                        <span>
                          Official AICTE API:{" "}
                          <strong className="text-amber-800">
                            {data.officialAicteStatus}
                          </strong>
                        </span>
                      )}
                    </div>
                    {(data.failedSemesters > 0 || data.hasAmendedRecords) && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {data.failedSemesters > 0 && (
                          <span className="font-semibold text-rose-700">
                            {data.failedSemesters} semester backlog(s)
                          </span>
                        )}
                        {data.hasAmendedRecords && (
                          <span className="font-medium text-amber-800">
                            Updated: {data.recordAmendmentSummary || "Amended transcript"}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2.5 px-1 text-xs text-slate-500">
                  <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    Verified at:{" "}
                    <strong className="text-slate-700">
                      {data.verifiedAt ? formatDateTime(data.verifiedAt) : "Just now"}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5 text-blue-600" />
                <span>
                  {data.consentNote ||
                    "Data shared with student's consent · Demo / Simulated Verification"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
