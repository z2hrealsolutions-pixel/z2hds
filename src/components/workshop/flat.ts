// Flat view of the flip name, for phones without 3D (no WebGL) or when 3D is turned off.
// It cannot be turned, so it shows both views at once: the front name above, the turned name below. Same colours, same names.
import { fil } from "./config";
import { PLACEHOLDER, type Design } from "./design";
import { STACK } from "./letters";
import { prep } from "./flipText";

export function drawFlat(cv: HTMLCanvasElement, d: Design, progress: number | null, size?: { w: number; h: number }) {
  const r = size ? { width: size.w, height: size.h } : cv.getBoundingClientRect(); const pr = size ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.max(10, Math.round(r.width * pr)), H = Math.max(10, Math.round(r.height * pr));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext("2d")!; x.clearRect(0, 0, W, H);
  const [base, c1, c2, c3] = d.c.map((id) => fil(id).hex);
  const names = [prep(d.n1.trim() || PLACEHOLDER[0], d.u), prep(d.n2.trim() || PLACEHOLDER[1], d.u)];
  const labels = ["FRONT", "TURN IT"];
  const stacked = H / W > 0.62;
  const pw = stacked ? W : W / 2, ph = stacked ? H / 2 : H;
  names.forEach((nm, i) => {
    const ox = stacked ? 0 : i * pw, oy = stacked ? i * ph : 0;
    panel(x, ox, oy, pw, ph, nm, labels[i], d, [base, c1, c2, c3], progress, pr);
  });
}

function panel(x: CanvasRenderingContext2D, ox: number, oy: number, pw: number, ph: number, name: string, label: string, d: Design, c: string[], progress: number | null, pr: number) {
  const font = STACK(d.l).replace("{S}", "100"); x.font = font; x.textBaseline = "alphabetic"; x.textAlign = "left";
  const m = x.measureText(name); const left = m.actualBoundingBoxLeft || 0, right = m.actualBoundingBoxRight || m.width, asc = m.actualBoundingBoxAscent || 70, desc = m.actualBoundingBoxDescent || 0;
  const inkW = Math.max(1, left + right), inkH = Math.max(1, asc + desc);
  const boxW = pw * 0.82, boxH = ph * 0.52;
  const k = Math.min(boxW / inkW, boxH / inkH);            // the real shape, not stretched
  const bw = inkW * k, bh = inkH * k, cx = ox + pw / 2, ground = oy + ph * 0.74;
  const slabH = Math.max(4 * pr, bh * 0.12), slabW = bw + slabH * 3;
  const tall = bh + slabH;
  x.save();
  if (progress != null) { x.beginPath(); x.rect(ox, ground - progress * tall, pw, ph); x.clip(); }
  // stand
  x.fillStyle = c[0]; rr(x, cx - slabW / 2, ground - slabH, slabW, slabH, slabH * 0.4); x.fill();
  // letters in three bands, low to top
  for (let b = 0; b < 3; b++) {
    const y0 = ground - slabH - bh + (bh * (2 - b)) / 3, y1 = y0 + bh / 3;   // band 0 is the lowest
    x.save(); x.beginPath(); x.rect(ox, y0 - (b === 2 ? 40 : 0), pw, y1 - y0 + (b === 2 ? 40 : 0) + (b === 0 ? 40 : 0)); x.clip();
    x.fillStyle = c[b + 1]; x.save(); x.translate(cx - bw / 2 + left * k, ground - slabH - desc * k); x.scale(k, k); x.font = font; x.fillText(name, 0, 0); x.restore();
    x.restore();
  }
  x.restore();
  // label
  x.fillStyle = "rgba(14,27,64,.55)"; x.font = `700 ${Math.max(11, 12 * pr)}px "Instrument Sans", sans-serif`; x.textAlign = "center"; x.fillText(label, cx, oy + ph * 0.93);
  x.textAlign = "left";
}

function rr(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); x.beginPath(); x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
  x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h); x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r); x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
}

// colour contrast (WCAG ratio), used by the meters
export function contrast(a: string, b: string) {
  const L = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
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
