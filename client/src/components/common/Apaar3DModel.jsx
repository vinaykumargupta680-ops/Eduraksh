import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

const ROLE_COLORS = {
  College: { primary: 0x1d4ed8, highlight: 0x93c5fd, gold: 0xf4b975 },
  Student: { primary: 0x2563eb, highlight: 0x60a5fa, gold: 0xf5c07a },
  Admin: { primary: 0xe09f3e, highlight: 0xf4b975, gold: 0x93c5fd },
};

function createRoundedRectShape(w, h, r) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function createShieldShape(scale = 1) {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.15 * s);
  shape.bezierCurveTo(0.45 * s, 1.15 * s, 0.92 * s, 0.98 * s, 1.02 * s, 0.78 * s);
  shape.bezierCurveTo(1.04 * s, 0.1 * s, 0.78 * s, -0.68 * s, 0, -1.2 * s);
  shape.bezierCurveTo(-0.78 * s, -0.68 * s, -1.04 * s, 0.1 * s, -1.02 * s, 0.78 * s);
  shape.bezierCurveTo(-0.92 * s, 0.98 * s, -0.45 * s, 1.15 * s, 0, 1.15 * s);
  return shape;
}

function createCheckmarkShape(scale = 1) {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(-0.38 * s, 0.02 * s);
  shape.lineTo(-0.12 * s, -0.26 * s);
  shape.lineTo(0.42 * s, 0.34 * s);
  shape.lineTo(0.32 * s, 0.44 * s);
  shape.lineTo(-0.12 * s, -0.06 * s);
  shape.lineTo(-0.28 * s, 0.12 * s);
  shape.closePath();
  return shape;
}

function buildShieldModel(colors) {
  const root = new THREE.Group();
  const updatables = { materials: [], lights: [] };

  // Outer Navy Metallic Crest
  const outerGeo = new THREE.ExtrudeGeometry(createShieldShape(1.0), {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 5,
    curveSegments: 24,
  });
  outerGeo.center();
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x0f254a,
    metalness: 0.62,
    roughness: 0.24,
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  root.add(outerMesh);

  // Inner Royal Blue Crystal Plate
  const innerGeo = new THREE.ExtrudeGeometry(createShieldShape(0.78), {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 24,
  });
  innerGeo.center();
  const innerMat = new THREE.MeshPhysicalMaterial({
    color: colors.primary,
    emissive: colors.primary,
    emissiveIntensity: 0.25,
    metalness: 0.18,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.92,
  });
  updatables.materials.push({ mat: innerMat, roleKey: "primary" });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.z = 0.14;
  root.add(innerMesh);

  // Raised Gold Checkmark Emblem
  const checkGeo = new THREE.ExtrudeGeometry(createCheckmarkShape(1.0), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  checkGeo.center();
  const goldMat = new THREE.MeshStandardMaterial({
    color: colors.gold,
    emissive: colors.gold,
    emissiveIntensity: 0.22,
    metalness: 0.72,
    roughness: 0.2,
  });
  updatables.materials.push({ mat: goldMat, roleKey: "gold" });
  const checkMesh = new THREE.Mesh(checkGeo, goldMat);
  checkMesh.position.set(0, 0.02, 0.26);
  root.add(checkMesh);

  // Back holographic seal disc
  const sealGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 28);
  sealGeo.rotateX(Math.PI / 2);
  const sealMat = new THREE.MeshStandardMaterial({
    color: colors.highlight,
    emissive: colors.highlight,
    emissiveIntensity: 0.35,
    metalness: 0.5,
    roughness: 0.22,
  });
  updatables.materials.push({ mat: sealMat, roleKey: "highlight" });
  const sealMesh = new THREE.Mesh(sealGeo, sealMat);
  sealMesh.position.z = -0.17;
  root.add(sealMesh);

  // Two interlocking 3D orbital rings
  const ring1Group = new THREE.Group();
  const ring1Geo = new THREE.TorusGeometry(1.58, 0.032, 16, 72);
  const ring1Mat = new THREE.MeshStandardMaterial({
    color: colors.highlight,
    emissive: colors.highlight,
    emissiveIntensity: 0.45,
    metalness: 0.6,
    roughness: 0.2,
  });
  updatables.materials.push({ mat: ring1Mat, roleKey: "highlight" });
  ring1Group.add(new THREE.Mesh(ring1Geo, ring1Mat));

  const beadGeo = new THREE.SphereGeometry(0.095, 20, 20);
  const beadMat = new THREE.MeshStandardMaterial({
    color: colors.gold,
    emissive: colors.gold,
    emissiveIntensity: 0.6,
    metalness: 0.4,
    roughness: 0.15,
  });
  updatables.materials.push({ mat: beadMat, roleKey: "gold" });
  const bead1 = new THREE.Mesh(beadGeo, beadMat);
  bead1.position.set(1.58, 0, 0);
  const bead2 = new THREE.Mesh(beadGeo, beadMat);
  bead2.position.set(-1.58, 0, 0);
  ring1Group.add(bead1, bead2);
  ring1Group.rotation.set(0.95, 0.38, 0.2);
  root.add(ring1Group);

  const ring2Group = new THREE.Group();
  const ring2Geo = new THREE.TorusGeometry(1.76, 0.022, 14, 72);
  const ring2Mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: colors.primary,
    emissiveIntensity: 0.3,
    metalness: 0.5,
    roughness: 0.25,
    transparent: true,
    opacity: 0.78,
  });
  updatables.materials.push({ mat: ring2Mat, roleKey: "primary", emissiveOnly: true });
  ring2Group.add(new THREE.Mesh(ring2Geo, ring2Mat));
  const bead3 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), ring1Mat);
  bead3.position.set(0, 1.76, 0);
  ring2Group.add(bead3);
  ring2Group.rotation.set(-0.72, -0.45, 0.5);
  root.add(ring2Group);

  const animate = (t) => {
    ring1Group.rotation.z = t * 0.55;
    ring2Group.rotation.z = -t * 0.42;
    ring2Group.rotation.x = -0.72 + Math.sin(t * 0.7) * 0.08;
  };

  return { root, updatables, animate };
}

function buildGraduationModel(colors) {
  const root = new THREE.Group();
  const updatables = { materials: [] };

  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.26, 0);
  capGroup.rotation.set(0.18, 0.4, -0.1);

  // Mortarboard Top Diamond Plate
  const boardGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.05, 2.05, 0.14), {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 4,
  });
  boardGeo.center();
  boardGeo.rotateX(Math.PI / 2);

  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x0f254a,
    metalness: 0.45,
    roughness: 0.28,
  });
  const boardMesh = new THREE.Mesh(boardGeo, navyMat);
  boardMesh.position.y = 0.26;
  capGroup.add(boardMesh);

  // Glowing Trim Rim beneath Board
  const rimGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.08, 2.08, 0.15), {
    depth: 0.03,
    bevelEnabled: false,
  });
  rimGeo.center();
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: colors.highlight,
    emissive: colors.primary,
    emissiveIntensity: 0.45,
    metalness: 0.55,
    roughness: 0.2,
  });
  updatables.materials.push({ mat: rimMat, roleKey: "highlight" });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.2;
  capGroup.add(rimMesh);

  // Skull Crown Base
  const crownGeo = new THREE.CylinderGeometry(0.66, 0.76, 0.54, 36);
  const crownMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1d3a,
    metalness: 0.35,
    roughness: 0.32,
    clearcoat: 0.5,
  });
  const crownMesh = new THREE.Mesh(crownGeo, crownMat);
  crownMesh.position.y = -0.06;
  capGroup.add(crownMesh);

  // Gold Center Button
  const goldMat = new THREE.MeshStandardMaterial({
    color: colors.gold,
    emissive: colors.gold,
    emissiveIntensity: 0.28,
    metalness: 0.78,
    roughness: 0.18,
  });
  updatables.materials.push({ mat: goldMat, roleKey: "gold" });

  const btnGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.09, 24);
  const btnMesh = new THREE.Mesh(btnGeo, goldMat);
  btnMesh.position.y = 0.36;
  capGroup.add(btnMesh);

  // Draped Tassel Cord (TubeGeometry) + Fringe
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.37, 0),
    new THREE.Vector3(0.48, 0.37, 0.48),
    new THREE.Vector3(1.06, 0.32, 0.96),
    new THREE.Vector3(1.14, 0.02, 1.02),
    new THREE.Vector3(1.16, -0.34, 1.04),
  ]);
  const cordGeo = new THREE.TubeGeometry(cordCurve, 28, 0.032, 10, false);
  const cordMesh = new THREE.Mesh(cordGeo, goldMat);
  capGroup.add(cordMesh);

  const tasselGroup = new THREE.Group();
  tasselGroup.position.set(1.16, -0.36, 1.04);
  const knotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), goldMat);
  tasselGroup.add(knotMesh);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.32, 8), goldMat);
    strand.position.set(Math.cos(angle) * 0.045, -0.18, Math.sin(angle) * 0.045);
    strand.rotation.set(Math.sin(angle) * 0.14, 0, -Math.cos(angle) * 0.14);
    tasselGroup.add(strand);
  }
  capGroup.add(tasselGroup);
  root.add(capGroup);

  // Floating Rolled Diploma Scroll Beneath
  const diplomaGroup = new THREE.Group();
  diplomaGroup.position.set(0, -0.82, 0.25);
  diplomaGroup.rotation.set(0.16, -0.25, 0.12);

  const scrollGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.55, 28);
  scrollGeo.rotateZ(Math.PI / 2);
  const scrollMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.08,
    clearcoat: 0.4,
  });
  diplomaGroup.add(new THREE.Mesh(scrollGeo, scrollMat));

  // Royal Ribbon Ring on Diploma
  const ribbonGeo = new THREE.TorusGeometry(0.195, 0.045, 14, 36);
  ribbonGeo.rotateY(Math.PI / 2);
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: colors.primary,
    emissive: colors.primary,
    emissiveIntensity: 0.3,
    metalness: 0.4,
    roughness: 0.25,
  });
  updatables.materials.push({ mat: ribbonMat, roleKey: "primary" });
  diplomaGroup.add(new THREE.Mesh(ribbonGeo, ribbonMat));

  // Gold End Caps on Scroll
  const endGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24);
  endGeo.rotateZ(Math.PI / 2);
  const endL = new THREE.Mesh(endGeo, goldMat);
  endL.position.x = -0.78;
  const endR = new THREE.Mesh(endGeo, goldMat);
  endR.position.x = 0.78;
  diplomaGroup.add(endL, endR);

  root.add(diplomaGroup);

  // Subtle Orbit Ring
  const haloGeo = new THREE.TorusGeometry(1.72, 0.02, 12, 72);
  const haloMat = new THREE.MeshStandardMaterial({
    color: colors.highlight,
    emissive: colors.highlight,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.65,
  });
  updatables.materials.push({ mat: haloMat, roleKey: "highlight" });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.set(1.25, 0.25, 0);
  root.add(halo);

  const animate = (t) => {
    capGroup.position.y = 0.26 + Math.sin(t * 1.4) * 0.06;
    diplomaGroup.position.y = -0.82 + Math.cos(t * 1.4) * 0.055;
    tasselGroup.rotation.z = Math.sin(t * 2.1) * 0.08;
    halo.rotation.z = t * 0.35;
  };

  return { root, updatables, animate };
}

function buildCredentialModel(colors) {
  const root = new THREE.Group();
  const updatables = { materials: [] };

  const cardGroup = new THREE.Group();

  // Frosted Glass APAAR Card Base
  const cardGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.45, 1.52, 0.16), {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
  cardGeo.center();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    emissive: colors.primary,
    emissiveIntensity: 0.15,
    metalness: 0.15,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.9,
  });
  updatables.materials.push({ mat: glassMat, roleKey: "primary", emissiveOnly: true });
  cardGroup.add(new THREE.Mesh(cardGeo, glassMat));

  // Navy Metallic Top Header Bar on Card
  const barGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.18, 0.24, 0.06), {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  barGeo.center();
  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x0f254a,
    metalness: 0.55,
    roughness: 0.24,
  });
  const barMesh = new THREE.Mesh(barGeo, navyMat);
  barMesh.position.set(0, 0.44, 0.075);
  cardGroup.add(barMesh);

  // Brushed Gold Smart Chip
  const chipGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.38, 0.28, 0.05), {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  chipGeo.center();
  const goldMat = new THREE.MeshStandardMaterial({
    color: colors.gold,
    emissive: colors.gold,
    emissiveIntensity: 0.24,
    metalness: 0.78,
    roughness: 0.18,
  });
  updatables.materials.push({ mat: goldMat, roleKey: "gold" });
  const chipMesh = new THREE.Mesh(chipGeo, goldMat);
  chipMesh.position.set(-0.74, 0.02, 0.08);
  cardGroup.add(chipMesh);

  // 3D Profile Data Bars
  const barLineMat = new THREE.MeshStandardMaterial({
    color: 0x1e40af,
    metalness: 0.35,
    roughness: 0.3,
  });
  [0.72, 0.54, 0.62].forEach((w, idx) => {
    const lineMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.03), barLineMat);
    lineMesh.position.set(-0.74 + w / 2 - 0.18, -0.28 - idx * 0.14, 0.075);
    cardGroup.add(lineMesh);
  });

  // 3D Micro-QR Matrix Blocks on Right
  const qrPattern = [
    [1, 1, 0, 1],
    [1, 0, 1, 1],
    [0, 1, 1, 0],
    [1, 1, 0, 1],
  ];
  const cubeGeo = new THREE.BoxGeometry(0.11, 0.11, 0.045);
  qrPattern.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (!cell) return;
      const cellMesh = new THREE.Mesh(cubeGeo, navyMat);
      cellMesh.position.set(0.45 + c * 0.14, 0.1 - r * 0.14, 0.08);
      cardGroup.add(cellMesh);
    });
  });

  // Verified Seal Coin Orbiting Top-Right
  const sealGroup = new THREE.Group();
  sealGroup.position.set(1.06, 0.58, 0.18);
  const coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 28);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: colors.primary,
    emissive: colors.primary,
    emissiveIntensity: 0.38,
    metalness: 0.5,
    roughness: 0.2,
  });
  updatables.materials.push({ mat: coinMat, roleKey: "primary" });
  sealGroup.add(new THREE.Mesh(coinGeo, coinMat));

  const checkGeo = new THREE.ExtrudeGeometry(createCheckmarkShape(0.32), {
    depth: 0.03,
    bevelEnabled: false,
  });
  checkGeo.center();
  const checkMesh = new THREE.Mesh(checkGeo, goldMat);
  checkMesh.position.z = 0.045;
  sealGroup.add(checkMesh);
  cardGroup.add(sealGroup);

  root.add(cardGroup);

  // Surrounding Trust Halo Ring
  const haloGeo = new THREE.TorusGeometry(1.68, 0.022, 14, 72);
  const haloMat = new THREE.MeshStandardMaterial({
    color: colors.highlight,
    emissive: colors.highlight,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.72,
  });
  updatables.materials.push({ mat: haloMat, roleKey: "highlight" });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.set(1.05, -0.3, 0);
  root.add(halo);

  const animate = (t) => {
    sealGroup.rotation.y = Math.sin(t * 1.6) * 0.35;
    halo.rotation.z = t * 0.42;
  };

  return { root, updatables, animate };
}

function disposeObjectTree(object) {
  object.traverse((child) => {
    if (child.geometry) {
      child.geometry.dispose();
    }
    if (child.material) {
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  });
}

/**
 * Interactive real-time Three.js 3D model showcase tailored to Eduraksh APAAR themes:
 * - "shield": Academic Trust Shield & Gyroscopic Rings
 * - "graduation": Mortarboard Graduation Cap & Diploma Scroll
 * - "credential": Frosted Glass APAAR Pass & 3D QR Seal
 * Supports pointer drag to rotate 360°, click spin impulse, and role-based color accents.
 */
export default function Apaar3DModel({
  variant = "shield",
  accentRole = "College",
  className = "",
  interactive = true,
  showHint = false,
  scale = 1,
}) {
  const containerRef = useRef(null);
  const roleRef = useRef(accentRole);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    roleRef.current = accentRole;
  }, [accentRole]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host || typeof window === "undefined") return undefined;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      host.innerHTML =
        '<div class="flex h-full w-full items-center justify-center rounded-3xl border border-white/60 bg-white/40 text-xs font-bold text-[#0F254A] backdrop-blur-md">Eduraksh 3D Emblem</div>';
      return undefined;
    }

    const getSize = () => ({
      w: Math.max(120, host.clientWidth || 280),
      h: Math.max(120, host.clientHeight || 280),
    });

    const { w, h } = getSize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "pan-y";

    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    camera.position.set(0, 0.1, 5.4);

    // 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x0b1d3a, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.5, 4.2, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
    fillLight.position.set(-4, -1.5, 3);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xf4b975, 2.2, 16);
    rimLight.position.set(2.5, -2.2, -2.5);
    scene.add(rimLight);

    const initialColors = ROLE_COLORS[roleRef.current] || ROLE_COLORS.College;
    const model =
      variant === "graduation"
        ? buildGraduationModel(initialColors)
        : variant === "credential"
          ? buildCredentialModel(initialColors)
          : buildShieldModel(initialColors);

    model.root.scale.setScalar(scale);
    scene.add(model.root);

    // Interaction & Spring Physics State
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let dragDistance = 0;
    let userRotX = 0.08;
    let userRotY = -0.25;
    let velX = 0;
    let velY = 0;
    let hoverX = 0;
    let hoverY = 0;
    let spinImpulse = 0;

    const currentPrimary = new THREE.Color(initialColors.primary);
    const currentHighlight = new THREE.Color(initialColors.highlight);
    const currentGold = new THREE.Color(initialColors.gold);

    const handlePointerDown = (e) => {
      if (!interactive) return;
      isDragging = true;
      dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      setDragging(true);
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e) => {
      if (!interactive) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }

      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDistance += Math.hypot(dx, dy);

      velY = dx * 0.012;
      velX = dy * 0.012;
      userRotY += velY;
      userRotX = Math.max(-0.95, Math.min(0.95, userRotX + velX));
    };

    const handlePointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      setDragging(false);
      renderer.domElement.releasePointerCapture?.(e.pointerId);
      if (dragDistance < 6) {
        spinImpulse += 0.14;
      }
    };

    const handlePointerLeave = () => {
      hoverX = 0;
      hoverY = 0;
    };

    if (interactive) {
      renderer.domElement.addEventListener("pointerdown", handlePointerDown);
      renderer.domElement.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      renderer.domElement.addEventListener("pointerleave", handlePointerLeave);
    }

    const resizeObserver = new ResizeObserver(() => {
      const next = getSize();
      camera.aspect = next.w / next.h;
      camera.updateProjectionMatrix();
      renderer.setSize(next.w, next.h);
    });
    resizeObserver.observe(host);

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now) => {
      const t = (now - startTime) * 0.001;

      // Smoothly interpolate role colors
      const targetPalette = ROLE_COLORS[roleRef.current] || ROLE_COLORS.College;
      currentPrimary.lerp(new THREE.Color(targetPalette.primary), 0.06);
      currentHighlight.lerp(new THREE.Color(targetPalette.highlight), 0.06);
      currentGold.lerp(new THREE.Color(targetPalette.gold), 0.06);

      for (const item of model.updatables.materials) {
        const c =
          item.roleKey === "primary"
            ? currentPrimary
            : item.roleKey === "highlight"
              ? currentHighlight
              : currentGold;
        if (!item.emissiveOnly) {
          item.mat.color.copy(c);
        }
        if (item.mat.emissive) {
          item.mat.emissive.copy(c);
        }
      }
      rimLight.color.copy(currentGold);

      if (!isDragging) {
        velX *= 0.92;
        velY *= 0.92;
        spinImpulse *= 0.93;
        userRotY += velY + spinImpulse + (prefersReduced ? 0 : 0.0048);
        userRotX = Math.max(-0.95, Math.min(0.95, userRotX + velX));
      }

      const targetTiltX = userRotX + hoverY * 0.16;
      const targetTiltY = userRotY + hoverX * 0.22;

      model.root.rotation.x += (targetTiltX - model.root.rotation.x) * 0.14;
      model.root.rotation.y += (targetTiltY - model.root.rotation.y) * 0.14;
      model.root.position.y = prefersReduced ? 0 : Math.sin(t * 1.5) * 0.08;

      if (!prefersReduced) {
        model.animate?.(t);
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (interactive) {
        renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
        renderer.domElement.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      }
      disposeObjectTree(model.root);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [variant, interactive, scale]);

  return (
    <div
      className={`group relative select-none ${
        interactive ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""
      } ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" aria-label={`Interactive 3D ${variant} model`} />
      {showHint && interactive && (
        <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full border border-white/75 bg-white/70 px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-[#0F254A] opacity-80 shadow-2xs backdrop-blur-md transition group-hover:opacity-100">
          Drag to rotate 3D · Click to spin
        </span>
      )}
    </div>
  );
}
