import { useMemo, useState } from "react";
import { Building2, Plus, Search, Phone, Mail, Eye, X } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

const statusBadge = {
  approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
  inactive: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

const statusLabel = {
  approved: "Active",
  pending: "Pending",
  rejected: "Action Required",
  inactive: "Inactive",
};

const emptyForm = {
  name: "",
  code: "",
  aisheCode: "",
  address: "",
  city: "",
  state: "",
  university: "",
  affiliation: "AICTE Demo Registry",
  nodalName: "",
  nodalDesignation: "Nodal Officer",
  nodalEmail: "",
  nodalPhone: "",
  status: "pending",
};

/**
 * Admin Institution Management: profiles, onboarding modal, nodal officers, status controls,
 * and institution-wise student/verification counts.
 */
export default function AdminInstitutionsSection({ institutes = [], onUpdated }) {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedInst, setSelectedInst] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return institutes.filter((i) => {
      const matchStatus = statusFilter === "all" || i.status === statusFilter;
      const matchQ =
        !q ||
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        i.state.toLowerCase().includes(q) ||
        (i.nodalOfficer?.name || "").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [institutes, search, statusFilter]);

  const handleOnboard = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await apaarApi.registerInstitution(form, user);
      toast.success(`Institution ${created.name} onboarded`);
      setForm(emptyForm);
      setShowAddModal(false);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not register institution");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (instId, nextStatus) => {
    setBusyId(instId);
    try {
      await apaarApi.updateAdminInstitutionStatus(
        instId,
        nextStatus,
        nextStatus === "rejected"
          ? "Action required: verify institutional compliance annexure"
          : "",
        user
      );
      toast.success(`Institution status updated to ${statusLabel[nextStatus]}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update status");
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      header: "Institution",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            {row.code} · {row.aisheCode} · {row.city}, {row.state}
          </p>
        </div>
      ),
    },
    {
      header: "Nodal Officer",
      key: "nodalOfficer",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.nodalOfficer?.name || "—"}</p>
          <p className="text-slate-500">{row.nodalOfficer?.email || "—"}</p>
        </div>
      ),
    },
    {
      header: "Students / Scans",
      key: "counts",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700">
          {row.studentsCount} students · {row.verificationsCount} scans
        </span>
      ),
    },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            statusBadge[row.status] || statusBadge.pending
          }`}
        >
          {statusLabel[row.status] || row.status}
        </span>
      ),
    },
    {
      header: "Workflow",
      key: "actions",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedInst(row)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Profile
          </button>
          {row.status !== "approved" && (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => handleStatusChange(row.id, "approved")}
              className="rounded-full bg-[#0f2454] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
            >
              Activate
            </button>
          )}
          {row.status === "approved" && (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => handleStatusChange(row.id, "inactive")}
              className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              Deactivate
            </button>
          )}
          {row.status !== "rejected" && (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => handleStatusChange(row.id, "rejected")}
              className="rounded-full border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              Action Req
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-3xl border border-blue-950/5 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search institution, code, nodal..."
              className="w-full rounded-full border border-slate-200 bg-[#f7f9fc] py-2 pr-3.5 pl-10 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-[#f7f9fc] px-3.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Active</option>
            <option value="pending">Pending</option>
            <option value="rejected">Action Required</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0f2454] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-900"
        >
          <Plus className="h-4 w-4" />
          Onboard Institution
        </button>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        emptyTitle="No institutions match your filter"
      />

      {/* Institution Profile Modal */}
      {selectedInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f2454] text-[#93c5fd]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{selectedInst.name}</h3>
                  <p className="text-xs text-slate-500">
                    Code: {selectedInst.code} · AISHE: {selectedInst.aisheCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInst(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
                <dt className="text-slate-500">Address</dt>
                <dd className="text-right font-semibold text-slate-800">
                  {selectedInst.address || `${selectedInst.city}, ${selectedInst.state}`}
                </dd>
              </div>
              <div className="flex justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
                <dt className="text-slate-500">Affiliation</dt>
                <dd className="text-right font-semibold text-slate-800">
                  {selectedInst.university} ({selectedInst.affiliation || "Demo"})
                </dd>
              </div>
              <div className="flex justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-bold text-[#0f2454]">
                  {statusLabel[selectedInst.status]} (Submitted {selectedInst.submittedAt})
                </dd>
              </div>
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                <p className="font-bold text-[#0f2454]">Principal / Nodal Officer</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {selectedInst.nodalOfficer?.name} ({selectedInst.nodalOfficer?.designation})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-3 text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {selectedInst.nodalOfficer?.email}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" /> {selectedInst.nodalOfficer?.phone || "—"}
                  </span>
                </div>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Register / Onboard Institution Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-bold text-[#0f2454]">
                Onboard Participating Institution (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleOnboard} className="space-y-3.5 p-6 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">Institution Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Horizon Institute of Technology"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Code</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="HIT-UP"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">City</label>
                  <input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Lucknow"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">State</label>
                  <input
                    required
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    placeholder="Uttar Pradesh"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Initial Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Active</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Affiliated University</label>
                  <input
                    required
                    value={form.university}
                    onChange={(e) => setForm({ ...form, university: e.target.value })}
                    placeholder="AKTU Lucknow"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Campus Address</label>
                  <input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Sector 11 Institutional Area"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Nodal Officer Name</label>
                  <input
                    required
                    value={form.nodalName}
                    onChange={(e) => setForm({ ...form, nodalName: e.target.value })}
                    placeholder="Dr. Arvind Verma"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Nodal Officer Email</label>
                  <input
                    type="email"
                    required
                    value={form.nodalEmail}
                    onChange={(e) => setForm({ ...form, nodalEmail: e.target.value })}
                    placeholder="nodal@horizon.edu.in"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#0f2454] px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  {saving ? "Onboarding..." : "Register Institution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
