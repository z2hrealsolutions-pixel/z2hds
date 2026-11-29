// Turns the two names of a design into the flip-name block.
// The browser draws each name on a canvas (so Sinhala and Tamil letters are joined correctly: the browser does the shaping),
// the drawing becomes a mask on a 0.25 mm grid, and the two masks become one solid block (see flip.ts).
// Both names are stretched to the SAME height, because the block is only as tall as the two shapes share.
import { RULES } from "./config";
import { STACK, loadFonts, scriptOf, thinCheck, type Script } from "./letters";
import { buildFlip, type FlipModel, type Mask } from "./flip";
import type { Design } from "./design";

export interface FlipInfo {
  model: FlipModel; scriptA: Script; scriptB: Script; thinA: number; thinB: number;
  tooLong: boolean; hMm: number; condense: [number, number];
}

const PXM = 200;      // font size used for measuring
const PAD = 20;       // empty cells around a drawing, room for joining and thickening

export function prep(t: string, caps: boolean) {
  const flat = t.replace(/\s+/g, " ").trim();
  const lim = /[඀-෿஀-௿]/.test(flat) ? RULES.maxCharsLocal : RULES.maxChars;      // Sinhala and Tamil count marks as separate characters
  let s = [...flat].slice(0, lim).join("");
  if (caps) s = s.toLocaleUpperCase("en");
  return s || "I";
}

interface Meas { text: string; left: number; right: number; asc: number; desc: number; font: string }
function measure(ctx: CanvasRenderingContext2D, text: string, l: Design["l"]): Meas {
  const font = STACK(l).replace("{S}", String(PXM)); ctx.font = font; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  const m = ctx.measureText(text);
  return { text, font, left: m.actualBoundingBoxLeft || 0, right: m.actualBoundingBoxRight || m.width, asc: m.actualBoundingBoxAscent || PXM * 0.7, desc: m.actualBoundingBoxDescent || 0 };
}

// one common height for both names; a long name is squeezed a little first, then both shrink
function layout(a: Meas, b: Meas) {
  const asp = (m: Meas) => (m.left + m.right) / Math.max(1, m.asc + m.desc);
  const aa = asp(a), ab = asp(b), widest = Math.max(aa, ab); const cmin = RULES.minCondense;
  let H: number = RULES.hMm, tooLong = false;
  if (widest * H * cmin > RULES.maxWMm) { H = RULES.maxWMm / (widest * cmin); if (H < RULES.minHMm) { H = RULES.minHMm; tooLong = true; } }
  const cond = (x: number) => Math.max(cmin, Math.min(1, RULES.maxWMm / (x * H)));
  const ca = cond(aa), cb = cond(ab);
  if (aa * H * ca > RULES.maxWMm + 0.5 || ab * H * cb > RULES.maxWMm + 0.5) tooLong = true;
  return { H, ca, cb, wa: aa * H * ca, wb: ab * H * cb, tooLong };
}

// ---- shape operations on a mask (discs, in cells)
function dilate(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return src;
  const out = new Uint8Array(w * h); const hd = new Map<number, Uint8Array>();
  const ext = (dy: number) => Math.floor(Math.sqrt(r * r - dy * dy) + 1e-9);
  const horiz = (e: number) => {
    let a = hd.get(e); if (a) return a; a = new Uint8Array(w * h);
    const pre = new Int32Array(w + 1);
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) pre[x + 1] = pre[x] + src[o + x]; for (let x = 0; x < w; x++) a[o + x] = pre[Math.min(w, x + e + 1)] - pre[Math.max(0, x - e)] > 0 ? 1 : 0; }
    hd.set(e, a); return a;
  };
  for (let dy = -r; dy <= r; dy++) { const H = horiz(ext(dy)); for (let y = 0; y < h; y++) { const y2 = y + dy; if (y2 < 0 || y2 >= h) continue; const o = y * w, o2 = y2 * w; for (let x = 0; x < w; x++) if (H[o2 + x]) out[o + x] = 1; } }
  return out;
}
function erode(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return src;
  const inv = new Uint8Array(src.length); for (let i = 0; i < src.length; i++) inv[i] = src[i] ? 0 : 1;
  const d = dilate(inv, w, h, r); const out = new Uint8Array(src.length); for (let i = 0; i < src.length; i++) out[i] = d[i] ? 0 : 1; return out;
}

function raster(cv: HTMLCanvasElement, m: Meas, Hmm: number, wmm: number, rJoin: number, rBold: number): Mask {
  const c = RULES.cellMm; const hc = Math.max(4, Math.round(Hmm / c)), wc = Math.max(4, Math.round(wmm / c));
  const cw = wc + 2 * PAD, ch = hc + 2 * PAD; cv.width = cw; cv.height = ch;
  const x = cv.getContext("2d", { willReadFrequently: true })!; x.clearRect(0, 0, cw, ch);
  // the ink box of the text is stretched to exactly wc by hc cells
  const sx = wc / Math.max(1, m.left + m.right), sy = hc / Math.max(1, m.asc + m.desc);
  x.setTransform(sx, 0, 0, sy, PAD + m.left * sx, PAD + m.asc * sy); x.font = m.font; x.textBaseline = "alphabetic"; x.textAlign = "left"; x.fillStyle = "#000"; x.fillText(m.text, 0, 0);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const img = x.getImageData(0, 0, cw, ch).data; let a = new Uint8Array(cw * ch);
  for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) a[(ch - 1 - yy) * cw + xx] = img[(yy * cw + xx) * 4 + 3] > 127 ? 1 : 0;
  if (rJoin > 0) a = erode(dilate(a, cw, ch, rJoin), cw, ch, rJoin);      // close narrow gaps (marks that float above Sinhala and Tamil letters)
  if (rBold > 0) a = dilate(a, cw, ch, rBold);
  return { w: cw, h: ch, a };
}

function bounds(m: Mask) {
  let r0 = m.h, r1 = -1, c0 = m.w, c1 = -1;
  for (let k = 0; k < m.h; k++) for (let i = 0; i < m.w; i++) if (m.a[k * m.w + i]) { if (k < r0) r0 = k; if (k > r1) r1 = k; if (i < c0) c0 = i; if (i > c1) c1 = i; }
  return { r0, r1, c0, c1 };
}
function crop(m: Mask, r0: number, r1: number, c0: number, c1: number): Mask {
  const w = Math.max(1, c1 - c0 + 1), h = Math.max(1, r1 - r0 + 1); const a = new Uint8Array(w * h);
  for (let k = 0; k < h; k++) for (let i = 0; i < w; i++) a[k * w + i] = m.a[(r0 + k) * m.w + c0 + i];
  return { w, h, a };
}
// a letter that stops a hair above the common baseline (the bottom of an O) is stood on the baseline, so it is joined to the stand
function flatBottoms(m: Mask) {
  for (let i = 0; i < m.w; i++) { let k = 0; while (k < m.h && !m.a[k * m.w + i]) k++; if (k > 0 && k <= 3 && k < m.h) for (let q = 0; q < k; q++) m.a[q * m.w + i] = 1; }
}
const ink = (m: Mask) => { const o = new Uint8Array(m.a.length); for (let i = 0; i < o.length; i++) o[i] = m.a[i] ? 255 : 0; return o; };

export async function makeFlip(d: Design): Promise<FlipInfo> {
  const ta = prep(d.n1, d.u), tb = prep(d.n2, d.u);
  await loadFonts(ta + tb, d.l);
  const cv = document.createElement("canvas"); const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  const ma = measure(ctx, ta, d.l), mb = measure(ctx, tb, d.l); const L = layout(ma, mb); const c = RULES.cellMm;
  const sa = scriptOf(ta), sb = scriptOf(tb);
  const join = (s: Script) => Math.round(((s === "latin" ? 0 : RULES.joinMm) + d.j * RULES.joinStepMm) / c);
  const rBold = d.x ? Math.round(RULES.bolderMm / c) : 0;
  const FA = raster(cv, ma, L.H, L.wa, join(sa), rBold);
  const FB = raster(cv, mb, L.H, L.wb, join(sb), rBold);
  // the two drawings share one frame, so the rows line up: cut away the empty rows at the bottom and the top, and the empty columns at the sides
  const ba = bounds(FA), bb = bounds(FB); const r0 = Math.min(ba.r0, bb.r0), r1 = Math.max(ba.r1, bb.r1);
  const A = crop(FA, r0, r1, ba.c0, ba.c1), B = crop(FB, r0, r1, bb.c0, bb.c1);
  const minHalf = RULES.minStrokeMm / 2 / c;
  const thinA = thinCheck(ink(A), A.w, A.h, minHalf), thinB = thinCheck(ink(B), B.w, B.h, minHalf);
  flatBottoms(A); flatBottoms(B);
  const model = buildFlip(A, B);
  const fits = Math.max(model.footW, model.footD) <= RULES.maxFootMm;
  return { model, scriptA: sa, scriptB: sb, thinA, thinB, tooLong: L.tooLong || !fits, hMm: model.hL, condense: [L.ca, L.cb] };
}
