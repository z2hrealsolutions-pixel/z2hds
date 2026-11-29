// The flip name: one solid block that casts one name when seen from the front and another when turned 90 degrees.
// The block is every point that is inside BOTH silhouettes: name 1 (seen along the depth) and name 2 (seen along the width).
// Pure geometry, no three.js: two masks go in; a clean mesh and the print checks come out. The same mesh feeds the 3D view and the STL for the studio.
import { RULES } from "./config";

// a[k * w + i]; k = 0 is the bottom row. Name 1 runs along the width (x), name 2 along the depth (z).
export interface Mask { w: number; h: number; a: Uint8Array }
export interface Mesh { pos: Float32Array; nor: Float32Array; idx: Uint32Array }
export interface FlipStats {
  volMm3: number; areaMm2: number; overhangMm2: number; grams: number; hours: number;
  floating: number;       // parts that would hang in mid-air
  floatMm3: number; dropped: number;
}
export interface FlipModel {
  wA: number; wB: number;                 // mm: width of name 1 and name 2
  hL: number; t: number; hTotal: number;  // mm: letters, stand, both
  footW: number; footD: number;           // mm: the stand
  plinth: Mesh; bands: Mesh[]; flagged: Mesh;
  stats: FlipStats;
  changeAt: number[];                     // mm above the plate where the printer swaps spool: [stand to low, low to middle, middle to top]
}

type Run = [number, number];
const emptyMesh = (): Mesh => ({ pos: new Float32Array(0), nor: new Float32Array(0), idx: new Uint32Array(0) });

function rowRuns(m: Mask, k: number): Run[] {
  const r: Run[] = []; const o = k * m.w; let s = -1;
  for (let i = 0; i < m.w; i++) { const v = m.a[o + i]; if (v && s < 0) s = i; else if (!v && s >= 0) { r.push([s, i]); s = -1; } }
  if (s >= 0) r.push([s, m.w]);
  return r;
}
const overlap = (X: Run[], Y: Run[]) => { const o: [number, number][] = []; for (let p = 0; p < X.length; p++) for (let q = 0; q < Y.length; q++) if (X[p][0] < Y[q][1] && Y[q][0] < X[p][1]) o.push([p, q]); return o; };
function minus(s: number, e: number, runs: Run[]): Run[] {
  const out: Run[] = []; let cur = s;
  for (const [a, b] of runs) { if (b <= cur) continue; if (a >= e) break; if (a > cur) out.push([cur, Math.min(a, e)]); cur = Math.max(cur, b); if (cur >= e) break; }
  if (cur < e) out.push([cur, e]);
  return out;
}
function inter(s: number, e: number, runs: Run[]): Run[] { const o: Run[] = []; for (const [a, b] of runs) { const lo = Math.max(a, s), hi = Math.min(b, e); if (lo < hi) o.push([lo, hi]); } return o; }

class Builder {
  pos: number[] = []; nor: number[] = []; idx: number[] = []; area = 0;
  // a quad on the plane ax = c, spanning the other two axes in cyclic order (u = ax+1, v = ax+2); sign = which way it faces
  quad(ax: 0 | 1 | 2, sign: 1 | -1, c: number, u0: number, u1: number, v0: number, v1: number) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3; const n = [0, 0, 0]; n[ax] = sign;
    const P = (a: number, b: number) => { const p = [0, 0, 0]; p[ax] = c; p[u] = a; p[v] = b; return p; };
    const q = sign > 0 ? [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)] : [P(u0, v0), P(u0, v1), P(u1, v1), P(u1, v0)];
    const b = this.pos.length / 3; for (const p of q) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); this.area += Math.abs((u1 - u0) * (v1 - v0));
  }
  mesh(): Mesh { return this.pos.length ? { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), idx: new Uint32Array(this.idx) } : emptyMesh(); }
}

// the stand: a rounded rectangle, flat top and bottom, smooth sides
function plinth(fw: number, fd: number, t: number, r: number): { mesh: Mesh; area: number } {
  const hw = fw / 2, hd = fd / 2, seg = 6; const pts: { x: number; z: number; nx: number; nz: number }[] = [];
  const corners: [number, number][] = [[hw - r, hd - r], [-(hw - r), hd - r], [-(hw - r), -(hd - r)], [hw - r, -(hd - r)]];
  corners.forEach(([cx, cs], q) => { for (let i = 0; i <= seg; i++) { const th = (q * Math.PI) / 2 + (i / seg) * (Math.PI / 2); pts.push({ x: cx + r * Math.cos(th), z: -(cs + r * Math.sin(th)), nx: Math.cos(th), nz: -Math.sin(th) }); } });
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const n = pts.length;
  // caps
  const ct = pos.length / 3; pos.push(0, t, 0); nor.push(0, 1, 0); const cb = ct + 1; pos.push(0, 0, 0); nor.push(0, -1, 0);
  const ring = pos.length / 3; for (const p of pts) { pos.push(p.x, t, p.z); nor.push(0, 1, 0); }
  const ringB = pos.length / 3; for (const p of pts) { pos.push(p.x, 0, p.z); nor.push(0, -1, 0); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(ct, ring + i, ring + j); idx.push(cb, ringB + j, ringB + i); }
  // sides
  const sb = pos.length / 3; for (const p of pts) { pos.push(p.x, 0, p.z); nor.push(p.nx, 0, p.nz); pos.push(p.x, t, p.z); nor.push(p.nx, 0, p.nz); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; const a0 = sb + i * 2, a1 = a0 + 1, b0 = sb + j * 2, b1 = b0 + 1; idx.push(a0, b0, b1, a0, b1, a1); }
  let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += pts[i].x * pts[j].z - pts[j].x * pts[i].z; } area = Math.abs(area) / 2;
  return { mesh: { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }, area };
}

interface Open { k0: number; g: number; a: number; side: 1 | -1; lo: number; hi: number }

export function buildFlip(A: Mask, B: Mask): FlipModel {
  const c = RULES.cellMm, t = RULES.plinthMm;
  const nz = Math.min(A.h, B.h);
  const RA: Run[][] = [], RB: Run[][] = [];
  for (let k = 0; k < nz; k++) { RA.push(rowRuns(A, k)); RB.push(rowRuns(B, k)); }
  const wA = A.w * c, wB = B.w * c;
  const footW = Math.max(RULES.minFootMm, wA + 2 * RULES.plinthMarginMm), footD = Math.max(RULES.minFootMm, wB + 2 * RULES.plinthMarginMm);
  const pl = plinth(footW, footD, t, RULES.plinthRadiusMm);

  // ---- the nodes: in each row, every run of name 1 crossed with every run of name 2 is one box
  const off = new Int32Array(nz + 1);
  for (let k = 0; k < nz; k++) off[k + 1] = off[k] + RA[k].length * RB[k].length;
  const N = off[nz];
  const par = new Int32Array(N); for (let i = 0; i < N; i++) par[i] = i;
  const find = (x: number) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const uni = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  for (let k = 0; k + 1 < nz; k++) {
    const oa = overlap(RA[k], RA[k + 1]), ob = overlap(RB[k], RB[k + 1]); if (!oa.length || !ob.length) continue;
    const nb = RB[k].length, nb2 = RB[k + 1].length;
    for (const [p, p2] of oa) for (const [q, q2] of ob) uni(off[k] + p * nb + q, off[k + 1] + p2 * nb2 + q2);
  }
  const cells = new Float64Array(N), grounded = new Uint8Array(N);
  for (let k = 0; k < nz; k++) { const nb = RB[k].length; for (let p = 0; p < RA[k].length; p++) for (let q = 0; q < nb; q++) {
    const r = find(off[k] + p * nb + q); cells[r] += (RA[k][p][1] - RA[k][p][0]) * (RB[k][q][1] - RB[k][q][0]); if (k === 0) grounded[r] = 1; } }
  // a part that is not joined to the stand would hang in mid-air: a speck is removed, a real part is flagged
  const st = new Uint8Array(N); let floating = 0, floatMm3 = 0, dropped = 0;
  for (let i = 0; i < N; i++) if (find(i) === i && !grounded[i]) { const v = cells[i] * c * c * c; if (v < RULES.dropMm3) { st[i] = 2; dropped++; } else { st[i] = 1; floating++; floatMm3 += v; } }
  const stateOf = (id: number) => st[find(id)];

  // ---- the mesh: only the faces you can see, merged into rectangles
  const X = (i: number) => (i - A.w / 2) * c, Z = (j: number) => (B.w / 2 - j) * c, Y = (k: number) => t + k * c;
  const bandOf = (k: number) => Math.min(2, Math.floor((k * 3) / Math.max(1, nz)));
  const bld = [new Builder(), new Builder(), new Builder(), new Builder()];     // low, middle, top, flagged
  const groupOf = (k: number, s: number) => (s === 1 ? 3 : bandOf(k));
  const openX = new Map<string, Open>(), openZ = new Map<string, Open>();
  const step = (open: Map<string, Open>, cur: Map<string, Open>, k: number, cut: boolean, emit: (o: Open, k1: number) => void) => {
    for (const [key, o] of open) if (cut || !cur.has(key)) { emit(o, k); open.delete(key); }
    for (const [key, o] of cur) if (!open.has(key)) { o.k0 = k; open.set(key, o); }
  };
  for (let k = 0; k <= nz; k++) {
    const curX = new Map<string, Open>(), curZ = new Map<string, Open>();
    if (k < nz) {
      const nb = RB[k].length;
      for (let p = 0; p < RA[k].length; p++) for (let q = 0; q < nb; q++) {
        const s = stateOf(off[k] + p * nb + q); if (s === 2) continue; const g = groupOf(k, s);
        const [i0, i1] = RA[k][p], [j0, j1] = RB[k][q];
        for (const side of [-1, 1] as const) { const a = side < 0 ? i0 : i1; curX.set(`${g}|${a}|${side}|${j0}|${j1}`, { k0: k, g, a, side, lo: j0, hi: j1 }); }
        for (const side of [1, -1] as const) { const a = side > 0 ? j0 : j1; curZ.set(`${g}|${a}|${side}|${i0}|${i1}`, { k0: k, g, a, side, lo: i0, hi: i1 }); }
      }
    }
    const cut = k === 0 || k === nz || bandOf(k) !== bandOf(k - 1);
    step(openX, curX, k, cut, (o, k1) => bld[o.g].quad(0, o.side, X(o.a), Y(o.k0), Y(k1), Z(o.hi), Z(o.lo)));
    step(openZ, curZ, k, cut, (o, k1) => bld[o.g].quad(2, o.side, Z(o.a), X(o.lo), X(o.hi), Y(o.k0), Y(k1)));
  }
  // top and bottom faces: the part of a box not covered by the row above (or below)
  let overhang = 0;
  for (let b = 0; b <= nz; b++) {
    // faces looking up: boxes of row b-1 that row b does not cover
    if (b >= 1) {
      const k = b - 1, nb = RB[k].length;
      for (let p = 0; p < RA[k].length; p++) for (let q = 0; q < nb; q++) {
        const s = stateOf(off[k] + p * nb + q); if (s === 2) continue; const g = groupOf(k, s); const [i0, i1] = RA[k][p], [j0, j1] = RB[k][q];
        const emit = (a0: number, a1: number, b0: number, b1: number) => bld[g].quad(1, 1, Y(b), Z(b1), Z(b0), X(a0), X(a1));
        if (b >= nz) emit(i0, i1, j0, j1); else subRect(i0, i1, j0, j1, RA[b], RB[b], emit);
      }
    }
    // faces looking down: boxes of row b that row b-1 does not cover
    if (b < nz) {
      const k = b, nb = RB[k].length;
      for (let p = 0; p < RA[k].length; p++) for (let q = 0; q < nb; q++) {
        const s = stateOf(off[k] + p * nb + q); if (s === 2) continue; const g = groupOf(k, s); const [i0, i1] = RA[k][p], [j0, j1] = RB[k][q];
        const emit = (a0: number, a1: number, b0: number, b1: number) => { bld[g].quad(1, -1, Y(b), Z(b1), Z(b0), X(a0), X(a1)); if (b > 0) overhang += (a1 - a0) * (b1 - b0) * c * c; };
        if (b === 0) emit(i0, i1, j0, j1); else subRect(i0, i1, j0, j1, RA[b - 1], RB[b - 1], emit);
      }
    }
  }

  // ---- numbers for the studio
  let keptCells = 0; for (let i = 0; i < N; i++) if (find(i) === i && st[i] !== 2) keptCells += cells[i];
  const volL = keptCells * c * c * c, areaL = bld[0].area + bld[1].area + bld[2].area + bld[3].area;
  const volP = pl.area * t, areaP = 2 * pl.area + 2 * (footW + footD) * t;
  const eff = (V: number, S: number) => { const shell = Math.min(V, S * 1.1); return shell + Math.max(0, V - shell) * 0.15; };   // 3 walls, 15 percent infill
  const mm3 = eff(volL, areaL) + eff(volP, areaP);
  const layers = (nz * c + t) / 0.2;
  const hours = (mm3 / 4 + layers * 6 + 150) / 3600;
  const startRow = (b: number) => Math.ceil((b * nz) / 3);
  const changeAt = [t, Y(startRow(1)), Y(startRow(2))].map((v) => Math.round(v * 100) / 100);

  return {
    wA, wB, hL: nz * c, t, hTotal: t + nz * c, footW, footD,
    plinth: pl.mesh, bands: [bld[0].mesh(), bld[1].mesh(), bld[2].mesh()], flagged: bld[3].mesh(),
    stats: { volMm3: volL + volP, areaMm2: areaL + areaP, overhangMm2: overhang, grams: (mm3 / 1000) * 1.24, hours, floating, floatMm3, dropped },
    changeAt,
  };
}

// the part of a box (columns i0..i1, rows j0..j1) that the next row's boxes do not cover
function subRect(i0: number, i1: number, j0: number, j1: number, RAn: Run[], RBn: Run[], emit: (a0: number, a1: number, b0: number, b1: number) => void) {
  for (const [s, e] of minus(i0, i1, RAn)) emit(s, e, j0, j1);
  const jm = minus(j0, j1, RBn); if (!jm.length) return;
  for (const [s, e] of inter(i0, i1, RAn)) for (const [a, b] of jm) emit(s, e, a, b);
}

// ---- STL for the studio (millimetres, Z up, the front name faces the front)
export function stlBlob(m: FlipModel): Blob {
  const meshes = [m.plinth, ...m.bands]; let tris = 0; for (const x of meshes) tris += x.idx.length / 3;
  const buf = new ArrayBuffer(84 + tris * 50); const dv = new DataView(buf);
  const head = "Z2H Design Studio flip name"; for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, tris, true); let o = 84;
  const to = (x: number, y: number, z: number): [number, number, number] => [x, -z, y];       // our Y is up; STL Z is up
  for (const me of meshes) for (let i = 0; i < me.idx.length; i += 3) {
    const v = [0, 1, 2].map((j) => { const ix = me.idx[i + j] * 3; return to(me.pos[ix], me.pos[ix + 1], me.pos[ix + 2]); });
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nzz = ux * wy - uy * wx; const L = Math.hypot(nx, ny, nzz) || 1; nx /= L; ny /= L; nzz /= L;
    for (const f of [nx, ny, nzz]) { dv.setFloat32(o, f, true); o += 4; }
    for (const p of v) for (const f of p) { dv.setFloat32(o, f, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Blob([buf], { type: "model/stl" });
}
