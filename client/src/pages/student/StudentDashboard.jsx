import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  User,
  ShieldCheck,
  GraduationCap,
  FolderOpen,
  QrCode,
  ClipboardCheck,
  Bell,
  Settings,
  Lock,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "../../components/layout/DashboardLayout";
import DataTable from "../../components/common/DataTable";
import QRCard from "../../components/common/QRCard";
import StudentOverview from "../../components/student/StudentOverview";
import StudentProfileSection from "../../components/student/StudentProfileSection";
import StudentVerificationSection from "../../components/student/StudentVerificationSection";
import StudentAcademicSection from "../../components/student/StudentAcademicSection";
import StudentDocumentVault from "../../components/student/StudentDocumentVault";
import StudentRequestsSection from "../../components/student/StudentRequestsSection";
import StudentNotificationsSection from "../../components/student/StudentNotificationsSection";
import StudentSecuritySection from "../../components/student/StudentSecuritySection";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

const SECTION_META = {
  dashboard: {
    title: "Student Dashboard",
    subtitle: "Your academic identity. Your records. Your control.",
  },
  profile: {
    title: "My Profile",
    subtitle: "View and update personal, academic, and APAAR identity fields",
  },
  verification: {
    title: "APAAR ID Verification",
    subtitle: "Validate 12-digit APAAR ID format and track simulated verification requests",
  },
  academics: {
    title: "Academic Records",
    subtitle: "Class 10/12 schooling, semester marksheets, SGPA/CGPA, backlogs, and certificates",
  },
  documents: {
    title: "Document Vault",
    subtitle: "Upload, preview, download, and manage PDF/JPG/PNG supporting documents",
  },
  qr: {
    title: "My QR Code",
    subtitle: "Share limited verified information with consent-first privacy protection",
  },
  requests: {
    title: "Verification Requests & Consent",
    subtitle: "Review institution or verifier data requests and record your consent",
  },
  notifications: {
    title: "Notifications",
    subtitle: "APAAR verification updates, document reviews, and college alerts",
  },
  settings: {
    title: "Security & Privacy Settings",
    subtitle: "Password management, optional 2FA, access logs, and data-sharing controls",
  },
};

/**
 * APAAR Connect Student Portal featuring all 9 sidebar modules:
 * Dashboard, My Profile, APAAR Verification, Academic Records, Document Vault,
 * My QR Code, Verification Requests, Notifications, and Settings.
 */
export default function StudentDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [student, setStudent] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [togglingConsent, setTogglingConsent] = useState(false);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const studentId = user?.studentId || "stu-1";
  const loadStudent = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getStudentById(studentId)
      .then((data) => {
        if (cancelled) return;
        setStudent(data);
        setToken(data.activeToken || null);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || "Unable to load student portal");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, refreshKey]);

  const handleToggleConsent = async () => {
    if (!student || togglingConsent) return;
    setTogglingConsent(true);
    const nextValue = !student.consentGiven;
    try {
      const updated = await apaarApi.toggleConsent(student.id, nextValue, user);
      setStudent((prev) => ({
        ...prev,
        consentGiven: updated.consentGiven,
        status: updated.status,
      }));
      toast.success(
        updated.consentGiven
          ? "Verification consent enabled — QR links are active"
          : "Verification consent turned OFF — QR verification is now blocked"
      );
      loadStudent();
    } catch (err) {
      toast.error(err.message || "Could not update consent");
    } finally {
      setTogglingConsent(false);
    }
  };

  const handleGenerateQr = async () => {
    if (!student) return;
    setGeneratingQr(true);
    try {
      const res = await apaarApi.generateVerificationQr(student.id, user);
      setToken(res.token);
      toast.success("New verification QR generated");
      loadStudent();
    } catch (err) {
      toast.error(err.message || "Failed to generate QR");
    } finally {
      setGeneratingQr(false);
    }
  };

  const pendingRequestCount = (student?.verificationRequests || []).filter(
    (r) => r.status === "Pending"
  ).length;
  const unreadNotifCount = (student?.notifications || []).filter((n) => !n.read).length;

  const sidebarItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "profile", label: "My Profile", icon: User },
    { id: "verification", label: "APAAR Verification", icon: ShieldCheck },
    { id: "academics", label: "Academic Records", icon: GraduationCap },
    { id: "documents", label: "Document Vault", icon: FolderOpen },
    { id: "qr", label: "My QR Code", icon: QrCode },
    {
      id: "requests",
      label: "Verification Requests",
      icon: ClipboardCheck,
      badge: pendingRequestCount,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: Bell,
      badge: unreadNotifCount,
    },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const historyColumns = [
    {
      header: "Verified At",
      key: "verifiedAt",
      render: (row) => (
        <span className="text-xs text-slate-700">{formatDateTime(row.verifiedAt)}</span>
      ),
    },
    { header: "Verifier / Channel", key: "verifierLabel", accessor: "verifierLabel" },
    {
      header: "Token",
      key: "token",
      render: (row) => <span className="font-mono text-xs text-slate-500">{row.token}</span>,
    },
    {
      header: "Outcome",
      key: "outcome",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.outcome === "Verified"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200"
          }`}
        >
          {row.outcome}
        </span>
      ),
    },
  ];

  const meta = SECTION_META[activeTab] || SECTION_META.dashboard;

  return (
    <DashboardLayout
      title={meta.title}
      subtitle={meta.subtitle}
      onResetComplete={loadStudent}
      sidebarItems={sidebarItems}
      activeSidebarId={activeTab}
      onSidebarSelect={setActiveTab}
      sidebarNote={{
        title: "APAAR Connect (Demo)",
        body: "Demo / Simulated student portal. Fictional data only — consent & masked fields protect your identity.",
      }}
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500">Loading your APAAR Connect portal...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && student && (
        <>
          {activeTab === "dashboard" && (
            <StudentOverview student={student} onNavigate={setActiveTab} />
          )}

          {activeTab === "profile" && (
            <StudentProfileSection student={student} onUpdated={loadStudent} />
          )}

          {activeTab === "verification" && (
            <StudentVerificationSection student={student} onUpdated={loadStudent} />
          )}

          {activeTab === "academics" && (
            <StudentAcademicSection student={student} />
          )}

          {activeTab === "documents" && (
            <StudentDocumentVault student={student} onUpdated={loadStudent} />
          )}

          {activeTab === "qr" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <QRCard
                    token={token}
                    studentName={student.name}
                    consentGiven={student.consentGiven}
                    onGenerate={handleGenerateQr}
                    generating={generatingQr}
                    title="My Verification QR Code"
                  />
                </div>

                <div className="space-y-4 lg:col-span-7">
                  {/* Consent Toggle */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            QR Data-Sharing Consent
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            The QR stores only a verification token — never raw documents or full sensitive numbers.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={student.consentGiven}
                        disabled={togglingConsent}
                        onClick={handleToggleConsent}
                        className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
                          student.consentGiven
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                        }`}
                      >
                        {togglingConsent
                          ? "Updating..."
                          : student.consentGiven
                            ? "Consent: ON"
                            : "Consent: OFF"}
                      </button>
                    </div>
                  </div>

                  {/* Field Disclosure Rules */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        Shared on Public Scan
                      </p>
                      <ul className="mt-2.5 space-y-1 text-xs text-emerald-900">
                        <li>• Student Name &amp; Course</li>
                        <li>• Masked APAAR ID (last 4 digits)</li>
                        <li>• Institute Name &amp; Status</li>
                        <li>• Avg SGPA &amp; Earned Credits</li>
                      </ul>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                        <EyeOff className="h-4 w-4" />
                        Protected (Never in QR)
                      </p>
                      <ul className="mt-2.5 space-y-1 text-xs text-slate-600">
                        <li>• Full 12-digit APAAR ID</li>
                        <li>• Date of Birth &amp; Gender</li>
                        <li>• Mobile Number &amp; Email</li>
                        <li>• Private Vault Documents</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-base font-bold text-slate-900">
                  QR Verification History
                </h3>
                <DataTable
                  columns={historyColumns}
                  data={student.verificationHistory || []}
                  emptyTitle="No QR scans logged yet"
                  emptyMessage="Scans of your verification link will appear here."
                />
              </div>
            </div>
          )}

          {activeTab === "requests" && (
            <StudentRequestsSection student={student} onUpdated={loadStudent} />
          )}

          {activeTab === "notifications" && (
            <StudentNotificationsSection student={student} onUpdated={loadStudent} />
          )}

          {activeTab === "settings" && (
            <StudentSecuritySection
              student={student}
              onToggleConsent={handleToggleConsent}
              togglingConsent={togglingConsent}
              onUpdated={loadStudent}
            />
          )}
        </>
      )}
    </DashboardLayout>
  );
}
