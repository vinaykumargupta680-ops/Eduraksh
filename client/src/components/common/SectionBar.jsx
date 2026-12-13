/**
 * Clean Dashboard V22 sub-heading strip placed above tables, lists, and secondary panels.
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
      className={`mb-3 flex flex-wrap items-center justify-between gap-2.5 px-1 py-1 ${className}`}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#113127] text-[#9be2c2] shadow-xs">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div>
          <h3 className="text-sm font-extrabold text-[#102d24] sm:text-base">
            {title}
          </h3>
          {subtitle && (
            <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>
          )}
        </div>
      </div>

      {(badge !== undefined || action) && (
        <div className="flex items-center gap-2">
          {badge !== undefined && (
            <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#113127] ring-1 ring-[#113127]/10">
              {badge}
            </span>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
