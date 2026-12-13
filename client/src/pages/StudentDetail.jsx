import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  User,
  GraduationCap,
  Building2,
  Calendar,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import DashboardLayout from "../components/layout/DashboardLayout";
import DataTable from "../components/common/DataTable";
import QRCard from "../components/common/QRCard";
import RecordForm from "../components/RecordForm";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { formatDate, maskApaarId } from "../utils/apaar";

/**
 * Institute/Admin Student Detail page showing student profile, semester records,
 * Add Record form, and Generate Verification QR flow.
 */
export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [student, setStudent] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generatingQr, setGeneratingQr] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadStudent = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getStudentById(id)
      .then((data) => {
        if (cancelled) return;
        setStudent(data);
        setToken(data.activeToken || null);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || "Unable to load student");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, refreshKey]);

  const handleGenerateQr = async () => {
    setGeneratingQr(true);
    try {
      const res = await apaarApi.generateVerificationQr(id, user);
      setToken(res.token);
      toast.success("Verification QR generated");
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Failed to generate QR");
    } finally {
      setGeneratingQr(false);
    }
  };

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
        <div>
          <span className="font-bold text-blue-700">{row.sgpa}</span>
          {row.marks !== undefined && (
            <span className="ml-2 text-xs text-slate-500">({row.marks}%)</span>
          )}
        </div>
      ),
    },
    {
      header: "Credits",
      key: "credits",
      accessor: "credits",
    },
    {
      header: "Result",
      key: "result",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.result === "Pass"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200"
          }`}
        >
          {row.result}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout
      title={student ? student.name : "Student Academic Profile"}
      subtitle={
        student
          ? `${student.course} · ${student.branch}`
          : "Inspect verified student records and issue APAAR QR"
      }
      onResetComplete={loadStudent}
      actions={
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      }
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500">Loading student dossier...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
          <p className="mt-2 text-sm font-semibold text-red-800">{error}</p>
        </div>
      )}

      {!loading && !error && student && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Student Info Card + Records Table + Add Record Form */}
          <div className="space-y-6 lg:col-span-8">
            {/* Student Info Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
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

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    student.consentGiven
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {student.consentGiven ? "Consent Enabled" : "Consent Off"}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Course &amp; Branch</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {student.course} · {student.branch}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Building2 className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Institute</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {student.instituteName}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Admission / DOB</p>
                    <p className="text-sm font-semibold text-slate-900">
                      Batch {student.admissionYear} · {formatDate(student.dob)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Academic Records Table */}
            <div>
              <h3 className="mb-3 text-base font-bold text-slate-900">
                Academic Records ({student.records?.length || 0})
              </h3>
              <DataTable
                columns={recordColumns}
                data={student.records || []}
                emptyTitle="No academic records added yet"
                emptyMessage="Use the Add Record form below to attach semester grades and credits."
              />
            </div>

            {/* Add Record Form */}
            <RecordForm studentId={student.id} onSuccess={loadStudent} />
          </div>

          {/* Right column: Verification QR Flow */}
          <div className="lg:col-span-4">
            <QRCard
              token={token}
              studentName={student.name}
              consentGiven={student.consentGiven}
              onGenerate={handleGenerateQr}
              generating={generatingQr}
            />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
