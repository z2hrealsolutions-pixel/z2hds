# Ziya's Workshop (Phase 1: the Flip Name)

A short game at `/workshop` in which a visitor designs a real, printable **flip name**: one piece that reads as one name
from the front-left and as another name from the front-right. It is made the studio's way (spec: project doc `docs/flip-name-spec.md`).

## How the flip name is made
- For each position i, letter i of name 1 is pushed straight through letter i of name 2 at 90°, and only the overlap is kept.
- Each overlap is turned 45° and stood in a row on a rounded stand. Name 1 reads from front-left, name 2 from front-right.
- The shorter name is centred and padded with symbols (an odd extra one goes at the end); the visitor picks each symbol.
- Spacing follows each pair's real width. Letters are pushed 0.6 mm into the stand. The stand scales with the letter height
  (sample proportions: width 1.57 x height, thickness 0.31 x height, fully rounded ends).
- Letter height 15 to 35 mm; the stand must be 240 mm or shorter (the game offers the largest height that fits).
- Colours: 4 AMS slots: the stand, then the letters in equal thirds of their height.
- Loose pieces: none occur with these fonts and symbols; as a safety net, specks under 4 mm³ are removed and anything
  larger gets a small post placed where it is least visible.

## Levels
1. **The brief**: who it is for and the occasion. Dated occasions show an "order by" date.
2. **Name forge**: two names (English capitals, one word each), font (5), letter height, spacing, symbols.
3. **Load the AMS**: Stand, Low, Middle, Top. Meters: "Letters stand out" and "Colour steps show".
4. **Print run**, then **clean and polish** by swiping.
5. **Reveal**: turns by itself; WhatsApp order (code `ZW-XXXXX`, link and studio note), share picture (both views), Shelf.

A design link (`/workshop?d=...`) shows a "For the studio" block with the details and **Download the print file (STL)**.

## Files
- `flipEngine.ts`: the engine (padding, spacing, stand, the solid via manifold-3d, colour bands, STL, estimates). Same logic as
  `tools/flipname/flipgen.py`, which was checked against the studio's sample `FlipName.stl`.
- `flipLoad.ts`: loads the letter outlines (`public/workshop/glyphs/*.json`) and the geometry library (`/workshop/manifold.js` + `.wasm`,
  copied from `node_modules/manifold-3d` by `scripts/copy-manifold.mjs` before `dev` and `build`).
- `flipScene.ts`: the 3D view (three.js): 45° views, turning, print run, snapshots.
- `flat.ts`: the flat view (both names side by side) for phones without 3D or with "Lite Ziya" on; colour distance for the meters.
- `design.ts`: the design record (v3), link, code, WhatsApp text, price, dates, Shelf and draft.
- `config.ts`: filaments, slots, palettes, recipients, occasions, lead days, prices. **Prices, the filament list and lead days are placeholders.**
- `Host.tsx`: Ziya as the guide. `Workshop.tsx`: the game.

## Fonts (all free to use)
Classic = Liberation Sans Bold (same sizes as Arial Bold, which the studio uses), Modern = Montserrat ExtraBold, Round = Poppins Bold,
Heavy = Archivo Black, Tall = Anton. Symbols come from DejaVu Sans Bold. To change them, edit and run `tools/flipname/glyphs.py`.

## Not in Phase 1
Two-word names, Sinhala and Tamil, more templates (the hexagon name plate with mini Ziya is in git history, commit 0b00611),
Gift Squad, recipient reveal, 3MF export, Maker Rank, festival quests, analytics.
