import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Building2,
  GraduationCap,
  Clock,
  Lock,
  Loader2,
} from "lucide-react";
import { apaarApi } from "../api/client";
import { formatDateTime, maskApaarId } from "../utils/apaar";

/**
 * Public mobile-first APAAR verification result page (/verify/:token).
 * Intentionally rendered without Navbar or authentication wrapper.
 */
export default function Verify() {
  const { token } = useParams();
  const [result, setResult] = useState({
    token: null,
    status: "loading",
    data: null,
    errorDetail: "",
  });
  const loggedTokenRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const shouldRecord = loggedTokenRef.current !== token;
    loggedTokenRef.current = token;

    apaarApi
      .verifyToken(token, { recordHistory: shouldRecord })
      .then((res) => {
        if (cancelled) return;
        setResult({ token, status: "valid", data: res, errorDetail: "" });
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({
          token,
          status: "invalid",
          data: null,
          errorDetail: err.response?.data?.message || err.message || "",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const state = result.token !== token ? "loading" : result.status;
  const { data, errorDetail } = result;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-8">
      <div className="w-full max-w-md">
        {/* Minimal trust header (no Navbar) */}
        <div className="mb-4 flex flex-col items-center justify-center gap-1.5 text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-700" />
            <span className="text-xs font-bold uppercase tracking-widest text-slate-700">
              VidyaSatya · APAAR Public Verification
            </span>
          </div>
          <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-blue-700">
            Demo / Simulated Verification View
          </span>
        </div>

        {/* LOADING STATE */}
        {state === "loading" && (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-lg">
            <Loader2 className="mx-auto h-14 w-14 animate-spin text-blue-600" />
            <h1 className="mt-5 text-xl font-bold text-slate-900">Verifying...</h1>
            <p className="mt-2 text-sm text-slate-500">
              Validating cryptographic APAAR credential token and student consent
            </p>
          </div>
        )}

        {/* INVALID / EXPIRED STATE */}
        {state === "invalid" && (
          <div className="overflow-hidden rounded-3xl border-2 border-red-500 bg-white shadow-xl">
            <div className="bg-red-600 px-6 py-8 text-center text-white">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/30">
                <XCircle className="h-14 w-14 text-white" strokeWidth={2.2} />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
                Verification Failed: Invalid or expired link
              </h1>
              <p className="mt-2 text-sm text-red-100">
                {errorDetail &&
                errorDetail !== "Verification Failed: Invalid or expired link"
                  ? errorDetail
                  : "This QR code or verification token could not be authenticated."}
              </p>
            </div>

            <div className="space-y-3 p-6 text-center">
              <div className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                Possible reasons: token expired, tampered URL, unapproved institute, or student withdrew data-sharing consent.
              </div>
              <p className="font-mono text-[11px] text-slate-400">Token: {token}</p>
            </div>
          </div>
        )}

        {/* VALID STATE */}
        {state === "valid" && data && (
          <div className="overflow-hidden rounded-3xl border-2 border-emerald-500 bg-white shadow-xl">
            <div className="bg-emerald-600 px-6 py-8 text-center text-white">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/30">
                <CheckCircle2 className="h-14 w-14 text-white" strokeWidth={2.2} />
              </div>
              <span className="mt-4 inline-block rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest">
                Demo / Simulated · Authentic Credential
              </span>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
                Verified Student
              </h1>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Student Name
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">{data.name}</p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 font-mono text-sm font-semibold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                  APAAR ID: {maskApaarId(data.apaarId)}
                </p>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Course &amp; Program
                    </p>
                    <p className="font-semibold text-slate-900">
                      {data.course}
                      {data.branch ? ` · ${data.branch}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Issuing Institute
                    </p>
                    <p className="font-semibold text-slate-900">{data.institute}</p>
                    {data.instituteCode && (
                      <p className="text-xs text-slate-500">Code: {data.instituteCode}</p>
                    )}
                  </div>
                </div>

                {(data.semestersCompleted > 0 || data.cgpa !== "N/A") && (
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-center">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Semesters
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        {data.semestersCompleted}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Avg SGPA
                      </p>
                      <p className="text-base font-bold text-emerald-700">{data.cgpa}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Credits
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        {data.totalCredits}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2.5 px-1 text-xs text-slate-500">
                  <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    Verified at:{" "}
                    <strong className="text-slate-700">
                      {data.verifiedAt ? formatDateTime(data.verifiedAt) : "Just now"}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                <span>Data shared with student&apos;s consent</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
