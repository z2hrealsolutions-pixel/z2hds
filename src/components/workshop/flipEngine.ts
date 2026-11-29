// The flip-name engine, following the studio's own method (see docs/flip-name-spec.md and tools/flipname/flipgen.py).
// For each position i, letter i of name 1 is pushed straight through letter i of name 2 at 90 degrees and only the
// overlap is kept. The overlaps are turned 45 degrees and stood in a row on a rounded stand.
// Name 1 reads from front-left, name 2 from front-right. Units are mm, Z is up (as in the STL).
import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";

export const FONTS = [
  { id: "arial", label: "Classic", note: "Arial Bold, like our usual flip names" },
  { id: "montserrat", label: "Modern", note: "Montserrat ExtraBold" },
  { id: "poppins", label: "Round", note: "Poppins Bold" },
  { id: "archivo", label: "Heavy", note: "Archivo Black" },
  { id: "anton", label: "Tall", note: "Anton" },
] as const;
export type FontId = (typeof FONTS)[number]["id"];
export const SYMBOLS = [
  { id: "heart", label: "Heart", ch: "♥" }, { id: "star", label: "Star", ch: "★" }, { id: "circle", label: "Circle", ch: "●" },
  { id: "diamond", label: "Diamond", ch: "◆" }, { id: "club", label: "Club", ch: "♣" }, { id: "spade", label: "Spade", ch: "♠" },
  { id: "cross", label: "Cross", ch: "✚" },
] as const;
export type SymbolId = (typeof SYMBOLS)[number]["id"];
export type Spacing = "tight" | "normal" | "wide";

// Proportions from the studio sample (KHALID / HIND, letters 19.11 mm tall on a 160 x 30 x 6 mm stand).
export const FLIP = {
  hMin: 15, hMax: 35,          // letter height the studio prints (mm, seen above the stand)
  maxLen: 240,                 // longest stand (mm)
  standW: 30 / 19.11,          // stand width / letter height
  standT: 6 / 19.11,           // stand thickness / letter height
  sink: 0.6,                   // letters are pushed this far down into the stand (hides thin heart tips)
  gap: { tight: 0.03, normal: 0.07, wide: 0.15 } as Record<Spacing, number>,   // gap between letters in each view / height
  symbolH: 0.96,               // symbols are this share of the letter height, like the sample's heart
  dropMm3: 4,                  // loose specks smaller than this are removed
  maxLetters: 14,
};
const S = Math.SQRT1_2;

export type Contours = [number, number][][];
export type GlyphSet = Record<string, Contours>;
export interface Slot { sym: boolean; v: string }       // a letter, or a symbol id
export interface FlipInput { n1: string; n2: string; font: FontId; h: number; spacing: Spacing; symbols: SymbolId[] }

export const cleanName = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "").slice(0, FLIP.maxLetters);

/** Centre the shorter name; an odd extra symbol goes at the end. Symbols are used in order and repeat. */
export function pad(n1: string, n2: string, symbols: SymbolId[]): { a: Slot[]; b: Slot[]; padded: 0 | 1 | 2; front: number; count: number } {
  const A = [...n1].map((v) => ({ sym: false, v })), B = [...n2].map((v) => ({ sym: false, v }));
  if (A.length === B.length) return { a: A, b: B, padded: 0, front: 0, count: 0 };
  const shortIsA = A.length < B.length; const short = shortIsA ? A : B; const d = Math.abs(A.length - B.length);
  const front = Math.floor(d / 2); const list = symbols.length ? symbols : (["heart"] as SymbolId[]);
  const sym = Array.from({ length: d }, (_, i) => ({ sym: true, v: list[i % list.length] }));
  const padded = [...sym.slice(0, front), ...short, ...sym.slice(front)];
  return shortIsA ? { a: padded, b: B, padded: 1, front, count: d } : { a: A, b: padded, padded: 2, front, count: d };
}

// ---- outlines
function bbox(c: Contours) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of c) for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1 };
}
/** Outline of one slot, in mm: letters full-height tall on the baseline, symbols 96% of that, centred on x = 0. */
export function slotOutline(s: Slot, full: number, letters: GlyphSet, symbols: GlyphSet): Contours {
  const src = s.sym ? symbols[s.v] : letters[s.v]; if (!src) return [];
  const k = s.sym ? full * FLIP.symbolH : full;
  return src.map((p) => p.map(([x, y]) => [x * k, y * k] as [number, number]));
}
export function slotWidth(s: Slot, full: number, letters: GlyphSet, symbols: GlyphSet) {
  const b = bbox(slotOutline(s, full, letters, symbols)); return Number.isFinite(b.x0) ? b.x1 - b.x0 : 0;
}

// ---- layout (no 3D needed): spacing, stand size, length. Cheap, so the game can call it on every key press.
export interface Layout { a: Slot[]; b: Slot[]; xs: number[]; wA: number[]; wB: number[]; length: number; width: number; thick: number; full: number; h: number; padInfo: ReturnType<typeof pad> }
export function layout(inp: FlipInput, letters: GlyphSet, symbols: GlyphSet, h = inp.h): Layout {
  const pi = pad(inp.n1, inp.n2, inp.symbols); const { a, b } = pi;
  const full = h + FLIP.sink;
  const wA = a.map((s) => slotWidth(s, full, letters, symbols)), wB = b.map((s) => slotWidth(s, full, letters, symbols));
  const g = FLIP.gap[inp.spacing] * h;
  const xs = [0];
  for (let i = 0; i < a.length - 1; i++) {
    // in each view the gap between neighbours is at least g; pairs are spaced by their real widths
    const need = Math.max((wA[i] + wA[i + 1]) / 2, (wB[i] + wB[i + 1]) / 2) + g;
    xs.push(xs[i] + need / S);
  }
  let halfY = 0; for (let i = 0; i < a.length; i++) halfY = Math.max(halfY, (S * (wA[i] + wB[i])) / 2);
  const width = Math.max(FLIP.standW * h, 2 * halfY + 0.1 * h);
  const length = (xs.length ? xs[xs.length - 1] : 0) + width;
  return { a, b, xs, wA, wB, length, width, thick: FLIP.standT * h, full, h, padInfo: pi };
}
/** The tallest letters (15 to 35 mm, in 0.5 mm steps) that keep the stand within the limit, or null if even 15 mm is too long. */
export function maxHeight(inp: FlipInput, letters: GlyphSet, symbols: GlyphSet): number | null {
  if (!inp.n1 || !inp.n2) return FLIP.hMax;
  if (layout(inp, letters, symbols, FLIP.hMin).length > FLIP.maxLen) return null;
  for (let h = FLIP.hMax; h >= FLIP.hMin; h -= 0.5) if (layout(inp, letters, symbols, h).length <= FLIP.maxLen) return h;
  return FLIP.hMin;
}

// ---- the solid
export interface Band { pos: Float32Array; idx: Uint32Array }
export interface FlipModel {
  layout: Layout; bands: Band[];          // 0 stand, 1 low, 2 middle, 3 top (Z up, mm)
  stl: ArrayBuffer; volume: number; area: number; bridges: number; dropped: number; parts: number;
  changeAt: [number, number, number];      // colour-change heights above the plate (mm)
  size: { l: number; w: number; h: number };
}

export function buildFlip(wasm: ManifoldToplevel, inp: FlipInput, letters: GlyphSet, symbols: GlyphSet): FlipModel {
  const { CrossSection: CS } = wasm;
  const junk: { delete(): void }[] = []; const t = <T extends { delete(): void }>(o: T) => { junk.push(o); return o; };
  try {
    const L = layout(inp, letters, symbols); const { a, b, xs, full, h, thick: T, width: W } = L;
    const big = 4 * full;
    let bridges = 0, dropped = 0;
    const ends = t(t(t(CS.circle(W / 2, 96)).translate([xs[0], 0])).add(t(t(CS.circle(W / 2, 96)).translate([xs[xs.length - 1], 0]))));
    const stand2d = t(ends.add(t(t(CS.square([Math.max(xs[xs.length - 1] - xs[0], 0.001), W])).translate([xs[0], -W / 2]))));
    let solid: Manifold = t(stand2d.extrude(T));
    for (let i = 0; i < a.length; i++) {
      const oa = slotOutline(a[i], full, letters, symbols), ob = slotOutline(b[i], full, letters, symbols);
      if (!oa.length || !ob.length) continue;
      const ga = t(new CS(oa, "NonZero")), gb = t(new CS(ob, "NonZero"));
      // name 1: drawn on the x-z plane, pushed through along y. name 2: drawn on the y-z plane, pushed through along x.
      const a3 = t(t(t(ga.extrude(big)).translate([0, 0, -big / 2])).rotate([90, 0, 0]));
      const b3 = t(t(t(t(gb.extrude(big)).translate([0, 0, -big / 2])).rotate([90, 0, 0])).rotate([0, 0, 90]));
      let cell = t(a3.intersect(b3));
      const fixed = fixLoose(wasm, cell, ga, gb, h, t); cell = fixed.cell; bridges += fixed.bridges; dropped += fixed.dropped;
      const placed = t(t(t(cell.translate([0, 0, T - FLIP.sink])).rotate([0, 0, -45])).translate([xs[i], 0, 0]));
      solid = t(solid.add(placed));
    }
    solid = t(solid.translate([-xs[0] + W / 2, W / 2, 0]));     // stand corner at the origin, like the sample
    const parts = solid.decompose(); parts.forEach((p) => t(p));
    const changeAt: [number, number, number] = [T, T + h / 3, T + (2 * h) / 3];
    // colour bands by height
    const bands: Band[] = []; let rest: Manifold = solid;
    for (const z of changeAt) {
      const [above, below] = rest.splitByPlane([0, 0, 1], z); t(above); t(below);
      bands.push(meshOf(below)); rest = above;
    }
    bands.push(meshOf(rest));
    const bb = solid.boundingBox();
    return {
      layout: L, bands, stl: stlOf(solid), volume: solid.volume(), area: solid.surfaceArea(), bridges, dropped, parts: parts.length, changeAt,
      size: { l: bb.max[0] - bb.min[0], w: bb.max[1] - bb.min[1], h: bb.max[2] - bb.min[2] },
    };
  } finally {
    for (const o of junk) { try { o.delete(); } catch { /* already freed */ } }
  }
}

/** Join any piece that does not reach the bottom of the cell with a small post, placed where it is most hidden in both views.
 *  Local frame: x across name 1, y across name 2, z up from the bottom of the letters. */
function fixLoose(wasm: ManifoldToplevel, cell: Manifold, ga: CrossSection, gb: CrossSection, h: number, t: <T extends { delete(): void }>(o: T) => T) {
  const { CrossSection: CS, Manifold: M } = wasm;
  const parts = cell.decompose(); parts.forEach((p) => t(p));
  if (parts.length <= 1) return { cell, bridges: 0, dropped: 0 };
  const ground = parts.filter((p) => p.boundingBox().min[2] < 1e-6), loose = parts.filter((p) => p.boundingBox().min[2] >= 1e-6);
  let out: Manifold = t(M.union(ground));
  let bridges = 0, dropped = 0; const w = Math.max(1.6, 0.1 * h);
  for (const p of loose) {
    if (p.volume() < FLIP.dropMm3) { dropped++; continue; }
    const { min: [x0, y0, z0], max: [x1, y1] } = p.boundingBox();
    let best: { cost: number; post: Manifold } | null = null;
    const steps = 12;
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) {
      const cx = x0 + ((x1 - x0) * i) / steps, cy = y0 + ((y1 - y0) * j) / steps;
      const post = t(t(M.cube([w, w, z0 + 0.6])).translate([cx - w / 2, cy - w / 2, 0]));
      if (t(post.intersect(p)).volume() < 1e-3) continue;
      const r1 = t(t(CS.square([w, z0 + 0.6])).translate([cx - w / 2, 0])), r2 = t(t(CS.square([w, z0 + 0.6])).translate([cy - w / 2, 0]));
      const cost = t(r1.subtract(ga)).area() + t(r2.subtract(gb)).area();
      if (!best || cost < best.cost) best = { cost, post };
    }
    if (best) { out = t(t(out.add(p)).add(best.post)); bridges++; }
  }
  return { cell: out, bridges, dropped };
}

function meshOf(m: Manifold): Band {
  const mesh = m.getMesh(); const n = mesh.numProp; const vp = mesh.vertProperties; const nv = vp.length / n;
  const pos = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { pos[i * 3] = vp[i * n]; pos[i * 3 + 1] = vp[i * n + 1]; pos[i * 3 + 2] = vp[i * n + 2]; }
  return { pos, idx: new Uint32Array(mesh.triVerts) };
}

function stlOf(m: Manifold): ArrayBuffer {
  const { pos, idx } = meshOf(m); const n = idx.length / 3;
  const buf = new ArrayBuffer(84 + n * 50); const dv = new DataView(buf);
  const head = "Z2H Design Studio flip name"; for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, n, true);
  for (let f = 0; f < n; f++) {
    const o = 84 + f * 50; const v = [0, 1, 2].map((k) => idx[f * 3 + k] * 3);
    const ax = pos[v[1]] - pos[v[0]], ay = pos[v[1] + 1] - pos[v[0] + 1], az = pos[v[1] + 2] - pos[v[0] + 2];
    const bx = pos[v[2]] - pos[v[0]], by = pos[v[2] + 1] - pos[v[0] + 1], bz = pos[v[2] + 2] - pos[v[0] + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true);
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) dv.setFloat32(o + 12 + k * 12 + c * 4, pos[v[k] + c], true);
  }
  return buf;
}

// ---- notes for the studio (guesses, not a slice)
export function estimate(m: FlipModel) {
  const wall = 0.84;                                    // 2 walls of a 0.42 mm line
  const shell = Math.min(m.volume, m.area * wall);       // walls plus top and bottom skins, roughly
  const grams = ((shell + 0.15 * (m.volume - shell)) / 1000) * 1.24;
  const layers = m.size.h / 0.2;
  const hours = (m.volume / 4 + layers * 6 + 150 + 3 * 90) / 3600;     // 3 colour changes
  return { grams, hours };
}
