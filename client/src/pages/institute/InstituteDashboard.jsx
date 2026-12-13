import { useCallback, useEffect, useMemo, useState } from "react";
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
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import CollegeShell from "../../components/college/CollegeShell";
import CollegeOverviewSection from "../../components/college/CollegeOverviewSection";
import CollegeStudentsSection from "../../components/college/CollegeStudentsSection";
import CollegeVerificationSection from "../../components/college/CollegeVerificationSection";
import CollegeAcademicsSection from "../../components/college/CollegeAcademicsSection";
import CollegeDocumentsSection from "../../components/college/CollegeDocumentsSection";
import CollegeFacultySection from "../../components/college/CollegeFacultySection";
import CollegeRequestsSection from "../../components/college/CollegeRequestsSection";
import CollegeAnalyticsSection from "../../components/college/CollegeAnalyticsSection";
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
    subtitle: "Validate 12-digit format and track Demo / Simulated verification queues.",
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
    subtitle: "Manage College Admin credentials, auto-logout session policy, and demo state.",
  },
};

function CollegeSkeleton() {
  return (
    <div className="animate-fade-slide space-y-4">
      <div className="inline-flex items-center gap-2 rounded-full border border-[#c7e2d3]/80 bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#13352b] shadow-2xs backdrop-blur-md">
        <Sparkles className="h-3.5 w-3.5 animate-spin text-emerald-600" />
        <span>Syncing APAAR Connect – College workspace...</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <div className="v22-hero rounded-[26px] p-6">
            <div className="v22-skeleton-dark h-4 w-44 rounded-full" />
            <div className="v22-skeleton-dark mt-3 h-8 w-64 rounded-xl" />
            <div className="v22-skeleton-dark mt-2 h-4 w-56 rounded-lg" />
            <div className="mt-4 flex gap-2.5">
              <div className="v22-skeleton-dark h-9 w-28 rounded-full" />
              <div className="v22-skeleton-dark h-9 w-36 rounded-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="v22-card rounded-3xl p-5">
                <div className="v22-skeleton h-4 w-24 rounded-full" />
                <div className="v22-skeleton mt-4 h-9 w-20 rounded-xl" />
                <div className="v22-skeleton mt-4 h-3 w-full rounded-full" />
              </div>
            ))}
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
 * APAAR Connect – College (Institute Dashboard) matching the exact 12-module
 * sidebar structure in the prominent translucent V22 forest-emerald bento theme.
 */
export default function InstituteDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);

  const instituteId = user?.instituteId || "inst-1";
  const loadDashboard = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    const minWait =
      refreshKey === 0
        ? new Promise((resolve) => setTimeout(resolve, 420))
        : Promise.resolve();

    Promise.all([apaarApi.getInstituteDashboard(instituteId), minWait])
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
  }, [instituteId, refreshKey]);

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
    if (loading || !data) return <CollegeSkeleton />;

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
            onUpdated={loadDashboard}
          />
        );
      case "academics":
        return (
          <CollegeAcademicsSection
            students={data.students}
            onUpdated={loadDashboard}
          />
        );
      case "documents":
        return (
          <CollegeDocumentsSection
            documents={data.documents}
            onUpdated={loadDashboard}
          />
        );
      case "faculty":
        return (
          <CollegeFacultySection
            instituteId={instituteId}
            departments={data.departments}
            students={data.students}
            onUpdated={loadDashboard}
          />
        );
      case "requests":
        return (
          <CollegeRequestsSection
            instituteId={instituteId}
            students={data.students}
            verificationRequests={data.verificationRequests}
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
