# Ziya's Workshop (Phase 1: the Flip Name)

A short game at `/workshop` in which a visitor designs a real, printable **flip name**: one block that shows one name from the
front and a different name when turned a quarter turn. Each level sets one part of the order, and the game's limits are the printer's real limits.

## How the flip name works
Both names are stretched to the same height. The block is the solid where the front silhouette (name 1, seen along z)
and the turned silhouette (name 2, seen along x) both exist: a point is solid only if it is inside name 1's letters when seen
from the front *and* inside name 2's letters when seen from the side. A flat stand sits underneath.

## Levels
1. **The brief**: who it is for (8 cards) and the occasion (8 cards). Dated occasions show an "order by" date. Some recipients fill in a suggested pair (Amma / Thaththa).
2. **Name forge**: two names (English, Sinhala or Tamil; the browser shapes the letters, the engine builds the block). Friendly or Bold lettering,
   Capitals, "Make bolder", swap names, a "Flip" button and drag to turn. Chips show script, real size and "squeezed". Thin strokes
   and loose floating parts are caught; "Make it printable" tries stronger fixes in turn.
3. **Load the AMS**: 4 slots (Stand, Low, Middle, Top), 14 spools. The letters change colour by height (the printer swaps spool at set heights),
   so the three letter slots are the lower, middle and top thirds. Meters: "Letters stand out" and "Colour steps show" (Lab colour distance).
4. **Print run**: the block builds up layer by layer (can be skipped), then **clean and polish** by swiping.
5. **Reveal**: the block turns by itself, card message, price range, timing, then Send to Z2H on WhatsApp (code `ZW-XXXXX`, a design link and a studio note),
   Share "I made this" (1080 x 1350, front and turned views), Save to my Shelf, Change something, Make another.

Also: **Quick mode**, **My Shelf** (up to 12, kept in the browser), **Continue your design**, and **design links** (`/workshop?d=...`).
A design link opens a "For the studio" block with the real size, estimated grams and hours, colour-change heights, and a **Download the print file (STL)** button.

## Files
- `config.ts`: filaments, slots, palettes, recipients, occasions, lead days, prices, printing rules. **Prices, the filament list and the lead days are placeholders.**
- `flip.ts`: the geometry engine. 0.25 mm grid, runs of mask A x runs of mask B = boxes, connectivity (union-find) to find floating parts,
  merged-rectangle meshing per colour band, plinth, estimates, and the STL writer. Checked against a brute-force version.
- `flipText.ts`: names to masks (canvas text, stretched to one height, gaps closed for Sinhala/Tamil, bolder, flat bottoms) and the layout (height, squeeze, size limits).
- `flipScene.ts`: the 3D view (three.js, loaded only after the page is up): the block, colour bands, turning, print run clip, snapshots.
- `flat.ts`: the flat version (front and turned stacked) for phones without 3D or with "Lite Ziya" on; also the colour distance used by the meters.
- `letters.ts`: lettering families, script detection, font loading, the thin-stroke check.
- `design.ts`: the design record (v2), link, code, WhatsApp text, price, dates, Shelf and draft.
- `Host.tsx`: Ziya as the guide with a speech bubble.
- `Workshop.tsx`: the game.

The corner Ziya is hidden on `/workshop` (see `ZiyaMount.tsx`).

## Assumptions to confirm with the studio
- Prices, filament list and lead days are placeholders. Grams and hours are estimates from a simple model, not a slice.
- Colour by height band (stand + three letter bands) is an assumption about how the studio loads the AMS.
- The STL has not been opened in a slicer yet. Where the two names meet it can have T-junctions a slicer may report or repair.
- Sinhala and Tamil names can produce parts that float (not connected to the stand); these are blocked until fixed.
- Needs a real sample flip-name STL to match the studio's stand, size and colouring, and a test print.

## Not in Phase 1
The hexagon name plate with mini Ziya (kept in git history, commit 0b00611) as a later template, size and budget level, Gift Squad,
recipient reveal, 3MF export, Maker Rank and printed tokens, festival quests, analytics.
