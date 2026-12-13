/**
 * Consistent V22 frosted-emerald sub-heading bar placed above tables, lists, and inner panels.
 */
export default function SectionBar({
  icon: Icon,
  title,
  subtitle,
  badge,
  action,
  className = "",
}) {
  return (
    <div
      className={`v22-card mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-4 py-3 ${className}`}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4] shadow-2xs">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div>
          <h3 className="text-sm font-extrabold text-[#0d261f] sm:text-base">
            {title}
          </h3>
          {subtitle && (
            <p className="text-[11px] font-medium text-slate-600">{subtitle}</p>
          )}
        </div>
      </div>

      {(badge !== undefined || action) && (
        <div className="flex items-center gap-2">
          {badge !== undefined && (
            <span className="rounded-full bg-[#e1f2e9] px-3 py-1 text-xs font-extrabold text-[#13352b]">
              {badge}
            </span>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
