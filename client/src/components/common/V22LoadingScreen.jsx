/**
 * Minimal centered workspace loader inspired by Dashboard V22 opening splash (00:00).
 */
export default function V22LoadingScreen({ label = "APAAR Workspace" }) {
  return (
    <div className="animate-fade-slide flex min-h-[72vh] flex-col items-center justify-center rounded-[30px] bg-white/75 p-8 shadow-xs ring-1 ring-[#113127]/5">
      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#113127] text-[#9be2c2] shadow-lg">
        <div className="grid animate-pulse grid-cols-2 gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#9be2c2]" />
          <span className="h-2.5 w-2.5 rounded-xs bg-[#f5c07a]" />
          <span className="h-2.5 w-2.5 rounded-xs bg-white/80" />
          <span className="h-2.5 w-2.5 rounded-xs bg-[#9be2c2]" />
        </div>
      </div>
      <p className="mt-4 text-sm font-bold tracking-tight text-[#102d24]">
        {label}
      </p>
      <p className="mt-1 text-xs font-medium text-slate-500">
        Syncing encrypted academic records...
      </p>
    </div>
  );
}
