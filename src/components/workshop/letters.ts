// Turns a name into flat outlines (in mm) for raised 3D letters.
// The browser draws the text on a canvas, so Sinhala and Tamil letters are joined correctly (the browser does the
// shaping); the outlines are then traced from the drawing. The same drawing is used to find strokes too thin to print.
import { RULES } from "./config";

export type Lettering = "friendly" | "bold";
export type Script = "latin" | "sinhala" | "tamil" | "mixed";
export interface Pt { x: number; y: number }
export interface Outline { outer: Pt[]; holes: Pt[][] }
export interface LetterResult {
  outlines: Outline[]; w: number; h: number;      // mm, centred on 0,0 (y up)
  thinParts: number; script: Script; emMm: number; tooLong: boolean;
}

const FAMILY: Record<Lettering, string> = { friendly: '"Baloo 2"', bold: '"Big Shoulders Display"' };
const STACK = (l: Lettering) => `800 {S}px ${FAMILY[l]}, "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif`;

export function scriptOf(t: string): Script {
  const si = /[඀-෿]/.test(t), ta = /[஀-௿]/.test(t), la = /[A-Za-z]/.test(t);
  const n = +si + +ta + +la; if (n > 1) return "mixed"; return si ? "sinhala" : ta ? "tamil" : "latin";
}

const fontsReady = new Map<string, Promise<unknown>>();
export function loadFonts(text: string, l: Lettering) {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  const key = l + "|" + text;
  if (!fontsReady.has(key)) fontsReady.set(key, Promise.all([FAMILY[l], '"Noto Sans Sinhala"', '"Noto Sans Tamil"'].map((f) => document.fonts.load(`800 100px ${f}`, text || "A").catch(() => null))));
  return fontsReady.get(key)!;
}

const PX = 160;   // font size on the canvas, in px

export async function makeLetters(text: string, lettering: Lettering, bolder: boolean): Promise<LetterResult> {
  const t = text.trim().slice(0, RULES.maxChars) || " ";
  await loadFonts(t, lettering);
  const cv = document.createElement("canvas"); const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  const font = STACK(lettering).replace("{S}", String(PX)); ctx.font = font;
  const m = ctx.measureText(t);
  const extra = bolder ? PX * 0.045 : 0;                // "make bolder" thickens every stroke
  const asc = Math.ceil(m.actualBoundingBoxAscent || PX * 0.8), desc = Math.ceil(m.actualBoundingBoxDescent || PX * 0.25);
  const left = Math.ceil(m.actualBoundingBoxLeft || 0), right = Math.ceil(m.actualBoundingBoxRight || m.width);
  const pad = Math.ceil(6 + extra);
  const W = Math.max(8, left + right + pad * 2), H = Math.max(8, asc + desc + pad * 2);
  cv.width = W; cv.height = H;
  ctx.font = font; ctx.fillStyle = "#000"; ctx.strokeStyle = "#000"; ctx.lineJoin = "round"; ctx.textBaseline = "alphabetic";
  const ox = pad + left, oy = pad + asc;
  ctx.fillText(t, ox, oy);
  if (extra > 0) { ctx.lineWidth = extra * 2; ctx.strokeText(t, ox, oy); }
  const img = ctx.getImageData(0, 0, W, H).data;
  const A = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) A[i] = img[i * 4 + 3];

  // size: the letter (em) size shrinks for long names so the sign fits the plate
  let emMm: number = RULES.emMm; const inkW = (left + right + extra * 2) / PX;   // ink width in em
  const maxInk = RULES.maxSignMm - 22; let tooLong = false;
  if (inkW * emMm > maxInk) { emMm = maxInk / inkW; if (emMm < RULES.minEmMm) { emMm = RULES.minEmMm; tooLong = true; } }
  const k = emMm / PX;    // mm per canvas pixel

  const thinParts = thinCheck(A, W, H, (RULES.minStrokeMm / 2) / k);
  const loops = trace(A, W, H, 128).map((l) => simplify(l, 0.35)).filter((l) => l.length >= 3 && Math.abs(area(l)) > 3);

  // classify outer outlines and holes by nesting
  const info = loops.map((l) => ({ l, a: Math.abs(area(l)), depth: 0, parent: -1 }));
  info.forEach((o, i) => { const p = o.l[0]; info.forEach((q, j) => { if (i !== j && q.a > o.a && inside(p, q.l)) o.depth++; }); });
  const outers: Outline[] = []; const idxOf = new Map<number, number>();
  info.forEach((o, i) => { if (o.depth % 2 === 0) { idxOf.set(i, outers.length); outers.push({ outer: o.l, holes: [] }); } });
  info.forEach((o) => {
    if (o.depth % 2 === 0) return; let best = -1, ba = Infinity;
    info.forEach((q, j) => { if (q.depth === o.depth - 1 && q.a < ba && inside(o.l[0], q.l)) { best = j; ba = q.a; } });
    if (best >= 0) outers[idxOf.get(best)!].holes.push(o.l);
  });

  // to mm, y up, centred on the ink box
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const l of loops) for (const p of l) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  if (!isFinite(x0)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const tr = (p: Pt): Pt => ({ x: (p.x - cx) * k, y: -(p.y - cy) * k });
  return {
    outlines: outers.map((o) => ({ outer: o.outer.map(tr), holes: o.holes.map((h) => h.map(tr)) })),
    w: (x1 - x0) * k, h: (y1 - y0) * k, thinParts, script: scriptOf(t), emMm, tooLong,
  };
}

// ---- outline tracing (marching squares on the anti-aliased drawing, so edges are smooth)
function trace(A: Uint8Array, W: number, H: number, iso: number): Pt[][] {
  const v = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : A[y * W + x]);
  // edge keys: horizontal edge (x,y)-(x+1,y) = 2*(y*(W+2)+x); vertical edge (x,y)-(x,y+1) = that + 1. Coordinates start at -1.
  const WW = W + 2; const key = (x: number, y: number, vert: boolean) => (((y + 1) * WW + (x + 1)) << 1) | (vert ? 1 : 0);
  const pts = new Map<number, Pt>(); const adj = new Map<number, number[]>();
  const edgePt = (x: number, y: number, vert: boolean): number => {
    const kk = key(x, y, vert);
    if (!pts.has(kk)) {
      const a = v(x, y), b = vert ? v(x, y + 1) : v(x + 1, y); const tt = a === b ? 0.5 : (iso - a) / (b - a);
      pts.set(kk, vert ? { x: x + 0.5, y: y + 0.5 + tt } : { x: x + 0.5 + tt, y: y + 0.5 });
    }
    return kk;
  };
  const link = (a: number, b: number) => { (adj.get(a) || adj.set(a, []).get(a)!).push(b); (adj.get(b) || adj.set(b, []).get(b)!).push(a); };
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const tl = v(x, y) > iso ? 8 : 0, tr = v(x + 1, y) > iso ? 4 : 0, br = v(x + 1, y + 1) > iso ? 2 : 0, bl = v(x, y + 1) > iso ? 1 : 0;
    const c = tl | tr | br | bl; if (c === 0 || c === 15) continue;
    const T = () => edgePt(x, y, false), B = () => edgePt(x, y + 1, false), L = () => edgePt(x, y, true), R = () => edgePt(x + 1, y, true);
    switch (c) {
      case 1: case 14: link(L(), B()); break;
      case 2: case 13: link(B(), R()); break;
      case 3: case 12: link(L(), R()); break;
      case 4: case 11: link(T(), R()); break;
      case 6: case 9: link(T(), B()); break;
      case 7: case 8: link(L(), T()); break;
      case 5: { const mid = (v(x, y) + v(x + 1, y) + v(x, y + 1) + v(x + 1, y + 1)) / 4 > iso; if (mid) { link(L(), T()); link(B(), R()); } else { link(L(), B()); link(T(), R()); } break; }
      case 10: { const mid = (v(x, y) + v(x + 1, y) + v(x, y + 1) + v(x + 1, y + 1)) / 4 > iso; if (mid) { link(L(), B()); link(T(), R()); } else { link(L(), T()); link(B(), R()); } break; }
    }
  }
  const seen = new Set<number>(); const loops: Pt[][] = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const loop: Pt[] = []; let prev = -1, cur = start;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur); loop.push(pts.get(cur)!);
      const n = adj.get(cur)!; const nx = n[0] !== prev ? n[0] : n[1]; prev = cur; cur = nx;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

function area(l: Pt[]) { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += (l[j].x - l[i].x) * (l[j].y + l[i].y); return s / 2; }
function inside(p: Pt, l: Pt[]) {
  let c = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i].y > p.y) !== (l[j].y > p.y) && p.x < ((l[j].x - l[i].x) * (p.y - l[i].y)) / (l[j].y - l[i].y) + l[i].x) c = !c;
  return c;
}
// Ramer-Douglas-Peucker for a closed loop
function simplify(l: Pt[], tol: number): Pt[] {
  if (l.length < 8) return l;
  let far = 0, fd = -1; for (let i = 1; i < l.length; i++) { const d = (l[i].x - l[0].x) ** 2 + (l[i].y - l[0].y) ** 2; if (d > fd) { fd = d; far = i; } }
  const a = rdp(l.slice(0, far + 1), tol), b = rdp(l.slice(far).concat([l[0]]), tol);
  return a.slice(0, -1).concat(b.slice(0, -1));
}
function rdp(p: Pt[], tol: number): Pt[] {
  if (p.length < 3) return p;
  const a = p[0], b = p[p.length - 1]; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1e-9;
  let idx = 0, md = 0; for (let i = 1; i < p.length - 1; i++) { const d = Math.abs(dy * p[i].x - dx * p[i].y + b.x * a.y - b.y * a.x) / L; if (d > md) { md = d; idx = i; } }
  if (md <= tol) return [a, b];
  return rdp(p.slice(0, idx + 1), tol).slice(0, -1).concat(rdp(p.slice(idx), tol));
}

// Strokes thinner than the minimum: a part whose widest point is still narrower than the minimum stroke.
function thinCheck(A: Uint8Array, W: number, H: number, minHalfPx: number): number {
  const N = W * H, INF = 1e9; const d = new Float32Array(N);
  for (let i = 0; i < N; i++) d[i] = A[i] > 128 ? INF : 0;
  const s2 = Math.SQRT2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; let m = d[i];
    if (x > 0) m = Math.min(m, d[i - 1] + 1); if (y > 0) { m = Math.min(m, d[i - W] + 1); if (x > 0) m = Math.min(m, d[i - W - 1] + s2); if (x < W - 1) m = Math.min(m, d[i - W + 1] + s2); } d[i] = m; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; let m = d[i];
    if (x < W - 1) m = Math.min(m, d[i + 1] + 1); if (y < H - 1) { m = Math.min(m, d[i + W] + 1); if (x < W - 1) m = Math.min(m, d[i + W + 1] + s2); if (x > 0) m = Math.min(m, d[i + W - 1] + s2); } d[i] = m; }
  // connected parts, and the widest point of each
  const lab = new Int32Array(N); let thin = 0, id = 0; const q = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    if (!d[i] || lab[i]) continue; id++; let h = 0, t = 0, mx = 0, cnt = 0; q[t++] = i; lab[i] = id;
    while (h < t) { const j = q[h++]; cnt++; if (d[j] > mx) mx = d[j]; const x = j % W, y = (j / W) | 0;
      const nb = [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1];
      for (const n of nb) if (n >= 0 && d[n] && !lab[n]) { lab[n] = id; q[t++] = n; } }
    if (cnt > 12 && mx < minHalfPx) thin++;
  }
  return thin;
}
