// Flat view of the flip name, for phones without 3D (no WebGL) or when 3D is turned off.
// It cannot be turned, so it shows both views at once, drawn from the same letter outlines and spacing as the real piece.
import { fil } from "./config";
import type { Design } from "./design";
import { slotOutline, type GlyphSet, type Layout } from "./flipEngine";

const S = Math.SQRT1_2;

export function drawFlat(cv: HTMLCanvasElement, d: Design, L: Layout | null, g: { letters: GlyphSet; symbols: GlyphSet } | null, progress: number | null, size?: { w: number; h: number }, only?: 0 | 1) {
  const r = size ? { width: size.w, height: size.h } : cv.getBoundingClientRect(); const pr = size ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.max(10, Math.round(r.width * pr)), H = Math.max(10, Math.round(r.height * pr));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext("2d")!; x.clearRect(0, 0, W, H);
  if (!L || !g) return;
  const cols = d.c.map((id) => fil(id).hex);
  const views: (0 | 1)[] = only == null ? [0, 1] : [only];
  const stacked = only != null || H / W > 0.45;
  const top = size ? 0 : Math.round(H * 0.16);           // room for Ziya's speech bubble on screen
  const pw = stacked ? W : W / views.length, ph = stacked ? (H - top) / views.length : H - top;
  views.forEach((v, k) => panel(x, stacked ? 0 : k * pw, top + (stacked ? k * ph : 0), pw, ph, v, L, g, cols, progress, pr, only == null));
}

function panel(x: CanvasRenderingContext2D, ox: number, oy: number, pw: number, ph: number, v: 0 | 1, L: Layout, g: { letters: GlyphSet; symbols: GlyphSet }, c: string[], progress: number | null, pr: number, label: boolean) {
  const slots = v === 0 ? L.a : L.b;
  const centres = L.xs.map((p) => (p - L.xs[0]) * S);
  const standLen = (centres[centres.length - 1] || 0) + L.width;          // the rounded ends look as wide as the stand from 45 degrees
  const totalH = L.thick + L.h;
  const k = Math.min((pw * 0.88) / standLen, (ph * (label ? 0.66 : 0.8)) / totalH);
  const left = ox + (pw - standLen * k) / 2, ground = oy + ph * (label ? 0.76 : 0.88);
  const X = (mm: number) => left + mm * k, Y = (mm: number) => ground - mm * k;
  x.save();
  if (progress != null) { x.beginPath(); x.rect(ox, Y(progress * totalH), pw, ph); x.clip(); }
  // stand
  x.fillStyle = c[0]; rr(x, X(0), Y(L.thick), standLen * k, L.thick * k, Math.min(L.thick * k * 0.35, 6 * pr)); x.fill();
  // letters in three bands, low to top, pushed down into the stand like the real piece
  const base = L.thick - 0.6;
  for (let b = 0; b < 3; b++) {
    const z0 = L.thick + (L.h * b) / 3, z1 = L.thick + (L.h * (b + 1)) / 3;
    x.save(); x.beginPath(); x.rect(ox, b === 2 ? oy : Y(z1), pw, (b === 2 ? Y(z0) - oy : Y(z0) - Y(z1)) + 0.5); x.clip();
    x.fillStyle = c[b + 1]; x.beginPath();
    slots.forEach((s, i) => {
      const cx = L.width / 2 + centres[i];
      for (const poly of slotOutline(s, L.full, g.letters, g.symbols)) {
        poly.forEach(([px, py], j) => { const sx = X(cx + px), sy = Y(base + py); if (j) x.lineTo(sx, sy); else x.moveTo(sx, sy); });
        x.closePath();
      }
    });
    x.fill("nonzero"); x.restore();
  }
  x.restore();
  if (label) { x.fillStyle = "rgba(14,27,64,.55)"; x.font = `700 ${Math.max(11, 12 * pr)}px "Instrument Sans", sans-serif`; x.textAlign = "center"; x.fillText(v === 0 ? "FROM THE LEFT" : "FROM THE RIGHT", ox + pw / 2, oy + ph * 0.93); x.textAlign = "left"; }
}

function rr(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); x.beginPath(); x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
  x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h); x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r); x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
}

// how different two colours look (CIE76 distance in Lab): about 10 is "similar", 25 or more is "clearly different"
export function colourGap(a: string, b: string) {
  const lab = (h: string) => {
    const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const X = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047, Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], Z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883;
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
  };
  const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
