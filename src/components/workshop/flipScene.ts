// The 3D view of the flip name: the letters on their stand, coloured from the 4 AMS slots. Turn it to read the other name.
// The engine works in mm with Z up; here Y is up, and the front of the stand faces the camera at azimuth 0.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Band, FlipModel } from "./flipEngine";

export interface SlotColour { hex: string; silk?: boolean }
export interface FlipScene {
  setColours(c: SlotColour[]): void;
  setModel(m: FlipModel, grow: boolean): void;
  setPrint(p: number | null): { layer: number; layers: number };
  setMode(m: "build" | "print" | "reveal"): void;
  view(v: 0 | 1, opts?: { auto?: boolean; ms?: number }): void;
  current(): 0 | 1;
  resize(): void;
  snapshot(w: number, h: number, v: 0 | 1): string;
  dispose(): void;
}

const D = Math.PI / 180;
// name 1 reads from front-left, name 2 from front-right: 45 degrees either side of the front
const AZ = [-Math.PI / 4, Math.PI / 4];
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function geo(b: Band, cx: number, cy: number) {
  // engine (x, y, z) with Z up  ->  three.js (x - cx, z, -(y - cy)) with Y up: a plain rotation, so the faces keep their winding
  const p = new Float32Array(b.pos.length);
  for (let i = 0; i < b.pos.length; i += 3) { p[i] = b.pos[i] - cx; p[i + 1] = b.pos[i + 2]; p[i + 2] = -(b.pos[i + 1] - cy); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(b.idx, 1));
  const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals();      // crisp edges, like a printed part
  return flat;
}

export function createFlipScene(canvas: HTMLCanvasElement, onView?: (v: 0 | 1) => void): FlipScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer); const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc6d2f0, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 1.15); key.position.set(-120, 220, 260); scene.add(key);
  const cam = new THREE.PerspectiveCamera(16, 1, 5, 6000);
  const controls = new OrbitControls(cam, canvas);
  controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true; controls.dampingFactor = 0.08; controls.rotateSpeed = 0.8;
  controls.minPolarAngle = 40 * D; controls.maxPolarAngle = 88 * D;     // free to turn all the way round

  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e5);
  const mats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, clippingPlanes: [clip], side: THREE.DoubleSide }));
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

  // ---- the block (rebuilt when a name changes)
  let letters = new THREE.Group(); let dims = { footW: 120, footD: 30, hTotal: 26, t: 6 }; let growT = -1;
  function setModel(m: FlipModel, grow: boolean) {
    for (const o of [...gift.children]) { gift.remove(o); o.traverse((c) => { const g = (c as THREE.Mesh).geometry; if (g) g.dispose(); }); }
    const cx = m.size.l / 2, cy = m.size.w / 2;
    if (m.bands[0].idx.length) gift.add(new THREE.Mesh(geo(m.bands[0], cx, cy), mats[0]));
    letters = new THREE.Group();
    m.bands.slice(1).forEach((b, i) => { if (b.idx.length) letters.add(new THREE.Mesh(geo(b, cx, cy), mats[i + 1])); });
    gift.add(letters);
    dims = { footW: m.size.l, footD: m.size.w, hTotal: m.size.h, t: m.layout.thick };
    if (grow) growT = performance.now(); else { growT = -1; letters.scale.y = 1; letters.position.y = 0; }
    if (first) { az = AZ[0]; first = false; }
    frame(az);
  }
  function setColours(c: SlotColour[]) {
    c.forEach((s, i) => { const m = mats[i]; m.color.set(s.hex); m.roughness = s.silk ? 0.26 : 0.55; m.metalness = s.silk ? 0.55 : 0; m.envMapIntensity = s.silk ? 1.4 : 0.8; m.needsUpdate = true; });
  }

  // ---- camera: it goes round the block; the block does not move
  let mode: "build" | "print" | "reveal" = "build"; let first = true; let touched = false; let az = AZ[0];
  let tween: { from: number; to: number; t0: number; dur: number } | null = null; let shown: 0 | 1 = 0; let revealT0 = 0;
  controls.addEventListener("start", () => { touched = true; tween = null; });
  function frame(azSet?: number, zoom = 1) {
    const { footW: w, footD: d, hTotal: h } = dims;
    // seen from 45 degrees the piece looks (length + width) x 0.71 wide
    const half = ((w + d) * Math.SQRT1_2) / 2 * 1.1, tan = Math.tan((cam.fov / 2) * D);
    const fit = Math.max(half / (tan * cam.aspect), (h * 0.9) / tan) + d * 0.5;
    const el = (mode === "print" ? 28 : 10) * D; const dist = fit * (mode === "print" ? 1.1 : 1) * zoom;
    controls.target.set(0, h * 0.42, 0);
    az = azSet ?? controls.getAzimuthalAngle();
    cam.position.set(Math.sin(az) * dist * Math.cos(el), h * 0.42 + Math.sin(el) * dist, Math.cos(az) * dist * Math.cos(el));
    cam.near = dist / 20; cam.far = dist * 6; cam.updateProjectionMatrix(); controls.update();
    shadow.scale.set(w * 1.15, d * 1.9, 1); plate.scale.set(w + 30, 1, d + 40);
  }
  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; frame();
  }
  const nearest = (): 0 | 1 => { const a = controls.getAzimuthalAngle(); return Math.abs(wrap(a - AZ[1])) < Math.abs(wrap(a - AZ[0])) ? 1 : 0; };
  function view(v: 0 | 1, opts?: { auto?: boolean; ms?: number }) {
    const cur = controls.getAzimuthalAngle(); tween = { from: cur, to: cur + wrap(AZ[v] - cur), t0: performance.now(), dur: opts?.ms ?? 900 };
    if (!opts?.auto) touched = true;
  }

  let printP: number | null = null;
  function setPrint(p: number | null) {
    printP = p; const layers = Math.max(1, Math.round(dims.hTotal / 0.2));
    clip.constant = p == null ? 1e5 : Math.max(0.01, p * dims.hTotal);
    nozzle.visible = p != null && p < 1;
    return { layer: p == null ? layers : Math.min(layers, Math.max(1, Math.round(p * layers))), layers };
  }
  function setMode(m: "build" | "print" | "reveal") {
    mode = m; plate.visible = m === "print"; shadow.visible = m !== "print"; touched = false; tween = null; revealT0 = performance.now();
    if (m !== "print") setPrint(null);
    frame(m === "print" ? AZ[0] : undefined);
  }

  // ---- render loop: runs while visible
  let raf = 0, visible = true; const t0 = performance.now();
  const io = new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; if (visible && !raf) raf = requestAnimationFrame(loop); });
  io.observe(canvas);
  function loop(now: number) {
    raf = 0; if (!visible || document.hidden) return;
    const t = (now - t0) / 1000;
    if (growT >= 0) { const u = Math.min(1, (now - growT) / 420); const b = 1 - Math.pow(1 - u, 3); const s = 0.04 + 0.96 * b; letters.scale.y = s; letters.position.y = dims.t * (1 - s); if (u >= 1) { growT = -1; letters.scale.y = 1; letters.position.y = 0; } }
    if (printP != null && printP < 1) { const y = printP * dims.hTotal; nozzle.position.set(Math.sin(t * 7) * dims.footW * 0.36, y + 0.2, Math.cos(t * 5.3) * dims.footD * 0.36); }
    if (tween) {
      const u = Math.min(1, (now - tween.t0) / tween.dur); const e = u * u * (3 - 2 * u); frame(tween.from + (tween.to - tween.from) * e); if (u >= 1) tween = null;
    } else if (mode === "reveal" && !touched) {
      // on its own the block turns to show one name, then the other, until the visitor takes hold of it
      const T = ((now - revealT0) / 1000) % 9; let u = 0;
      if (T < 3) u = 0; else if (T < 4.2) { const s = (T - 3) / 1.2; u = s * s * (3 - 2 * s); } else if (T < 7.2) u = 1; else if (T < 8.4) { const s = (T - 7.2) / 1.2; u = 1 - s * s * (3 - 2 * s); }
      frame(AZ[0] + (AZ[1] - AZ[0]) * u);
    }
    controls.update();
    const n = nearest(); if (n !== shown) { shown = n; onView?.(n); }
    renderer.render(scene, cam); raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  const onVis = () => { if (!document.hidden && !raf) raf = requestAnimationFrame(loop); };
  document.addEventListener("visibilitychange", onVis);
  resize();

  return {
    setColours, setModel, setPrint, setMode, view, resize, current: () => shown,
    snapshot(w, h, v) {
      // a straight product shot from the chosen name's side (no perspective, so long names stay centred and even)
      const old = renderer.getSize(new THREE.Vector2());
      const { footW: L, footD: Wd, hTotal: H } = dims; const el = 5 * D; const aspect = w / h;
      const across = (L + Wd) * Math.SQRT1_2;
      const halfH = Math.max((across / 2) * 1.06 / aspect, ((H + across * Math.sin(el)) / 2) * 1.15);
      const oc = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 1, 20000);
      const target = new THREE.Vector3(0, H * 0.5 - across * Math.sin(el) * 0.12, 0); const a = AZ[v];
      oc.position.set(target.x + Math.sin(a) * Math.cos(el) * 3000, target.y + Math.sin(el) * 3000, target.z + Math.cos(a) * Math.cos(el) * 3000); oc.lookAt(target);
      const shadowWas = shadow.visible; shadow.visible = true; clip.constant = 1e5;
      renderer.setSize(w, h, false); renderer.render(scene, oc);
      const url = canvas.toDataURL("image/png");
      shadow.visible = shadowWas; setPrint(printP); renderer.setSize(old.x, old.y, false); renderer.render(scene, cam);
      return url;
    },
    dispose() {
      cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener("visibilitychange", onVis); controls.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
      mats.forEach((m) => m.dispose()); env.dispose(); pmrem.dispose(); plateTex.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
