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
5. **Reveal**: turns by itself; **Print this from Z2H** (code `ZW-XXXXX`), **Share** (picture of both views), Shelf.

**Print this from Z2H** (on the reveal screen): asks for the customer's name and WhatsApp number (and consent), then at the same moment
(1) opens WhatsApp with the name, the item code (`ZW-XXXXX`), the two names and the design link, and (2) sends the design and the STL to the
studio app, which creates the customer, an enquiry and a **job at "Requirements"** with the STL attached (`order.ts` here; `/api/workshop/start`
and `/finish` and migration `0018_workshop_orders.sql` in the studio app). The same design from the same number never makes a second job.
If the studio app cannot be reached, the WhatsApp message still carries everything needed. Limits: 6 designs a day per number, 10 an hour per
connection, 60 a day in total. The address of the studio app is `NEXT_PUBLIC_OPS_URL` (default https://z2h-ops.vercel.app).

A design link (`/workshop?d=...`) only shows the design (and lets the viewer remix it). **The STL is never offered on the public site:** it goes only to the studio app, where staff open it from the job (sign-in needed). Everything staff need (details, colour-change heights, the STL) is on the job.

## Files
- `flipEngine.ts`: the engine (padding, spacing, stand, the solid via manifold-3d, colour bands, STL, estimates). Same logic as
  `tools/flipname/flipgen.py`, which was checked against the studio's sample `FlipName.stl`.
- `flipLoad.ts`: loads the letter outlines (`public/workshop/glyphs/*.json`) and the geometry library (`/workshop/manifold.js` + `.wasm`,
  copied from `node_modules/manifold-3d` by `scripts/copy-manifold.mjs` before `dev` and `build`).
- `flipScene.ts`: the 3D view (three.js): 45° views, turning, print run, snapshots.
- `flat.ts`: the flat view (both names side by side) for phones without 3D or with "Lite Ziya" on; colour distance for the meters.
- `design.ts`: the design record (v3), link, code, price, dates, Shelf and draft.
- `order.ts`: "Print this from Z2H": the WhatsApp text and the call to the studio app (start, upload, finish).
- `config.ts`: filaments, slots, palettes, recipients, occasions, lead days, prices. **Prices, the filament list and lead days are placeholders.**
- `Host.tsx`: Ziya as the guide. `Workshop.tsx`: the game.

## Fonts (all free to use)
Classic = Liberation Sans Bold (same sizes as Arial Bold, which the studio uses), Modern = Montserrat ExtraBold, Round = Poppins Bold,
Heavy = Archivo Black, Tall = Anton. Symbols come from DejaVu Sans Bold. To change them, edit and run `tools/flipname/glyphs.py`.

## Not in Phase 1
Two-word names, Sinhala and Tamil, more templates (the hexagon name plate with mini Ziya is in git history, commit 0b00611),
Gift Squad, recipient reveal, 3MF export, Maker Rank, festival quests, analytics.
