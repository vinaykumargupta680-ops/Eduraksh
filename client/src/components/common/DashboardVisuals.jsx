import { useState } from "react";
import { ChevronLeft, ChevronRight, ShieldCheck, CalendarDays } from "lucide-react";

/**
 * Animated SVG radial ring gauge with tabular percentage readout.
 */
export function RadialCompletionRing({
  percent = 0,
  size = 54,
  strokeWidth = 5,
  label = "",
  dark = false,
  accentColor = "#93C5FD",
  trackColor,
}) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (safePct / 100) * circ;
  const track = trackColor || (dark ? "rgba(255,255,255,0.16)" : "#E2EAF7");

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label ? `${label}: ${safePct}%` : `${safePct}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={track}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={accentColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <span
        className={`absolute text-[11px] font-extrabold tabular-nums ${
          dark ? "text-white" : "text-[#0B1D3A]"
        }`}
      >
        {safePct}%
      </span>
    </div>
  );
}

/**
 * Connected 3-node constellation strip with animated dashed circuit trace.
 */
export function NodeConstellationStrip({ nodes = [] }) {
  return (
    <div className="relative mt-4">
      <svg
        aria-hidden="true"
        viewBox="0 0 240 24"
        className="pointer-events-none absolute top-3 left-0 h-6 w-full"
        preserveAspectRatio="none"
      >
        <line
          x1="40"
          y1="12"
          x2="200"
          y2="12"
          stroke="rgba(15, 37, 74, 0.12)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="40"
          y1="12"
          x2="200"
          y2="12"
          stroke="rgba(29, 78, 216, 0.48)"
          strokeWidth="2"
          strokeLinecap="round"
          className="v22-constellation-flow"
        />
      </svg>

      <div className="relative z-10 grid grid-cols-3 gap-2 text-center">
        {nodes.map((node) => (
          <div key={node.key || node.label} className="group flex flex-col items-center">
            <div className="relative">
              {node.pulse && (
                <span className="v22-ring-pulse pointer-events-none absolute -inset-1 rounded-full border border-[#1D4ED8]/45" />
              )}
              <div
                className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-white text-xs font-extrabold shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 ${node.tone}`}
              >
                {node.code}
              </div>
              {node.dotColor && (
                <span
                  className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white ${node.dotColor}`}
                />
              )}
            </div>
            <p className="mt-1.5 max-w-full truncate text-[11px] font-bold text-[#0B1D3A]">
              {node.label}
            </p>
            {node.sublabel && (
              <p className="max-w-full truncate text-[10px] font-semibold text-slate-500">
                {node.sublabel}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Harmonic graduated vertical telemetry spectrum replacing flat uniform bars.
 */
export function TelemetrySpectrumMeter({ percent = 0, totalTicks = 24 }) {
  const safePct = Math.max(0, Math.min(100, Number(percent) || 0));
  const filledTicks = Math.round((safePct / 100) * totalTicks);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  return (
    <div className="mt-3.5">
      <div className="flex h-7 items-end gap-[3px] sm:gap-1">
        {Array.from({ length: totalTicks }).map((_, idx) => {
          const active = idx < filledTicks;
          const isFrontier = active && idx === filledTicks - 1;
          // Subtle harmonic height curve across the spectrum bar ticks
          const waveFactor = 0.62 + 0.38 * Math.sin(((idx + 1) / totalTicks) * Math.PI);
          const heightPct = Math.round((hoveredIdx === idx ? 1 : waveFactor) * 100);

          return (
            <span
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex-1 rounded-full transition-all duration-300 ${
                isFrontier
                  ? "bg-gradient-to-t from-[#1D4ED8] to-[#93C5FD] shadow-[0_0_10px_rgba(37,99,235,0.55)]"
                  : active
                    ? "bg-gradient-to-t from-[#0F254A] to-[#2563EB]"
                    : "bg-[#DCE6F7] hover:bg-[#C3D5F4]"
              }`}
              style={{ height: `${heightPct}%` }}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-400">
        <span>0%</span>
        <span className="font-bold text-[#1D4ED8] tabular-nums">{Math.round(safePct)}% complete</span>
        <span>100%</span>
      </div>
    </div>
  );
}

/**
 * Interactive 7-day calendar strip that surfaces real activity counts for the chosen date.
 */
export function InteractiveWeekStrip({
  calendarWeek,
  activeIso,
  onSelectIso,
  onShiftWeek,
  onResetToday,
  eventDates = [],
  summaryText = "",
}) {
  const eventCountMap = new Map();
  for (const iso of eventDates) {
    if (!iso) continue;
    const key = String(iso).slice(0, 10);
    eventCountMap.set(key, (eventCountMap.get(key) || 0) + 1);
  }
  const selectedEventsCount = eventCountMap.get(activeIso) || 0;
  const isTodaySelected = activeIso === calendarWeek.todayIso;

  return (
    <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5 hover:-translate-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#1D4ED8]" />
          <h3 className="text-sm font-extrabold text-[#0B1D3A]">{calendarWeek.label}</h3>
        </div>
        <div className="flex items-center gap-1.5">
          {!isTodaySelected && onResetToday && (
            <button
              type="button"
              onClick={onResetToday}
              className="rounded-full bg-[#E8F0FC] px-2.5 py-0.5 text-[10px] font-bold text-[#1D4ED8] transition hover:bg-[#1D4ED8] hover:text-white"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => onShiftWeek(-7)}
            aria-label="Previous week"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onShiftWeek(7)}
            aria-label="Next week"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-slate-50"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-0.5 text-center sm:gap-1">
        {calendarWeek.days.map((item) => {
          const active = activeIso === item.isoKey;
          const isToday = item.isoKey === calendarWeek.todayIso;
          const hasEvents = (eventCountMap.get(item.isoKey) || 0) > 0;
          return (
            <button
              key={item.isoKey}
              type="button"
              onClick={() => onSelectIso(item.isoKey)}
              className={`relative flex flex-col items-center rounded-2xl py-1.5 text-[10px] transition-all sm:py-2 sm:text-[11px] ${
                active
                  ? "bg-gradient-to-b from-[#0F254A] to-[#1D4ED8] text-white shadow-md"
                  : isToday
                    ? "bg-[#E8F0FC] text-[#0F254A] ring-1 ring-[#1D4ED8]/25"
                    : "text-slate-600 hover:bg-[#EDF2FA]"
              }`}
            >
              <span className="text-[10px] opacity-75">{item.day}</span>
              <span className="mt-1 font-extrabold tabular-nums">{item.date}</span>
              <span
                className={`mt-1 h-1 w-1 rounded-full ${
                  hasEvents
                    ? active
                      ? "bg-[#f4b975]"
                      : "bg-[#1D4ED8]"
                    : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#F4F7FC] px-3 py-2 text-[10.5px] font-medium text-slate-600">
        <span className="truncate font-semibold text-[#0B1D3A]">
          {isTodaySelected ? "Today" : activeIso}
          {summaryText ? ` · ${summaryText}` : ""}
        </span>
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] ring-1 ring-blue-100">
          {selectedEventsCount > 0 ? `${selectedEventsCount} logged` : "Quiet"}
        </span>
      </div>
    </div>
  );
}

/**
 * Shared security control promo card with concentric SVG shield rings & shimmer CTA.
 */
export function ControlShieldCard({
  badgeText,
  badgeToneClass = "bg-blue-100 text-blue-800",
  title,
  description,
  ctaLabel,
  onAction,
}) {
  return (
    <div className="v22-card relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#E8F0FC] via-white to-[#F4F7FC] p-5 hover:-translate-y-1">
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -right-7 -bottom-7 h-32 w-32 text-[#1D4ED8]/10"
      >
        <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="60" cy="60" r="36" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="60" r="20" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F254A] to-[#1D4ED8] text-[#93C5FD] shadow-sm">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeToneClass}`}>
            {badgeText}
          </span>
        </div>
        <h3 className="mt-3 text-base font-extrabold text-[#0B1D3A]">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">{description}</p>
      </div>

      <button
        type="button"
        onClick={onAction}
        className="v22-cta-navy relative z-10 mt-4 w-full rounded-full py-2.5 text-xs font-bold text-[#DBEAFE]"
      >
        {ctaLabel}
      </button>
    </div>
  );
}
