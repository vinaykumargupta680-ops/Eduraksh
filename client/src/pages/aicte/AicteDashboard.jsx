import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Users,
  BarChart3,
  Check,
  X,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "../../components/layout/DashboardLayout";
import StatCard from "../../components/common/StatCard";
import DataTable from "../../components/common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * AICTE Oversight Dashboard: pending institute approval queue, institute directory,
 * and state-wise / institute-wise visual bar chart reports.
 */
export default function AicteDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [reportView, setReportView] = useState("state"); // "state" | "institute"
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getAicteDashboard()
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || "Failed to load AICTE dashboard");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleDecision = async (instituteId, decision) => {
    setProcessingId(instituteId);
    try {
      const updated = await apaarApi.updateInstituteApproval(instituteId, decision, user);
      toast.success(
        `${updated.name} has been ${decision === "approved" ? "approved" : "rejected"}`
      );
      loadData();
    } catch (err) {
      toast.error(err.message || "Could not update institute status");
    } finally {
      setProcessingId(null);
    }
  };

  const filteredInstitutes = useMemo(() => {
    const list = data?.institutes || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.state.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        i.aisheCode.toLowerCase().includes(q)
    );
  }, [data?.institutes, search]);

  const chartItems = useMemo(() => {
    if (!data) return [];
    if (reportView === "state") {
      return (data.stateReports || []).map((s) => ({
        label: s.state,
        value: s.students,
        secondary: `${s.institutes} inst · ${s.verifications} scans`,
      }));
    }
    return (data.institutes || []).map((i) => ({
      label: i.code,
      value: i.studentsCount,
      secondary: `${i.name} (${i.status})`,
    }));
  }, [data, reportView]);

  const maxChartVal = Math.max(1, ...chartItems.map((c) => c.value));

  const approvedCount =
    data?.institutes?.filter((i) => i.status === "approved").length || 0;
  const totalStudents =
    data?.institutes?.reduce((sum, i) => sum + (i.studentsCount || 0), 0) || 0;

  const instituteColumns = [
    {
      header: "Institute",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            {row.university} · AISHE {row.aisheCode}
          </p>
        </div>
      ),
    },
    {
      header: "Location",
      key: "location",
      render: (row) => (
        <span className="text-sm text-slate-700">
          {row.city}, {row.state}
        </span>
      ),
    },
    {
      header: "Code",
      key: "code",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-700">{row.code}</span>
      ),
    },
    {
      header: "Students",
      key: "studentsCount",
      accessor: "studentsCount",
    },
    {
      header: "Status",
      key: "status",
      render: (row) => {
        const styles = {
          approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
          pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
          rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
        };
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
              styles[row.status] || styles.pending
            }`}
          >
            {row.status}
          </span>
        );
      },
    },
  ];

  return (
    <DashboardLayout
      title="AICTE Regulatory & Approval Portal"
      subtitle="Review pending institutional accreditations and monitor state-wise APAAR adoption"
      onResetComplete={loadData}
    >
      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stat Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Institutes"
          value={loading ? "—" : data?.institutes?.length || 0}
          icon={Building2}
          highlight="blue"
        />
        <StatCard
          title="Approved"
          value={loading ? "—" : approvedCount}
          icon={CheckCircle2}
          highlight="indigo"
        />
        <StatCard
          title="Pending Queue"
          value={loading ? "—" : data?.pendingQueue?.length || 0}
          icon={Clock}
          highlight="amber"
        />
        <StatCard
          title="Enrolled Students"
          value={loading ? "—" : totalStudents}
          icon={Users}
          highlight="slate"
        />
      </div>

      {/* Approval Queue + Bar Chart */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Approval Queue */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Institute Approval Queue ({data?.pendingQueue?.length || 0})
              </h2>
              <p className="text-xs text-slate-500">
                Approve institutes to unlock student onboarding and APAAR QR issuance
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Loading queue...</div>
          ) : data?.pendingQueue?.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                All pending applications reviewed
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No institutes currently awaiting AICTE clearance.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.pendingQueue.map((inst) => (
                <div
                  key={inst.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">
                        {inst.code}
                      </span>
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                        Pending
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">{inst.name}</p>
                    <p className="text-xs text-slate-500">
                      {inst.city}, {inst.state} · AISHE {inst.aisheCode}
                    </p>
                  </div>

                  <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
                    <button
                      type="button"
                      disabled={processingId === inst.id}
                      onClick={() => handleDecision(inst.id, "approved")}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-initial"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={processingId === inst.id}
                      onClick={() => handleDecision(inst.id, "rejected")}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 sm:flex-initial"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bar Chart Reports */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-blue-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  APAAR Adoption Report
                </h2>
                <p className="text-xs text-slate-500">
                  Student coverage by state and institute
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setReportView("state")}
                className={`rounded-md px-3 py-1 transition ${
                  reportView === "state"
                    ? "bg-blue-700 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                State-wise
              </button>
              <button
                type="button"
                onClick={() => setReportView("institute")}
                className={`rounded-md px-3 py-1 transition ${
                  reportView === "institute"
                    ? "bg-blue-700 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Institute-wise
              </button>
            </div>
          </div>

          <div className="space-y-3.5 pt-2">
            {chartItems.map((item) => {
              const pct = Math.max(8, Math.round((item.value / maxChartVal) * 100));
              return (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{item.label}</span>
                    <span className="text-slate-500">
                      <strong className="text-slate-900">{item.value}</strong> students ·{" "}
                      {item.secondary}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* All Institutes Table */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="text-base font-bold text-slate-900">
          Registered Institutes Directory ({filteredInstitutes.length})
        </h2>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by institute, state, AISHE..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      <DataTable
        columns={instituteColumns}
        data={filteredInstitutes}
        loading={loading}
        emptyTitle="No institutes match your filter"
      />
    </DashboardLayout>
  );
}
