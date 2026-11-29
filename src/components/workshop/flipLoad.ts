// Loads what the flip-name engine needs, once: the letter outlines (small JSON files) and the geometry library (WebAssembly).
// The geometry library is copied to /workshop/ at build time (see scripts/copy-manifold.mjs).
import type { ManifoldToplevel } from "manifold-3d";
import { buildFlip, type FlipInput, type FlipModel, type FontId, type GlyphSet } from "./flipEngine";

const glyphCache = new Map<string, Promise<GlyphSet>>();
export function loadGlyphs(id: FontId | "symbols"): Promise<GlyphSet> {
  let p = glyphCache.get(id);
  if (!p) {
    p = fetch(`/workshop/glyphs/${id}.json`).then((r) => { if (!r.ok) throw new Error(`glyphs ${id}`); return r.json(); });
    p.catch(() => glyphCache.delete(id)); glyphCache.set(id, p);
  }
  return p;
}

let wasmP: Promise<ManifoldToplevel> | null = null;
export function loadEngine(): Promise<ManifoldToplevel> {
  if (!wasmP) {
    wasmP = (async () => {
      const mod = await import(/* webpackIgnore: true */ "/workshop/manifold.js" as string);
      const w = (await mod.default()) as ManifoldToplevel; w.setup(); return w;
    })();
    wasmP.catch(() => { wasmP = null; });
  }
  return wasmP;
}

export async function makeModel(inp: FlipInput): Promise<FlipModel> {
  const [w, letters, symbols] = await Promise.all([loadEngine(), loadGlyphs(inp.font), loadGlyphs("symbols")]);
  return buildFlip(w, inp, letters, symbols);
}
