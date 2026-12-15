import { useEffect } from "react";

const CARD_SELECTOR =
  '.v22-hero:not(.sticky), .v22-card:not(.no-3d-tilt), .v22-subcard:not(.no-3d-tilt), [data-3d-card="true"]';

/**
 * Lightweight 60fps pointer-tracked 3D tilt, specular crystal glare,
 * touch impulse spring, and scroll-linked depth engine across any workspace container.
 * Uses an active-target map so idle CPU stays at 0% and clears inline transforms on settle.
 */
export function useDynamic3D(containerRef, options = {}) {
  const { enabled = true } = options;

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return undefined;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    if (prefersReduced) return undefined;

    const root = containerRef?.current || document;
    const targetStates = new Map();
    let currentHovered = null;
    let rafId = 0;

    const ensureLoop = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const getCardLimits = (el, rect) => {
      if (el.classList.contains("v22-hero")) {
        return { maxDeg: 2.8, liftZ: 8 };
      }
      if (el.dataset.tiltDeg) {
        return {
          maxDeg: Number(el.dataset.tiltDeg) || 4.5,
          liftZ: Number(el.dataset.tiltZ) || 10,
        };
      }
      const hasDenseControls = Boolean(
        el.querySelector("table, input, textarea, select")
      );
      if (hasDenseControls) {
        return {
          maxDeg: rect.height > 420 ? 0.85 : 1.75,
          liftZ: 3,
        };
      }
      if (el.classList.contains("v22-subcard")) {
        return { maxDeg: 4.8, liftZ: 9 };
      }
      const responsiveDeg = Math.min(
        5.2,
        Math.max(2.2, 1350 / Math.max(rect.width, 240))
      );
      return { maxDeg: responsiveDeg, liftZ: 9 };
    };

    const tick = () => {
      let hasActive = false;

      targetStates.forEach((state, el) => {
        if (!el.isConnected) {
          targetStates.delete(el);
          return;
        }

        const ease = state.hovered ? 0.17 : 0.12;
        state.rx += (state.trx - state.rx) * ease;
        state.ry += (state.try - state.ry) * ease;
        state.tz += (state.ttz - state.tz) * ease;
        state.gx += (state.tgx - state.gx) * 0.22;
        state.gy += (state.tgy - state.gy) * 0.22;
        state.glare += (state.tglare - state.glare) * 0.16;

        const settled =
          !state.hovered &&
          Math.abs(state.rx) < 0.025 &&
          Math.abs(state.ry) < 0.025 &&
          Math.abs(state.tz) < 0.05 &&
          state.glare < 0.015;

        if (settled) {
          el.style.transform = "";
          el.style.removeProperty("--gx");
          el.style.removeProperty("--gy");
          el.style.removeProperty("--glare-o");
          el.classList.remove("is-3d-active");
          targetStates.delete(el);
          return;
        }

        hasActive = true;
        el.classList.add("is-3d-active");
        el.style.transform = `perspective(1100px) rotateX(${state.rx.toFixed(
          2
        )}deg) rotateY(${state.ry.toFixed(2)}deg) translate3d(0, 0, ${state.tz.toFixed(
          1
        )}px)`;
        el.style.setProperty("--gx", `${state.gx.toFixed(1)}%`);
        el.style.setProperty("--gy", `${state.gy.toFixed(1)}%`);
        el.style.setProperty("--glare-o", state.glare.toFixed(3));
      });

      if (hasActive) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const updateCardFromPointer = (el, clientX, clientY, isTouchPulse = false) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const normX = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
      const normY = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
      const { maxDeg, liftZ } = getCardLimits(el, rect);

      const existing = targetStates.get(el) || {
        rx: 0,
        ry: 0,
        tz: 0,
        gx: 50,
        gy: 50,
        glare: 0,
        trx: 0,
        try: 0,
        ttz: 0,
        tgx: 50,
        tgy: 50,
        tglare: 0,
        hovered: true,
      };

      existing.hovered = true;
      existing.trx = -normY * maxDeg * 2;
      existing.try = normX * maxDeg * 2;
      existing.ttz = isTouchPulse ? Math.max(0, liftZ * 0.25) : liftZ;
      existing.tgx = (normX + 0.5) * 100;
      existing.tgy = (normY + 0.5) * 100;
      existing.tglare = el.classList.contains("v22-hero") ? 0.34 : 0.92;

      targetStates.set(el, existing);
      ensureLoop();
    };

    const releaseCard = (el) => {
      if (!el) return;
      const state = targetStates.get(el);
      if (!state) return;
      state.hovered = false;
      state.trx = 0;
      state.try = 0;
      state.ttz = 0;
      state.tglare = 0;
      ensureLoop();
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === "touch") return;
      if (e.target?.closest?.("form")) {
        if (currentHovered) {
          releaseCard(currentHovered);
          currentHovered = null;
        }
        return;
      }
      const card = e.target?.closest?.(CARD_SELECTOR) || null;

      if (currentHovered && currentHovered !== card) {
        releaseCard(currentHovered);
      }

      if (card && root.contains(card)) {
        currentHovered = card;
        updateCardFromPointer(card, e.clientX, e.clientY, false);
      } else {
        currentHovered = null;
      }
    };

    const handlePointerDown = (e) => {
      if (e.target?.closest?.("form, button, input, select, textarea, label")) {
        return;
      }
      const card = e.target?.closest?.(CARD_SELECTOR) || null;
      if (!card || !root.contains(card)) return;
      updateCardFromPointer(card, e.clientX, e.clientY, true);
      if (e.pointerType === "touch") {
        window.setTimeout(() => releaseCard(card), 260);
      }
    };

    const handlePointerUp = () => {
      if (currentHovered) {
        const state = targetStates.get(currentHovered);
        if (state) {
          const rect = currentHovered.getBoundingClientRect();
          state.ttz = getCardLimits(currentHovered, rect).liftZ;
          ensureLoop();
        }
      }
    };

    const handlePointerLeave = () => {
      if (currentHovered) {
        releaseCard(currentHovered);
        currentHovered = null;
      }
    };

    let scrollTicking = false;
    const handleScroll = () => {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(() => {
        scrollTicking = false;
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        const host = containerRef?.current || document.documentElement;
        host.style.setProperty("--scroll-progress", progress.toFixed(4));
        host.style.setProperty(
          "--scroll-tilt",
          `${((progress - 0.5) * 14).toFixed(2)}deg`
        );
        host.style.setProperty(
          "--orb-drift-y",
          `${((progress - 0.5) * -54).toFixed(1)}px`
        );
      });
    };

    handleScroll();

    root.addEventListener("pointermove", handlePointerMove, { passive: true });
    root.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    root.addEventListener("pointerleave", handlePointerLeave, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      root.removeEventListener("pointermove", handlePointerMove);
      root.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      root.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("scroll", handleScroll);
      targetStates.forEach((_, el) => {
        if (el.isConnected) {
          el.style.transform = "";
          el.style.removeProperty("--gx");
          el.style.removeProperty("--gy");
          el.style.removeProperty("--glare-o");
          el.classList.remove("is-3d-active");
        }
      });
      targetStates.clear();
    };
  }, [containerRef, enabled]);
}
