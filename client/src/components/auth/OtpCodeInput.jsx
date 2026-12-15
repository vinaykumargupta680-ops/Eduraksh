import { useEffect, useRef } from "react";

/**
 * Six-digit OTP verification input supporting automatic focus progression,
 * backspace step-back, arrow navigation, and full 6-digit clipboard paste.
 */
export default function OtpCodeInput({
  value = "",
  onChange,
  disabled = false,
  autoFocus = true,
}) {
  const inputRefs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputRefs.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  const updateAt = (index, nextDigits) => {
    const joined = nextDigits.join("").replace(/\D/g, "").slice(0, 6);
    onChange?.(joined);
  };

  const handleChange = (index, e) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      const next = [...digits];
      next[index] = "";
      updateAt(index, next);
      return;
    }

    if (raw.length > 1) {
      const pasted = raw.slice(0, 6).split("");
      const next = Array.from({ length: 6 }, (_, i) => pasted[i] || "");
      onChange?.(next.join(""));
      const targetFocus = Math.min(pasted.length, 5);
      inputRefs.current[targetFocus]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = raw;
    updateAt(index, next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0) {
        e.preventDefault();
        const next = [...digits];
        next[index - 1] = "";
        updateAt(index - 1, next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    onChange?.(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div
      className="flex items-center justify-between gap-1.5 sm:gap-2"
      role="group"
      aria-label="6-digit verification code"
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          disabled={disabled}
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          aria-label={`Verification digit ${idx + 1}`}
          value={digit}
          onChange={(e) => handleChange(idx, e)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className="h-11 w-full max-w-[46px] rounded-xl border border-white bg-white/95 text-center font-mono text-base font-extrabold text-[#0F254A] shadow-[0_2px_8px_rgba(11,29,58,0.06)] transition-all focus:border-[#1D4ED8] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:h-11 sm:text-lg"
        />
      ))}
    </div>
  );
}
