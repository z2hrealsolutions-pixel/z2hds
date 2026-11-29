// Shared helpers for drawing names: the font stacks, which script a name is in, loading the fonts, and the thin-stroke check.
// (The outline tracer used by the first Phase 1 design, a hexagon name sign with a mini Ziya, is in git history: commit 0b00611.)

export type Lettering = "friendly" | "bold";
export type Script = "latin" | "sinhala" | "tamil" | "mixed";

export const FAMILY: Record<Lettering, string> = { friendly: '"Baloo 2"', bold: '"Big Shoulders Display"' };
export const STACK = (l: Lettering) => `800 {S}px ${FAMILY[l]}, "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif`;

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

// Strokes thinner than the minimum: a part whose widest point is still narrower than the minimum stroke.
export function thinCheck(A: Uint8Array, W: number, H: number, minHalfPx: number): number {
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
