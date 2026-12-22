import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  GraduationCap,
  ShieldCheck,
  FileText,
  BarChart3,
  ClipboardCheck,
  ScrollText,
  Megaphone,
  UserCog,
  Settings,
  BrainCircuit,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import AdminShell from "../../components/admin/AdminShell";
import V22LoadingScreen from "../../components/common/V22LoadingScreen";
import AdminOverviewSection from "../../components/admin/AdminOverviewSection";
import AdminInstitutionsSection from "../../components/admin/AdminInstitutionsSection";
import AdminStudentsSection from "../../components/admin/AdminStudentsSection";
import AdminVerificationSection from "../../components/admin/AdminVerificationSection";
import AdminAcademicsSection from "../../components/admin/AdminAcademicsSection";
import AdminAnalyticsSection from "../../components/admin/AdminAnalyticsSection";
import AdminIntelligenceSection from "../../components/admin/AdminIntelligenceSection";
import AdminComplianceSection from "../../components/admin/AdminComplianceSection";
import AdminAuditSection from "../../components/admin/AdminAuditSection";
import AdminNotificationsSection from "../../components/admin/AdminNotificationsSection";
import AdminRolesSection from "../../components/admin/AdminRolesSection";
import AdminSettingsSection from "../../components/admin/AdminSettingsSection";

const TAB_META = {
  dashboard: {
    title: "AICTE Admin Control Tower",
    subtitle:
      "One platform. Institution-wide visibility. Trusted academic records.",
  },
  institutions: {
    title: "Institution Management",
    subtitle:
      "Onboard institutions, review nodal officer contacts, and track onboarding states.",
  },
  students: {
    title: "Student Oversight & Privacy",
    subtitle:
      "Search permitted institutional student summaries with masked APAAR IDs.",
  },
  verification: {
    title: "APAAR Verification Monitoring",
    subtitle:
      "Monitor simulated & format validation outcomes, duplicate alerts, and review statuses.",
  },
  academics: {
    title: "Academic Records Monitoring",
    subtitle:
      "Inspect course-wise document completeness and authorize document verification actions.",
  },
  analytics: {
    title: "Analytics & Permitted Reports",
    subtitle:
      "Completion rates, monthly trends, institutional comparisons, and audit-logged exports.",
  },
  intelligence: {
    title: "AI Intelligence Engine",
    subtitle:
      "Explainable duplicate identity detection, suspicious APAAR flags, seat intake comparison, and anomaly review.",
  },
  compliance: {
    title: "Compliance Management",
    subtitle:
      "Track institutional submission gaps, sensitive data access, and consent records.",
  },
  audit: {
    title: "Activity & Audit Logs",
    subtitle:
      "Review full operational history with actor, timestamp, target, and action trail.",
  },
  notifications: {
    title: "Notifications & Circulars",
    subtitle:
      "Broadcast reminders, guidelines, and deadlines to participating campuses.",
  },
  roles: {
    title: "Admin & Role Management",
    subtitle:
      "Manage role hierarchy, assign college nodal admins, and control account status.",
  },
  settings: {
    title: "Settings & Governance Notice",
    subtitle:
      "Manage admin credentials, session security, and integration status controls.",
  },
};

const VALID_SCOPES = new Set(["all", "real", "synthetic_test", "demo"]);

/**
 * Modular 11-section Platform Admin Console matching Dashboard V22 styling.
 */
export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "dashboard";
  const activeTab = Object.prototype.hasOwnProperty.call(TAB_META, rawTab)
    ? rawTab
    : "dashboard";
  const rawScope = searchParams.get("scope") || "all";
  const dataScope = VALID_SCOPES.has(rawScope) ? rawScope : "all";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const setActiveTab = useCallback(
    (nextTab) => {
      const safeTab = Object.prototype.hasOwnProperty.call(TAB_META, nextTab)
        ? nextTab
        : "dashboard";
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", safeTab);
          next.set("scope", dataScope);
          return next;
        },
        { replace: false }
      );
    },
    [setSearchParams, dataScope]
  );

  const setDataScope = useCallback(
    (nextScope) => {
      const safeScope = VALID_SCOPES.has(nextScope) ? nextScope : "all";
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("scope", safeScope);
          next.set("tab", activeTab);
          return next;
        },
        { replace: false }
      );
    },
    [setSearchParams, activeTab]
  );

  const loadData = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const minWait =
      refreshKey === 0
        ? new Promise((resolve) => setTimeout(resolve, 450))
        : Promise.resolve();

    Promise.all([apaarApi.getAdminDashboard(dataScope), minWait])
      .then(([res]) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.message || "Failed to load admin console data");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey, dataScope]);

  const navItems = useMemo(() => {
    const pendingInst = (data?.institutes || []).filter(
      (i) => i.status === "pending" || i.status === "rejected"
    ).length;
    const duplicateStudents = (data?.students || []).filter(
      (s) => s.potentialDuplicate
    ).length;
    const pendingVerif = (data?.verificationItems || []).filter((v) =>
      ["Pending", "Action Required", "Rejected"].includes(v.status)
    ).length;
    const flaggedDocs = (data?.documents || []).filter((d) =>
      ["Pending Review", "Correction Needed"].includes(d.status)
    ).length;

    return [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      {
        id: "institutions",
        label: "Institution Management",
        icon: Building2,
        badge: pendingInst,
      },
      {
        id: "students",
        label: "Student Management",
        icon: GraduationCap,
        badge: duplicateStudents,
      },
      {
        id: "verification",
        label: "APAAR Verification",
        icon: ShieldCheck,
        badge: pendingVerif,
      },
      {
        id: "academics",
        label: "Academic Records",
        icon: FileText,
        badge: flaggedDocs,
      },
      { id: "analytics", label: "Analytics & Reports", icon: BarChart3 },
      { id: "intelligence", label: "AI Intelligence", icon: BrainCircuit },
      { id: "compliance", label: "Compliance", icon: ClipboardCheck },
      { id: "audit", label: "Audit Logs", icon: ScrollText },
      { id: "notifications", label: "Notifications", icon: Megaphone },
      { id: "roles", label: "Admin Management", icon: UserCog },
      { id: "settings", label: "Settings", icon: Settings },
    ];
  }, [data]);

  const meta = TAB_META[activeTab] || TAB_META.dashboard;
  const noticeCount = (data?.announcements || []).length;

  const renderSection = () => {
    if (loading || !data) return <V22LoadingScreen label="Admin Governance" />;

    switch (activeTab) {
      case "dashboard":
        return <AdminOverviewSection data={data} dataScope={dataScope} onNavigate={setActiveTab} />;
      case "institutions":
        return (
          <AdminInstitutionsSection
            institutes={data.institutes}
            dataScope={dataScope}
            onUpdated={loadData}
          />
        );
      case "students":
        return (
          <AdminStudentsSection
            students={data.students}
            institutes={data.institutes}
            onUpdated={loadData}
          />
        );
      case "verification":
        return (
          <AdminVerificationSection
            verificationItems={data.verificationItems}
            institutes={data.institutes}
            dataScope={dataScope}
            onUpdated={loadData}
          />
        );
      case "academics":
        return (
          <AdminAcademicsSection
            students={data.students}
            documents={data.documents}
            dataScope={dataScope}
            onUpdated={loadData}
          />
        );
      case "analytics":
        return (
          <AdminAnalyticsSection
            institutes={data.institutes}
            students={data.students}
            stats={data.stats}
            dataScope={dataScope}
            onExported={loadData}
          />
        );
      case "intelligence":
        return <AdminIntelligenceSection dataScope={dataScope} />;
      case "compliance":
        return (
          <AdminComplianceSection
            institutes={data.institutes}
            students={data.students}
            documents={data.documents}
            auditLogs={data.auditLogs}
            globalAuditLogs={data.globalAuditLogs || []}
            consentEvents={data.consentEvents}
            dataScope={dataScope}
            onUpdated={loadData}
          />
        );
      case "audit":
        return (
          <AdminAuditSection
            auditLogs={data.auditLogs}
            globalAuditLogs={data.globalAuditLogs || []}
            dataScope={dataScope}
          />
        );
      case "notifications":
        return (
          <AdminNotificationsSection
            institutes={data.institutes}
            announcements={data.announcements}
            dataScope={dataScope}
            onUpdated={loadData}
          />
        );
      case "roles":
        return (
          <AdminRolesSection
            users={data.users}
            institutes={data.institutes}
            auditLogs={data.auditLogs}
            onUpdated={loadData}
          />
        );
      case "settings":
        return (
          <AdminSettingsSection
            integrations={data.integrations}
            stats={data.stats}
            dataScope={dataScope}
            onUpdated={loadData}
          />
        );
      default:
        return <AdminOverviewSection data={data} dataScope={dataScope} onNavigate={setActiveTab} />;
    }
  };

  return (
    <AdminShell
      title={meta.title}
      subtitle={meta.subtitle}
      badgeLabel={
        dataScope === "demo"
          ? "Demo Sandbox"
          : dataScope === "real"
            ? "Registered Scope"
            : "Admin Console"
      }
      items={navItems}
      activeId={activeTab}
      onSelect={setActiveTab}
      onResetComplete={loadData}
      noticeCount={noticeCount}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#BFDBFE] bg-white/80 px-4 py-2 text-xs shadow-2xs backdrop-blur-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#0B1D3A]">
          <span className="font-bold">Dataset Scope:</span>
          {data?.stats && (
            <span className="text-[11px] font-medium text-slate-600">
              Registered Monitoring ({data.stats.realInstitutions ?? 0} inst ·{" "}
              {data.stats.realStudents ?? 0} stu:{" "}
              {data.stats.registeredStudents ?? 0} reg +{" "}
              {data.stats.uncertainStudents ?? 0} uncertain) · Synthetic Test (
              {data.stats.syntheticTestInstitutions ?? 0} inst ·{" "}
              {data.stats.syntheticTestStudents ?? 0} stu) · Demo (
              {data.stats.demoInstitutions ?? 0} inst ·{" "}
              {data.stats.demoStudents ?? 0} stu)
            </span>
          )}
        </div>
        <div className="inline-flex flex-wrap rounded-full bg-[#EDF2FA] p-0.5 text-[11px] font-bold">
          {[
            { id: "all", label: "All Records" },
            { id: "real", label: "Registered Monitoring" },
            { id: "synthetic_test", label: "Synthetic Test" },
            { id: "demo", label: "Demo Sandbox" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDataScope(opt.id)}
              className={`rounded-full px-3 py-1 transition ${
                dataScope === opt.id
                  ? "bg-[#0F254A] text-[#93C5FD]"
                  : "text-slate-600 hover:text-[#0F254A]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div key={activeTab} className="animate-tab-enter">
        {renderSection()}
      </div>
    </AdminShell>
  );
}
