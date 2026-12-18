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
      className={`mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#0F254A]/8 px-1 pb-2.5 pt-1 ${className}`}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F254A] to-[#1D4ED8] text-[#93C5FD] shadow-sm transition-transform duration-300 hover:scale-110 hover:-rotate-6">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1D3A] sm:text-base">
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
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold text-[#0F254A] shadow-2xs ring-1 ring-[#0F254A]/10">
              {badge}
            </span>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
