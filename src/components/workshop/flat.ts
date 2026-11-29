// Flat front view of the gift, for phones without 3D (no WebGL) or when 3D is turned off. Same colours, same name.
import { fil } from "./config";
import type { Design } from "./design";

const FAM = { friendly: '"Baloo 2"', bold: '"Big Shoulders Display"' } as const;

export function drawFlat(cv: HTMLCanvasElement, d: Design, progress: number | null, size?: { w: number; h: number }) {
  const r = size ? { width: size.w, height: size.h } : cv.getBoundingClientRect(); const pr = size ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.max(10, Math.round(r.width * pr)), H = Math.max(10, Math.round(r.height * pr));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext("2d")!; x.clearRect(0, 0, W, H);
  const [base, letters, ziya, details] = d.c.map((id) => fil(id).hex);
  const name = d.n.trim() || "Your name";
  // layout in "mm"-like units, then fit to the canvas
  const font = (s: number) => `800 ${s}px ${FAM[d.l]}, "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif`;
  x.font = font(100); const tw = x.measureText(name).width / 100 * 20;      // text width at 20 units per em
  const sh = 26, e = (sh / 2) * Math.tan(Math.PI / 6), sw = Math.max(64, tw + 10 + e), zw = 34;
  const total = sw + zw + 10, tall = 52;
  const k = Math.min((W * 0.86) / total, (H * 0.8) / tall); const ox = (W - total * k) / 2, gy = H * 0.5 + (tall * k) / 2;   // ground line
  const X = (u: number) => ox + u * k, Y = (u: number) => gy - u * k;
  x.save();
  if (progress != null) { x.beginPath(); x.rect(0, Y(progress * tall), W, H); x.clip(); }
  // stand
  x.fillStyle = shade(base, -0.12); round(x, X(0), Y(5), total * k, 5 * k, 3 * k); x.fill();
  // sign
  const cx = X(sw / 2), cy = Y(5 + sh / 2);
  x.fillStyle = base; x.beginPath(); x.moveTo(X(e), Y(5 + sh)); x.lineTo(X(sw - e), Y(5 + sh)); x.lineTo(X(sw), cy); x.lineTo(X(sw - e), Y(5)); x.lineTo(X(e), Y(5)); x.lineTo(X(0), cy); x.closePath(); x.fill();
  x.strokeStyle = shade(base, -0.18); x.lineWidth = Math.max(1, 0.8 * k); x.stroke();
  // name
  x.font = font(20 * k * (d.b ? 1 : 1)); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = letters;
  if (d.b) { x.lineWidth = 0.9 * k; x.strokeStyle = letters; x.lineJoin = "round"; x.strokeText(name, cx, cy + 1 * k); }
  x.shadowColor = "rgba(0,0,0,.18)"; x.shadowOffsetY = 0.6 * k; x.fillText(name, cx, cy + 1 * k); x.shadowColor = "transparent";
  // mini Ziya (simple flat drawing)
  const zx = sw + 6 + zw / 2, s = 46 / 150;   // Ziya units: 150 tall
  const Z = (u: number, v: number): [number, number] => [X(zx + u * s), Y(5 + v * s)];
  const box = (u0: number, v0: number, u1: number, v1: number, c: string, rr = 3) => { const [a, b] = Z(u0, v1), [c2, d2] = Z(u1, v0); x.fillStyle = c; round(x, a, b, c2 - a, d2 - b, rr * s * k); x.fill(); };
  box(-20, 0, -4, 8, ziya, 4); box(4, 0, 20, 8, ziya, 4);                      // feet
  box(-15, 8, -6, 28, details, 2); box(6, 8, 15, 28, details, 2);              // legs
  box(-24, 26, 24, 60, details, 8); box(-16, 31, 16, 55, base, 6);             // body, chest plate
  { const [a, b] = Z(0, 43); x.fillStyle = letters; x.beginPath(); x.arc(a, b, 8 * s * k, 0, Math.PI * 2); x.fill(); }
  box(-36, 30, -26, 56, details, 4); box(26, 52, 36, 82, details, 4);          // arms (right one waving)
  box(-38, 24, -24, 34, ziya, 5); box(24, 80, 38, 92, ziya, 5);                // hands
  box(-6, 60, 6, 66, details, 2);                                              // neck
  { const pts = [[-30, 98], [-20, 66], [20, 66], [30, 98], [20, 130], [-20, 130]].map(([u, v]) => Z(u, v)); x.fillStyle = ziya; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); }
  box(-23, 84, 23, 114, details, 5);                                           // face screen
  box(-14, 96, -6, 104, base, 4); box(6, 96, 14, 104, base, 4); box(-5, 88, 5, 91, base, 2);   // eyes, mouth
  box(-36, 92, -30, 104, letters, 3); box(30, 92, 36, 104, letters, 3);        // ears
  box(-1.5, 130, 1.5, 140, details, 1); { const [a, b] = Z(0, 142); x.fillStyle = letters; x.beginPath(); x.arc(a, b, 3.5 * s * k, 0, Math.PI * 2); x.fill(); }
  x.restore();
  if (progress != null && progress < 1) { x.fillStyle = "#FF9A1F"; x.fillRect(X(0), Y(progress * tall) - 1.5, total * k, 3); }
}

function round(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); x.beginPath(); x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
  x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h); x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r); x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
}
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16); const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c : 255 - c) * amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// colour contrast (WCAG ratio), used by the meters
export function contrast(a: string, b: string) {
  const L = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
