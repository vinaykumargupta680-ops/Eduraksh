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
  Sparkles,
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
    <div className="animate-fade-slide space-y-4">
      <div className="inline-flex items-center gap-2 rounded-full border border-[#c7e2d3] bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#13352b] shadow-2xs">
        <Sparkles className="h-3.5 w-3.5 animate-spin text-emerald-600" />
        <span>Syncing AICTE Admin governance workspace...</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <div className="rounded-[26px] bg-gradient-to-r from-[#13352b] via-[#173f33] to-[#1d4c3e] p-6 shadow-md">
            <div className="v22-skeleton-dark h-4 w-44 rounded-full" />
            <div className="v22-skeleton-dark mt-3 h-8 w-72 rounded-xl" />
            <div className="v22-skeleton-dark mt-2 h-4 w-60 rounded-lg" />
            <div className="mt-4 flex gap-2.5">
              <div className="v22-skeleton-dark h-9 w-36 rounded-full" />
              <div className="v22-skeleton-dark h-9 w-32 rounded-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs"
              >
                <div className="v22-skeleton h-4 w-24 rounded-full" />
                <div className="v22-skeleton mt-4 h-9 w-20 rounded-xl" />
                <div className="v22-skeleton mt-4 h-3 w-full rounded-full" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs md:col-span-7">
              <div className="v22-skeleton h-4 w-36 rounded-full" />
              <div className="v22-skeleton mt-4 h-6 w-full rounded-full" />
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="v22-skeleton h-16 rounded-2xl" />
                <div className="v22-skeleton h-16 rounded-2xl" />
                <div className="v22-skeleton h-16 rounded-2xl" />
                <div className="v22-skeleton h-16 rounded-2xl" />
              </div>
            </div>
            <div className="space-y-4 md:col-span-5">
              <div className="v22-skeleton h-11 rounded-full" />
              <div className="rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs">
                <div className="v22-skeleton h-8 w-8 rounded-xl" />
                <div className="v22-skeleton mt-3 h-5 w-40 rounded-lg" />
                <div className="v22-skeleton mt-4 h-9 w-full rounded-full" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <div className="v22-skeleton h-32 rounded-3xl" />
          <div className="v22-skeleton h-40 rounded-3xl" />
          <div className="v22-skeleton h-52 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

/**
 * Modular 11-section AICTE / Platform Admin Console for APAAR Connect (VidyaSatya),
 * styled in the cohesive V22 sage-mint and deep forest-emerald bento theme.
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
  const noticeCount = (data?.announcements || []).length;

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
      noticeCount={noticeCount}
    >
      <div key={activeTab} className="animate-tab-enter">
        {renderSection()}
      </div>
    </AdminShell>
  );
}
