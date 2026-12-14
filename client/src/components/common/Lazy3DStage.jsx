import { Suspense, lazy } from "react";

const Apaar3DModel = lazy(() => import("./Apaar3DModel"));

/**
 * Code-split Suspense wrapper for Apaar3DModel so Three.js loads asynchronously
 * without delaying initial route paint.
 */
export default function Lazy3DStage({
  variant = "shield",
  accentRole = "College",
  className = "",
  interactive = true,
  showHint = false,
  scale = 1,
}) {
  return (
    <Suspense
      fallback={
        <div
          aria-hidden="true"
          className={`flex items-center justify-center rounded-3xl bg-white/10 backdrop-blur-xs ${className}`}
        >
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#93C5FD]/40 border-t-[#93C5FD]" />
        </div>
      }
    >
      <Apaar3DModel
        variant={variant}
        accentRole={accentRole}
        className={className}
        interactive={interactive}
        showHint={showHint}
        scale={scale}
      />
    </Suspense>
  );
}
