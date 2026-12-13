import { Sparkles } from "lucide-react";

/**
 * Animated Dashboard V22 skeleton shimmer displayed smoothly after student sign-in.
 */
export default function StudentLoadingSkeleton() {
  return (
    <div className="animate-fade-slide space-y-4">
      {/* Subtle Loading Status Pill */}
      <div className="inline-flex items-center gap-2 rounded-full border border-[#c7e2d3]/80 bg-white/65 px-3.5 py-1.5 text-xs font-semibold text-[#13352b] shadow-2xs backdrop-blur-md">
        <Sparkles className="h-3.5 w-3.5 animate-spin text-emerald-600" />
        <span>Syncing your APAAR Connect workspace...</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left/Center Main Bento Skeleton */}
        <div className="space-y-4 xl:col-span-8">
          {/* Dark Forest-Emerald Hero Skeleton */}
          <div className="rounded-[26px] border border-white/15 bg-gradient-to-r from-[#13352b]/90 via-[#173f33]/88 to-[#1d4c3e]/88 p-6 shadow-md backdrop-blur-md">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="w-full max-w-md space-y-3">
                <div className="v22-skeleton-dark h-4 w-36 rounded-full" />
                <div className="v22-skeleton-dark h-8 w-64 rounded-xl" />
                <div className="v22-skeleton-dark h-4 w-56 rounded-lg" />
                <div className="flex gap-2.5 pt-2">
                  <div className="v22-skeleton-dark h-9 w-28 rounded-full" />
                  <div className="v22-skeleton-dark h-9 w-36 rounded-full" />
                </div>
              </div>
              <div className="flex -space-x-2">
                <div className="v22-skeleton-dark h-12 w-12 rounded-full" />
                <div className="v22-skeleton-dark h-12 w-12 rounded-full" />
                <div className="v22-skeleton-dark h-12 w-12 rounded-full" />
              </div>
            </div>
          </div>

          {/* 3 Middle Bento Cards Skeleton */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md"
              >
                <div className="flex justify-between">
                  <div className="v22-skeleton h-4 w-24 rounded-full" />
                  <div className="v22-skeleton h-5 w-16 rounded-full" />
                </div>
                <div className="v22-skeleton mt-4 h-9 w-28 rounded-xl" />
                <div className="v22-skeleton mt-4 h-3 w-full rounded-full" />
                <div className="v22-skeleton mt-3 h-3 w-2/3 rounded-full" />
              </div>
            ))}
          </div>

          {/* Bottom 2 Bento Cards Skeleton */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md md:col-span-7">
              <div className="v22-skeleton h-4 w-36 rounded-full" />
              <div className="v22-skeleton mt-3 h-8 w-20 rounded-xl" />
              <div className="v22-skeleton mt-4 h-5 w-full rounded-full" />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="v22-skeleton h-16 rounded-2xl" />
                <div className="v22-skeleton h-16 rounded-2xl" />
              </div>
            </div>
            <div className="space-y-4 md:col-span-5">
              <div className="v22-skeleton h-11 rounded-full" />
              <div className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
                <div className="v22-skeleton h-8 w-8 rounded-xl" />
                <div className="v22-skeleton mt-3 h-5 w-40 rounded-lg" />
                <div className="v22-skeleton mt-2 h-10 w-full rounded-xl" />
                <div className="v22-skeleton mt-4 h-9 w-full rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column Skeleton */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
            <div className="v22-skeleton h-4 w-28 rounded-full" />
            <div className="mt-4 grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="v22-skeleton h-14 rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
            <div className="v22-skeleton h-4 w-32 rounded-full" />
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="v22-skeleton h-24 rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
            <div className="v22-skeleton h-4 w-24 rounded-full" />
            <div className="mt-3 space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="v22-skeleton h-16 rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
