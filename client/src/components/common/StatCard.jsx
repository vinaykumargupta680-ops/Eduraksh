import { Info } from "lucide-react";

/**
 * Reusable metric summary card used across all four role dashboards.
 */
export default function StatCard({
  title,
  value,
  subtitle,
  tooltip,
  icon: Icon,
  highlight = "blue",
}) {
  const iconColors = {
    blue: "bg-gradient-to-br from-blue-50 to-blue-100/70 text-blue-700 border-blue-200/80",
    indigo: "bg-gradient-to-br from-indigo-50 to-indigo-100/70 text-indigo-700 border-indigo-200/80",
    slate: "bg-gradient-to-br from-slate-100 to-slate-200/70 text-slate-700 border-slate-200",
    amber: "bg-gradient-to-br from-amber-50 to-orange-100/70 text-amber-700 border-amber-200/80",
  };
  const topStrips = {
    blue: "from-[#0F254A] via-[#2563EB] to-[#93C5FD]",
    indigo: "from-[#1E1B4B] via-[#4F46E5] to-[#A5B4FC]",
    slate: "from-[#334155] via-[#64748B] to-[#CBD5E1]",
    amber: "from-[#B45309] via-[#F59E0B] to-[#FDE68A]",
  };

  return (
    <div
      data-3d-card="true"
      data-tilt-deg="5"
      data-tilt-z="12"
      className="v22-card group relative overflow-visible rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r opacity-85 transition-opacity duration-300 group-hover:opacity-100 ${
          topStrips[highlight] || topStrips.blue
        }`}
      />
      <div className="flex items-start justify-between gap-4 pt-0.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {title}
            </p>
            {tooltip && (
              <span className="group/tip relative inline-flex shrink-0">
                <button
                  type="button"
                  title={tooltip}
                  aria-label={tooltip}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#0F254A] focus:text-[#0F254A] focus:outline-none"
                >
                  <Info className="h-3 w-3" />
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-56 -translate-x-1/2 rounded-xl border border-slate-700/60 bg-[#0B1D3A] px-2.5 py-2 text-[10.5px] font-medium leading-snug text-slate-100 shadow-lg group-hover/tip:block group-focus-within/tip:block"
                >
                  {tooltip}
                </span>
              </span>
            )}
          </div>
          <p className="mt-2 text-2xl font-black tracking-tight text-[#0B1D3A] tabular-nums sm:text-[28px]">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 text-[11px] font-medium leading-snug text-slate-500">
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-2xs transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 ${
              iconColors[highlight] || iconColors.blue
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
