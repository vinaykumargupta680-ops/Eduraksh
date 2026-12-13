import { useEffect, useRef } from "react";

const ROLE_THEMES = {
  College: { r: 29, g: 78, b: 216, warmth: 1.0 },
  Student: { r: 59, g: 130, b: 246, warmth: 1.08 },
  Admin: { r: 224, g: 162, b: 84, warmth: 0.96 },
};

function traceRoundedRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Full-viewport interactive optical canvas powering 4 Education-themed ambient login backdrops:
 * 1. Floating Student, College & Academic Emblems ('education')
 * 2. Prismatic Light Caustics ('caustics')
 * 3. Academic Trust Constellation ('nodes')
 * 4. Liquid Silk & Mint Aura ('aurora')
 */
export default function AmbientCanvas({
  mode = "education",
  activeRole = "College",
  pulseTrigger = null,
  studyGlow = false,
}) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);
  const studyGlowRef = useRef(studyGlow);
  const targetThemeRef = useRef({ ...(ROLE_THEMES[activeRole] || ROLE_THEMES.College) });
  const triggerActionsRef = useRef(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    studyGlowRef.current = studyGlow;
  }, [studyGlow]);

  useEffect(() => {
    targetThemeRef.current = { ...(ROLE_THEMES[activeRole] || ROLE_THEMES.College) };
  }, [activeRole]);

  useEffect(() => {
    if (!pulseTrigger || !triggerActionsRef.current) return;
    triggerActionsRef.current.triggerPulse(
      pulseTrigger.x,
      pulseTrigger.y,
      pulseTrigger.strength ?? 1,
      pulseTrigger.burstNodes ?? false,
      pulseTrigger.comet ?? false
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
    let comets = [];
    let birds = [];
    let eduObjects = [];
    let eduSparks = [];
    let prismBeams = [];
    let dustMotes = [];
    let nodes = [];
    let pulses = [];
    let silkRibbons = [];
    let duskBlend = 0;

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

    const spawnVerificationComet = (targetX, targetY) => {
      const startX = width < 768 ? width * 0.5 : width * 0.365;
      const startY = height - (width < 768 ? 140 : 210);
      comets.push({
        sx: startX,
        sy: startY,
        tx: targetX ?? width * 0.72,
        ty: targetY ?? height * 0.48,
        t: 0,
        speed: 0.022,
      });
    };

    const initEntities = () => {
      const minDim = Math.min(width, height);
      const isMobile = width < 768;

      // 1. Sculpted Education, Student & College Glass Emblems
      eduObjects = [
        {
          // Large Hero Academic Graduation Crest Medallion behind headline
          kind: "gradCapMedallion",
          bx: isMobile ? width * 0.24 : width * 0.175,
          by: isMobile ? height * 0.25 : height * 0.37,
          x: isMobile ? width * 0.24 : width * 0.175,
          y: isMobile ? height * 0.25 : height * 0.37,
          vx: 0,
          vy: 0,
          r: isMobile ? minDim * 0.22 : Math.min(width * 0.118, 166),
          floatAmpX: 11,
          floatAmpY: 15,
          floatSpeed: 0.00072,
          phase: 0.4,
          mass: 2.3,
          tiltBase: -0.05,
          tiltAmp: 0.03,
          material: "porcelain",
          warmTint: 0.1,
        },
        {
          // Floating Frosted APAAR Student ID Pass Card in midground
          kind: "studentIdCard",
          bx: isMobile ? width * 0.24 : width * 0.525,
          by: isMobile ? height * 0.85 : height * 0.76,
          x: isMobile ? width * 0.24 : width * 0.525,
          y: isMobile ? height * 0.85 : height * 0.76,
          vx: 0,
          vy: 0,
          r: isMobile ? 36 : 74,
          floatAmpX: 13,
          floatAmpY: 12,
          floatSpeed: 0.001,
          phase: 2.1,
          mass: 1.3,
          tiltBase: -0.08,
          tiltAmp: 0.045,
          material: "glass",
          warmTint: 0.22,
        },
        {
          // Small Open Book Knowledge Tile bottom-left
          kind: "openBook",
          bx: isMobile ? width * 0.8 : width * 0.27,
          by: isMobile ? height * 0.88 : height * 0.81,
          x: isMobile ? width * 0.8 : width * 0.27,
          y: isMobile ? height * 0.88 : height * 0.81,
          vx: 0,
          vy: 0,
          r: isMobile ? 20 : 28,
          floatAmpX: 10,
          floatAmpY: 13,
          floatSpeed: 0.00135,
          phase: 4.0,
          mass: 0.75,
          tiltBase: 0.1,
          tiltAmp: 0.06,
          material: "porcelain",
          warmTint: 0.14,
        },
        {
          // University / College Campus Columns Glass Medallion behind auth card corner
          kind: "collegeCampus",
          bx: isMobile ? width * 0.85 : width * 0.86,
          by: isMobile ? height * 0.16 : height * 0.22,
          x: isMobile ? width * 0.85 : width * 0.86,
          y: isMobile ? height * 0.16 : height * 0.22,
          vx: 0,
          vy: 0,
          r: isMobile ? 38 : 82,
          floatAmpX: 15,
          floatAmpY: 17,
          floatSpeed: 0.00065,
          phase: 1.3,
          mass: 1.6,
          tiltBase: 0.06,
          tiltAmp: 0.035,
          material: "glass",
          warmTint: 0.36,
        },
        {
          // Floating Degree Certificate / Academic Seal mid-left
          kind: "diplomaScroll",
          bx: isMobile ? width * 0.12 : width * 0.068,
          by: isMobile ? height * 0.44 : height * 0.67,
          x: isMobile ? width * 0.12 : width * 0.068,
          y: isMobile ? height * 0.44 : height * 0.67,
          vx: 0,
          vy: 0,
          r: isMobile ? 20 : 34,
          floatAmpX: 11,
          floatAmpY: 14,
          floatSpeed: 0.00112,
          phase: 5.2,
          mass: 0.9,
          tiltBase: -0.1,
          tiltAmp: 0.055,
          material: "glass",
          warmTint: 0.18,
        },
      ];

      // Floating miniature academic knowledge motes (diamonds, book Vs, degree dots)
      eduSparks = [];
      const sparkCount = isMobile ? 14 : 24;
      for (let i = 0; i < sparkCount; i++) {
        eduSparks.push({
          x: Math.random() * width,
          y: Math.random() * height,
          size: Math.random() * 4 + 3.5,
          vx: (Math.random() - 0.5) * 0.18,
          vy: -Math.random() * 0.22 - 0.06,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.012,
          shape: i % 3 === 0 ? "capDiamond" : i % 3 === 1 ? "bookV" : "mintDot",
          phase: Math.random() * Math.PI * 2,
          gold: i % 5 === 0,
        });
      }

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

      // Graceful campus swallows gliding across the upper skyline
      birds = [
        { x: width * 0.24, y: height * 0.64, vx: 0.28, vy: -0.04, size: 7, phase: 0.2 },
        { x: width * 0.29, y: height * 0.61, vx: 0.31, vy: -0.03, size: 5.5, phase: 1.4 },
        { x: width * 0.46, y: height * 0.58, vx: 0.24, vy: -0.02, size: 6, phase: 2.7 },
        { x: width * 0.52, y: height * 0.63, vx: 0.27, vy: -0.035, size: 4.8, phase: 3.9 },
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

    const drawCollegeCampusSkyline = (warmth = 1) => {
      const px = width > 0 ? pointer.x / width - 0.5 : 0;
      const isMobile = width < 768;
      const s = isMobile ? Math.max(0.58, width / 620) : Math.min(1.12, Math.max(0.82, width / 1280));
      const baseY = height;

      ctx.save();

      // 1. Distant Soft Campus Quad Tree Canopy & Dome Horizon
      const farShift = -px * 8;
      ctx.fillStyle = "rgba(11, 29, 58, 0.065)";
      ctx.beginPath();
      ctx.moveTo(-40, baseY);
      const canopyPoints = [
        [0.02, 108],
        [0.08, 126],
        [0.14, 102],
        [0.21, 134],
        [0.29, 98],
        [0.44, 114],
        [0.52, 138],
        [0.64, 104],
        [0.74, 128],
        [0.86, 102],
        [0.95, 124],
        [1.03, 96],
      ];
      canopyPoints.forEach(([xPct, hPx]) => {
        ctx.lineTo(width * xPct + farShift, baseY - hPx * s);
      });
      ctx.lineTo(width + 40, baseY);
      ctx.closePath();
      ctx.fill();

      // 2. Main University / College Campus Buildings (Left Wing, Clocktower Hall, Right Wing)
      const midShift = -px * 16;
      const hallCenterX = (isMobile ? width * 0.5 : width * 0.365) + midShift;

      const buildGrad = ctx.createLinearGradient(0, baseY - 240 * s, 0, baseY);
      buildGrad.addColorStop(0, "rgba(11, 29, 58, 0.17)");
      buildGrad.addColorStop(0.6, "rgba(29, 78, 216, 0.13)");
      buildGrad.addColorStop(1, "rgba(11, 29, 58, 0.2)");

      // Left Academic Library Wing
      const libX = hallCenterX - 300 * s;
      const libW = 165 * s;
      const libH = 92 * s;
      ctx.fillStyle = buildGrad;
      traceRoundedRect(ctx, libX, baseY - libH, libW, libH, 4 * s);
      ctx.fill();

      // Pitched Roof Cornice on Library Wing
      ctx.beginPath();
      ctx.moveTo(libX - 8 * s, baseY - libH);
      ctx.lineTo(libX + libW * 0.5, baseY - libH - 26 * s);
      ctx.lineTo(libX + libW + 8 * s, baseY - libH);
      ctx.closePath();
      ctx.fillStyle = "rgba(11, 29, 58, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Glowing Study Windows on Left Library Wing (warm near cursor or in Study Dusk)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) {
          const wx = libX + (18 + col * 28) * s;
          const wy = baseY - libH + (18 + row * 28) * s;
          const glowPhase = Math.sin(time * 0.0012 + col * 0.9 + row) * 0.5 + 0.5;
          const nearCursor = pointer.active
            ? Math.max(0, 1 - Math.hypot(pointer.x - wx, pointer.y - wy) / 140)
            : 0;
          const amberBoost = duskBlend * 0.38 + nearCursor * 0.45;
          ctx.fillStyle =
            (col + row) % 2 === 0 || amberBoost > 0.2
              ? `rgba(244, 185, 117, ${(0.24 + glowPhase * 0.14 + amberBoost) * warmth})`
              : `rgba(147, 197, 253, ${0.24 + glowPhase * 0.12})`;
          traceRoundedRect(ctx, wx, wy, 14 * s, 18 * s, 4 * s);
          ctx.fill();
        }
      }

      // Connector Cloister Walkways
      ctx.fillStyle = "rgba(11, 29, 58, 0.12)";
      ctx.fillRect(libX + libW - 4 * s, baseY - 56 * s, 42 * s, 56 * s);

      // Center Heritage College Clocktower & Classical Portico
      const towerW = 54 * s;
      const towerH = 212 * s;
      const towerX = hallCenterX - towerW / 2;

      // Clocktower Shaft
      ctx.fillStyle = buildGrad;
      ctx.fillRect(towerX, baseY - towerH, towerW, towerH);

      // Clocktower Cupola Dome & Finial Spire
      ctx.beginPath();
      ctx.moveTo(towerX - 5 * s, baseY - towerH);
      ctx.quadraticCurveTo(hallCenterX, baseY - towerH - 34 * s, towerX + towerW + 5 * s, baseY - towerH);
      ctx.closePath();
      ctx.fillStyle = "rgba(11, 29, 58, 0.19)";
      ctx.fill();

      const spireTopY = baseY - towerH - 48 * s;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hallCenterX, baseY - towerH - 25 * s);
      ctx.lineTo(hallCenterX, spireTopY);
      ctx.stroke();

      // Fluttering Emerald & Gold Campus Pennant Flag at Spire Peak
      const wave1 = Math.sin(time * 0.005) * 3.5 * s;
      const wave2 = Math.cos(time * 0.005) * 4 * s;
      ctx.beginPath();
      ctx.moveTo(hallCenterX, spireTopY + 2 * s);
      ctx.quadraticCurveTo(
        hallCenterX + 14 * s,
        spireTopY - 2 * s + wave1,
        hallCenterX + 26 * s,
        spireTopY + 4 * s + wave2
      );
      ctx.lineTo(hallCenterX + 21 * s, spireTopY + 10 * s + wave2 * 0.7);
      ctx.quadraticCurveTo(
        hallCenterX + 12 * s,
        spireTopY + 7 * s + wave1,
        hallCenterX,
        spireTopY + 13 * s
      );
      ctx.closePath();
      ctx.fillStyle = duskBlend > 0.3 ? "rgba(244, 185, 117, 0.78)" : "rgba(29, 78, 216, 0.58)";
      ctx.fill();

      // Illuminated Campus Clock Face with Real-Time Hands + Interactive Chime Pulse
      const clockY = baseY - towerH + 30 * s;
      const clockR = 13 * s;
      const clockHover = pointer.active
        ? Math.max(0, 1 - Math.hypot(pointer.x - hallCenterX, pointer.y - clockY) / 120)
        : 0;

      if (clockHover > 0.1 || duskBlend > 0.15) {
        const ringR = clockR + 6 * s + (Math.sin(time * 0.004) * 0.5 + 0.5) * 14 * s;
        ctx.strokeStyle = `rgba(244, 185, 117, ${(clockHover * 0.5 + duskBlend * 0.25)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(hallCenterX, clockY, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = `rgba(244, 185, 117, ${(0.42 + duskBlend * 0.35 + clockHover * 0.3) * warmth})`;
      ctx.beginPath();
      ctx.arc(hallCenterX, clockY, clockR + 3 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.arc(hallCenterX, clockY, clockR, 0, Math.PI * 2);
      ctx.fill();

      const now = new Date();
      const hourAngle = ((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6) - Math.PI / 2;
      const minAngle = (now.getMinutes() + now.getSeconds() / 60) * (Math.PI / 30) - Math.PI / 2;

      ctx.strokeStyle = "rgba(11, 29, 58, 0.78)";
      ctx.lineWidth = Math.max(1.1, 1.35 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hallCenterX, clockY);
      ctx.lineTo(
        hallCenterX + Math.cos(hourAngle) * clockR * 0.5,
        clockY + Math.sin(hourAngle) * clockR * 0.5
      );
      ctx.moveTo(hallCenterX, clockY);
      ctx.lineTo(
        hallCenterX + Math.cos(minAngle) * clockR * 0.72,
        clockY + Math.sin(minAngle) * clockR * 0.72
      );
      ctx.stroke();

      // Main Classical Hall Body + Triangular Pediment + 6 Pillars
      const hallW = 216 * s;
      const hallH = 114 * s;
      const hallX = hallCenterX - hallW / 2;

      ctx.fillStyle = buildGrad;
      ctx.fillRect(hallX, baseY - hallH, hallW, hallH);

      // Triangular Classical Pediment Roof
      ctx.beginPath();
      ctx.moveTo(hallCenterX, baseY - hallH - 36 * s);
      ctx.lineTo(hallX + hallW + 10 * s, baseY - hallH);
      ctx.lineTo(hallX - 10 * s, baseY - hallH);
      ctx.closePath();
      ctx.fillStyle = "rgba(11, 29, 58, 0.18)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Pediment Inner Mint Crest Accent
      ctx.fillStyle = "rgba(147, 197, 253, 0.48)";
      ctx.beginPath();
      ctx.arc(hallCenterX, baseY - hallH - 12 * s, 5.5 * s, 0, Math.PI * 2);
      ctx.fill();

      // 6 Architectural Pillars across Portico
      const pillarTopY = baseY - hallH + 10 * s;
      const pillarH = hallH - 22 * s;
      for (let p = 0; p < 6; p++) {
        const pxPos = hallX + (20 + p * 33) * s;
        ctx.fillStyle = "rgba(240, 246, 255, 0.5)";
        ctx.fillRect(pxPos, pillarTopY, 8 * s, pillarH);
        ctx.fillStyle = "rgba(11, 29, 58, 0.14)";
        ctx.fillRect(pxPos + 5 * s, pillarTopY, 3 * s, pillarH);
      }

      // Grand Arched Entrance Portal
      ctx.fillStyle = "rgba(11, 29, 58, 0.24)";
      traceRoundedRect(ctx, hallCenterX - 16 * s, baseY - 46 * s, 32 * s, 46 * s, 16 * s);
      ctx.fill();

      // Right Engineering & Academic Innovation Wing (extending softly behind right card)
      const rightStartX = hallX + hallW + 24 * s;
      ctx.fillStyle = "rgba(11, 29, 58, 0.11)";
      ctx.fillRect(hallX + hallW - 2 * s, baseY - 58 * s, 30 * s, 58 * s);

      const block1W = 190 * s;
      const block1H = 104 * s;
      ctx.fillStyle = buildGrad;
      traceRoundedRect(ctx, rightStartX, baseY - block1H, block1W, block1H, 4 * s);
      ctx.fill();

      // Modern Glass Ribbon Floors on Right Wing
      for (let f = 0; f < 3; f++) {
        const fy = baseY - block1H + (18 + f * 24) * s;
        ctx.fillStyle = f === 1 ? "rgba(244, 185, 117, 0.24)" : "rgba(147, 197, 253, 0.26)";
        traceRoundedRect(ctx, rightStartX + 14 * s, fy, block1W - 28 * s, 10 * s, 3 * s);
        ctx.fill();
      }

      // Far-Right Campus Science Dome Pavilion
      const sciX = rightStartX + block1W + 18 * s;
      const sciW = 140 * s;
      const sciH = 82 * s;
      ctx.fillStyle = buildGrad;
      ctx.fillRect(sciX, baseY - sciH, sciW, sciH);

      ctx.beginPath();
      ctx.arc(sciX + sciW * 0.5, baseY - sciH, 34 * s, Math.PI, 0);
      ctx.fillStyle = "rgba(29, 78, 216, 0.14)";
      ctx.fill();

      // 3. Soft Campus Quad Trees & Courtyard Pathway Mist
      const treePositions = [
        { x: libX - 24 * s, r: 22 * s },
        { x: hallX - 18 * s, r: 20 * s },
        { x: hallX + hallW + 14 * s, r: 19 * s },
        { x: rightStartX + block1W + 8 * s, r: 23 * s },
      ];
      treePositions.forEach((tr) => {
        ctx.fillStyle = "rgba(29, 78, 216, 0.14)";
        ctx.beginPath();
        ctx.arc(tr.x, baseY - tr.r * 1.15, tr.r, 0, Math.PI * 2);
        ctx.arc(tr.x - tr.r * 0.55, baseY - tr.r * 0.75, tr.r * 0.72, 0, Math.PI * 2);
        ctx.arc(tr.x + tr.r * 0.55, baseY - tr.r * 0.75, tr.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      });

      // Campus Courtyard Lantern Lights
      const lanterns = [
        libX + 20 * s,
        hallX - 10 * s,
        hallCenterX - 42 * s,
        hallCenterX + 42 * s,
        rightStartX + 30 * s,
      ];
      lanterns.forEach((lx, idx) => {
        const lPulse = 0.55 + Math.sin(time * 0.003 + idx * 1.4) * 0.25 + duskBlend * 0.35;
        const lGrad = ctx.createRadialGradient(lx, baseY - 12 * s, 0, lx, baseY - 12 * s, 16 * s);
        lGrad.addColorStop(0, `rgba(244, 185, 117, ${0.75 * lPulse})`);
        lGrad.addColorStop(1, "rgba(244, 185, 117, 0)");
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.arc(lx, baseY - 12 * s, 16 * s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Graceful Campus Birds Gliding Over Horizon
      birds.forEach((b) => {
        b.x += b.vx;
        b.y += b.vy + Math.sin(time * 0.0015 + b.phase) * 0.06;
        if (b.x > width + 40) {
          b.x = -30;
          b.y = height * (0.55 + ((b.phase * 0.07) % 0.14));
        }
        const flap = Math.sin(time * 0.0065 + b.phase) * (b.size * 0.55);
        ctx.strokeStyle = "rgba(11, 29, 58, 0.34)";
        ctx.lineWidth = 1.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.x - b.size, b.y - flap);
        ctx.quadraticCurveTo(b.x - b.size * 0.45, b.y - b.size * 0.45, b.x, b.y);
        ctx.quadraticCurveTo(b.x + b.size * 0.45, b.y - b.size * 0.45, b.x + b.size, b.y - flap);
        ctx.stroke();
      });

      // Campus Ground Blending Mist
      const groundMist = ctx.createLinearGradient(0, baseY - 38 * s, 0, baseY);
      groundMist.addColorStop(0, "rgba(182, 199, 223, 0)");
      groundMist.addColorStop(1, duskBlend > 0.2 ? "rgba(146, 168, 201, 0.52)" : "rgba(164, 184, 212, 0.45)");
      ctx.fillStyle = groundMist;
      ctx.fillRect(0, baseY - 38 * s, width, 38 * s);

      ctx.restore();
    };

    const drawSignatureBackdrop = (warmBoost = 1) => {
      const target = targetThemeRef.current;
      currentRoleTheme.r += (target.r - currentRoleTheme.r) * 0.05;
      currentRoleTheme.g += (target.g - currentRoleTheme.g) * 0.05;
      currentRoleTheme.b += (target.b - currentRoleTheme.b) * 0.05;
      currentRoleTheme.warmth += (target.warmth - currentRoleTheme.warmth) * 0.05;
      duskBlend += ((studyGlowRef.current ? 1 : 0) - duskBlend) * 0.045;

      const { r, g, b, warmth } = currentRoleTheme;

      ctx.fillStyle = duskBlend > 0.02 ? "#A8BAD4" : "#B6C7DF";
      ctx.fillRect(0, 0, width, height);

      if (duskBlend > 0.01) {
        const duskOverlay = ctx.createLinearGradient(0, 0, 0, height);
        duskOverlay.addColorStop(0, `rgba(11, 29, 58, ${0.18 * duskBlend})`);
        duskOverlay.addColorStop(0.65, `rgba(244, 185, 117, ${0.14 * duskBlend})`);
        duskOverlay.addColorStop(1, `rgba(11, 29, 58, ${0.22 * duskBlend})`);
        ctx.fillStyle = duskOverlay;
        ctx.fillRect(0, 0, width, height);
      }

      const coolGrad = ctx.createRadialGradient(
        width * 0.14,
        height * 0.2,
        10,
        width * 0.26,
        height * 0.36,
        Math.max(width, height) * 0.78
      );
      coolGrad.addColorStop(0, "rgba(230, 238, 252, 0.74)");
      coolGrad.addColorStop(0.55, "rgba(190, 208, 234, 0.36)");
      coolGrad.addColorStop(1, "rgba(166, 189, 221, 0)");
      ctx.fillStyle = coolGrad;
      ctx.fillRect(0, 0, width, height);

      const warmX = width * 0.76 + Math.sin(time * 0.0005) * 26;
      const warmY = height * 0.42 + Math.cos(time * 0.0004) * 22;
      const warmRadius = Math.max(width, height) * 0.58;
      const wMul = warmBoost * warmth;

      const warmGrad = ctx.createRadialGradient(warmX, warmY, 10, warmX, warmY, warmRadius);
      warmGrad.addColorStop(0, `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${0.32 * wMul})`);
      warmGrad.addColorStop(0.4, `rgba(147, 197, 253, ${0.28 * wMul})`);
      warmGrad.addColorStop(0.75, `rgba(216, 229, 249, ${0.12 * wMul})`);
      warmGrad.addColorStop(1, "rgba(182, 199, 223, 0)");
      ctx.fillStyle = warmGrad;
      ctx.fillRect(0, 0, width, height);

      drawCollegeCampusSkyline(warmth);
      drawFloating3DWireframes();
    };

    // Real-time perspective-projected 3D Octahedron & Prism Lattice floating in background
    const OCTA_VERTS = [
      [0, -1.15, 0],
      [1, 0, 0],
      [0, 0, 1],
      [-1, 0, 0],
      [0, 0, -1],
      [0, 1.15, 0],
    ];
    const OCTA_EDGES = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [5, 1], [5, 2], [5, 3], [5, 4],
      [1, 2], [2, 3], [3, 4], [4, 1],
    ];
    const CUBE_VERTS = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ];
    const CUBE_EDGES = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const projectWireframe = (verts, edges, cx, cy, scale, rx, ry, rz, colorBase, alphaBase) => {
      const cosX = Math.cos(rx), sinX = Math.sin(rx);
      const cosY = Math.cos(ry), sinY = Math.sin(ry);
      const cosZ = Math.cos(rz), sinZ = Math.sin(rz);
      const focal = 4.2;

      const pts = verts.map(([x0, y0, z0]) => {
        const y1 = y0 * cosX - z0 * sinX;
        const z1 = y0 * sinX + z0 * cosX;
        const x2 = x0 * cosY + z1 * sinY;
        const z2 = -x0 * sinY + z1 * cosY;
        const x3 = x2 * cosZ - y1 * sinZ;
        const y3 = x2 * sinZ + y1 * cosZ;
        const p = focal / (focal + z2);
        return {
          sx: cx + x3 * scale * p,
          sy: cy + y3 * scale * p,
          z: z2,
          p,
        };
      });

      ctx.save();
      edges.forEach(([i, j]) => {
        const a = pts[i];
        const b = pts[j];
        const zAvg = (a.z + b.z) * 0.5;
        const depthAlpha = Math.max(0.05, Math.min(0.42, alphaBase * (1 - zAvg * 0.35)));
        ctx.strokeStyle = `rgba(${colorBase}, ${depthAlpha.toFixed(3)})`;
        ctx.lineWidth = zAvg < 0 ? 1.45 : 0.85;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      });

      pts.forEach((pt) => {
        if (pt.z < 0.25) {
          ctx.fillStyle = `rgba(147, 197, 253, ${(alphaBase * 1.4).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 2.2 * pt.p, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
    };

    const drawFloating3DWireframes = () => {
      const px = width > 0 ? pointer.x / width - 0.5 : 0;
      const py = height > 0 ? pointer.y / height - 0.5 : 0;
      const isMobile = width < 768;

      // Upper-center rotating Crystal Octahedron
      projectWireframe(
        OCTA_VERTS,
        OCTA_EDGES,
        (isMobile ? width * 0.78 : width * 0.48) - px * 28,
        (isMobile ? height * 0.14 : height * 0.22) - py * 20 + Math.sin(time * 0.001) * 8,
        isMobile ? 22 : 34,
        time * 0.00052 + py * 0.65,
        time * 0.00075 + px * 0.75,
        time * 0.0003,
        "29, 78, 216",
        0.24
      );

      // Mid-right / lower subtle rotating Glass Cube
      if (!isMobile || width >= 340) {
        projectWireframe(
          CUBE_VERTS,
          CUBE_EDGES,
          (isMobile ? width * 0.18 : width * 0.62) + px * 22,
          (isMobile ? height * 0.76 : height * 0.55) + py * 18 + Math.cos(time * 0.00085) * 7,
          isMobile ? 16 : 26,
          time * 0.00042 - py * 0.55,
          time * 0.00062 - px * 0.65,
          0.35 + time * 0.0002,
          "11, 29, 58",
          0.18
        );
      }
    };

    const drawEduEmblem = (s) => {
      const tilt = s.tiltBase + Math.sin(time * s.floatSpeed * 0.9 + s.phase) * s.tiltAmp;
      const relX = width > 0 ? Math.max(-1, Math.min(1, (pointer.x - s.x) / (width * 0.42))) : 0;
      const relY = height > 0 ? Math.max(-1, Math.min(1, (pointer.y - s.y) / (height * 0.42))) : 0;
      const yaw3D = relX * 0.18 + Math.sin(time * s.floatSpeed * 1.1 + s.phase) * 0.09;
      const pitch3D = relY * 0.16 + Math.cos(time * s.floatSpeed * 0.95 + s.phase) * 0.08;
      const scaleX3D = 1 - Math.min(0.18, Math.abs(yaw3D) * 0.42);
      const scaleY3D = 1 - Math.min(0.16, Math.abs(pitch3D) * 0.36);

      if (s.kind === "studentIdCard") {
        const cardW = s.r * 2.18;
        const cardH = s.r * 1.38;
        const cornerR = Math.max(12, s.r * 0.24);

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(tilt);
        ctx.transform(scaleX3D, pitch3D * 0.12, -yaw3D * 0.12, scaleY3D, 0, 0);

        // Soft caustic ground shadow under Student ID card
        const shadowGrad = ctx.createRadialGradient(
          s.r * 0.14 - yaw3D * 18,
          s.r * 0.24 - pitch3D * 18,
          s.r * 0.1,
          s.r * 0.14 - yaw3D * 18,
          s.r * 0.24 - pitch3D * 18,
          s.r * 1.48
        );
        shadowGrad.addColorStop(0, "rgba(11, 29, 58, 0.22)");
        shadowGrad.addColorStop(0.55, "rgba(29, 78, 216, 0.1)");
        shadowGrad.addColorStop(1, "rgba(29, 78, 216, 0)");
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(s.r * 0.12, s.r * 0.28, cardW * 0.62, cardH * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();

        // Frosted glass card surface
        const cardGrad = ctx.createLinearGradient(-cardW / 2, -cardH / 2, cardW / 2, cardH / 2);
        cardGrad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
        cardGrad.addColorStop(0.55, "rgba(239, 245, 255, 0.65)");
        cardGrad.addColorStop(1, "rgba(208, 225, 250, 0.52)");

        traceRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, cornerR);
        ctx.fillStyle = cardGrad;
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Student Avatar Emblem (Left)
        const avX = -cardW * 0.26;
        const avY = -cardH * 0.04;
        const avR = cardH * 0.22;
        ctx.fillStyle = "rgba(147, 197, 253, 0.45)";
        ctx.beginPath();
        ctx.arc(avX, avY, avR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(11, 29, 58, 0.42)";
        ctx.beginPath();
        ctx.arc(avX, avY - avR * 0.18, avR * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(avX, avY + avR * 0.56, avR * 0.55, Math.PI * 1.15, Math.PI * 1.85);
        ctx.fill();

        // Gold Verified Dot + Credential Lines (Right)
        ctx.fillStyle = "rgba(244, 185, 117, 0.92)";
        ctx.beginPath();
        ctx.arc(-cardW * 0.02, -cardH * 0.22, cardH * 0.055, 0, Math.PI * 2);
        ctx.fill();

        traceRoundedRect(ctx, cardW * 0.06, -cardH * 0.26, cardW * 0.34, cardH * 0.08, 4);
        ctx.fillStyle = "rgba(29, 78, 216, 0.28)";
        ctx.fill();

        traceRoundedRect(ctx, -cardW * 0.04, -cardH * 0.04, cardW * 0.44, cardH * 0.09, 4);
        ctx.fillStyle = "rgba(11, 29, 58, 0.22)";
        ctx.fill();

        traceRoundedRect(ctx, -cardW * 0.04, cardH * 0.14, cardW * 0.3, cardH * 0.075, 4);
        ctx.fillStyle = "rgba(29, 78, 216, 0.16)";
        ctx.fill();

        // Bottom-right miniature 2x2 QR mark
        const qrS = cardH * 0.08;
        const qrX = cardW * 0.28;
        const qrY = cardH * 0.12;
        ctx.fillStyle = "rgba(11, 29, 58, 0.25)";
        ctx.fillRect(qrX, qrY, qrS, qrS);
        ctx.fillRect(qrX + qrS * 1.35, qrY, qrS, qrS);
        ctx.fillRect(qrX, qrY + qrS * 1.35, qrS, qrS);
        ctx.fillStyle = "rgba(29, 78, 216, 0.45)";
        ctx.fillRect(qrX + qrS * 1.35, qrY + qrS * 1.35, qrS, qrS);

        ctx.restore();
        return;
      }

      ctx.save();

      // 1. Caustic Ground Shadow under Medallion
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
          `rgba(${Math.round(currentRoleTheme.r)}, ${Math.round(currentRoleTheme.g)}, ${Math.round(currentRoleTheme.b)}, 0.22)`
        );
        shadowGrad.addColorStop(0.35, "rgba(11, 29, 58, 0.2)");
        shadowGrad.addColorStop(0.7, "rgba(43, 72, 128, 0.1)");
        shadowGrad.addColorStop(1, "rgba(43, 72, 128, 0)");
      } else {
        shadowGrad.addColorStop(0, "rgba(11, 29, 58, 0.28)");
        shadowGrad.addColorStop(0.55, "rgba(30, 58, 110, 0.14)");
        shadowGrad.addColorStop(1, "rgba(30, 58, 110, 0)");
      }
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(s.x + shadowOffsetX, s.y + shadowOffsetY, s.r * 1.36, 0, Math.PI * 2);
      ctx.fill();

      // 2. Sculpted Porcelain / Frosted Optical Disc
      const lightX = s.x - s.r * 0.35;
      const lightY = s.y - s.r * 0.38;
      const bodyGrad = ctx.createRadialGradient(lightX, lightY, s.r * 0.04, s.x, s.y, s.r);

      if (s.material === "glass") {
        bodyGrad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        bodyGrad.addColorStop(0.38, "rgba(239, 245, 255, 0.56)");
        bodyGrad.addColorStop(0.78, "rgba(208, 225, 250, 0.42)");
        bodyGrad.addColorStop(1, "rgba(255, 255, 255, 0.85)");
      } else {
        bodyGrad.addColorStop(0, "#FFFFFF");
        bodyGrad.addColorStop(0.35, "#F1F6FE");
        bodyGrad.addColorStop(0.76, "#D5E3F7");
        bodyGrad.addColorStop(1, "#B8CBE8");
      }

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();

      // Subsurface Emerald Rim Bounce Light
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
      rimGrad.addColorStop(0.68, "rgba(147, 197, 253, 0)");
      rimGrad.addColorStop(1, "rgba(147, 197, 253, 0)");
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();

      // 3. Engraved Minimal Academic / College / Student Emblem Inside Medallion with 3D Foreshortening
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(tilt);
      ctx.transform(scaleX3D, pitch3D * 0.14, -yaw3D * 0.14, scaleY3D, yaw3D * s.r * 0.09, pitch3D * s.r * 0.09);

      const u = s.r;
      if (s.kind === "gradCapMedallion") {
        // Graduation Mortarboard Diamond + Crown + Gold Tassel
        ctx.strokeStyle = "rgba(11, 29, 58, 0.24)";
        ctx.fillStyle = "rgba(29, 78, 216, 0.1)";
        ctx.lineWidth = Math.max(1.5, u * 0.02);
        ctx.lineJoin = "round";

        // Outer concentric academic crest ring
        ctx.beginPath();
        ctx.arc(0, 0, u * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(29, 78, 216, 0.12)";
        ctx.stroke();

        // Mortarboard Top Diamond
        ctx.beginPath();
        ctx.moveTo(0, -u * 0.34);
        ctx.lineTo(u * 0.42, -u * 0.14);
        ctx.lineTo(0, u * 0.06);
        ctx.lineTo(-u * 0.42, -u * 0.14);
        ctx.closePath();
        ctx.fillStyle = "rgba(11, 29, 58, 0.12)";
        ctx.fill();
        ctx.strokeStyle = "rgba(11, 29, 58, 0.28)";
        ctx.stroke();

        // Mortarboard Skullcap Base
        ctx.beginPath();
        ctx.moveTo(-u * 0.23, -u * 0.02);
        ctx.lineTo(-u * 0.23, u * 0.15);
        ctx.quadraticCurveTo(0, u * 0.27, u * 0.23, u * 0.15);
        ctx.lineTo(u * 0.23, -u * 0.02);
        ctx.stroke();

        // Hanging Tassel with Amber-Gold Tip
        ctx.beginPath();
        ctx.moveTo(u * 0.35, -u * 0.1);
        ctx.lineTo(u * 0.35, u * 0.16);
        ctx.strokeStyle = "rgba(29, 78, 216, 0.35)";
        ctx.stroke();

        ctx.fillStyle = "rgba(244, 185, 117, 0.78)";
        ctx.beginPath();
        ctx.arc(u * 0.35, u * 0.19, Math.max(3, u * 0.045), 0, Math.PI * 2);
        ctx.fill();

        // Subtle Open Book Arc at bottom
        ctx.strokeStyle = "rgba(29, 78, 216, 0.2)";
        ctx.beginPath();
        ctx.moveTo(-u * 0.28, u * 0.38);
        ctx.quadraticCurveTo(-u * 0.14, u * 0.32, 0, u * 0.39);
        ctx.quadraticCurveTo(u * 0.14, u * 0.32, u * 0.28, u * 0.38);
        ctx.stroke();
      } else if (s.kind === "collegeCampus") {
        // Architectural College Pediment, Pillars & Steps
        ctx.strokeStyle = "rgba(11, 29, 58, 0.34)";
        ctx.fillStyle = "rgba(29, 78, 216, 0.12)";
        ctx.lineWidth = Math.max(1.4, u * 0.026);
        ctx.lineJoin = "round";

        // Triangular Pediment Roof
        ctx.beginPath();
        ctx.moveTo(0, -u * 0.38);
        ctx.lineTo(u * 0.44, -u * 0.14);
        ctx.lineTo(-u * 0.44, -u * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4 Classical Pillars
        const pillarOffsets = [-0.3, -0.1, 0.1, 0.3];
        pillarOffsets.forEach((px) => {
          ctx.beginPath();
          ctx.moveTo(u * px, -u * 0.12);
          ctx.lineTo(u * px, u * 0.24);
          ctx.stroke();
        });

        // Base Plinth Steps
        ctx.beginPath();
        ctx.moveTo(-u * 0.4, u * 0.25);
        ctx.lineTo(u * 0.4, u * 0.25);
        ctx.moveTo(-u * 0.46, u * 0.34);
        ctx.lineTo(u * 0.46, u * 0.34);
        ctx.stroke();
      } else if (s.kind === "openBook") {
        // Crisp Open Textbook Emblem
        ctx.strokeStyle = "rgba(11, 29, 58, 0.4)";
        ctx.lineWidth = Math.max(1.3, u * 0.055);
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        ctx.beginPath();
        ctx.moveTo(0, -u * 0.24);
        ctx.quadraticCurveTo(-u * 0.25, -u * 0.34, -u * 0.46, -u * 0.2);
        ctx.lineTo(-u * 0.46, u * 0.28);
        ctx.quadraticCurveTo(-u * 0.25, u * 0.16, 0, u * 0.28);
        ctx.quadraticCurveTo(u * 0.25, u * 0.16, u * 0.46, u * 0.28);
        ctx.lineTo(u * 0.46, -u * 0.2);
        ctx.quadraticCurveTo(u * 0.25, -u * 0.34, 0, -u * 0.24);
        ctx.lineTo(0, u * 0.28);
        ctx.stroke();
      } else if (s.kind === "diplomaScroll") {
        // Degree Certificate Sheet & Award Seal
        ctx.strokeStyle = "rgba(11, 29, 58, 0.38)";
        ctx.lineWidth = Math.max(1.3, u * 0.05);
        traceRoundedRect(ctx, -u * 0.36, -u * 0.26, u * 0.72, u * 0.52, u * 0.08);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-u * 0.2, -u * 0.08);
        ctx.lineTo(u * 0.14, -u * 0.08);
        ctx.moveTo(-u * 0.2, u * 0.06);
        ctx.lineTo(u * 0.08, u * 0.06);
        ctx.stroke();

        // Gold Academic Seal
        ctx.fillStyle = "rgba(244, 185, 117, 0.9)";
        ctx.beginPath();
        ctx.arc(u * 0.2, u * 0.1, u * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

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

    const updateAndDrawEduSparks = () => {
      for (let i = 0; i < eduSparks.length; i++) {
        const sp = eduSparks[i];
        sp.x += sp.vx + Math.sin(time * 0.001 + sp.phase) * 0.16;
        sp.y += sp.vy;
        sp.rot += sp.vRot;

        if (sp.y < -18) {
          sp.y = height + 18;
          sp.x = Math.random() * width;
        }
        if (sp.x < -18) sp.x = width + 18;
        if (sp.x > width + 18) sp.x = -18;

        const alpha = 0.28 + Math.sin(time * 0.0024 + sp.phase) * 0.16;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);

        if (sp.shape === "capDiamond") {
          ctx.strokeStyle = sp.gold
            ? `rgba(244, 185, 117, ${alpha * 1.4})`
            : `rgba(11, 29, 58, ${alpha})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, -sp.size);
          ctx.lineTo(sp.size * 1.25, 0);
          ctx.lineTo(0, sp.size);
          ctx.lineTo(-sp.size * 1.25, 0);
          ctx.closePath();
          ctx.stroke();
        } else if (sp.shape === "bookV") {
          ctx.strokeStyle = `rgba(29, 78, 216, ${alpha * 1.15})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-sp.size, -sp.size * 0.4);
          ctx.quadraticCurveTo(-sp.size * 0.4, -sp.size * 0.7, 0, -sp.size * 0.2);
          ctx.quadraticCurveTo(sp.size * 0.4, -sp.size * 0.7, sp.size, -sp.size * 0.4);
          ctx.stroke();
        } else {
          ctx.fillStyle = sp.gold
            ? `rgba(244, 185, 117, ${alpha * 1.2})`
            : `rgba(147, 197, 253, ${alpha * 1.5})`;
          ctx.beginPath();
          ctx.arc(0, 0, sp.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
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

      // Sweeping Parabolic Verification Light Comets
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        c.t += c.speed;
        if (c.t >= 1) {
          comets.splice(i, 1);
          continue;
        }
        const ctrlX = (c.sx + c.tx) * 0.5;
        const ctrlY = Math.min(c.sy, c.ty) - 135;
        const u = 1 - c.t;
        const cx = u * u * c.sx + 2 * u * c.t * ctrlX + c.t * c.t * c.tx;
        const cy = u * u * c.sy + 2 * u * c.t * ctrlY + c.t * c.t * c.ty;

        const pt = Math.max(0, c.t - 0.09);
        const pu = 1 - pt;
        const px0 = pu * pu * c.sx + 2 * pu * pt * ctrlX + pt * pt * c.tx;
        const py0 = pu * pu * c.sy + 2 * pu * pt * ctrlY + pt * pt * c.ty;

        ctx.save();
        const trailGrad = ctx.createLinearGradient(px0, py0, cx, cy);
        trailGrad.addColorStop(0, "rgba(147, 197, 253, 0)");
        trailGrad.addColorStop(1, "rgba(244, 185, 117, 0.85)");
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(cx, cy);
        ctx.stroke();

        const headGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 12);
        headGlow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        headGlow.addColorStop(0.4, "rgba(147, 197, 253, 0.65)");
        headGlow.addColorStop(1, "rgba(29, 78, 216, 0)");
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const renderEducationMode = () => {
      drawSignatureBackdrop(1.0);
      updateAndDrawEduSparks();

      // Multi-axis 3D Gyroscopic Orbital Halos around Hero Crest
      const heroCrest = eduObjects[0];
      if (heroCrest) {
        const draw3DOrbitRing = (rxRot, ringTilt, ringScale, orbitSpeed, satColor) => {
          ctx.save();
          ctx.translate(heroCrest.x, heroCrest.y);
          ctx.rotate(ringTilt + Math.sin(time * 0.00035) * 0.06);
          ctx.scale(1, rxRot);
          ctx.setLineDash([6, 8]);
          ctx.strokeStyle = "rgba(11, 29, 58, 0.16)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, heroCrest.r * ringScale, 0, Math.PI * 2);
          ctx.stroke();

          const angle = time * orbitSpeed;
          const ox = Math.cos(angle) * heroCrest.r * ringScale;
          const oy = Math.sin(angle) * heroCrest.r * ringScale;
          const depthScale = 0.72 + (Math.sin(angle) + 1) * 0.34;
          ctx.setLineDash([]);
          ctx.fillStyle = satColor;
          ctx.beginPath();
          ctx.arc(ox, oy, 3.6 * depthScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };

        draw3DOrbitRing(0.36, -0.44, 1.24, 0.00095, "rgba(244, 185, 117, 0.9)");
        draw3DOrbitRing(0.42, 0.56, 1.32, -0.00072, "rgba(29, 78, 216, 0.8)");
      }

      if (pointer.active) {
        const spot = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 260);
        spot.addColorStop(0, "rgba(147, 197, 253, 0.2)");
        spot.addColorStop(0.5, "rgba(255, 255, 255, 0.15)");
        spot.addColorStop(1, "rgba(29, 78, 216, 0)");
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, width, height);
      }

      for (let i = 0; i < eduObjects.length; i++) {
        const s = eduObjects[i];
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

        drawEduEmblem(s);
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
          grad.addColorStop(0.45, `rgba(37, 99, 235, ${b.alpha})`);
          grad.addColorStop(0.65, `rgba(147, 197, 253, ${b.alpha * 0.85})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else if (b.hue === "amber") {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(0.5, `rgba(244, 185, 117, ${b.alpha * 0.9})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else if (b.hue === "lavender") {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(0.5, `rgba(147, 197, 253, ${b.alpha * 1.1})`);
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

        ctx.strokeStyle = r >= 3 ? "rgba(147, 197, 253, 0.25)" : "rgba(255, 255, 255, 0.52)";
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
          ? `rgba(37, 99, 235, ${twinkle * 0.55})`
          : `rgba(255, 255, 255, ${twinkle * 0.95})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      eduObjects.filter((s) => s.kind === "gradCapMedallion" || s.kind === "collegeCampus").forEach((s) => {
        ctx.globalAlpha = 0.72;
        drawEduEmblem({ ...s, material: "glass" });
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
          ? `rgba(11, 29, 58, ${rc.alpha * 1.25})`
          : `rgba(54, 82, 138, ${rc.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, rc.r, 0, Math.PI * 2);
        ctx.stroke();

        const nodeAngle = time * rc.speed * 2.5 + idx * 2.1;
        const ox = Math.cos(nodeAngle) * rc.r;
        const oy = Math.sin(nodeAngle) * rc.r;
        ctx.setLineDash([]);
        ctx.fillStyle = rc.coral ? "#1D4ED8" : "#f4b975";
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
                ? `rgba(29, 78, 216, ${alpha * 1.45})`
                : `rgba(66, 95, 152, ${alpha})`;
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
          ctx.strokeStyle = `rgba(29, 78, 216, ${cAlpha})`;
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
        glow.addColorStop(0, "rgba(147, 197, 253, 0.95)");
        glow.addColorStop(1, "rgba(29, 78, 216, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.verified) {
          const haloR = n.r * (2.4 + Math.sin(time * 0.003 + n.phase) * 0.6);
          ctx.fillStyle = "rgba(147, 197, 253, 0.34)";
          ctx.beginPath();
          ctx.arc(n.x, n.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.verified ? "rgba(11, 29, 58, 0.85)" : "rgba(66, 95, 152, 0.5)";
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
      g1.addColorStop(0, "rgba(37, 99, 235, 0.28)");
      g1.addColorStop(0.55, "rgba(147, 197, 253, 0.22)");
      g1.addColorStop(1, "rgba(182, 199, 223, 0)");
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
          ? "rgba(147, 197, 253, 0.2)"
          : "rgba(255, 255, 255, 0.42)";
        ctx.stroke();

        ctx.lineWidth = 1.2;
        ctx.strokeStyle = ribbon.warm
          ? "rgba(29, 78, 216, 0.22)"
          : "rgba(255, 255, 255, 0.65)";
        ctx.stroke();
      }

      const cursorSpot = ctx.createRadialGradient(pointer.x, pointer.y, 10, pointer.x, pointer.y, 320);
      cursorSpot.addColorStop(0, "rgba(147, 197, 253, 0.28)");
      cursorSpot.addColorStop(0.5, "rgba(37, 99, 235, 0.1)");
      cursorSpot.addColorStop(1, "rgba(29, 78, 216, 0)");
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
      if (activeMode === "education" || activeMode === "spheres") {
        renderEducationMode();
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
      triggerPulse(x, y, strength = 1, burstNodes = false, emitComet = false) {
        pointer.pulse = 1.6;
        spawnShockwave(x, y, strength);
        if (emitComet) {
          spawnVerificationComet(x, y);
        }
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
