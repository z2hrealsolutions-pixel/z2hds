"""Extract the letter and symbol outlines the website uses, as small JSON files.
Run: python3 tools/flipname/glyphs.py   (writes public/workshop/glyphs/*.json)
Letters are scaled so the capital height is 1 and the baseline is 0. Symbols are scaled so their height is 1.
All fonts are free (SIL Open Font License, or the Bitstream Vera licence for DejaVu)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from flipgen import PolyPen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../../public/workshop/glyphs")
FONTS = {
    "arial": "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",       # Liberation Sans Bold = Arial Bold sizes
    "montserrat": os.path.join(HERE, "Montserrat-ExtraBold.ttf"),
    "poppins": "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf",
    "archivo": "/usr/share/fonts/truetype/google-fonts/ofl/archivoblack/ArchivoBlack-Regular.ttf",
    "anton": "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf",
}
SYMBOLS = {"heart": "♥", "star": "★", "circle": "●", "diamond": "◆", "club": "♣", "spade": "♠", "cross": "✚"}

def outline(path, ch):
    f = TTFont(path); gs = f.getGlyphSet(); cm = f.getBestCmap()
    pen = PolyPen(gs, steps=8); gs[cm[ord(ch)]].draw(pen)
    return [c for c in pen.c if len(c) > 2]

def pack(contours, k, dx, dy):
    out = []
    for c in contours:
        pts = []
        for x, y in c:
            p = [round((x + dx) * k, 4), round((y + dy) * k, 4)]
            if not pts or p != pts[-1]: pts.append(p)
        if len(pts) > 1 and pts[0] == pts[-1]: pts.pop()
        if len(pts) > 2: out.append(pts)
    return out

os.makedirs(OUT, exist_ok=True)
for fid, path in FONTS.items():
    H = outline(path, "H"); ys = [p[1] for c in H for p in c]; cap = max(ys) - min(ys)
    data = {}
    for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        c = outline(path, ch); xs = [p[0] for cc in c for p in cc]
        data[ch] = pack(c, 1 / cap, -(min(xs) + max(xs)) / 2, 0)    # centred on x = 0
    json.dump(data, open(os.path.join(OUT, f"{fid}.json"), "w"), separators=(",", ":"))
sym = {}
for name, ch in SYMBOLS.items():
    c = outline("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", ch)
    xs = [p[0] for cc in c for p in cc]; ys = [p[1] for cc in c for p in cc]
    sym[name] = pack(c, 1 / (max(ys) - min(ys)), -(min(xs) + max(xs)) / 2, -min(ys))
json.dump(sym, open(os.path.join(OUT, "symbols.json"), "w"), separators=(",", ":"))
print("ok", sorted(os.listdir(OUT)))
