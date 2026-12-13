import { useState } from "react";
import { LAMP_THEMES } from "./lampThemes";

const FIREFLIES = [
  { id: 1, left: "18%", top: "46%", size: 4, duration: "5.2s", delay: "0s" },
  { id: 2, left: "68%", top: "42%", size: 3, duration: "6.4s", delay: "1.1s" },
  { id: 3, left: "41%", top: "60%", size: 5, duration: "7.1s", delay: "0.5s" },
  { id: 4, left: "76%", top: "68%", size: 3, duration: "5.8s", delay: "2.0s" },
  { id: 5, left: "21%", top: "74%", size: 4, duration: "6.7s", delay: "1.4s" },
  { id: 6, left: "56%", top: "34%", size: 3, duration: "4.9s", delay: "0.8s" },
  { id: 7, left: "84%", top: "54%", size: 4, duration: "6.2s", delay: "1.7s" },
  { id: 8, left: "34%", top: "38%", size: 2.5, duration: "5.6s", delay: "2.3s" },
  { id: 9, left: "61%", top: "76%", size: 3.5, duration: "6.9s", delay: "0.3s" },
  { id: 10, left: "14%", top: "62%", size: 3, duration: "5.4s", delay: "1.9s" },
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
    osc.frequency.exponentialRampToValueAtTime(
      isTurningOn ? 920 : 220,
      ctx.currentTime + 0.05
    );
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
 * Interactive standing lamp with tap spring animation, color-ripple wave,
 * pull-chain cord toggle, conical shimmer beam, and drifting fireflies.
 */
export default function AnimatedLamp({
  isLit,
  onToggle,
  onChangeColor,
  soundEnabled = true,
  theme = LAMP_THEMES[0],
}) {
  const [pullCount, setPullCount] = useState(0);
  const [tapCount, setTapCount] = useState(0);

  const handlePull = (e) => {
    e?.stopPropagation();
    setPullCount((c) => c + 1);
    playPullClick(!isLit, soundEnabled);
    onToggle();
  };

  const handleLampClick = () => {
    setTapCount((c) => c + 1);
    playPullClick(true, soundEnabled);
    onChangeColor?.();
  };

  return (
    <div className="relative flex h-[230px] w-full flex-col items-center justify-end select-none sm:h-[330px] lg:h-[410px]">
      {/* Radial Room Spill behind lamp */}
      <div
        className={`pointer-events-none absolute top-8 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full blur-3xl transition-all duration-700 sm:top-14 sm:h-80 sm:w-80 ${
          isLit ? "opacity-100 scale-105" : "opacity-0 scale-75"
        }`}
        style={{ backgroundColor: isLit ? theme.spillRgba : "transparent" }}
      />

      {/* Expanding Color-Ripple Pulse on Lamp Click */}
      {tapCount > 0 && isLit && (
        <span
          key={tapCount}
          aria-hidden="true"
          className="animate-lamp-ripple pointer-events-none absolute top-[62px] left-1/2 z-0 h-28 w-28 rounded-full border-2 sm:top-[115px] sm:h-36 sm:w-36 lg:top-[130px]"
          style={{
            borderColor: theme.accentHex,
            boxShadow: `0 0 24px ${theme.glowHex}`,
          }}
        />
      )}

      {/* Ambient Floating Fireflies inside light cone */}
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ${
          isLit ? "opacity-100" : "opacity-0"
        }`}
      >
        {FIREFLIES.map((f) => (
          <span
            key={f.id}
            className="animate-lamp-firefly absolute rounded-full transition-colors duration-500"
            style={{
              left: f.left,
              top: f.top,
              width: `${f.size}px`,
              height: `${f.size}px`,
              backgroundColor: theme.particleHex,
              boxShadow: `0 0 10px ${theme.glowHex}`,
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
          className={`pointer-events-none absolute top-[54px] left-1/2 z-0 h-[155px] w-[240px] -translate-x-1/2 transition-all duration-500 sm:top-[62px] sm:h-[245px] sm:w-[340px] lg:h-[305px] lg:w-[410px] ${
            isLit
              ? "animate-beam-breathe opacity-100 scale-y-100"
              : "opacity-0 scale-y-90"
          }`}
          style={{
            clipPath: "polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)",
            background: `linear-gradient(180deg, ${theme.beamTop} 0%, ${theme.beamMid} 45%, ${theme.beamLow} 85%, rgba(0, 0, 0, 0) 100%)`,
          }}
        />

        {/* Floor Light Pool */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-3 left-1/2 z-0 h-8 w-[200px] -translate-x-1/2 rounded-full blur-md transition-all duration-500 sm:h-10 sm:w-[290px] lg:w-[340px] ${
            isLit ? "opacity-100 scale-100" : "opacity-35 scale-90"
          }`}
          style={{
            backgroundColor: isLit ? theme.floorRgba : "rgba(15, 23, 42, 0.6)",
          }}
        />

        {/* Animated Lamp Head Group (Finial + Dome Shade) */}
        <div
          key={`head-${tapCount}`}
          className={tapCount > 0 ? "animate-lamp-tap flex flex-col items-center" : "flex flex-col items-center"}
        >
          {/* Finial Top Knob */}
          <div
            onClick={handleLampClick}
            className="relative z-20 h-2.5 w-3.5 cursor-pointer rounded-t-full transition-all duration-500"
            style={{
              backgroundColor: isLit ? theme.accentHex : theme.dimHex,
              boxShadow: isLit ? `0 0 12px ${theme.glowHex}` : "none",
            }}
          />

          {/* Curved Dome Shade (Click to change lamp color) */}
          <button
            type="button"
            onClick={handleLampClick}
            aria-label={`Change lamp color (current: ${theme.label})`}
            title="Click lamp to change color"
            className="relative z-20 h-[56px] w-[124px] cursor-pointer overflow-hidden rounded-t-[68px] rounded-b-xl border border-white/15 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 shadow-2xl transition-transform hover:scale-[1.03] active:scale-[0.97] focus:outline-none sm:h-[68px] sm:w-[146px] lg:h-[74px] lg:w-[156px]"
          >
            {/* Specular Dome Sheen */}
            <div className="absolute top-2.5 left-5 h-3 w-16 -rotate-12 rounded-full bg-white/15 blur-[2px]" />

            {/* Glowing Inner Diffuser Rim */}
            <div
              className={`absolute inset-x-2 bottom-0 h-3 rounded-t-full blur-[2px] transition-all duration-500 ${
                isLit ? "opacity-95" : "opacity-20"
              }`}
              style={{
                backgroundColor: isLit ? theme.particleHex : "#475569",
              }}
            />
          </button>
        </div>

        {/* Glowing Bulb Underneath Shade */}
        <div
          className="relative z-10 -mt-1.5 h-3 w-10 rounded-b-full transition-all duration-500"
          style={{
            backgroundColor: isLit ? theme.particleHex : "#334155",
            boxShadow: isLit ? `0 6px 26px ${theme.glowHex}` : "none",
          }}
        />

        {/* Pull Chain Cord Button */}
        <button
          key={pullCount}
          type="button"
          onClick={handlePull}
          aria-label={isLit ? "Pull cord to turn lamp off" : "Pull cord to turn lamp on"}
          className="animate-cord-pull group absolute top-[56px] right-[18px] z-30 flex cursor-pointer flex-col items-center focus:outline-none sm:top-[68px] sm:right-[24px] lg:top-[74px] lg:right-[26px]"
        >
          <span
            className="h-9 w-[2px] transition-all group-hover:h-11 sm:h-12 sm:group-hover:h-14"
            style={{
              background: `linear-gradient(180deg, rgba(255,255,255,0.45), ${theme.accentHex})`,
            }}
          />
          <span
            className="h-4 w-3 rounded-full border transition-all group-hover:scale-110"
            style={{
              borderColor: theme.particleHex,
              backgroundColor: isLit ? theme.accentHex : theme.dimHex,
              boxShadow: isLit ? `0 0 12px ${theme.glowHex}` : "none",
            }}
          />
        </button>

        {/* Brass Collar + Slender Lamp Stand Pole */}
        <div
          onClick={handleLampClick}
          className="relative z-10 flex cursor-pointer flex-col items-center"
        >
          <div
            className="h-2.5 w-4 rounded-sm transition-colors duration-500"
            style={{ backgroundColor: theme.dimHex }}
          />
          <div className="h-[95px] w-2 bg-gradient-to-r from-slate-800 via-slate-600 to-slate-900 sm:h-[160px] lg:h-[210px]" />
          <div
            className="h-2 w-5 rounded-t-sm transition-colors duration-500"
            style={{ backgroundColor: theme.dimHex }}
          />
        </div>

        {/* Lamp Base */}
        <div
          onClick={handleLampClick}
          className="relative z-10 h-3.5 w-24 cursor-pointer rounded-full border-b-2 bg-gradient-to-b from-slate-700 to-slate-950 shadow-xl transition-colors duration-500"
          style={{ borderBottomColor: theme.accentHex }}
        />
      </div>

      {/* Subtle Transparent Interactive Hint */}
      <p className="relative z-20 mt-3 max-w-full rounded-full border border-white/10 bg-transparent px-3 py-1 text-center text-[10px] font-medium text-slate-300/80 backdrop-blur-xs transition-colors sm:mt-4 sm:px-3.5 sm:text-[11px]">
        {isLit
          ? `Click lamp for next color (${theme.label}) · Pull cord to dim`
          : "Click lamp or pull cord to turn ON"}
      </p>
    </div>
  );
}
