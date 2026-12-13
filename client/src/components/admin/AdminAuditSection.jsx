import { useMemo, useState } from "react";
import { ScrollText, Search, ShieldCheck } from "lucide-react";
import DataTable from "../common/DataTable";
import { formatDateTime } from "../../utils/apaar";

function actionTone(action = "") {
  if (action.includes("REJECT") || action.includes("FLAG") || action.includes("SUSPEND")) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  if (action.includes("VERIFIED") || action.includes("APPROVED") || action.includes("ONBOARDED")) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (action.includes("ACCESS") || action.includes("EXPORT")) {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  return "bg-[#e7f4ed] text-[#13352b] border-[#c7e2d3]";
}

/**
 * Activity & Audit Logs: filterable chronological log of institutional approvals,
 * verification updates, sensitive record views, exports, and admin role changes (V22 emerald theme).
 */
export default function AdminAuditSection({
  auditLogs = [],
  title = "Platform Activity & Audit Trail",
  subtitle = "Immutable operational history recording actor, action, target, details, and timestamp.",
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");

  const roles = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.actorRole).filter(Boolean))),
    [auditLogs]
  );

  const actions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.action).filter(Boolean))),
    [auditLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      const matchRole = roleFilter === "all" || l.actorRole === roleFilter;
      const matchAction = actionFilter === "all" || l.action === actionFilter;
      const matchQ =
        !q ||
        (l.actorName || "").toLowerCase().includes(q) ||
        (l.target || "").toLowerCase().includes(q) ||
        (l.details || "").toLowerCase().includes(q) ||
        (l.action || "").toLowerCase().includes(q);
      return matchRole && matchAction && matchQ;
    });
  }, [auditLogs, search, roleFilter, actionFilter]);

  const columns = [
    {
      header: "Timestamp",
      key: "timestamp",
      render: (row) => (
        <span className="whitespace-nowrap font-mono text-[11px] text-slate-600">
          {formatDateTime(row.timestamp)}
        </span>
      ),
    },
    {
      header: "Actor",
      key: "actorName",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.actorName}</p>
          <span className="inline-block rounded-full bg-[#eef5f1] px-2 py-0.5 text-[10px] font-bold text-[#13352b]">
            {row.actorRole}
          </span>
        </div>
      ),
    },
    {
      header: "Action",
      key: "action",
      render: (row) => (
        <span
          className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${actionTone(
            row.action
          )}`}
        >
          {row.action}
        </span>
      ),
    },
    {
      header: "Target",
      key: "target",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800">{row.target}</span>
      ),
    },
    {
      header: "Details",
      key: "details",
      render: (row) => (
        <span className="text-xs text-slate-600">{row.details}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
              <ScrollText className="h-4 w-4" />
            </span>
            <h2 className="text-base font-extrabold text-[#0d261f] sm:text-lg">
              {title}
            </h2>
          </div>
          <p className="mt-1 text-xs font-medium text-slate-600">
            {subtitle}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-3.5 py-1.5 text-xs font-bold text-[#9ce5c4] shadow-xs">
          <ShieldCheck className="h-3.5 w-3.5" />
          {filteredLogs.length} of {auditLogs.length} Events
        </div>
      </div>

      <div className="animate-bento-in stagger-1 v22-card flex flex-col gap-3 rounded-3xl p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by actor, target, action, or event details..."
            className="w-full rounded-full border border-emerald-950/10 bg-[#f7fbf9] py-2.5 pr-4 pl-10 text-xs text-slate-900 outline-none focus:border-[#195e4a] focus:bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] outline-none focus:border-[#195e4a]"
          >
            <option value="all">All Roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] outline-none focus:border-[#195e4a]"
          >
            <option value="all">All Actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5">
        <DataTable
          variant="emerald"
          columns={columns}
          data={filteredLogs}
          emptyTitle="No matching audit events"
          emptyMessage="Try clearing your search term or filter dropdowns."
        />
      </div>
    </div>
  );
}
