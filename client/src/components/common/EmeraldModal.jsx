import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Shared Dashboard V22 modal dialog featuring a Navy & Royal Blue hero header,
 * frosted glass body, 3D portal reveal, and crisp blurred backdrop.
 */
export default function EmeraldModal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  maxWidth = "max-w-lg",
  disabled = false,
  children,
}) {
  if (!isOpen) return null;

  const modalContent = (
    <div className="scene-3d fixed inset-0 z-50 flex items-center justify-center bg-[#071328]/55 p-3 backdrop-blur-sm sm:p-4">
      <div
        className={`animate-modal-3d max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-3xl border border-[#BFDBFE]/80 bg-white/95 shadow-2xl backdrop-blur-xl`}
      >
        <div className="v22-hero sticky top-0 z-10 flex items-center justify-between gap-3 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#93C5FD] text-[#0B1D3A] shadow-xs">
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div>
              <h2 className="text-base font-extrabold tracking-tight">{title}</h2>
              {subtitle && (
                <p className="text-xs font-medium text-blue-100/85">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full border border-white/15 bg-white/10 p-1.5 text-blue-100 transition hover:bg-white/20 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}
