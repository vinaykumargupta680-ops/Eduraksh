import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  BookOpenCheck,
  ShieldCheck,
  UserPlus,
  Upload,
  Search,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import StatCard from "../../components/common/StatCard";
import DataTable from "../../components/common/DataTable";
import StudentForm from "../../components/StudentForm";
import BulkUploadModal from "../../components/BulkUploadModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { maskApaarId } from "../../utils/apaar";

/**
 * Institute Admin dashboard: student registry, search, single + CSV add, and approval status.
 */
export default function InstituteDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const instituteId = user?.instituteId || "inst-1";

  const loadDashboard = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getInstituteDashboard(instituteId)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || "Failed to load institute dashboard");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [instituteId, refreshKey]);

  const filteredStudents = useMemo(() => {
    const list = data?.students || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.apaarId.toLowerCase().includes(q) ||
        maskApaarId(s.apaarId).toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q) ||
        s.branch.toLowerCase().includes(q)
    );
  }, [data?.students, search]);

  const institute = data?.institute;
  const isApproved = institute?.status === "approved";

  const columns = [
    {
      header: "Name",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">Batch {row.admissionYear}</p>
        </div>
      ),
    },
    {
      header: "APAAR ID",
      key: "apaarId",
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
          {maskApaarId(row.apaarId)}
        </span>
      ),
    },
    {
      header: "Course",
      key: "course",
      accessor: "course",
    },
    {
      header: "Branch",
      key: "branch",
      accessor: "branch",
    },
    {
      header: "Status",
      key: "status",
      render: (row) => {
        const badgeStyle = row.consentGiven
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
          : "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
        return (
          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}>
            {row.consentGiven ? row.status || "Verified" : "Consent Off"}
          </span>
        );
      },
    },
    {
      header: "Action",
      key: "action",
      render: (row) => (
        <button
          type="button"
          onClick={() => navigate(`/students/${row.id}`)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout
      title={institute?.name || "Institute Dashboard"}
      subtitle={
        institute
          ? `${institute.city}, ${institute.state} · AISHE: ${institute.aisheCode} · ${institute.university}`
          : "Manage APAAR student enrollments and academic records"
      }
      onResetComplete={loadDashboard}
      actions={
        <>
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Upload className="h-4 w-4 text-blue-700" />
            CSV Upload
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800"
          >
            <UserPlus className="h-4 w-4" />
            Add Student
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* AICTE Approval Status Banner */}
      {institute && (
        <div
          className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-sm ${
            isApproved
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
              : institute.status === "pending"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isApproved ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : institute.status === "pending" ? (
              <Clock className="h-5 w-5 text-amber-600" />
            ) : (
              <XCircle className="h-5 w-5 text-red-600" />
            )}
            <div>
              <span className="font-semibold">AICTE Accreditation Status: </span>
              <span className="uppercase font-bold">{institute.status}</span>
              {!isApproved && (
                <span className="ml-2 text-xs">
                  (Sign in as AICTE Officer to approve this institute before adding new students.)
                </span>
              )}
            </div>
          </div>
          <span className="font-mono text-xs font-semibold">Code: {institute.code}</span>
        </div>
      )}

      {/* Top Stat Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Students"
          value={loading ? "—" : data?.stats?.totalStudents ?? 0}
          subtitle="Registered with 12-digit APAAR ID"
          icon={Users}
          highlight="blue"
        />
        <StatCard
          title="Records Added"
          value={loading ? "—" : data?.stats?.recordsAdded ?? 0}
          subtitle="Verified semester transcripts"
          icon={BookOpenCheck}
          highlight="indigo"
        />
        <StatCard
          title="Verifications Done"
          value={loading ? "—" : data?.stats?.verificationsDone ?? 0}
          subtitle="QR scans completed by verifiers"
          icon={ShieldCheck}
          highlight="slate"
        />
      </div>

      {/* Search & Table */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="text-base font-bold text-slate-900">
          Enrolled Students ({filteredStudents.length})
        </h2>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or APAAR ID..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredStudents}
        loading={loading}
        emptyTitle="No matching students"
        emptyMessage={
          search
            ? "Try searching with a different student name or 12-digit APAAR ID."
            : "Add your first student or import a CSV batch to get started."
        }
      />

      <StudentForm
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={loadDashboard}
      />
      <BulkUploadModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onSuccess={loadDashboard}
      />
    </DashboardLayout>
  );
}
