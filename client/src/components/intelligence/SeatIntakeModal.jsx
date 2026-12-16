import { useState } from "react";
import { Building2 } from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "../common/EmeraldModal";
import { apaarApi } from "../../api/client";

export default function SeatIntakeModal({
  isOpen,
  onClose,
  onSaved,
  isAdmin = false,
  institutes = [],
  defaultInstituteId = "",
}) {
  const [instituteId, setInstituteId] = useState(defaultInstituteId || institutes[0]?.id || "");
  const [academicYear, setAcademicYear] = useState(2026);
  const [course, setCourse] = useState("B.Tech");
  const [branch, setBranch] = useState("");
  const [approvedSeats, setApprovedSeats] = useState("60");
  const [source, setSource] = useState(
    isAdmin ? "AICTE / Regulatory Sanction Letter" : "Institution Self-Reported"
  );
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetInst = isAdmin ? instituteId : defaultInstituteId;
    if (!targetInst) {
      toast.error("Please select an institution.");
      return;
    }
    const seats = Number(approvedSeats);
    if (!Number.isInteger(seats) || seats < 1) {
      toast.error("Approved seats must be a positive whole number.");
      return;
    }

    setSaving(true);
    try {
      await apaarApi.saveSeatIntakeConfig({
        instituteId: targetInst,
        academicYear: Number(academicYear),
        course: course.trim(),
        branch: branch.trim(),
        approvedSeats: seats,
        source: source.trim(),
        effectiveFrom: effectiveFrom.trim(),
        effectiveTo: effectiveTo.trim(),
        notes: notes.trim(),
      });
      toast.success(
        isAdmin
          ? "Seat intake configuration saved & verified."
          : "Seat intake declared (marked Unverified pending Admin review)."
      );
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err?.message || "Could not save seat intake configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <EmeraldModal
      isOpen={isOpen}
      onClose={onClose}
      title="Configure Approved Seat Intake"
      subtitle={
        isAdmin
          ? "Set sanctioned seat limits per institution, year, and course"
          : "Declare campus seat intake (marked Unverified until Platform Admin review)"
      }
      icon={Building2}
      disabled={saving}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        {isAdmin && institutes.length > 0 && (
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Institution
            </label>
            <select
              value={instituteId}
              onChange={(e) => setInstituteId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            >
              {institutes.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name} ({inst.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Academic Year *
            </label>
            <input
              type="number"
              required
              min={1950}
              max={2100}
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Approved Seats *
            </label>
            <input
              type="number"
              required
              min={1}
              max={100000}
              value={approvedSeats}
              onChange={(e) => setApprovedSeats(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Course *
            </label>
            <input
              type="text"
              required
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="e.g. B.Tech"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Branch (Optional)
            </label>
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="Leave blank for all branches"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
            Source Reference *
          </label>
          <input
            type="text"
            required
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Effective From
            </label>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
              Effective To
            </label>
            <input
              type="date"
              value={effectiveTo}
              onChange={(e) => setEffectiveTo(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Sanction order number or remarks..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0F254A] px-4 py-2 font-bold text-[#93C5FD] transition hover:bg-[#1D4ED8] hover:text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Intake Cap"}
          </button>
        </div>
      </form>
    </EmeraldModal>
  );
}
