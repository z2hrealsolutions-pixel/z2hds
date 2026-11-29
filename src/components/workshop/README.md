# Ziya's Workshop (Phase 1)

A short game at `/workshop` in which a visitor designs a real, printable gift: a hexagon name plate with a mini Ziya.
Each level sets one part of the order, and the game's limits are the printer's real limits.

## Levels
1. **The brief**: who it is for (8 cards) and the occasion (8 cards). Dated occasions show an "order by" date.
2. **Load the AMS**: 4 slots (Stand, Letters, Ziya, Details), 14 spools. Tap a slot then a spool, or drag a spool onto a slot.
   Meters: "Name stands out" (letters against stand) and "Ziya's face shows" (stand against details). Ziya warns when either is poor.
3. **Name forge**: English, Sinhala or Tamil (the browser shapes the letters, the outlines are traced into 3D).
   Friendly or Bold lettering, "Make bolder", thin-stroke check, plate size, long names shrink to fit and stop at 16 letters.
4. **Print run**: the gift builds up layer by layer with a nozzle (7 seconds, can be skipped), then **clean and polish** by swiping.
5. **Reveal**: gentle sway, confetti, card message, price range, timing, then Send to Z2H on WhatsApp (code `ZW-XXXXX` and a design link),
   Share "I made this" (a 1080 x 1350 picture), Save to my Shelf, Change something, Make another.

Also: **Quick mode** (one form, straight to the reveal), **My Shelf** (up to 12 designs, kept in the browser), **Continue your design**
(draft kept in the browser), and **design links** (`/workshop?d=...`) that open the design for the studio or a friend, with "Remix".

## Files
- `config.ts`: filaments, slots, palettes, recipients, occasions, lead days, prices, printing rules. **Prices, the filament list and the lead days are placeholders.**
- `letters.ts`: name to outlines (canvas drawing, marching squares, simplification, holes) and the thin-stroke check.
- `scene.ts`: the 3D view (three.js, loaded only after the page is up): sign, stand, letters, mini Ziya coloured by slot, print run, snapshots.
- `flat.ts`: the flat version for phones without 3D or with "Lite Ziya" on; also the colour contrast used by the meters.
- `design.ts`: the design record, link, code, WhatsApp text, price, dates, Shelf and draft.
- `Host.tsx`: Ziya as the guide (the site's flat Ziya animations) with a speech bubble.
- `Workshop.tsx`: the game.

The corner Ziya is hidden on `/workshop` (see `ZiyaMount.tsx`). Sizes: the page is 125 kB on first load; the 3D view and the
mini Ziya model (already cached if the visitor met the corner Ziya) load afterwards.

## Colour of Ziya's parts
Stand slot: eyes, mouth, chest and back plates, dial logo. Letters slot: ears, cheeks, antenna tip, dial ring.
Ziya slot: head, hands, feet. Details slot: body, neck, arms, legs, face screen, antenna base.

## Not in Phase 1
Size and budget level, more templates, an STL or 3MF download for the studio, Gift Squad, recipient reveal, Maker Rank and printed tokens, festival quests, analytics.
