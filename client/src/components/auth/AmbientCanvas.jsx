import { useEffect, useRef } from "react";

const ROLE_THEMES = {
  College: { r: 255, g: 122, b: 92, warmth: 1.0 },
  Student: { r: 255, g: 146, b: 102, warmth: 1.08 },
  Admin: { r: 238, g: 108, b: 118, warmth: 0.94 },
};

/**
 * Full-viewport interactive optical canvas powering 4 ambient login backdrops:
 * 1. Luminous Glass Orbs ('spheres')
 * 2. Prismatic Light Caustics ('caustics')
 * 3. Consent Constellation ('nodes')
 * 4. Liquid Silk & Aura ('aurora')
 */
export default function AmbientCanvas({
  mode = "spheres",
  activeRole = "College",
  pulseTrigger = null,
}) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);
  const targetThemeRef = useRef({ ...(ROLE_THEMES[activeRole] || ROLE_THEMES.College) });
  const triggerActionsRef = useRef(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    targetThemeRef.current = { ...(ROLE_THEMES[activeRole] || ROLE_THEMES.College) };
  }, [activeRole]);

  useEffect(() => {
    if (!pulseTrigger || !triggerActionsRef.current) return;
    triggerActionsRef.current.triggerPulse(
      pulseTrigger.x,
      pulseTrigger.y,
      pulseTrigger.strength ?? 1,
      pulseTrigger.burstNodes ?? false
    );
  }, [pulseTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let time = 0;
    let animFrameId = 0;

    const currentRoleTheme = { ...targetThemeRef.current };

    const pointer = {
      x: width * 0.5,
      y: height * 0.5,
      tx: width * 0.5,
      ty: height * 0.5,
      active: false,
      pulse: 0,
    };

    let shockwaves = [];
    let spheres = [];
    let prismBeams = [];
    let dustMotes = [];
    let nodes = [];
    let pulses = [];
    let silkRibbons = [];

    const spawnShockwave = (x, y, strength = 1) => {
      shockwaves.push({
        x: x ?? width * 0.5,
        y: y ?? height * 0.5,
        radius: 12,
        maxRadius: Math.max(width, height) * (0.48 * strength),
        alpha: 0.45 * strength,
        speed: 7.5 * strength,
      });
    };

    const initEntities = () => {
      const minDim = Math.min(width, height);
      const isMobile = width < 768;

      spheres = [
        {
          bx: isMobile ? width * 0.24 : width * 0.175,
          by: isMobile ? height * 0.25 : height * 0.37,
          x: isMobile ? width * 0.24 : width * 0.175,
          y: isMobile ? height * 0.25 : height * 0.37,
          vx: 0,
          vy: 0,
          r: isMobile ? minDim * 0.23 : Math.min(width * 0.118, 168),
          floatAmpX: 12,
          floatAmpY: 16,
          floatSpeed: 0.00075,
          phase: 0.4,
          mass: 2.3,
          material: "porcelain",
          warmTint: 0.08,
        },
        {
          bx: isMobile ? width * 0.74 : width * 0.535,
          by: isMobile ? height * 0.65 : height * 0.75,
          x: isMobile ? width * 0.74 : width * 0.535,
          y: isMobile ? height * 0.65 : height * 0.75,
          vx: 0,
          vy: 0,
          r: isMobile ? minDim * 0.095 : Math.min(width * 0.046, 65),
          floatAmpX: 14,
          floatAmpY: 12,
          floatSpeed: 0.00105,
          phase: 2.1,
          mass: 1.25,
          material: "glass",
          warmTint: 0.22,
        },
        {
          bx: width * 0.27,
          by: height * 0.805,
          x: width * 0.27,
          y: height * 0.805,
          vx: 0,
          vy: 0,
          r: isMobile ? 11 : 14,
          floatAmpX: 10,
          floatAmpY: 14,
          floatSpeed: 0.0014,
          phase: 4.0,
          mass: 0.7,
          material: "porcelain",
          warmTint: 0.12,
        },
        {
          bx: width * 0.86,
          by: height * 0.22,
          x: width * 0.86,
          y: height * 0.22,
          vx: 0,
          vy: 0,
          r: isMobile ? 44 : 82,
          floatAmpX: 16,
          floatAmpY: 18,
          floatSpeed: 0.00065,
          phase: 1.3,
          mass: 1.6,
          material: "glass",
          warmTint: 0.38,
        },
        {
          bx: width * 0.065,
          by: height * 0.67,
          x: width * 0.065,
          y: height * 0.67,
          vx: 0,
          vy: 0,
          r: isMobile ? 15 : 24,
          floatAmpX: 11,
          floatAmpY: 15,
          floatSpeed: 0.00115,
          phase: 5.2,
          mass: 0.9,
          material: "glass",
          warmTint: 0.16,
        },
      ];

      prismBeams = [
        { angle: 0.42, pos: 0.16, width: 170, speed: 0.00045, hue: "pearl", alpha: 0.34 },
        { angle: 0.46, pos: 0.34, width: 130, speed: 0.00055, hue: "lavender", alpha: 0.16 },
        { angle: 0.4, pos: 0.54, width: 210, speed: 0.00038, hue: "amber", alpha: 0.2 },
        { angle: 0.44, pos: 0.74, width: 240, speed: 0.00048, hue: "coral", alpha: 0.26 },
        { angle: 0.39, pos: 0.88, width: 150, speed: 0.0006, hue: "pearl", alpha: 0.3 },
      ];

      dustMotes = [];
      const moteCount = isMobile ? 28 : 54;
      for (let i = 0; i < moteCount; i++) {
        dustMotes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 1.9 + 0.6,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -Math.random() * 0.25 - 0.05,
          phase: Math.random() * Math.PI * 2,
          warm: Math.random() > 0.45,
        });
      }

      const nodeCount = isMobile ? 26 : 44;
      nodes = [];
      pulses = [];
      for (let i = 0; i < nodeCount; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.34,
          r: Math.random() * 2.2 + 1.5,
          verified: Math.random() > 0.62,
          phase: Math.random() * Math.PI * 2,
        });
      }

      silkRibbons = [
        { baseY: height * 0.26, amp: 58, freq: 0.0022, speed: 0.0011, phase: 0.0, warm: false, thickness: 130 },
        { baseY: height * 0.48, amp: 72, freq: 0.0018, speed: 0.00085, phase: 1.7, warm: true, thickness: 185 },
        { baseY: height * 0.68, amp: 64, freq: 0.0025, speed: 0.0013, phase: 3.3, warm: true, thickness: 160 },
        { baseY: height * 0.84, amp: 48, freq: 0.002, speed: 0.00095, phase: 4.8, warm: false, thickness: 120 },
      ];
    };

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initEntities();
    };

    const drawSignatureBackdrop = (warmBoost = 1) => {
      const target = targetThemeRef.current;
      currentRoleTheme.r += (target.r - currentRoleTheme.r) * 0.05;
      currentRoleTheme.g += (target.g - currentRoleTheme.g) * 0.05;
      currentRoleTheme.b += (target.b - currentRoleTheme.b) * 0.05;
      currentRoleTheme.warmth += (target.warmth - currentRoleTheme.warmth) * 0.05;

      const { r, g, b, warmth } = currentRoleTheme;

      ctx.fillStyle = "#ECEEF1";
      ctx.fillRect(0, 0, width, height);

      const coolGrad = ctx.createRadialGradient(
        width * 0.14,
        height * 0.2,
        10,
        width * 0.26,
        height * 0.36,
        Math.max(width, height) * 0.78
      );
      coolGrad.addColorStop(0, "rgba(249, 250, 253, 0.92)");
      coolGrad.addColorStop(0.55, "rgba(232, 236, 243, 0.42)");
      coolGrad.addColorStop(1, "rgba(222, 227, 235, 0)");
      ctx.fillStyle = coolGrad;
      ctx.fillRect(0, 0, width, height);

      const warmX = width * 0.76 + Math.sin(time * 0.0005) * 26;
      const warmY = height * 0.42 + Math.cos(time * 0.0004) * 22;
      const warmRadius = Math.max(width, height) * 0.58;
      const wMul = warmBoost * warmth;

      const warmGrad = ctx.createRadialGradient(warmX, warmY, 10, warmX, warmY, warmRadius);
      warmGrad.addColorStop(0, `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${0.34 * wMul})`);
      warmGrad.addColorStop(0.4, `rgba(248, 177, 149, ${0.22 * wMul})`);
      warmGrad.addColorStop(0.75, `rgba(242, 206, 194, ${0.08 * wMul})`);
      warmGrad.addColorStop(1, "rgba(236, 238, 241, 0)");
      ctx.fillStyle = warmGrad;
      ctx.fillRect(0, 0, width, height);
    };

    const drawLuminousOrb = (s) => {
      ctx.save();

      const shadowOffsetX = s.r * 0.16;
      const shadowOffsetY = s.r * 0.24;
      const shadowGrad = ctx.createRadialGradient(
        s.x + shadowOffsetX,
        s.y + shadowOffsetY,
        s.r * 0.08,
        s.x + shadowOffsetX,
        s.y + shadowOffsetY,
        s.r * 1.36
      );
      if (s.material === "glass") {
        shadowGrad.addColorStop(
          0,
          `rgba(${Math.round(currentRoleTheme.r)}, ${Math.round(currentRoleTheme.g)}, ${Math.round(currentRoleTheme.b)}, 0.18)`
        );
        shadowGrad.addColorStop(0.35, "rgba(130, 138, 154, 0.16)");
        shadowGrad.addColorStop(0.7, "rgba(155, 163, 176, 0.06)");
        shadowGrad.addColorStop(1, "rgba(155, 163, 176, 0)");
      } else {
        shadowGrad.addColorStop(0, "rgba(126, 134, 148, 0.26)");
        shadowGrad.addColorStop(0.55, "rgba(155, 163, 176, 0.10)");
        shadowGrad.addColorStop(1, "rgba(155, 163, 176, 0)");
      }
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(s.x + shadowOffsetX, s.y + shadowOffsetY, s.r * 1.36, 0, Math.PI * 2);
      ctx.fill();

      const lightX = s.x - s.r * 0.35;
      const lightY = s.y - s.r * 0.38;
      const bodyGrad = ctx.createRadialGradient(lightX, lightY, s.r * 0.04, s.x, s.y, s.r);

      if (s.material === "glass") {
        bodyGrad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        bodyGrad.addColorStop(0.38, "rgba(245, 247, 250, 0.56)");
        bodyGrad.addColorStop(0.78, "rgba(224, 230, 239, 0.42)");
        bodyGrad.addColorStop(1, "rgba(255, 255, 255, 0.85)");
      } else {
        bodyGrad.addColorStop(0, "#FFFFFF");
        bodyGrad.addColorStop(0.35, "#F6F7FA");
        bodyGrad.addColorStop(0.76, "#E1E5EC");
        bodyGrad.addColorStop(1, "#CCD2DC");
      }

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();

      const rimGrad = ctx.createRadialGradient(
        s.x + s.r * 0.46,
        s.y + s.r * 0.18,
        s.r * 0.08,
        s.x,
        s.y,
        s.r
      );
      rimGrad.addColorStop(
        0,
        `rgba(${Math.round(currentRoleTheme.r)}, ${Math.round(currentRoleTheme.g)}, ${Math.round(currentRoleTheme.b)}, ${0.14 + s.warmTint * 0.42})`
      );
      rimGrad.addColorStop(0.68, "rgba(255, 142, 112, 0)");
      rimGrad.addColorStop(1, "rgba(255, 142, 112, 0)");
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.material === "glass") {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r - 0.6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
        ctx.lineWidth = Math.max(1.5, s.r * 0.045);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 0.82, Math.PI * 1.12, Math.PI * 1.44);
        ctx.stroke();
      }

      ctx.restore();
    };

    const updateAndDrawShockwaves = () => {
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.radius += sw.speed;
        sw.alpha *= 0.955;

        if (sw.alpha < 0.01 || sw.radius > sw.maxRadius) {
          shockwaves.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${Math.round(currentRoleTheme.r)}, ${Math.round(currentRoleTheme.g)}, ${Math.round(currentRoleTheme.b)}, ${sw.alpha})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        if (sw.radius > 28) {
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius * 0.86, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${sw.alpha * 1.35})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const renderSpheresMode = () => {
      drawSignatureBackdrop(1.0);

      if (pointer.active) {
        const spot = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 260);
        spot.addColorStop(0, "rgba(255, 138, 107, 0.12)");
        spot.addColorStop(0.5, "rgba(255, 255, 255, 0.14)");
        spot.addColorStop(1, "rgba(255, 145, 115, 0)");
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, width, height);
      }

      for (let i = 0; i < spheres.length; i++) {
        const s = spheres[i];
        const targetX = s.bx + Math.sin(time * s.floatSpeed + s.phase) * s.floatAmpX;
        const targetY = s.by + Math.cos(time * s.floatSpeed * 0.9 + s.phase) * s.floatAmpY;

        const springK = 0.024;
        let ax = (targetX - s.x) * springK;
        let ay = (targetY - s.y) * springK;

        const dx = s.x - pointer.x;
        const dy = s.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        const interactRadius = s.r + 185;

        if (dist < interactRadius && dist > 0.01) {
          const force = Math.pow(1 - dist / interactRadius, 2) * (5.6 / s.mass);
          ax += (dx / dist) * force;
          ay += (dy / dist) * force;
        }

        for (let w = 0; w < shockwaves.length; w++) {
          const sw = shockwaves[w];
          const sdx = s.x - sw.x;
          const sdy = s.y - sw.y;
          const sdist = Math.hypot(sdx, sdy);
          if (Math.abs(sdist - sw.radius) < 65 && sdist > 0.01) {
            ax += (sdx / sdist) * (2.4 / s.mass) * sw.alpha;
            ay += (sdy / sdist) * (2.4 / s.mass) * sw.alpha;
          }
        }

        s.vx = (s.vx + ax) * 0.86;
        s.vy = (s.vy + ay) * 0.86;
        s.x += s.vx;
        s.y += s.vy;

        drawLuminousOrb(s);
      }
    };

    const renderCausticsMode = () => {
      drawSignatureBackdrop(0.95);

      const parallaxX = (pointer.x / width - 0.5) * 90;
      const parallaxY = (pointer.y / height - 0.5) * 50;

      ctx.save();

      for (let i = 0; i < prismBeams.length; i++) {
        const b = prismBeams[i];
        const drift = Math.sin(time * b.speed + i * 1.6) * 85;
        const xTop = width * b.pos + drift + parallaxX * (0.4 + i * 0.15);
        const skew = Math.tan(b.angle) * height + parallaxY;
        const w = b.width;

        const grad = ctx.createLinearGradient(xTop - w, 0, xTop + skew + w, height);
        if (b.hue === "coral") {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(0.45, `rgba(255, 132, 102, ${b.alpha})`);
          grad.addColorStop(0.65, `rgba(255, 190, 165, ${b.alpha * 0.7})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else if (b.hue === "amber") {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(0.5, `rgba(255, 212, 168, ${b.alpha})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else if (b.hue === "lavender") {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(0.5, `rgba(196, 204, 238, ${b.alpha})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(0.5, `rgba(255, 255, 255, ${b.alpha * 1.7})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(xTop - w * 0.55, 0);
        ctx.lineTo(xTop + w * 0.55, 0);
        ctx.lineTo(xTop + skew + w * 1.35, height);
        ctx.lineTo(xTop + skew - w * 0.25, height);
        ctx.closePath();
        ctx.fill();
      }

      for (let r = 0; r < 5; r++) {
        const rx = width * (0.18 + r * 0.17) + Math.sin(time * 0.00065 + r) * 45 - parallaxX * 0.35;
        const ry = height * (0.32 + (r % 2) * 0.34) + Math.cos(time * 0.00055 + r) * 32 - parallaxY * 0.35;
        const radius = 130 + Math.sin(time * 0.001 + r * 1.9) * 38;

        ctx.strokeStyle = r >= 3 ? "rgba(255, 138, 107, 0.15)" : "rgba(255, 255, 255, 0.52)";
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(rx, ry, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rx, ry, radius + 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = 0; i < dustMotes.length; i++) {
        const m = dustMotes[i];
        m.x += m.vx + Math.sin(time * 0.001 + m.phase) * 0.15;
        m.y += m.vy;

        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;

        const twinkle = 0.45 + Math.sin(time * 0.003 + m.phase) * 0.45;
        ctx.fillStyle = m.warm
          ? `rgba(255, 132, 102, ${twinkle * 0.55})`
          : `rgba(255, 255, 255, ${twinkle * 0.95})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      spheres.slice(0, 2).forEach((s) => {
        ctx.globalAlpha = 0.72;
        drawLuminousOrb({ ...s, material: "glass" });
        ctx.globalAlpha = 1;
      });

      ctx.restore();
    };

    const renderNodesMode = () => {
      drawSignatureBackdrop(0.88);
      ctx.save();

      const cx = width < 768 ? width * 0.5 : width * 0.28;
      const cy = width < 768 ? height * 0.34 : height * 0.48;
      const baseR = Math.min(width, height) * (width < 768 ? 0.34 : 0.31);

      const ringConfigs = [
        { r: baseR * 0.65, speed: 0.00018, dash: [4, 8], alpha: 0.22, coral: false },
        { r: baseR * 0.95, speed: -0.00014, dash: [18, 10, 2, 10], alpha: 0.26, coral: true },
        { r: baseR * 1.28, speed: 0.0001, dash: [2, 12], alpha: 0.18, coral: false },
      ];

      ringConfigs.forEach((rc, idx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * rc.speed + idx);
        ctx.setLineDash(rc.dash);
        ctx.strokeStyle = rc.coral
          ? `rgba(255, 107, 74, ${rc.alpha})`
          : `rgba(110, 120, 138, ${rc.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, rc.r, 0, Math.PI * 2);
        ctx.stroke();

        const nodeAngle = time * rc.speed * 2.5 + idx * 2.1;
        const ox = Math.cos(nodeAngle) * rc.r;
        const oy = Math.sin(nodeAngle) * rc.r;
        ctx.setLineDash([]);
        ctx.fillStyle = rc.coral ? "#FF6B4A" : "#8A92A0";
        ctx.beginPath();
        ctx.arc(ox, oy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      const maxDist = Math.min(175, width * 0.19);
      const cursorDist = 210;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;

        if (n.x < -20) n.x = width + 20;
        if (n.x > width + 20) n.x = -20;
        if (n.y < -20) n.y = height + 20;
        if (n.y > height + 20) n.y = -20;
      }

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);

          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.25;
            ctx.strokeStyle =
              a.verified && b.verified
                ? `rgba(255, 107, 74, ${alpha * 1.35})`
                : `rgba(110, 120, 136, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();

            if (a.verified && b.verified && pulses.length < 16 && Math.random() < 0.003) {
              pulses.push({
                ax: a.x,
                ay: a.y,
                bx: b.x,
                by: b.y,
                t: 0,
                speed: 0.018 + Math.random() * 0.015,
              });
            }
          }
        }

        const cdist = Math.hypot(a.x - pointer.x, a.y - pointer.y);
        if (cdist < cursorDist) {
          const cAlpha = (1 - cdist / cursorDist) * 0.42;
          ctx.strokeStyle = `rgba(255, 107, 74, ${cAlpha})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += p.speed;
        if (p.t >= 1) {
          pulses.splice(i, 1);
          continue;
        }
        const px = p.ax + (p.bx - p.ax) * p.t;
        const py = p.ay + (p.by - p.ay) * p.t;

        const glow = ctx.createRadialGradient(px, py, 0, px, py, 10);
        glow.addColorStop(0, "rgba(255, 107, 74, 0.9)");
        glow.addColorStop(1, "rgba(255, 107, 74, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.verified) {
          const haloR = n.r * (2.4 + Math.sin(time * 0.003 + n.phase) * 0.6);
          ctx.fillStyle = "rgba(255, 107, 74, 0.16)";
          ctx.beginPath();
          ctx.arc(n.x, n.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.verified ? "rgba(255, 107, 74, 0.78)" : "rgba(116, 125, 140, 0.48)";
        ctx.fill();
      }

      ctx.restore();
    };

    const renderAuroraMode = () => {
      drawSignatureBackdrop(1.12);
      ctx.save();

      const aura1X = width * 0.76 + Math.sin(time * 0.00055) * (width * 0.09);
      const aura1Y = height * 0.38 + Math.cos(time * 0.00045) * (height * 0.09);
      const aura1R = Math.max(width, height) * (0.46 + Math.sin(time * 0.0009) * 0.05);

      const g1 = ctx.createRadialGradient(aura1X, aura1Y, 10, aura1X, aura1Y, aura1R);
      g1.addColorStop(0, "rgba(255, 122, 92, 0.36)");
      g1.addColorStop(0.55, "rgba(250, 186, 166, 0.16)");
      g1.addColorStop(1, "rgba(236, 238, 241, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      for (let r = 0; r < silkRibbons.length; r++) {
        const ribbon = silkRibbons[r];
        ctx.beginPath();

        const step = 28;
        for (let x = -step; x <= width + step; x += step) {
          const wave1 = Math.sin(x * ribbon.freq + time * ribbon.speed + ribbon.phase) * ribbon.amp;
          const wave2 =
            Math.cos(x * ribbon.freq * 0.55 - time * ribbon.speed * 0.7) * (ribbon.amp * 0.45);

          const dist = Math.hypot(x - pointer.x, ribbon.baseY + wave1 - pointer.y);
          let magneticOffset = 0;
          if (dist < 260) {
            const dy = ribbon.baseY + wave1 - pointer.y;
            magneticOffset = Math.pow(1 - dist / 260, 2) * (dy > 0 ? 48 : -48);
          }

          const y = ribbon.baseY + wave1 + wave2 + magneticOffset;
          if (x === -step) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.lineCap = "round";
        ctx.lineWidth = ribbon.thickness;
        ctx.strokeStyle = ribbon.warm
          ? "rgba(255, 146, 118, 0.11)"
          : "rgba(255, 255, 255, 0.42)";
        ctx.stroke();

        ctx.lineWidth = 1.2;
        ctx.strokeStyle = ribbon.warm
          ? "rgba(255, 122, 92, 0.18)"
          : "rgba(255, 255, 255, 0.65)";
        ctx.stroke();
      }

      const cursorSpot = ctx.createRadialGradient(pointer.x, pointer.y, 10, pointer.x, pointer.y, 320);
      cursorSpot.addColorStop(0, "rgba(255, 118, 84, 0.22)");
      cursorSpot.addColorStop(0.5, "rgba(255, 178, 154, 0.08)");
      cursorSpot.addColorStop(1, "rgba(255, 168, 142, 0)");
      ctx.fillStyle = cursorSpot;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();
    };

    let lastTimestamp = 0;
    const animate = (timestamp) => {
      const dt = timestamp - lastTimestamp || 16.6;
      lastTimestamp = timestamp;
      time += dt;

      pointer.x += (pointer.tx - pointer.x) * 0.1;
      pointer.y += (pointer.ty - pointer.y) * 0.1;
      pointer.pulse *= 0.92;

      const activeMode = modeRef.current;
      if (activeMode === "spheres") {
        renderSpheresMode();
      } else if (activeMode === "caustics") {
        renderCausticsMode();
      } else if (activeMode === "nodes") {
        renderNodesMode();
      } else if (activeMode === "aurora") {
        renderAuroraMode();
      }

      updateAndDrawShockwaves();
      animFrameId = requestAnimationFrame(animate);
    };

    const handlePointerMove = (e) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
    };

    const handleCanvasClick = (e) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.pulse = 1.4;
      spawnShockwave(e.clientX, e.clientY, 1.0);
    };

    triggerActionsRef.current = {
      triggerPulse(x, y, strength = 1, burstNodes = false) {
        pointer.pulse = 1.6;
        spawnShockwave(x, y, strength);
        if (burstNodes && modeRef.current === "nodes") {
          for (let i = 0; i < Math.min(10, nodes.length - 1); i++) {
            pulses.push({
              ax: nodes[i].x,
              ay: nodes[i].y,
              bx: nodes[i + 1].x,
              by: nodes[i + 1].y,
              t: 0,
              speed: 0.024,
            });
          }
        }
      },
    };

    resizeCanvas();
    animFrameId = requestAnimationFrame(animate);

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerdown", handleCanvasClick);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerdown", handleCanvasClick);
      triggerActionsRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 h-full w-full cursor-crosshair pointer-events-auto"
    />
  );
}
