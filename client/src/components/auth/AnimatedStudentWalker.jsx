import { useEffect, useRef, useState } from "react";

/**
 * Animated illustrated Eduraksh student character who walks in from the side when the
 * Login page opens, pauses to stand beside the Login card, waves briefly, and reacts
 * subtly when the user focuses the hidden password field or submits credentials.
 */
export default function AnimatedStudentWalker({
  isPrivacyMode = false,
  isSubmitting = false,
  activeRole = "College",
}) {
  const [phase, setPhase] = useState("walking"); // "walking" | "waving" | "idle"
  const waveTimerRef = useRef(null);

  useEffect(() => {
    const arriveTimer = setTimeout(() => {
      setPhase("waving");
    }, 2400);

    const idleTimer = setTimeout(() => {
      setPhase("idle");
    }, 4100);

    return () => {
      clearTimeout(arriveTimer);
      clearTimeout(idleTimer);
      clearTimeout(waveTimerRef.current);
    };
  }, []);

  const handleWaveAgain = () => {
    if (phase === "walking") return;
    setPhase("waving");
    clearTimeout(waveTimerRef.current);
    waveTimerRef.current = setTimeout(() => {
      setPhase("idle");
    }, 1700);
  };

  const isWalking = phase === "walking";
  const isWaving = phase === "waving" || isSubmitting;

  const badgeAccent =
    activeRole === "Admin"
      ? "#f4b975"
      : activeRole === "Student"
        ? "#9be2c2"
        : "#34d399";

  return (
    <div
      onClick={handleWaveAgain}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleWaveAgain();
        }
      }}
      title="Eduraksh Student Guide"
      aria-label="Animated student standing by login form"
      className="animate-student-enter pointer-events-auto absolute -top-[88px] right-4 z-20 w-[74px] cursor-pointer select-none focus:outline-none lg:top-auto lg:right-[calc(100%+12px)] lg:bottom-0 lg:w-[116px]"
    >
      <svg
        viewBox="0 0 130 212"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-auto w-full drop-shadow-[0_12px_20px_rgba(17,49,39,0.18)]"
      >
        {/* Ground Contact Shadow */}
        <ellipse
          cx="65"
          cy="199"
          rx={isWalking ? 27 : 31}
          ry="6"
          fill="rgba(17, 49, 39, 0.22)"
          className="transition-all duration-300"
        />

        {/* Animated Upper/Full Body Group */}
        <g className={isWalking ? "animate-student-bob" : "animate-student-breathe"}>
          {/* Backpack behind left shoulder */}
          <g transform="translate(26, 86)">
            <rect x="0" y="0" width="22" height="44" rx="9" fill="#195e4a" />
            <rect x="3" y="18" width="16" height="18" rx="5" fill="#113127" />
            <rect x="6" y="14" width="10" height="4" rx="2" fill="#f4b975" />
          </g>

          {/* Back Leg (Right Side during walk) */}
          <g
            style={{ transformOrigin: "72px 136px" }}
            className={isWalking ? "animate-student-leg-b" : "transition-transform duration-300"}
          >
            <rect x="65" y="134" width="14" height="52" rx="7" fill="#133329" />
            {/* Sneaker */}
            <path
              d="M64 182h22a6 6 0 0 1 6 6v4a4 4 0 0 1-4 4H64a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z"
              fill="#F8FAFC"
            />
            <rect x="63" y="191" width="27" height="4" rx="2" fill="#9be2c2" />
          </g>

          {/* Front Leg (Left Side) */}
          <g
            style={{ transformOrigin: "56px 136px" }}
            className={isWalking ? "animate-student-leg-a" : "transition-transform duration-300"}
          >
            <rect x="49" y="134" width="14" height="52" rx="7" fill="#1b4739" />
            {/* Sneaker */}
            <path
              d="M48 182h22a6 6 0 0 1 6 6v4a4 4 0 0 1-4 4H48a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z"
              fill="#FFFFFF"
            />
            <rect x="47" y="191" width="27" height="4" rx="2" fill="#9be2c2" />
          </g>

          {/* Right Arm (Card-side Arm: swings on walk, waves on arrival, covers eyes on hidden password) */}
          <g
            style={{ transformOrigin: "83px 89px" }}
            className={
              isWalking
                ? "animate-student-arm-b"
                : isPrivacyMode
                  ? "-rotate-[142deg] transition-transform duration-300"
                  : isWaving
                    ? "animate-student-wave"
                    : "-rotate-[18deg] transition-transform duration-300"
            }
          >
            <rect x="78" y="84" width="12" height="42" rx="6" fill="#174637" />
            <circle cx="84" cy="126" r="6" fill="#F2C09D" />
          </g>

          {/* Torso — Forest Emerald Varsity Jacket / Hoodie */}
          <path
            d="M41 90c0-10 8-16 24-16s24 6 24 16v46c0 6-5 10-12 10H53c-7 0-12-4-12-10V90z"
            fill="#113127"
          />
          {/* Mint Collar & Center Trim */}
          <path
            d="M54 74h22l-5 12H59l-5-12z"
            fill="#9be2c2"
          />
          <rect x="63.5" y="86" width="3" height="58" rx="1.5" fill="rgba(155,226,194,0.35)" />

          {/* Hanging Eduraksh APAAR ID Lanyard on Chest */}
          <path d="M56 76l9 22 9-22" stroke="#f4b975" strokeWidth="2.2" fill="none" />
          <rect x="57" y="97" width="16" height="20" rx="4" fill="#FFFFFF" />
          <circle cx="65" cy="103.5" r="2.6" fill={badgeAccent} />
          <rect x="60.5" y="108.5" width="9" height="2.2" rx="1.1" fill="#195e4a" />
          <rect x="61.5" y="112.5" width="7" height="1.8" rx="0.9" fill="#9be2c2" />

          {/* Head & Expressive Face */}
          <g transform="translate(0, 0)">
            {/* Neck */}
            <rect x="59" y="64" width="12" height="14" rx="6" fill="#E8B08C" />
            {/* Face Circle */}
            <circle cx="66" cy="48" r="21" fill="#F6C7A6" />
            {/* Subtle Cheek Blush */}
            <ellipse cx="56" cy="53" rx="3.8" ry="2" fill="rgba(244, 150, 128, 0.35)" />
            <ellipse cx="77" cy="53" rx="3.8" ry="2" fill="rgba(244, 150, 128, 0.35)" />

            {/* Stylized Dark Emerald-Black Hair */}
            <path
              d="M44 46c0-14 10-24 23-24 12 0 21 8 22 20-4-5-10-8-17-8-8 0-16 4-21 11-3 1-5 1-7 1z"
              fill="#0d221b"
            />
            <path
              d="M52 24c7-5 18-6 27 1-5 2-12 2-19 1-4-1-6-1-8-2z"
              fill="#194336"
            />

            {/* Eyes (Blinking when calm, smiling arc or hidden behind hands in privacy mode) */}
            {!isPrivacyMode && (
              <g>
                <g
                  style={{ transformOrigin: "60px 48px" }}
                  className="animate-student-blink"
                >
                  <circle cx="60" cy="48" r="2.6" fill="#113127" />
                  <circle cx="60.8" cy="47.1" r="0.9" fill="#FFFFFF" />
                </g>
                <g
                  style={{ transformOrigin: "74px 48px" }}
                  className="animate-student-blink"
                >
                  <circle cx="74" cy="48" r="2.6" fill="#113127" />
                  <circle cx="74.8" cy="47.1" r="0.9" fill="#FFFFFF" />
                </g>
              </g>
            )}

            {/* Friendly Smile */}
            <path
              d={
                isWaving
                  ? "M61 55.5c2.2 3.2 8.8 3.2 11 0"
                  : "M62 56c2 2.2 7 2.2 9 0"
              }
              stroke="#8f4e38"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Left Arm (Swings during walk, holds glowing APAAR notebook in idle, or covers eyes in privacy mode) */}
          <g
            style={{ transformOrigin: "47px 89px" }}
            className={
              isWalking
                ? "animate-student-arm-a"
                : isPrivacyMode
                  ? "rotate-[138deg] transition-transform duration-300"
                  : "rotate-[10deg] transition-transform duration-300"
            }
          >
            <rect x="40" y="84" width="12" height="40" rx="6" fill="#1b4d3e" />
            <circle cx="46" cy="124" r="6" fill="#F6C7A6" />

            {/* Eduraksh Academic Notebook held gently when not covering eyes */}
            {!isPrivacyMode && !isWalking && (
              <g transform="translate(36, 114) rotate(-14)">
                <rect x="0" y="0" width="22" height="26" rx="4" fill="#195e4a" stroke="#FFFFFF" strokeWidth="1.4" />
                <rect x="4" y="6" width="14" height="3" rx="1.5" fill="#9be2c2" />
                <rect x="4" y="12" width="10" height="2.5" rx="1.2" fill="rgba(255,255,255,0.7)" />
                <circle cx="15" cy="19" r="3" fill="#f4b975" />
              </g>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
}
