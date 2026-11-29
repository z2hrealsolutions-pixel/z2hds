// The 3D view of the gift: a hexagon name sign on a stand, with a mini Ziya, coloured from the 4 AMS slots.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { ModelData } from "../ziya/model";
import { MARK_POLYS } from "../ziya/mark";
import type { LetterResult } from "./letters";
import { RULES } from "./config";

export interface SlotColour { hex: string; silk?: boolean }
export interface GiftScene {
  setColours(c: SlotColour[]): void;
  setLetters(l: LetterResult, drop: boolean): void;
  setPrint(p: number | null): { layer: number; layers: number };
  setMode(m: "build" | "print" | "reveal"): void;
  resize(): void;
  snapshot(w: number, h: number): string;
  size(): { w: number; d: number; h: number };
  dispose(): void;
}

// Ziya's parts by their brand colour, mapped to slots: white -> stand (0), orange -> letters (1), blue -> ziya (2), navy -> details (3)
const PART_SLOT: Record<string, number> = {};
for (const n of ["head", "hand_L", "hand_R", "foot_L", "foot_R"]) PART_SLOT[n] = 2;
for (const n of ["screen", "antenna_base", "neck", "body", "z_dial", "arm_L", "arm_R", "leg_L", "leg_R"]) PART_SLOT[n] = 3;
for (const n of ["antenna_tip", "ear_L", "ear_R", "cheek_L", "cheek_R", "z_dial_ring"]) PART_SLOT[n] = 1;
for (const n of ["eye_L", "eye_R", "mouth", "chest_plate", "back_plate", "logo"]) PART_SLOT[n] = 0;

const D = Math.PI / 180;
const FOOT_H = 5, SIGN_T = 6, LET_D = 2.4, MARGIN = 5;

export function createGiftScene(canvas: HTMLCanvasElement, ziya: ModelData | null): GiftScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer); const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc6d2f0, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-120, 220, 260); scene.add(key);
  const cam = new THREE.PerspectiveCamera(26, 1, 5, 4000);
  const controls = new OrbitControls(cam, canvas);
  controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true; controls.dampingFactor = 0.08; controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 40 * D; controls.maxPolarAngle = 88 * D; controls.minAzimuthAngle = -75 * D; controls.maxAzimuthAngle = 75 * D; 

  // the 4 slot materials
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e5);
  const mats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, clippingPlanes: [clip], side: THREE.DoubleSide }));
  const gift = new THREE.Group(); scene.add(gift);

  // soft shadow
  const sc = document.createElement("canvas"); sc.width = sc.height = 64;
  { const x = sc.getContext("2d")!; const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(14,27,64,.32)"); g.addColorStop(1, "rgba(14,27,64,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.3; scene.add(shadow);

  // build plate (shown during the print run)
  const pc = document.createElement("canvas"); pc.width = pc.height = 256;
  { const x = pc.getContext("2d")!; x.fillStyle = "#23272f"; x.fillRect(0, 0, 256, 256); x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 1;
    for (let i = 0; i <= 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    x.fillStyle = "rgba(255,154,31,.55)"; x.font = "700 14px sans-serif"; x.fillText("Z2H", 10, 246); }
  const plateTex = new THREE.CanvasTexture(pc); plateTex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.8 }));
  plate.position.y = -1.05; plate.visible = false; scene.add(plate);

  // nozzle (print run)
  const nozzle = new THREE.Group();
  { const block = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 14), new THREE.MeshStandardMaterial({ color: 0x0e1b40, roughness: 0.5 })); block.position.y = 13; nozzle.add(block);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6, 16), new THREE.MeshStandardMaterial({ color: 0xc89b3c, metalness: 0.8, roughness: 0.3 })); tip.rotation.x = Math.PI; tip.position.y = 4; nozzle.add(tip);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff9a1f })); glow.position.y = 0.6; nozzle.add(glow); }
  nozzle.visible = false; scene.add(nozzle);

  // ---- mini Ziya (static, waving)
  const ziyaG = new THREE.Group(); const zScale = RULES.ziyaMm / 150; ziyaG.scale.setScalar(zScale);
  if (ziya) buildZiya(ziyaG, ziya, mats);
  gift.add(ziyaG);

  // ---- sign, letters and stand (rebuilt when the name changes)
  const signG = new THREE.Group(); gift.add(signG);
  let letters = new THREE.Group(); signG.add(letters);
  let dims = { w: 80, d: 36, h: 40 }; let dropT = -1;

  function setLetters(l: LetterResult, drop: boolean) {
    for (const o of [...signG.children]) { signG.remove(o); o.traverse((c) => { if ((c as THREE.Mesh).geometry) (c as THREE.Mesh).geometry.dispose(); }); }
    const sh = Math.max(24, l.h + MARGIN * 2), e = (sh / 2) * Math.tan(30 * D);
    const sw = Math.max(64, l.w + MARGIN * 2 + 2 * e * (l.h / sh));
    // elongated hexagon sign
    const s = new THREE.Shape(); s.moveTo(-sw / 2 + e, sh / 2); s.lineTo(sw / 2 - e, sh / 2); s.lineTo(sw / 2, 0); s.lineTo(sw / 2 - e, -sh / 2); s.lineTo(-sw / 2 + e, -sh / 2); s.lineTo(-sw / 2, 0); s.closePath();
    const sg = new THREE.ExtrudeGeometry(s, { depth: SIGN_T, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 2 }); sg.translate(0, FOOT_H + sh / 2 + 0.7, -SIGN_T - 0.7);
    signG.add(new THREE.Mesh(sg, mats[0]));
    // stand: a rounded slab, with room on the right for Ziya
    const zw = 34, fw = sw + zw + 8, fd = 34, fz0 = -SIGN_T - 5;
    const f = rrect(fw, fd, 6); const fg = new THREE.ExtrudeGeometry(f, { depth: FOOT_H - 1.2, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2 });
    fg.rotateX(-Math.PI / 2); fg.translate(zw / 2 + 2, 0.6, fz0 + fd / 2); signG.add(new THREE.Mesh(fg, mats[0]));
    // raised letters
    letters = new THREE.Group();
    const shapes = l.outlines.map((o) => { const ss = new THREE.Shape(o.outer.map((p) => new THREE.Vector2(p.x, p.y))); ss.holes = o.holes.map((hh) => new THREE.Path(hh.map((p) => new THREE.Vector2(p.x, p.y)))); return ss; });
    if (shapes.length) { const lg = new THREE.ExtrudeGeometry(shapes, { depth: LET_D, bevelEnabled: false, curveSegments: 2 }); letters.add(new THREE.Mesh(lg, mats[1])); }
    letters.position.set(0, FOOT_H + sh / 2 + 0.7, -0.2); signG.add(letters);
    ziyaG.position.set(sw / 2 + zw / 2 + 1, FOOT_H, 4); ziyaG.rotation.y = -18 * D;
    gift.position.x = -(zw / 2 + 2);                     // centre the whole piece
    dims = { w: fw, d: fd, h: Math.max(FOOT_H + sh + 1.4, FOOT_H + RULES.ziyaMm) };
    if (drop) dropT = performance.now();
    frame();
  }
  function setColours(c: SlotColour[]) {
    c.forEach((s, i) => { const m = mats[i]; m.color.set(s.hex); m.roughness = s.silk ? 0.26 : 0.62; m.metalness = s.silk ? 0.55 : 0; m.envMapIntensity = s.silk ? 1.4 : 0.8; m.needsUpdate = true; });
  }

  // camera framing
  let mode: "build" | "print" | "reveal" = "build"; let first = true; let touched = false;
  const FRONT = -0.22;
  controls.addEventListener("start", () => { touched = true; });
  function frame(azSet?: number, zoom = 1) {
    const { w, d, h } = dims; const r = Math.max(w * 0.55, h * 1.1, 56);
    const aspect = cam.aspect; const fit = r / Math.tan((cam.fov / 2) * D) / Math.min(1, aspect * 0.9);
    const el = (mode === "print" ? 26 : 16) * D; const dist = fit * (mode === "print" ? 1.18 : 1.02) * zoom;
    controls.target.set(0, h * 0.42, d * 0.15);
    const az = azSet ?? (first ? FRONT : controls.getAzimuthalAngle()); first = false;
    cam.position.set(Math.sin(az) * dist * Math.cos(el), h * 0.42 + Math.sin(el) * dist, Math.cos(az) * dist * Math.cos(el));
    cam.near = dist / 20; cam.far = dist * 6; cam.updateProjectionMatrix(); controls.update();
    shadow.scale.set(w * 1.25, d * 2.2, 1); plate.scale.set(w + 40, 1, d + 40);
  }
  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; frame();
  }

  let printP: number | null = null;
  function setPrint(p: number | null) {
    printP = p; const layers = Math.max(1, Math.round(dims.h / 0.2));
    clip.constant = p == null ? 1e5 : Math.max(0.01, p * dims.h);
    nozzle.visible = p != null && p < 1;
    return { layer: p == null ? layers : Math.min(layers, Math.max(1, Math.round(p * layers))), layers };
  }
  function setMode(m: "build" | "print" | "reveal") {
    mode = m; plate.visible = m === "print"; shadow.visible = m !== "print"; touched = false; if (m !== "print") setPrint(null); frame();
  }

  // render loop: runs while visible
  let raf = 0, visible = true; const t0 = performance.now();
  const io = new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; if (visible && !raf) raf = requestAnimationFrame(loop); });
  io.observe(canvas);
  function loop(now: number) {
    raf = 0; if (!visible || document.hidden) return;
    const t = (now - t0) / 1000;
    if (dropT >= 0) { const u = Math.min(1, (now - dropT) / 520); const b = 1 - Math.pow(1 - u, 3); letters.position.z = -0.2 + (1 - b) * 26; letters.scale.setScalar(0.6 + 0.4 * b); if (u >= 1) dropT = -1; }
    if (printP != null && printP < 1) { const y = printP * dims.h; nozzle.position.set(Math.sin(t * 7) * dims.w * 0.42, y + 0.2, Math.cos(t * 5.3) * dims.d * 0.25); }
    // reveal: a gentle sway that keeps the name facing the visitor, until they turn it themselves
    if (mode === "reveal" && !touched) frame(FRONT + 0.5 * Math.sin(t * 0.55));
    controls.update(); renderer.render(scene, cam); raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  const onVis = () => { if (!document.hidden && !raf) raf = requestAnimationFrame(loop); };
  document.addEventListener("visibilitychange", onVis);
  resize();

  return {
    setColours, setLetters, setPrint, setMode, resize,
    size: () => dims,
    snapshot(w, h) {
      // always from the front, a little closer, whatever angle the visitor left it at
      const old = renderer.getSize(new THREE.Vector2()); const oa = cam.aspect; const az = controls.getAzimuthalAngle();
      renderer.setSize(w, h, false); cam.aspect = w / h; frame(FRONT, 0.84); renderer.render(scene, cam);
      const url = canvas.toDataURL("image/png");
      renderer.setSize(old.x, old.y, false); cam.aspect = oa; frame(az); renderer.render(scene, cam);
      return url;
    },
    dispose() {
      cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener("visibilitychange", onVis); controls.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
      mats.forEach((m) => m.dispose()); env.dispose(); pmrem.dispose(); plateTex.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}

function rrect(w: number, h: number, r: number) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}

// Mini Ziya from the mascot's model, in a waving pose, each part coloured by its slot.
function buildZiya(root: THREE.Group, data: ModelData, mats: THREE.Material[]) {
  const mesh = (name: string) => {
    const d = data[name]; if (!d) return null; const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(d.nor, 3)); g.setIndex(new THREE.BufferAttribute(d.idx, 1));
    return new THREE.Mesh(g, mats[PART_SLOT[name] ?? 0]);
  };
  const pivot = (wp: number[], parent: THREE.Object3D, pwp = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(wp[0] - pwp[0], wp[1] - pwp[1], wp[2] - pwp[2]); parent.add(g); return g; };
  const put = (name: string, g: THREE.Object3D, wp: number[]) => { const m = mesh(name); if (m) { m.position.set(-wp[0], -wp[1], -wp[2]); g.add(m); } };
  const all = new THREE.Group(); root.add(all);
  for (const n of ["body", "neck", "chest_plate", "back_plate", "z_dial", "z_dial_ring", "leg_L", "leg_R", "foot_L", "foot_R", "arm_R", "hand_R", "head", "ear_L", "ear_R", "antenna_base", "antenna_tip", "eye_L", "eye_R", "mouth", "cheek_L", "cheek_R"]) put(n, all, [0, 0, 0]);
  // waving left arm (raised)
  const armL = pivot([23, 51.5, 0], all); armL.rotation.order = "ZXY"; armL.rotation.x = Math.PI; armL.rotation.z = -24 * D;
  put("arm_L", armL, [23, 51.5, 0]); put("hand_L", armL, [23, 51.5, 0]);
  // the face screen (not in the model) and the Z2H mark on the dial
  const sh = new THREE.Shape(); const w = 23.3, y0 = 83.5, y1 = 114.4, r = 5.5;
  sh.moveTo(-w + r, y0); sh.lineTo(w - r, y0); sh.quadraticCurveTo(w, y0, w, y0 + r); sh.lineTo(w, y1 - r); sh.quadraticCurveTo(w, y1, w - r, y1);
  sh.lineTo(-w + r, y1); sh.quadraticCurveTo(-w, y1, -w, y1 - r); sh.lineTo(-w, y0 + r); sh.quadraticCurveTo(-w, y0, -w + r, y0);
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: false, curveSegments: 10 }); sg.translate(0, 0, 17); all.add(new THREE.Mesh(sg, mats[3]));
  const k = 12.4 / 751, cxp = 320, cyp = 384.5;
  for (const poly of MARK_POLYS) {
    const s = new THREE.Shape(); poly.forEach(([px, py], i) => { const X = (px - cxp) * k, Y = 39.15 - (py - cyp) * k; if (i) s.lineTo(X, Y); else s.moveTo(X, Y); });
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false }); g.translate(0, 0, 14.4); all.add(new THREE.Mesh(g, mats[0]));
  }
}
