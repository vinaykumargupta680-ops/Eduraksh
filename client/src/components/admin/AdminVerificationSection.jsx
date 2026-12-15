import { useMemo, useState } from "react";
import { ShieldCheck, Check, AlertTriangle, X, Clock, Info } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime, maskApaarId } from "../../utils/apaar";

const statusBadge = {
  Verified: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  Pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  "Action Required": "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
  Rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
  "Not Submitted": "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

/**
 * APAAR Verification Monitoring: KPIs, multi-filters, source distinction
 * (Format Validation vs Demo/Simulated vs Official), and reviewer workflow (V22 emerald theme).
 */
export default function AdminVerificationSection({
  verificationItems = [],
  institutes = [],
  dataScope = "all",
  onUpdated,
}) {
  const { user } = useAuth();
  const [instFilter, setInstFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [busyId, setBusyId] = useState(null);

  const courses = useMemo(
    () => [...new Set(verificationItems.map((v) => v.course).filter(Boolean))],
    [verificationItems]
  );

  const filtered = useMemo(() => {
    return verificationItems.filter((v) => {
      const mInst = instFilter === "all" || v.instituteId === instFilter;
      const mCourse = courseFilter === "all" || v.course === courseFilter;
      const mStatus = statusFilter === "all" || v.status === statusFilter;
      const mDate =
        !dateFilter || String(v.submittedAt || "").slice(0, 10) >= dateFilter;
      return mInst && mCourse && mStatus && mDate;
    });
  }, [verificationItems, instFilter, courseFilter, statusFilter, dateFilter]);

  const total = verificationItems.length;
  const pending = verificationItems.filter((v) => v.status === "Pending").length;
  const completed = verificationItems.filter((v) => v.status === "Verified").length;
  const rejected = verificationItems.filter((v) =>
    ["Rejected", "Action Required"].includes(v.status)
  ).length;

  const handleReview = async (item, nextStatus, track = "institution") => {
    setBusyId(item.studentId);
    try {
      await apaarApi.adminUpdateVerificationStatus(
        item.studentId,
        nextStatus,
        nextStatus === "Action Required"
          ? "Check student enrollment & document clarity before re-submission."
          : "",
        user,
        track
      );
      toast.success(
        track === "official_simulated"
          ? `Official APAAR Simulation updated: ${item.studentName} -> ${nextStatus}`
          : `Institution verification updated: ${item.studentName} -> ${nextStatus}`
      );
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update verification status");
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      header: "Student & Identifier",
      key: "student",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.studentName}</p>
          <p className="font-mono text-xs text-slate-500">
            {maskApaarId(row.apaarId)}
            {row.potentialDuplicate && (
              <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Duplicate Flag
              </span>
            )}
          </p>
        </div>
      ),
    },
    {
      header: "Institution & Course",
      key: "inst",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.instituteName}</p>
          <p className="text-slate-500">
            {row.course} · {row.branch}
          </p>
        </div>
      ),
    },
    {
      header: "Validation / Source",
      key: "sourceType",
      render: (row) => (
        <div>
          <span className="inline-block rounded-full bg-[#E8F0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F254A]">
            {row.sourceType}
          </span>
          <p className="mt-1 text-[10px] text-slate-400">
            {formatDateTime(row.reviewedAt || row.submittedAt)}
          </p>
        </div>
      ),
    },
    {
      header: "Dual Verification Status",
      key: "status",
      render: (row) => {
        const instStatus = row.institutionVerification?.status || row.status || "Not Submitted";
        const officialStatus =
          row.officialVerification?.status || "Not Connected (Simulation Only)";
        return (
          <div className="flex flex-col gap-1">
            <span
              className={`inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                statusBadge[instStatus] || statusBadge["Not Submitted"]
              }`}
            >
              Inst: {instStatus}
            </span>
            <span className="inline-flex w-fit rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
              Official: {officialStatus}
            </span>
          </div>
        );
      },
    },
    {
      header: "Reviewer Action",
      key: "action",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status !== "Verified" && (
            <button
              type="button"
              disabled={busyId === row.studentId}
              onClick={() => handleReview(row, "Verified", "institution")}
              className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-2.5 py-1 text-xs font-semibold text-[#93C5FD] hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Check className="h-3 w-3" />
              Verify Inst
            </button>
          )}
          <button
            type="button"
            disabled={busyId === row.studentId}
            onClick={() => handleReview(row, "Verified", "official_simulated")}
            title="Runs simulated Official APAAR API check only"
            className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
          >
            Sim Official
          </button>
          <button
            type="button"
            disabled={busyId === row.studentId}
            onClick={() => handleReview(row, "Action Required")}
            className="inline-flex items-center gap-1 rounded-full border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
          >
            <AlertTriangle className="h-3 w-3" />
            Flag
          </button>
          {row.status !== "Rejected" && (
            <button
              type="button"
              disabled={busyId === row.studentId}
              onClick={() => handleReview(row, "Rejected")}
              className="inline-flex items-center gap-1 rounded-full border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              <X className="h-3 w-3" />
              Reject
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Distinction Banner: Format vs Demo vs Official */}
      <div className="animate-bento-in flex items-start gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#E4EEFC]/90 px-4 py-3 text-xs font-medium text-[#0B1D3A] shadow-2xs backdrop-blur-xs">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
        <div>
          <strong>Integration &amp; Verification Scope:</strong>{" "}
          <span className="font-semibold">Institution Verification</span> reflects campus/admin review decisions;{" "}
          <span className="font-semibold">Official APAAR API &amp; AICTE Registry</span> are not connected in this environment (simulation only).
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="animate-bento-in stagger-1 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Requests", val: total, icon: ShieldCheck, cls: "text-[#0B1D3A]", badge: "bg-[#E2ECFB] text-[#0F254A]" },
          { label: "Pending", val: pending, icon: Clock, cls: "text-amber-800", badge: "bg-amber-100 text-amber-800" },
          { label: dataScope === "demo" ? "Completed (Demo)" : "Verified Profiles", val: completed, icon: Check, cls: "text-blue-800", badge: "bg-blue-100 text-blue-800" },
          { label: "Rejected / Action", val: rejected, icon: AlertTriangle, cls: "text-rose-800", badge: "bg-rose-100 text-rose-800" },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="v22-card rounded-3xl p-4 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  {k.label}
                </p>
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${k.badge}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className={`mt-2 text-3xl font-black ${k.cls}`}>{k.val}</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="animate-bento-in stagger-2 v22-card grid grid-cols-1 gap-2.5 rounded-3xl p-4 sm:grid-cols-4">
        <select
          value={instFilter}
          onChange={(e) => setInstFilter(e.target.value)}
          className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="all">All Institutions</option>
          {institutes.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>

        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Verified">Verified</option>
          <option value="Action Required">Action Required</option>
          <option value="Rejected">Rejected</option>
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter from submission date"
          className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none"
        />
      </div>

      <div className="animate-bento-in stagger-3">
        <DataTable
          variant="emerald"
          columns={columns}
          data={filtered}
          emptyTitle="No verification items match your filters"
        />
      </div>
    </div>
  );
}
