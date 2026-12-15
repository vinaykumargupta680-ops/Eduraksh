import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  User,
  GraduationCap,
  Building2,
  Calendar,
  ShieldCheck,
  AlertCircle,
  BookOpen,
  Pencil,
  Save,
  FileEdit,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../components/common/DataTable";
import QRCard from "../components/common/QRCard";
import SectionBar from "../components/common/SectionBar";
import RecordForm from "../components/RecordForm";
import EditRecordModal from "../components/EditRecordModal";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { useDynamic3D } from "../utils/useDynamic3D";
import { deriveGrade, formatDate, formatDateTime, maskApaarId } from "../utils/apaar";

/**
 * College/Admin Student Detail page styled in the prominent Navy & Royal Blue 3D theme.
 */
export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const detailRef = useRef(null);

  useDynamic3D(detailRef);

  const [student, setStudent] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generatingQr, setGeneratingQr] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [academicForm, setAcademicForm] = useState({
    course: "",
    branch: "",
    enrollmentNo: "",
    admissionYear: "",
    university: "",
    requiredCredits: "",
  });
  const [savingAcademic, setSavingAcademic] = useState(false);
  const [reviewingCorrId, setReviewingCorrId] = useState(null);

  const canEditRecords =
    user?.role === "institute" ||
    user?.role === "admin" ||
    user?.role === "aicte";

  const loadStudent = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getStudentById(id)
      .then((data) => {
        if (cancelled) return;
        setStudent(data);
        setAcademicForm({
          course: data.course || "",
          branch: data.branch || "",
          enrollmentNo: data.enrollmentNo || "",
          admissionYear: data.admissionYear ? String(data.admissionYear) : "",
          university: data.university || "",
          requiredCredits:
            data.requiredCredits !== null && data.requiredCredits !== undefined
              ? String(data.requiredCredits)
              : "",
        });
        setToken(data.activeToken || null);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err.response?.data?.message || err.message || "Unable to load student"
        );
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, refreshKey]);

  const handleSaveAcademicProfile = async (e) => {
    e.preventDefault();
    setSavingAcademic(true);
    try {
      await apaarApi.updateStudentProfile(
        id,
        {
          course: academicForm.course,
          branch: academicForm.branch,
          enrollmentNo: academicForm.enrollmentNo,
          admissionYear: academicForm.admissionYear,
          university: academicForm.university,
          requiredCredits: academicForm.requiredCredits,
        },
        user
      );
      toast.success("Institution academic profile updated");
      loadStudent();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not update academic profile"
      );
    } finally {
      setSavingAcademic(false);
    }
  };

  const handleReviewCorrection = async (requestId, decision) => {
    setReviewingCorrId(requestId);
    try {
      await apaarApi.reviewCorrectionRequest(
        id,
        requestId,
        decision,
        decision === "Approved"
          ? "Verified and applied by institution officer"
          : "Declined by institution officer"
      );
      toast.success(`Correction request ${decision.toLowerCase()}`);
      loadStudent();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not review correction request"
      );
    } finally {
      setReviewingCorrId(null);
    }
  };

  const handleGenerateQr = async () => {
    setGeneratingQr(true);
    try {
      const res = await apaarApi.generateVerificationQr(id, user);
      setToken(res.token);
      toast.success("Verification QR generated");
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Failed to generate QR"
      );
    } finally {
      setGeneratingQr(false);
    }
  };

  const recordColumns = [
    {
      header: "Semester",
      key: "semester",
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">
            {row.semester}
            {row.revisionCount > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Revised
              </span>
            )}
          </span>
          {row.subjects?.length > 0 && (
            <p className="mt-0.5 max-w-xs truncate text-[11px] text-slate-500">
              {row.subjects.join(", ")}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "SGPA / Grade",
      key: "sgpa",
      render: (row) => (
        <div>
          <span className="font-extrabold text-[#0F254A]">{row.sgpa}</span>
          {row.marks !== undefined && (
            <span className="ml-2 text-xs text-slate-500">
              ({row.marks}% · {row.grade || deriveGrade(row.marks)})
            </span>
          )}
        </div>
      ),
    },
    { header: "Credits", key: "credits", accessor: "credits" },
    {
      header: "Result",
      key: "result",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.result === "Pass"
              ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200"
          }`}
        >
          {row.result}
        </span>
      ),
    },
    ...(canEditRecords
      ? [
          {
            header: "Action",
            key: "action",
            render: (row) => (
              <button
                type="button"
                onClick={() => setEditingRecord(row)}
                className="inline-flex items-center gap-1 rounded-full bg-[#E2ECFB] px-3 py-1 text-xs font-bold text-[#0F254A] transition hover:bg-[#cde0f9]"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div
      ref={detailRef}
      className="scene-3d relative min-h-screen overflow-x-clip bg-[#EDF2FA] p-3 text-slate-900 sm:p-6"
    >
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          style={{ transform: "translate3d(0, var(--orb-drift-y, 0px), 0)" }}
          className="absolute -top-24 -left-20 h-96 w-96 rounded-full bg-[#93C5FD]/30 blur-3xl"
        />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-[#f5c07a]/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-[#1D4ED8]/15 blur-3xl" />
        <div className="animate-orbit-3d absolute top-16 right-12 hidden h-72 w-72 rounded-full border border-[#1D4ED8]/15 lg:block" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl space-y-4">
        <header className="v22-card animate-bento-in flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-2 text-xs font-extrabold text-[#93C5FD] shadow-xs transition hover:bg-[#1E40AF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </button>
            <div>
              <h1 className="text-base font-extrabold text-[#0B1D3A] sm:text-lg">
                {student ? student.name : "Student Academic Profile"}
              </h1>
              <p className="hidden text-xs font-medium text-slate-600 sm:block">
                {student
                  ? `${student.course || "Not Provided"} · ${student.branch || "Not Provided"}`
                  : "Inspect verified student records and issue APAAR QR"}
              </p>
            </div>
          </div>
        </header>

        {loading && (
          <div className="v22-card rounded-3xl p-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0F254A] border-t-transparent" />
            <p className="mt-3 text-sm font-semibold text-slate-600">
              Loading student dossier...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-3xl border border-rose-200 bg-rose-50/90 p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
            <p className="mt-2 text-sm font-bold text-rose-800">{error}</p>
          </div>
        )}

        {!loading && !error && student && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {/* Hero Profile Summary */}
              <div className="v22-hero animate-bento-in stagger-1 rounded-[26px] p-6 text-white">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="animate-float-3d flex h-14 w-14 items-center justify-center rounded-2xl bg-[#93C5FD] text-[#0B1D3A] shadow">
                      <User className="h-7 w-7" />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold">{student.name}</h2>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#f5c07a]">
                        APAAR ID: {maskApaarId(student.apaarId)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white">
                          Inst:{" "}
                          {student.institutionVerification?.status ||
                            student.apaarVerification?.status ||
                            "Not Submitted"}
                        </span>
                        <span className="rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[#f5c07a]">
                          Official:{" "}
                          {student.officialVerification?.status ||
                            "Not Connected (Simulation Only)"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      student.consentGiven
                        ? "bg-[#93C5FD] text-[#0B1D3A]"
                        : "bg-amber-400 text-slate-950"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {student.consentGiven ? "Consent Enabled" : "Consent Off"}
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 border-t border-white/15 pt-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white/10 px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-200">
                      <GraduationCap className="h-3.5 w-3.5" /> Course &amp; Branch
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      {student.course || "Not Provided"} · {student.branch || "Not Provided"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-200">
                      <Building2 className="h-3.5 w-3.5" /> Institute
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      {student.instituteName || "Institution Not Linked"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-200">
                      <Calendar className="h-3.5 w-3.5" /> Admission / DOB
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      Batch {student.admissionYear || "Not Provided"} · {formatDate(student.dob)}
                    </p>
                  </div>
                </div>
              </div>

              {canEditRecords && (
                <form
                  onSubmit={handleSaveAcademicProfile}
                  className="v22-card animate-bento-in space-y-3 rounded-3xl p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
                        <GraduationCap className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                          Institution-Controlled Academic Fields
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Only linked institution officers or admins may update official course, branch, enrollment, or credit targets.
                        </p>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingAcademic}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-1.5 text-xs font-bold text-[#93C5FD] transition hover:bg-[#1E40AF] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingAcademic ? "Saving..." : "Save Academic Fields"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-slate-500">
                        Course
                      </label>
                      <input
                        type="text"
                        value={academicForm.course}
                        onChange={(e) =>
                          setAcademicForm((p) => ({ ...p, course: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-blue-950/15 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F254A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-slate-500">
                        Branch
                      </label>
                      <input
                        type="text"
                        value={academicForm.branch}
                        onChange={(e) =>
                          setAcademicForm((p) => ({ ...p, branch: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-blue-950/15 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F254A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-slate-500">
                        Enrollment No
                      </label>
                      <input
                        type="text"
                        value={academicForm.enrollmentNo}
                        onChange={(e) =>
                          setAcademicForm((p) => ({
                            ...p,
                            enrollmentNo: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-blue-950/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F254A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-slate-500">
                        University
                      </label>
                      <input
                        type="text"
                        value={academicForm.university}
                        onChange={(e) =>
                          setAcademicForm((p) => ({ ...p, university: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-blue-950/15 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F254A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-slate-500">
                        Admission Year
                      </label>
                      <input
                        type="number"
                        value={academicForm.admissionYear}
                        onChange={(e) =>
                          setAcademicForm((p) => ({
                            ...p,
                            admissionYear: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-blue-950/15 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F254A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-slate-500">
                        Program Credits
                      </label>
                      <input
                        type="number"
                        value={academicForm.requiredCredits}
                        onChange={(e) =>
                          setAcademicForm((p) => ({
                            ...p,
                            requiredCredits: e.target.value,
                          }))
                        }
                        placeholder="e.g. 160"
                        className="mt-1 w-full rounded-xl border border-blue-950/15 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F254A] focus:outline-none"
                      />
                    </div>
                  </div>
                </form>
              )}

              {canEditRecords && (student.correctionRequests || []).length > 0 && (
                <div className="v22-card animate-bento-in space-y-3 rounded-3xl p-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
                      <FileEdit className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                        Student Correction Requests ({student.correctionRequests.length})
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Approve or reject student-submitted requests for profile or academic fields.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {student.correctionRequests.map((reqItem) => (
                      <div
                        key={reqItem.id}
                        className="v22-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#0B1D3A]">
                            {(reqItem.requestedFields || []).join(", ")}:{" "}
                            <span className="font-mono text-[#1D4ED8]">
                              {Object.entries(reqItem.requestedValues || {})
                                .map(([k, v]) => `${k} → ${v}`)
                                .join(" · ")}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            Reason: {reqItem.reason} · Submitted {formatDateTime(reqItem.requestedAt)}
                          </p>
                        </div>

                        {reqItem.status === "Pending" ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={reviewingCorrId === reqItem.id}
                              onClick={() => handleReviewCorrection(reqItem.id, "Approved")}
                              className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-3 py-1.5 text-[11px] font-bold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewingCorrId === reqItem.id}
                              onClick={() => handleReviewCorrection(reqItem.id, "Rejected")}
                              className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              reqItem.status === "Approved"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {reqItem.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <SectionBar
                  icon={BookOpen}
                  title="Academic Records"
                  badge={`${student.records?.length || 0} Semesters`}
                />
                <DataTable
                  variant="emerald"
                  columns={recordColumns}
                  data={student.records || []}
                  emptyTitle="No academic records added yet"
                  emptyMessage="Use the Add Record form below to attach semester grades and credits."
                />
              </div>

              {canEditRecords && (
                <RecordForm
                  key={`${student.id}-${student.records?.length || 0}`}
                  studentId={student.id}
                  existingRecords={student.records || []}
                  gradingConfig={student.gradingConfig}
                  onSuccess={loadStudent}
                />
              )}
            </div>

            <div className="lg:col-span-4">
              <QRCard
                variant="emerald"
                token={token}
                studentName={student.name}
                consentGiven={student.consentGiven}
                qrEligible={student.qrEligible !== false}
                qrEligibilityReason={student.qrEligibilityReason || ""}
                onGenerate={handleGenerateQr}
                generating={generatingQr}
              />
            </div>
          </div>
        )}
      </div>

      {canEditRecords && student && (
        <EditRecordModal
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          studentId={student.id}
          studentName={student.name}
          record={editingRecord}
          existingRecords={student.records || []}
          gradingConfig={student.gradingConfig}
          onSuccess={loadStudent}
        />
      )}
    </div>
  );
}
