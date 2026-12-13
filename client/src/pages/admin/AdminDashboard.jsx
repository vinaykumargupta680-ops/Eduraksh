import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Building2,
  GraduationCap,
  Activity,
  Search,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "../../components/layout/DashboardLayout";
import StatCard from "../../components/common/StatCard";
import DataTable from "../../components/common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

/**
 * Platform Admin Dashboard: system stats, user access management, institute list, and audit logs.
 */
export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("users"); // "users" | "institutes" | "logs"
  const [search, setSearch] = useState("");
  const [togglingUserId, setTogglingUserId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getAdminDashboard()
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || "Failed to load platform admin dashboard");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleToggleUser = async (targetUserId) => {
    setTogglingUserId(targetUserId);
    try {
      const updated = await apaarApi.toggleUserStatus(targetUserId, user);
      toast.success(`${updated.name} is now ${updated.status}`);
      loadData();
    } catch (err) {
      toast.error(err.message || "Could not update user status");
    } finally {
      setTogglingUserId(null);
    }
  };

  const q = search.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    const list = data?.users || [];
    if (!q) return list;
    return list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [data?.users, q]);

  const filteredInstitutes = useMemo(() => {
    const list = data?.institutes || [];
    if (!q) return list;
    return list.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.state.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q)
    );
  }, [data?.institutes, q]);

  const filteredLogs = useMemo(() => {
    const list = data?.auditLogs || [];
    if (!q) return list;
    return list.filter(
      (l) =>
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
    );
  }, [data?.auditLogs, q]);

  const userColumns = [
    {
      header: "User",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      header: "Role",
      key: "role",
      render: (row) => (
        <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-bold uppercase text-blue-700">
          {row.role}
        </span>
      ),
    },
    {
      header: "Last Login",
      key: "lastLogin",
      render: (row) => (
        <span className="text-xs text-slate-500">{formatDateTime(row.lastLogin)}</span>
      ),
    },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.status === "Active"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200"
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: "Access",
      key: "action",
      render: (row) => (
        <button
          type="button"
          disabled={togglingUserId === row.id || row.id === user?.id}
          onClick={() => handleToggleUser(row.id)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {row.id === user?.id
            ? "Current Session"
            : row.status === "Active"
              ? "Suspend"
              : "Activate"}
        </button>
      ),
    },
  ];

  const instituteColumns = [
    {
      header: "Institute",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            {row.city}, {row.state} · {row.aisheCode}
          </p>
        </div>
      ),
    },
    {
      header: "Code",
      key: "code",
      render: (row) => <span className="font-mono text-xs">{row.code}</span>,
    },
    { header: "Students", key: "studentsCount", accessor: "studentsCount" },
    {
      header: "AICTE Status",
      key: "status",
      render: (row) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
          {row.status}
        </span>
      ),
    },
  ];

  const logColumns = [
    {
      header: "Timestamp",
      key: "timestamp",
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {formatDateTime(row.timestamp)}
        </span>
      ),
    },
    {
      header: "Actor",
      key: "actorName",
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-slate-900">{row.actorName}</p>
          <p className="text-[11px] uppercase text-slate-400">{row.actorRole}</p>
        </div>
      ),
    },
    {
      header: "Action",
      key: "action",
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
          {row.action}
        </span>
      ),
    },
    { header: "Target", key: "target", accessor: "target" },
    {
      header: "Details",
      key: "details",
      render: (row) => <span className="text-xs text-slate-600">{row.details}</span>,
    },
  ];

  return (
    <DashboardLayout
      title="Platform Administration"
      subtitle="Monitor system health, manage role accounts, and inspect immutable audit trails"
      onResetComplete={loadData}
    >
      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Platform Users"
          value={loading ? "—" : data?.stats?.totalUsers ?? 0}
          icon={Users}
          highlight="blue"
        />
        <StatCard
          title="Institutes"
          value={loading ? "—" : data?.stats?.totalInstitutes ?? 0}
          icon={Building2}
          highlight="indigo"
        />
        <StatCard
          title="Total Students"
          value={loading ? "—" : data?.stats?.totalStudents ?? 0}
          icon={GraduationCap}
          highlight="slate"
        />
        <StatCard
          title="Audit / Verifications"
          value={loading ? "—" : data?.stats?.totalVerifications ?? 0}
          subtitle={`${data?.auditLogs?.length || 0} audit log events`}
          icon={Activity}
          highlight="blue"
        />
      </div>

      {/* Tabs + Search */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="no-scrollbar flex w-full overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-2xs sm:w-auto">
          {[
            { id: "users", label: `Users (${data?.users?.length || 0})` },
            { id: "institutes", label: `Institutes (${data?.institutes?.length || 0})` },
            { id: "logs", label: `Audit Logs (${data?.auditLogs?.length || 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 rounded-lg px-3.5 py-2 transition ${
                activeTab === tab.id
                  ? "bg-blue-700 text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter current table..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      {activeTab === "users" && (
        <DataTable columns={userColumns} data={filteredUsers} loading={loading} />
      )}
      {activeTab === "institutes" && (
        <DataTable columns={instituteColumns} data={filteredInstitutes} loading={loading} />
      )}
      {activeTab === "logs" && (
        <DataTable
          columns={logColumns}
          data={filteredLogs}
          loading={loading}
          emptyTitle="No audit events match your filter"
        />
      )}

      <div className="mt-6 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-blue-700" />
        <span>
          Every login, AICTE approval, student addition, consent toggle, QR issuance, and public verification scan automatically writes an entry to the Audit Logs above.
        </span>
      </div>
    </DashboardLayout>
  );
}
