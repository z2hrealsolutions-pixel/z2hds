"""Reference flip-name generator, following the studio's manual method.

For each position i: letter i of name 1 is extruded one way, letter i of name 2 at 90 degrees, and only the overlap is kept.
The overlaps are turned 45 degrees and stood in a row on a rounded stand.
Name 1 reads from front-left, name 2 from front-right.
"""
import math, numpy as np
import manifold3d as m3
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

S = math.sqrt(0.5)

# ---- proportions taken from the studio sample (cap height 19.11 mm)
REF_H = 19.11
STAND_W = 30 / REF_H        # stand width / letter height
STAND_T = 6 / REF_H         # stand thickness / letter height
SINK = 0.6                  # letters pushed down into the stand (mm)
GAP = {"tight": 0.03, "normal": 0.07, "wide": 0.15}   # gap between letters in each view / letter height
MAX_LEN = 200.0
H_MIN, H_MAX = 15.0, 35.0


class PolyPen(BasePen):
    def __init__(self, gs, steps=10):
        super().__init__(gs); self.c = []; self.cur = None; self.steps = steps
    def _moveTo(self, p): self.cur = [p]; self.c.append(self.cur)
    def _lineTo(self, p): self.cur.append(p)
    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for k in range(1, self.steps + 1):
            t = k / self.steps; u = 1 - t
            self.cur.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for k in range(1, self.steps + 1):
            t = k / self.steps; u = 1 - t
            self.cur.append((u*u*p0[0] + 2*u*t*p1[0] + t*t*p2[0], u*u*p0[1] + 2*u*t*p1[1] + t*t*p2[1]))
    def _closePath(self): pass
    _endPath = _closePath


class Font:
    def __init__(self, path):
        self.f = TTFont(path); self.gs = self.f.getGlyphSet(); self.cm = self.f.getBestCmap()
        pen = PolyPen(self.gs); self.gs[self.cm[ord("H")]].draw(pen)
        ys = [p[1] for c in pen.c for p in c]; self.cap = max(ys) - min(ys)
    def glyph(self, ch, h):
        """Letter outline scaled so capitals are h tall, baseline at 0, centred on x=0."""
        pen = PolyPen(self.gs); self.gs[self.cm[ord(ch)]].draw(pen)
        k = h / self.cap
        polys = [[(x*k, y*k) for x, y in c] for c in pen.c if len(c) > 2]
        cs = m3.CrossSection(polys, m3.FillRule.NonZero)
        b = cs.bounds(); return cs.translate(((-(b[0] + b[2]) / 2), 0))


# ---- symbols: taken from DejaVu Sans Bold (free licence), scaled to 96% of the letter height like the sample's heart
SYMBOLS = {"heart": "\u2665", "star": "\u2605", "circle": "\u25CF", "diamond": "\u25C6", "flower": "\u273F", "club": "\u2663", "spade": "\u2660", "cross": "\u271A"}
_SYM_FONT = None
def symbol(name, h):
    global _SYM_FONT
    if _SYM_FONT is None: _SYM_FONT = Font("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
    F = _SYM_FONT; ch = SYMBOLS[name]
    pen = PolyPen(F.gs); F.gs[F.cm[ord(ch)]].draw(pen)
    cs = m3.CrossSection([c for c in pen.c if len(c) > 2], m3.FillRule.NonZero)
    b = cs.bounds(); k = 0.96 * h / (b[3] - b[1])
    cs = cs.scale((k, k)); b = cs.bounds()
    return cs.translate((-(b[0] + b[2]) / 2, -b[1]))


DROP_MM3 = 4.0      # specks smaller than this are removed

def fix_loose(cell, ga, gb, h):
    """Join any piece that does not reach the bottom of the cell with a hidden post.
    Local frame: x = across name 1, y = across name 2, z = up (0 = bottom of the letters).
    The post goes where it is most hidden behind both letters' own strokes."""
    parts = cell.decompose()
    if len(parts) <= 1: return cell, 0
    ground = [p for p in parts if p.bounding_box()[2] < 1e-6]
    loose = [p for p in parts if p.bounding_box()[2] >= 1e-6]
    out = m3.Manifold()
    for p in ground: out = out + p
    n = 0
    w = max(1.6, 0.1 * h)       # post size: at least 4 nozzle widths
    for p in loose:
        if p.volume() < DROP_MM3: continue
        x0, y0, z0, x1, y1, z1 = p.bounding_box()
        best = None
        steps = 12
        for i in range(steps + 1):
            for j in range(steps + 1):
                cx = x0 + (x1 - x0) * i / steps; cy = y0 + (y1 - y0) * j / steps
                post = m3.Manifold.cube((w, w, z0 + 0.6)).translate((cx - w/2, cy - w/2, 0))
                if (post ^ p).volume() < 1e-3: continue          # must reach into the loose piece
                # what the post adds to each view: its outline minus the letter already there
                r1 = m3.CrossSection.square((w, z0 + 0.6)).translate((cx - w/2, 0))
                r2 = m3.CrossSection.square((w, z0 + 0.6)).translate((cy - w/2, 0))
                cost = (r1 - ga).area() + (r2 - gb).area()
                if best is None or cost < best[0]: best = (cost, post)
        if best:
            out = out + p + best[1]; n += 1
    return out, n


def pad(n1, n2, symbols):
    """Centre the shorter name; an odd extra symbol goes at the end. symbols: list used in order, repeating."""
    a, b = list(n1), list(n2)
    short, long_ = (a, b) if len(a) < len(b) else (b, a)
    d = len(long_) - len(short); front = d // 2; back = d - front
    sym = [("sym", symbols[i % len(symbols)]) for i in range(d)]
    padded = sym[:front] + [("ch", c) for c in short] + sym[front:]
    full = [("ch", c) for c in long_]
    return (padded, full) if len(a) < len(b) else (full, padded)


def build(n1, n2, h=19.11, spacing="normal", font="/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", symbols=("heart",)):
    assert H_MIN <= h <= H_MAX
    F = Font(font)
    A, B = pad(n1.upper(), n2.upper(), list(symbols))
    full = h + SINK      # letters are drawn this tall and pushed SINK into the stand, so h shows above it
    shape = lambda t: F.glyph(t[1], full) if t[0] == "ch" else symbol(t[1], full)
    gA = [shape(t) for t in A]; gB = [shape(t) for t in B]
    wA = [g.bounds()[2] - g.bounds()[0] for g in gA]; wB = [g.bounds()[2] - g.bounds()[0] for g in gB]
    T = STAND_T * h
    big = 4 * full
    cells = []; bridges = 0
    for i in range(len(A)):
        # name 1: drawn on the x-z plane, pushed through along y. name 2: drawn on the y-z plane, pushed through along x.
        a3 = gA[i].extrude(big).translate((0, 0, -big/2)).rotate((90, 0, 0))        # 2D y -> z, extrusion -> y
        b3 = gB[i].extrude(big).translate((0, 0, -big/2)).rotate((90, 0, 0)).rotate((0, 0, 90))   # 2D x -> y
        c, nb = fix_loose(a3 ^ b3, gA[i], gB[i], h)
        bridges += nb
        c = c.translate((0, 0, T - SINK)).rotate((0, 0, -45))
        cells.append(c)
    # spacing: in each view the gap between neighbours is at least g (option B: by the real widths)
    g = GAP[spacing] * h
    xs = [0.0]
    for i in range(len(A) - 1):
        need = max((wA[i] + wA[i+1]) / 2, (wB[i] + wB[i+1]) / 2) + g
        xs.append(xs[-1] + need / S)
    # stand: rounded ends centred on the first and last cell, wide enough for the widest cell
    half_y = max(S * (wA[i] + wB[i]) / 2 for i in range(len(A)))
    W = max(STAND_W * h, 2 * half_y + 0.1 * h)
    L = xs[-1] - xs[0] + W
    r = W / 2
    stand2d = m3.CrossSection.circle(r, 96).translate((xs[0], 0)) + m3.CrossSection.circle(r, 96).translate((xs[-1], 0)) + m3.CrossSection.square((xs[-1] - xs[0], W)).translate((xs[0], -r))
    stand = stand2d.extrude(T)
    body = stand
    for x, c in zip(xs, cells): body = body + c.translate((x, 0, 0))
    body = body.translate((-xs[0] + r, r, 0))      # stand corner at the origin, like the sample
    parts = body.decompose()
    info = dict(n1=[t[1] for t in A], n2=[t[1] for t in B], h=h, stand_w=W, stand_t=T, length=L, too_long=L > MAX_LEN,
                xs=[x - xs[0] + r for x in xs], parts=len(parts), loose=[p.volume() for p in parts if p.bounding_box()[2] > 1e-6],
                colour_changes=[T, T + h/3, T + 2*h/3], bridges=bridges)
    return body, info


def to_stl(man, path):
    mesh = man.to_mesh(); v = np.array(mesh.vert_properties)[:, :3]; f = np.array(mesh.tri_verts)
    import trimesh; trimesh.Trimesh(v, f, process=False).export(path)
    return len(f)
