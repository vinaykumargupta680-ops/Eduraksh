import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import StudentShell from "../../components/student/StudentShell";
import V22LoadingScreen from "../../components/common/V22LoadingScreen";
import DataTable from "../../components/common/DataTable";
import QRCard from "../../components/common/QRCard";
import SectionBar from "../../components/common/SectionBar";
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
    subtitle: "Validate 12-digit APAAR ID format and track verification requests (Official APAAR API not connected)",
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
  const { user, refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOnboarding =
    Boolean(user?.onboardingRequired) || searchParams.get("onboarding") === "1";
  const rawTab = searchParams.get("tab") || "dashboard";
  const urlTab = Object.prototype.hasOwnProperty.call(SECTION_META, rawTab)
    ? rawTab
    : "dashboard";
  const activeTab = isOnboarding ? "profile" : urlTab;
  const setActiveTab = useCallback(
    (nextTab) => {
      const safeTab = Object.prototype.hasOwnProperty.call(SECTION_META, nextTab)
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
  const [student, setStudent] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [togglingConsent, setTogglingConsent] = useState(false);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const studentId = user?.studentId || null;
  const loadStudent = () => {
    setRefreshKey((k) => k + 1);
    refreshUser?.();
  };

  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;
    const minSkeletonWait =
      refreshKey === 0
        ? new Promise((resolve) => setTimeout(resolve, 650))
        : Promise.resolve();

    Promise.all([apaarApi.getStudentById(studentId), minSkeletonWait])
      .then(([data]) => {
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

  useEffect(() => {
    if (!studentId) return undefined;
    let lastSync = Date.now();
    const syncFresh = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastSync < 2000) return;
      lastSync = Date.now();
      apaarApi
        .getStudentById(studentId)
        .then((data) => {
          setStudent(data);
          setToken(data.activeToken || null);
        })
        .catch(() => {});
    };
    window.addEventListener("focus", syncFresh);
    document.addEventListener("visibilitychange", syncFresh);
    return () => {
      window.removeEventListener("focus", syncFresh);
      document.removeEventListener("visibilitychange", syncFresh);
    };
  }, [studentId]);

  const handleToggleConsent = async () => {
    if (!student || togglingConsent) return;
    if (!student.consentGiven && student.qrEligible === false) {
      toast.error(
        student.qrEligibilityReason ||
          "Complete institution linking and identity verification before enabling QR sharing."
      );
      return;
    }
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
    { id: "verification", label: "APAAR Verify", icon: ShieldCheck },
    { id: "academics", label: "Academics", icon: GraduationCap },
    { id: "documents", label: "Document Vault", icon: FolderOpen },
    { id: "qr", label: "My QR Code", icon: QrCode },
    {
      id: "requests",
      label: "Verify Requests",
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
              ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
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
    <StudentShell
      title={meta.title}
      subtitle={meta.subtitle}
      items={sidebarItems}
      activeId={activeTab}
      onSelect={setActiveTab}
      onResetComplete={loadStudent}
      student={student}
      unreadCount={unreadNotifCount}
    >
      {studentId && loading && <V22LoadingScreen label="Student Workspace" />}

      {(!studentId || (!loading && error)) && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {!studentId ? "No student profile is linked to this account." : error}
        </div>
      )}

      {studentId && !loading && !error && student && (
        <div key={activeTab} className="animate-tab-enter">
          {activeTab === "dashboard" && (
            <StudentOverview student={student} onNavigate={setActiveTab} />
          )}

          {activeTab === "profile" && (
            <div className="space-y-4">
              {isOnboarding && (
                <div className="animate-bento-in rounded-3xl border border-[#BFDBFE] bg-[#EFF6FF]/90 px-5 py-4 text-xs text-[#0F254A]">
                  <p className="font-extrabold">
                    Complete Your Student Onboarding
                  </p>
                  <p className="mt-1 text-slate-600">
                    Your Google email is verified for portal sign-in only. Add your Date of Birth, link an approved institution, and submit your 12-digit APAAR ID for institutional review before enabling QR sharing.
                  </p>
                  {searchParams.get("onboarding") === "1" && (
                    <button
                      type="button"
                      onClick={() =>
                        setSearchParams(
                          (prev) => {
                            const next = new URLSearchParams(prev);
                            next.delete("onboarding");
                            return next;
                          },
                          { replace: true }
                        )
                      }
                      className="mt-2 font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Dismiss notice
                    </button>
                  )}
                </div>
              )}
              <StudentProfileSection student={student} onUpdated={loadStudent} />
            </div>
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
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="animate-bento-in stagger-1 lg:col-span-5">
                  <QRCard
                    variant="emerald"
                    token={token}
                    studentName={student.name}
                    consentGiven={student.consentGiven}
                    qrEligible={student.qrEligible !== false}
                    qrEligibilityReason={student.qrEligibilityReason || ""}
                    onGenerate={handleGenerateQr}
                    generating={generatingQr}
                    title="My Verification QR Code"
                  />
                </div>

                <div className="animate-bento-in stagger-2 space-y-4 lg:col-span-7">
                  {/* Consent Toggle */}
                  <div className="v22-card rounded-3xl p-5">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F254A] text-[#93C5FD]">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-extrabold text-[#0B1D3A]">
                            QR Data-Sharing Consent
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {student.qrEligible === false
                              ? student.qrEligibilityReason ||
                                "Locked until your institution link and identity verification are completed."
                              : "The QR stores only a verification token — never raw documents or full sensitive numbers."}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={student.consentGiven}
                        disabled={
                          togglingConsent ||
                          (!student.consentGiven && student.qrEligible === false)
                        }
                        onClick={handleToggleConsent}
                        className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          student.consentGiven
                            ? "bg-[#0F254A] text-[#93C5FD] hover:bg-[#1E40AF]"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                        }`}
                      >
                        {togglingConsent
                          ? "Updating..."
                          : student.qrEligible === false
                            ? "QR Locked"
                            : student.consentGiven
                              ? "Consent: ON"
                              : "Consent: OFF"}
                      </button>
                    </div>
                  </div>

                  {/* Field Disclosure Rules */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-3xl border border-[#C7D8F4]/80 bg-[#E8F0FC]/70 p-5 backdrop-blur-md">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0F254A]">
                        <CheckCircle2 className="h-4 w-4" />
                        Shared on Public Scan
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs text-[#0B1D3A]">
                        <li>• Student Name &amp; Course</li>
                        <li>• Masked APAAR ID (last 4 digits)</li>
                        <li>• Institute Name &amp; Status</li>
                        <li>• Avg SGPA &amp; Earned Credits</li>
                      </ul>
                    </div>

                    <div className="v22-card rounded-3xl p-5">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#0B1D3A]">
                        <EyeOff className="h-4 w-4" />
                        Protected (Never in QR)
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                        <li>• Full 12-digit APAAR ID</li>
                        <li>• Date of Birth &amp; Gender</li>
                        <li>• Mobile Number &amp; Email</li>
                        <li>• Private Vault Documents</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div className="animate-bento-in stagger-3">
                <SectionBar
                  icon={QrCode}
                  title="QR Verification History"
                  badge={`${(student.verificationHistory || []).length} Scans`}
                />
                <DataTable
                  variant="emerald"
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
        </div>
      )}
    </StudentShell>
  );
}
