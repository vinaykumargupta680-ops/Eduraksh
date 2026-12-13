import { useMemo, useState } from "react";
import { ShieldCheck, Check, AlertTriangle, X, Clock, Info } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime, maskApaarId } from "../../utils/apaar";

const statusBadge = {
  Verified: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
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

  const handleReview = async (item, nextStatus) => {
    setBusyId(item.studentId);
    try {
      await apaarApi.adminUpdateVerificationStatus(
        item.studentId,
        nextStatus,
        nextStatus === "Action Required"
          ? "Check student enrollment & document clarity before re-submission."
          : "",
        user
      );
      toast.success(`Demo verification updated: ${item.studentName} -> ${nextStatus}`);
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
          <span className="inline-block rounded-full bg-[#e7f4ed] px-2.5 py-0.5 text-[11px] font-semibold text-[#13352b]">
            {row.sourceType}
          </span>
          <p className="mt-1 text-[10px] text-slate-400">
            {formatDateTime(row.reviewedAt || row.submittedAt)}
          </p>
        </div>
      ),
    },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            statusBadge[row.status] || statusBadge["Not Submitted"]
          }`}
        >
          {row.status}
        </span>
      ),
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
              onClick={() => handleReview(row, "Verified")}
              className="inline-flex items-center gap-1 rounded-full bg-[#13352b] px-2.5 py-1 text-xs font-semibold text-[#9ce5c4] hover:bg-[#1b4a3c] disabled:opacity-50"
            >
              <Check className="h-3 w-3" />
              Verify
            </button>
          )}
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
      <div className="animate-bento-in flex items-start gap-2.5 rounded-2xl border border-[#add7bf] bg-[#e3f3ea]/90 px-4 py-3 text-xs font-medium text-[#0d261f] shadow-2xs backdrop-blur-xs">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#195e4a]" />
        <div>
          <strong>Source Distinction:</strong>{" "}
          <span className="font-semibold">Format Validation</span> checks 12-digit numeric structure;{" "}
          <span className="font-semibold">Demo / Simulated</span> reflects prototype reviewer decisions;{" "}
          <span className="font-semibold">Official APAAR API</span> is disabled in this hackathon prototype.
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="animate-bento-in stagger-1 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Requests", val: total, icon: ShieldCheck, cls: "text-[#0d261f]", badge: "bg-[#e1f2e9] text-[#13352b]" },
          { label: "Pending", val: pending, icon: Clock, cls: "text-amber-800", badge: "bg-amber-100 text-amber-800" },
          { label: "Completed (Demo)", val: completed, icon: Check, cls: "text-emerald-800", badge: "bg-emerald-100 text-emerald-800" },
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
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] focus:border-[#195e4a] focus:outline-none"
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
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] focus:border-[#195e4a] focus:outline-none"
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
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] focus:border-[#195e4a] focus:outline-none"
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
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs text-[#112e25] focus:border-[#195e4a] focus:outline-none"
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
