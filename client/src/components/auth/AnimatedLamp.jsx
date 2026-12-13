import { useState } from "react";

const FIREFLIES = [
  { id: 1, left: "26%", top: "48%", size: 4, duration: "5.2s", delay: "0s" },
  { id: 2, left: "64%", top: "44%", size: 3, duration: "6.4s", delay: "1.1s" },
  { id: 3, left: "41%", top: "62%", size: 5, duration: "7.1s", delay: "0.5s" },
  { id: 4, left: "72%", top: "68%", size: 3, duration: "5.8s", delay: "2.0s" },
  { id: 5, left: "21%", top: "74%", size: 4, duration: "6.7s", delay: "1.4s" },
  { id: 6, left: "56%", top: "36%", size: 3, duration: "4.9s", delay: "0.8s" },
  { id: 7, left: "82%", top: "55%", size: 4, duration: "6.2s", delay: "1.7s" },
];


function playPullClick(isTurningOn, soundEnabled) {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isTurningOn ? 620 : 410, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(isTurningOn ? 920 : 220, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
    setTimeout(() => ctx.close().catch(() => {}), 150);
  } catch {
    // Audio playback is strictly optional
  }
}

/**
 * Interactive standing lamp with pull-chain cord, conical light beam, and ambient particles.
 */
export default function AnimatedLamp({ isLit, onToggle, soundEnabled = true }) {
  const [pullCount, setPullCount] = useState(0);

  const handlePull = () => {
    setPullCount((c) => c + 1);
    playPullClick(!isLit, soundEnabled);
    onToggle();
  };

  return (
    <div className="relative flex h-[340px] w-full flex-col items-center justify-end select-none sm:h-[430px]">
      {/* Warm Radial Room Spill behind lamp */}
      <div
        className={`pointer-events-none absolute top-14 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full blur-3xl transition-all duration-700 ${
          isLit ? "bg-amber-400/20 opacity-100 scale-100" : "bg-amber-400/0 opacity-0 scale-75"
        }`}
      />

      {/* Ambient Floating Fireflies inside light cone */}
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ${
          isLit ? "opacity-100" : "opacity-0"
        }`}
      >
        {FIREFLIES.map((f) => (
          <span
            key={f.id}
            className="animate-lamp-firefly absolute rounded-full bg-amber-200 shadow-[0_0_8px_rgba(253,230,138,0.9)]"
            style={{
              left: f.left,
              top: f.top,
              width: `${f.size}px`,
              height: `${f.size}px`,
              "--duration": f.duration,
              "--delay": f.delay,
            }}
          />
        ))}
      </div>

      {/* Lamp Assembly */}
      <div className="relative flex flex-col items-center">
        {/* Conical Light Beam */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-[62px] left-1/2 z-0 h-[250px] w-[320px] -translate-x-1/2 transition-all duration-500 sm:h-[320px] sm:w-[420px] ${
            isLit ? "opacity-100 scale-y-100" : "opacity-0 scale-y-90"
          }`}
          style={{
            clipPath: "polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)",
            background:
              "linear-gradient(180deg, rgba(253, 224, 71, 0.42) 0%, rgba(250, 204, 21, 0.2) 45%, rgba(234, 179, 8, 0.04) 85%, rgba(234, 179, 8, 0) 100%)",
          }}
        />

        {/* Floor Light Pool */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-3 left-1/2 z-0 h-10 w-[260px] -translate-x-1/2 rounded-full blur-md transition-all duration-500 sm:w-[340px] ${
            isLit
              ? "bg-amber-300/25 opacity-100"
              : "bg-slate-900/60 opacity-40"
          }`}
        />

        {/* Finial Top Knob */}
        <div
          className={`relative z-20 h-2.5 w-3.5 rounded-t-full transition-all duration-500 ${
            isLit
              ? "bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.9)]"
              : "bg-amber-700/60"
          }`}
        />

        {/* Curved Dome Shade */}
        <div
          onClick={handlePull}
          title="Click lamp or pull cord to toggle light"
          className="relative z-20 h-[66px] w-[142px] cursor-pointer overflow-hidden rounded-t-[74px] rounded-b-xl border border-white/15 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 shadow-2xl transition-transform hover:scale-[1.01] sm:h-[74px] sm:w-[156px]"
        >
          {/* Specular Dome Sheen */}
          <div className="absolute top-2.5 left-5 h-3 w-16 -rotate-12 rounded-full bg-white/15 blur-[2px]" />

          {/* Glowing Inner Diffuser Rim */}
          <div
            className={`absolute inset-x-2 bottom-0 h-3 rounded-t-full blur-[2px] transition-all duration-500 ${
              isLit ? "bg-amber-200/95 opacity-100" : "bg-slate-600/20 opacity-20"
            }`}
          />
        </div>

        {/* Glowing Bulb Underneath Shade */}
        <div
          className={`relative z-10 -mt-1.5 h-3 w-10 rounded-b-full transition-all duration-500 ${
            isLit
              ? "bg-amber-100 shadow-[0_6px_24px_rgba(253,224,71,0.95)]"
              : "bg-slate-700/60"
          }`}
        />

        {/* Pull Chain Cord Button */}
        <button
          key={pullCount}
          type="button"
          onClick={handlePull}
          aria-label={isLit ? "Pull cord to turn lamp off" : "Pull cord to turn lamp on"}
          className="animate-cord-pull group absolute top-[66px] right-[24px] z-30 flex cursor-pointer flex-col items-center focus:outline-none sm:top-[74px] sm:right-[26px]"
        >
          <span className="h-12 w-[2px] bg-gradient-to-b from-amber-200/80 to-amber-400/90 transition-all group-hover:h-14" />
          <span
            className={`h-4 w-3 rounded-full border transition-all group-hover:scale-110 ${
              isLit
                ? "border-amber-200 bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.9)]"
                : "border-amber-500/60 bg-amber-500/80 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
            }`}
          />
        </button>

        {/* Brass Collar + Slender Lamp Stand Pole */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="h-2.5 w-4 rounded-sm bg-gradient-to-r from-amber-700 via-amber-400 to-amber-700" />
          <div className="h-[175px] w-2 bg-gradient-to-r from-slate-800 via-slate-600 to-slate-900 sm:h-[225px]" />
          <div className="h-2 w-5 rounded-t-sm bg-gradient-to-r from-amber-700 via-amber-400 to-amber-700" />
        </div>

        {/* Lamp Base */}
        <div className="relative z-10 h-3.5 w-24 rounded-full border-b-2 border-amber-400/70 bg-gradient-to-b from-slate-700 to-slate-950 shadow-xl" />
      </div>

      {/* Subtle Interactive Hint */}
      <button
        type="button"
        onClick={handlePull}
        className="relative z-20 mt-4 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-amber-200/80 backdrop-blur transition hover:border-amber-300/40 hover:bg-white/10 hover:text-amber-200"
      >
        {isLit ? "Pull cord to dim lamp" : "Pull cord to turn lamp ON"}
      </button>
    </div>
  );
}
