/**
 * Minimal centered 3D workspace loader featuring a rotating isometric glass cube & orbital halo.
 */
export default function V22LoadingScreen({ label = "APAAR Workspace" }) {
  return (
    <div className="scene-3d animate-fade-slide flex min-h-[72vh] flex-col items-center justify-center rounded-[30px] bg-white/75 p-8 shadow-xs ring-1 ring-[#0F254A]/5 backdrop-blur-md">
      <div className="relative flex h-24 w-24 items-center justify-center">
        {/* 3D Tilted Orbital Ring */}
        <div className="animate-orbit-3d absolute inset-0 rounded-full border-2 border-dashed border-[#1D4ED8]/35" />

        {/* Spinning 3D Isometric Cube */}
        <div
          className="animate-cube-3d relative h-11 w-11"
          style={{ transformStyle: "preserve-3d" }}
        >
          <span
            style={{ transform: "translateZ(22px)" }}
            className="absolute inset-0 flex items-center justify-center rounded-xl border border-[#93C5FD]/60 bg-[#0F254A]/95 shadow-md"
          >
            <span className="h-2.5 w-2.5 rounded-xs bg-[#93C5FD]" />
          </span>
          <span
            style={{ transform: "rotateY(180deg) translateZ(22px)" }}
            className="absolute inset-0 rounded-xl border border-[#93C5FD]/40 bg-[#1D4ED8]/85"
          />
          <span
            style={{ transform: "rotateY(90deg) translateZ(22px)" }}
            className="absolute inset-0 rounded-xl border border-white/30 bg-[#1E3A8A]/90"
          />
          <span
            style={{ transform: "rotateY(-90deg) translateZ(22px)" }}
            className="absolute inset-0 rounded-xl border border-white/30 bg-[#0B1D3A]/90"
          />
          <span
            style={{ transform: "rotateX(90deg) translateZ(22px)" }}
            className="absolute inset-0 rounded-xl border border-[#f5c07a]/50 bg-[#93C5FD]/75"
          />
          <span
            style={{ transform: "rotateX(-90deg) translateZ(22px)" }}
            className="absolute inset-0 rounded-xl border border-white/25 bg-[#08152B]/90"
          />
        </div>
      </div>
      <p className="mt-4 text-sm font-bold tracking-tight text-[#0B1D3A]">
        {label}
      </p>
      <p className="mt-1 text-xs font-medium text-slate-500">
        Syncing encrypted academic records...
      </p>
    </div>
  );
}
