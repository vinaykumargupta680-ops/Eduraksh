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
 * College APAAR Verification Queue: filter campus verification status and mark Demo / Simulated
 * outcomes (Verified, Action Required, Rejected) with automatic notifications and audit trails.
 */
export default function CollegeVerificationSection({
  verificationItems = [],
  isDemo = false,
  onUpdated,
}) {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);

  const courses = useMemo(
    () => [...new Set(verificationItems.map((v) => v.course).filter(Boolean))],
    [verificationItems]
  );

  const filtered = useMemo(
    () =>
      verificationItems.filter(
        (v) =>
          (statusFilter === "all" || v.status === statusFilter) &&
          (courseFilter === "all" || v.course === courseFilter)
      ),
    [verificationItems, statusFilter, courseFilter]
  );

  const handleAction = async (item, nextStatus) => {
    setBusyId(item.studentId);
    try {
      await apaarApi.adminUpdateVerificationStatus(
        item.studentId,
        nextStatus,
        nextStatus === "Action Required"
          ? "College nodal cell requested ID card re-verification."
          : "",
        user
      );
      toast.success(
        isDemo
          ? `${item.studentName} marked ${nextStatus} (Demo / Simulated)`
          : `${item.studentName} marked ${nextStatus}`
      );
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  const total = verificationItems.length;
  const verified = verificationItems.filter((v) => v.status === "Verified").length;
  const pending = verificationItems.filter((v) => v.status === "Pending").length;
  const actionReq = verificationItems.filter((v) =>
    ["Action Required", "Rejected"].includes(v.status)
  ).length;

  const columns = [
    {
      header: "Student & APAAR",
      key: "student",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.studentName}</p>
          <p className="font-mono text-xs text-[#1D4ED8]">{maskApaarId(row.apaarId)}</p>
        </div>
      ),
    },
    {
      header: "Program",
      key: "course",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.course}</p>
          <p className="text-slate-500">{row.branch}</p>
        </div>
      ),
    },
    {
      header: "Validation Type",
      key: "sourceType",
      render: (row) => (
        <div>
          <span className="rounded-full bg-[#E2ECFB] px-2.5 py-0.5 text-[11px] font-bold text-[#0F254A]">
            {row.sourceType}
          </span>
          <p className="mt-1 text-[10px] text-slate-400">
            {formatDateTime(row.reviewedAt || row.submittedAt)}
          </p>
        </div>
      ),
    },
    {
      header: "Institution & Official API",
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
            <span className="inline-flex w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
              Official: {officialStatus}
            </span>
          </div>
        );
      },
    },
    {
      header: "Campus Review",
      key: "action",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status !== "Verified" && (
            <button
              type="button"
              disabled={busyId === row.studentId}
              onClick={() => handleAction(row, "Verified")}
              className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-2.5 py-1 text-xs font-semibold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Check className="h-3 w-3" />
              Verify
            </button>
          )}
          <button
            type="button"
            disabled={busyId === row.studentId}
            onClick={() => handleAction(row, "Action Required")}
            className="inline-flex items-center gap-1 rounded-full border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
          >
            <AlertTriangle className="h-3 w-3" />
            Correction
          </button>
          {row.status !== "Rejected" && (
            <button
              type="button"
              disabled={busyId === row.studentId}
              onClick={() => handleAction(row, "Rejected")}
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
      <div className="animate-bento-in flex items-start gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#E4EEFC]/90 px-4 py-3 text-xs font-medium text-[#0B1D3A]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
        <span>
          {isDemo ? (
            <>
              <strong>Campus APAAR Verification (Demo / Simulated):</strong> Format Validation checks 12 numeric digits locally; reviewer actions simulate campus nodal sign-off without connecting to external government APIs.
            </>
          ) : (
            <>
              <strong>Campus APAAR Verification (Official APAAR API Not Connected):</strong>{" "}
              Nodal officer decisions record institution-level verification only. Official government APAAR / NAD servers are not connected.
            </>
          )}
        </span>
      </div>

      <div className="animate-bento-in stagger-1 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Roster", val: total, icon: ShieldCheck, cls: "text-[#0B1D3A]", badge: "bg-[#E2ECFB] text-[#0F254A]" },
          { label: isDemo ? "Verified (Demo)" : "Verified Students", val: verified, icon: Check, cls: "text-blue-800", badge: "bg-blue-100 text-blue-800" },
          { label: "Pending Review", val: pending, icon: Clock, cls: "text-amber-800", badge: "bg-amber-100 text-amber-800" },
          { label: "Action / Rejected", val: actionReq, icon: AlertTriangle, cls: "text-rose-800", badge: "bg-rose-100 text-rose-800" },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="v22-card rounded-3xl p-4 hover:-translate-y-0.5">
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

      <div className="animate-bento-in stagger-2 v22-card flex flex-wrap items-center gap-2.5 rounded-3xl p-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="all">All Verification Statuses</option>
          <option value="Verified">Verified</option>
          <option value="Pending">Pending</option>
          <option value="Action Required">Action Required</option>
          <option value="Rejected">Rejected</option>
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
      </div>

      <div className="animate-bento-in stagger-3">
        <DataTable
          variant="emerald"
          columns={columns}
          data={filtered}
          emptyTitle="No student verifications match your filter"
        />
      </div>
    </div>
  );
}
