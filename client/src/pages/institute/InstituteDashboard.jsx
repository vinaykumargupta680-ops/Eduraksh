import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  BookOpen,
  FileCheck2,
  Network,
  ClipboardCheck,
  TrendingUp,
  Bell,
  Building2,
  History,
  Settings,
  BrainCircuit,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import CollegeShell from "../../components/college/CollegeShell";
import V22LoadingScreen from "../../components/common/V22LoadingScreen";
import CollegeOverviewSection from "../../components/college/CollegeOverviewSection";
import CollegeStudentsSection from "../../components/college/CollegeStudentsSection";
import CollegeVerificationSection from "../../components/college/CollegeVerificationSection";
import CollegeAcademicsSection from "../../components/college/CollegeAcademicsSection";
import CollegeDocumentsSection from "../../components/college/CollegeDocumentsSection";
import CollegeFacultySection from "../../components/college/CollegeFacultySection";
import CollegeRequestsSection from "../../components/college/CollegeRequestsSection";
import CollegeAnalyticsSection from "../../components/college/CollegeAnalyticsSection";
import CollegeIntelligenceSection from "../../components/college/CollegeIntelligenceSection";
import CollegeNotificationsSection from "../../components/college/CollegeNotificationsSection";
import CollegeProfileSection from "../../components/college/CollegeProfileSection";
import CollegeSettingsSection from "../../components/college/CollegeSettingsSection";
import AdminAuditSection from "../../components/admin/AdminAuditSection";
import StudentForm from "../../components/StudentForm";
import BulkUploadModal from "../../components/BulkUploadModal";

const TAB_META = {
  dashboard: {
    title: "College Dashboard",
    subtitle: "Campus oversight for enrollments, APAAR checks, marksheets, and consent.",
  },
  students: {
    title: "Student Management",
    subtitle: "Enroll campus students, run CSV imports, inspect profiles, and issue QR passes.",
  },
  verification: {
    title: "APAAR Verification",
    subtitle: "Validate 12-digit APAAR format and track campus verification queues (Official APAAR API not connected).",
  },
  academics: {
    title: "Academic Records",
    subtitle: "Publish semester marksheets, SGPA records, and credit summaries.",
  },
  documents: {
    title: "Document Verification",
    subtitle: "Inspect uploaded student documents and lock verified files.",
  },
  faculty: {
    title: "Faculty & Departments",
    subtitle: "Manage campus departments, HODs, coordinators, and degree programs.",
  },
  requests: {
    title: "Verification Requests",
    subtitle: "Initiate student consent requests and review recruiter credential queries.",
  },
  analytics: {
    title: "Reports & Analytics",
    subtitle: "Track APAAR completion metrics and export masked campus summaries.",
  },
  intelligence: {
    title: "Risk & Anomaly Reports",
    subtitle:
      "Campus-scoped duplicate identity alerts, seat intake capacity checks, and statistical admission anomalies.",
  },
  notifications: {
    title: "Notifications",
    subtitle: "Read central Admin notices and broadcast circulars to campus students.",
  },
  profile: {
    title: "College Profile",
    subtitle: "Maintain institution identity, AISHE metadata, and nodal officer contacts.",
  },
  audit: {
    title: "Audit Logs",
    subtitle: "Chronological campus activity log covering enrollments, edits, and QR passes.",
  },
  settings: {
    title: "Settings",
    subtitle: "Manage College Admin credentials and auto-logout session policy.",
  },
};

/**
 * APAAR Connect – College (Institute Dashboard) matching the exact 12-module
 * sidebar structure and Dashboard V22 visual style.
 */
export default function InstituteDashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "dashboard";
  const activeTab = Object.prototype.hasOwnProperty.call(TAB_META, rawTab)
    ? rawTab
    : "dashboard";
  const setActiveTab = useCallback(
    (nextTab) => {
      const safeTab = Object.prototype.hasOwnProperty.call(TAB_META, nextTab)
        ? nextTab
        : "dashboard";
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", safeTab);
          return next;
        },
        { replace: false }
      );
    },
    [setSearchParams]
  );
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);

  const isAdminViewer = user?.role === "admin" || user?.role === "aicte";
  const instituteId = isAdminViewer
    ? user?.instituteId || "default"
    : user?.instituteId || null;
  const loadDashboard = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    if (!isAdminViewer && !instituteId) return undefined;
    let cancelled = false;
    const minWait =
      refreshKey === 0
        ? new Promise((resolve) => setTimeout(resolve, 420))
        : Promise.resolve();

    Promise.all([
      apaarApi.getInstituteDashboard(instituteId === "default" ? undefined : instituteId),
      minWait,
    ])
      .then(([res]) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.message || "Failed to load college dashboard");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdminViewer, instituteId, refreshKey]);

  useEffect(() => {
    if (!isAdminViewer && !instituteId) return undefined;
    let lastSync = Date.now();
    const syncFresh = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastSync < 2000) return;
      lastSync = Date.now();
      apaarApi
        .getInstituteDashboard(instituteId === "default" ? undefined : instituteId)
        .then((res) => {
          setData(res);
        })
        .catch(() => {});
    };
    window.addEventListener("focus", syncFresh);
    document.addEventListener("visibilitychange", syncFresh);
    return () => {
      window.removeEventListener("focus", syncFresh);
      document.removeEventListener("visibilitychange", syncFresh);
    };
  }, [isAdminViewer, instituteId]);

  const navItems = useMemo(() => {
    const s = data?.stats || {};
    return [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "students", label: "Student Management", icon: Users },
      {
        id: "verification",
        label: "APAAR Verification",
        icon: ShieldCheck,
        badge: s.pendingVerifications || 0,
      },
      { id: "academics", label: "Academic Records", icon: BookOpen },
      {
        id: "documents",
        label: "Document Verification",
        icon: FileCheck2,
        badge: s.docsPending || 0,
      },
      { id: "faculty", label: "Faculty & Departments", icon: Network },
      {
        id: "requests",
        label: "Verification Requests",
        icon: ClipboardCheck,
        badge: s.pendingRequests || 0,
      },
      { id: "analytics", label: "Reports & Analytics", icon: TrendingUp },
      { id: "intelligence", label: "Risk & Anomaly Reports", icon: BrainCircuit },
      {
        id: "notifications",
        label: "Notifications",
        icon: Bell,
        badge: (data?.announcements || []).length,
      },
      { id: "profile", label: "College Profile", icon: Building2 },
      { id: "audit", label: "Audit Logs", icon: History },
      { id: "settings", label: "Settings", icon: Settings },
    ];
  }, [data]);

  const meta = TAB_META[activeTab] || TAB_META.dashboard;

  const renderSection = () => {
    if (!instituteId) {
      return (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          No institution profile is linked to this account.
        </div>
      );
    }
    if (loading || !data) return <V22LoadingScreen label="College Workspace" />;

    switch (activeTab) {
      case "dashboard":
        return (
          <CollegeOverviewSection
            data={data}
            onNavigate={setActiveTab}
            onOpenAddStudent={() => setShowAddModal(true)}
            onOpenBulkUpload={() => setShowBulkModal(true)}
          />
        );
      case "students":
        return <CollegeStudentsSection data={data} onUpdated={loadDashboard} />;
      case "verification":
        return (
          <CollegeVerificationSection
            verificationItems={data.verificationItems}
            isDemo={Boolean(data.institute?.isDemo)}
            onUpdated={loadDashboard}
          />
        );
      case "academics":
        return (
          <CollegeAcademicsSection
            students={data.students}
            institute={data.institute}
            onUpdated={loadDashboard}
          />
        );
      case "documents":
        return (
          <CollegeDocumentsSection
            documents={data.documents}
            isDemo={Boolean(data.institute?.isDemo)}
            onUpdated={loadDashboard}
          />
        );
      case "faculty":
        return (
          <CollegeFacultySection
            instituteId={data.institute?.id || instituteId}
            departments={data.departments}
            students={data.students}
            onUpdated={loadDashboard}
          />
        );
      case "requests":
        return (
          <CollegeRequestsSection
            instituteId={data.institute?.id || instituteId}
            students={data.students}
            verificationRequests={data.verificationRequests}
            correctionRequests={data.correctionRequests || []}
            onUpdated={loadDashboard}
          />
        );
      case "analytics":
        return (
          <CollegeAnalyticsSection
            institute={data.institute}
            students={data.students}
            stats={data.stats}
            onExported={loadDashboard}
          />
        );
      case "intelligence":
        return (
          <CollegeIntelligenceSection
            instituteId={data.institute?.id || instituteId}
          />
        );
      case "notifications":
        return (
          <CollegeNotificationsSection
            institute={data.institute}
            announcements={data.announcements}
            studentsCount={data.students?.length || 0}
            onUpdated={loadDashboard}
          />
        );
      case "profile":
        return (
          <CollegeProfileSection
            institute={data.institute}
            stats={data.stats}
            onUpdated={loadDashboard}
          />
        );
      case "audit":
        return (
          <AdminAuditSection
            auditLogs={data.auditLogs}
            title="Campus Activity & Audit Trail"
            subtitle="Chronological history of campus student enrollments, verification actions, and QR issuances."
          />
        );
      case "settings":
        return (
          <CollegeSettingsSection
            institute={data.institute}
            onUpdated={loadDashboard}
          />
        );
      default:
        return (
          <CollegeOverviewSection
            data={data}
            onNavigate={setActiveTab}
            onOpenAddStudent={() => setShowAddModal(true)}
            onOpenBulkUpload={() => setShowBulkModal(true)}
          />
        );
    }
  };

  return (
    <CollegeShell
      title={data?.institute?.name || meta.title}
      subtitle={meta.subtitle}
      items={navItems}
      activeId={activeTab}
      onSelect={setActiveTab}
      onResetComplete={loadDashboard}
      institute={data?.institute}
      noticeCount={(data?.announcements || []).length}
    >
      <div key={activeTab} className="animate-tab-enter">
        {renderSection()}
      </div>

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
    </CollegeShell>
  );
}
