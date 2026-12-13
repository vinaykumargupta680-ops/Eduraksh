import { useEffect, useState } from "react";
import {
  User,
  GraduationCap,
  Award,
  ShieldCheck,
  History,
  Building2,
  Calendar,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "../../components/layout/DashboardLayout";
import StatCard from "../../components/common/StatCard";
import DataTable from "../../components/common/DataTable";
import QRCard from "../../components/common/QRCard";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDate, formatDateTime, maskApaarId } from "../../utils/apaar";

/**
 * Student Portal: profile card, academic records, consent toggle, QR card, and verification history.
 */
export default function StudentDashboard() {
  const { user } = useAuth();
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
    } catch (err) {
      toast.error(err.message || "Failed to generate QR");
    } finally {
      setGeneratingQr(false);
    }
  };

  const totalCredits = (student?.records || []).reduce(
    (sum, r) => sum + Number(r.credits || 0),
    0
  );
  const avgSgpa =
    student?.records?.length > 0
      ? (
          student.records.reduce((sum, r) => sum + Number(r.sgpa || 0), 0) /
          student.records.length
        ).toFixed(2)
      : "—";

  const recordColumns = [
    {
      header: "Semester",
      key: "semester",
      render: (row) => <span className="font-semibold text-slate-900">{row.semester}</span>,
    },
    {
      header: "SGPA",
      key: "sgpa",
      render: (row) => (
        <span className="font-bold text-blue-700">
          {row.sgpa} <span className="text-xs font-normal text-slate-500">({row.marks}%)</span>
        </span>
      ),
    },
    { header: "Credits", key: "credits", accessor: "credits" },
    {
      header: "Result",
      key: "result",
      render: (row) => (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          {row.result}
        </span>
      ),
    },
  ];

  const historyColumns = [
    {
      header: "Verified At",
      key: "verifiedAt",
      render: (row) => (
        <span className="text-xs text-slate-700">{formatDateTime(row.verifiedAt)}</span>
      ),
    },
    {
      header: "Verifier / Channel",
      key: "verifierLabel",
      accessor: "verifierLabel",
    },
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

  return (
    <DashboardLayout
      title="Student APAAR Portal"
      subtitle="Control your academic data consent, inspect transcripts, and share verification QR"
      onResetComplete={loadStudent}
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500">Loading your APAAR profile...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && student && (
        <>
          {/* Stat Cards */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Semesters Recorded"
              value={student.records?.length || 0}
              icon={GraduationCap}
              highlight="blue"
            />
            <StatCard
              title="Average SGPA"
              value={avgSgpa}
              icon={Award}
              highlight="indigo"
            />
            <StatCard
              title="Credits Earned"
              value={totalCredits}
              icon={ShieldCheck}
              highlight="slate"
            />
            <StatCard
              title="Verification Scans"
              value={student.verificationHistory?.length || 0}
              icon={History}
              highlight="blue"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left column */}
            <div className="space-y-6 lg:col-span-8">
              {/* ProfileCard */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white">
                      <User className="h-7 w-7" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{student.name}</h2>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-blue-700">
                        APAAR ID: {maskApaarId(student.apaarId)}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    Batch {student.admissionYear}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                  <div className="flex items-start gap-2">
                    <GraduationCap className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Program</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {student.course} · {student.branch}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Building2 className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Institute</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {student.instituteName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Date of Birth</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {formatDate(student.dob)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* ConsentToggle Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Academic Credential Sharing Consent
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        When enabled, public verifiers scanning your QR can confirm your enrollment &amp; verified status. Toggle OFF anytime to block verification.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={student.consentGiven}
                    disabled={togglingConsent}
                    onClick={handleToggleConsent}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
                      student.consentGiven
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        student.consentGiven ? "bg-white" : "bg-slate-500"
                      }`}
                    />
                    {togglingConsent
                      ? "Updating..."
                      : student.consentGiven
                        ? "Consent: ON"
                        : "Consent: OFF"}
                  </button>
                </div>
              </div>

              {/* Academic Records Table */}
              <div>
                <h3 className="mb-3 text-base font-bold text-slate-900">
                  Verified Academic Transcripts
                </h3>
                <DataTable
                  columns={recordColumns}
                  data={student.records || []}
                  emptyTitle="No transcripts recorded yet"
                  emptyMessage="Your institute will publish semester marksheets here."
                />
              </div>

              {/* Verification History */}
              <div>
                <h3 className="mb-3 text-base font-bold text-slate-900">
                  Verification History
                </h3>
                <DataTable
                  columns={historyColumns}
                  data={student.verificationHistory || []}
                  emptyTitle="No verification attempts yet"
                  emptyMessage="Scans of your QR code or verification link will be logged here."
                />
              </div>
            </div>

            {/* Right column: QR Card */}
            <div className="lg:col-span-4">
              <QRCard
                token={token}
                studentName={student.name}
                consentGiven={student.consentGiven}
                onGenerate={handleGenerateQr}
                generating={generatingQr}
                title="My Verification QR"
              />
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
