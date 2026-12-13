import { useCallback, useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import AdminShell from "../../components/admin/AdminShell";
import AdminOverviewSection from "../../components/admin/AdminOverviewSection";
import AdminInstitutionsSection from "../../components/admin/AdminInstitutionsSection";
import AdminStudentsSection from "../../components/admin/AdminStudentsSection";
import AdminVerificationSection from "../../components/admin/AdminVerificationSection";
import AdminAcademicsSection from "../../components/admin/AdminAcademicsSection";
import AdminAnalyticsSection from "../../components/admin/AdminAnalyticsSection";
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
      "Manage admin credentials, session security, and fictional prototype controls.",
  },
};

function AdminSkeleton() {
  return (
    <div className="space-y-4">
      <div className="v22-skeleton h-32 w-full rounded-3xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="v22-skeleton h-28 rounded-3xl" />
        <div className="v22-skeleton h-28 rounded-3xl" />
        <div className="v22-skeleton h-28 rounded-3xl" />
        <div className="v22-skeleton h-28 rounded-3xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="v22-skeleton h-64 rounded-3xl lg:col-span-7" />
        <div className="v22-skeleton h-64 rounded-3xl lg:col-span-5" />
      </div>
    </div>
  );
}

/**
 * Modular 11-section AICTE / Platform Admin Console for APAAR Connect (VidyaSatya).
 */
export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const minWait =
      refreshKey === 0
        ? new Promise((resolve) => setTimeout(resolve, 450))
        : Promise.resolve();

    Promise.all([apaarApi.getAdminDashboard(), minWait])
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
  }, [refreshKey]);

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
      { id: "compliance", label: "Compliance", icon: ClipboardCheck },
      { id: "audit", label: "Audit Logs", icon: ScrollText },
      { id: "notifications", label: "Notifications", icon: Megaphone },
      { id: "roles", label: "Admin Management", icon: UserCog },
      { id: "settings", label: "Settings", icon: Settings },
    ];
  }, [data]);

  const meta = TAB_META[activeTab] || TAB_META.dashboard;

  const renderSection = () => {
    if (loading || !data) return <AdminSkeleton />;

    switch (activeTab) {
      case "dashboard":
        return <AdminOverviewSection data={data} onNavigate={setActiveTab} />;
      case "institutions":
        return (
          <AdminInstitutionsSection
            institutes={data.institutes}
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
            onUpdated={loadData}
          />
        );
      case "academics":
        return (
          <AdminAcademicsSection
            students={data.students}
            documents={data.documents}
            onUpdated={loadData}
          />
        );
      case "analytics":
        return (
          <AdminAnalyticsSection
            institutes={data.institutes}
            students={data.students}
            stats={data.stats}
            onExported={loadData}
          />
        );
      case "compliance":
        return (
          <AdminComplianceSection
            institutes={data.institutes}
            students={data.students}
            documents={data.documents}
            auditLogs={data.auditLogs}
            consentEvents={data.consentEvents}
            onUpdated={loadData}
          />
        );
      case "audit":
        return <AdminAuditSection auditLogs={data.auditLogs} />;
      case "notifications":
        return (
          <AdminNotificationsSection
            institutes={data.institutes}
            announcements={data.announcements}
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
        return <AdminSettingsSection onUpdated={loadData} />;
      default:
        return <AdminOverviewSection data={data} onNavigate={setActiveTab} />;
    }
  };

  return (
    <AdminShell
      title={meta.title}
      subtitle={meta.subtitle}
      items={navItems}
      activeId={activeTab}
      onSelect={setActiveTab}
      onResetComplete={loadData}
    >
      <div key={activeTab} className="animate-tab-enter">
        {renderSection()}
      </div>
    </AdminShell>
  );
}
