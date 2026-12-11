# Story Mode v2: asset requests for the story writer (ChatGPT)

This is the art and data the Saga framework (`docs/story-mode-v2-framework.md`) needs beyond what the repository
already holds. Every item lists its size, format, file name and path. **Nothing here blocks play:** every board, scene
and event is playable with no art at all, using designed placeholders (framework §2.6). Deliver in the order of §1.

House style for everything: Paper-Fu (paper surfaces, ink-blue structure, ember for action, brass for rarity and
certification, crisp lines, clipped corners, tape, stamps, offset paper shadows). Green only for guard and safety.
Every image must read on both the light paper and the dark paper theme: no baked-in page background on icons, tiles,
sprites or frames (transparent webp), and no thin dark-on-transparent lines that vanish on the dark theme (use an ink
line with a 2 px paper-coloured halo). No other game's names, characters, art or look.

## What already exists (do not redo)

- **Chapter illustrations:** `app/assets/story/campaigns/NNN/NNN-chapter-K.webp`, 123 of 123, 1920 x 1080. Used for
  title cards and VS-screen scene cards.
- **Location backdrops:** `app/assets/locations/backdrops/*.webp`, 57, landscape, empty of people.
- **Fighter sprites, 32 combat poses:** complete webp packs for 25 fighters (003-005, 010-029, 031, 032); PNG-only packs
  for 001, 006, 008, 030 (we will make the webp and phone derivatives ourselves; do not redo).

## 1. Delivery order

| Order | Package | Why first |
|---|---|---|
| 1 | Space-type icon set (§3) and the peg (§5) | every board uses them; the demo is otherwise ink placeholders |
| 2 | One board sheet for Arc 1 chapter 1 (§4), plus its tile placement JSON | proves the board art contract |
| 3 | Dialogue poses for Auntie Parry, Gramma Uppercut, Master Bento Blitz, Some Guy Named Steve (§7) | the demo cast |
| 4 | Sprites for Some Guy Named Steve (all 32 poses + dialogue poses) | Arc 3's lead has none today |
| 5 | Portrait backdrops for the demo chapters' locations (§2) | phone scenes stop cropping landscape art |
| 6 | Dice and wheel (§5), event illustrations for the 20 most-drawn events (§6) | juice for M2-M4 |
| 7 | Arc covers and chapter title cards (§8), UI frames (§9) | the Saga spine |
| 8 | Remaining boards, backdrops, event art, sprites for the other 11 fighters and the NPC cast | the full Saga |

## 2. Portrait backdrops (per location)

- **Size and format:** 1080 x 1920, webp, quality ~80, target ≤ 220 KB each. Also a 540 x 960 version (≤ 70 KB).
- **Composition:** an empty place, no people, no text. Keep the **bottom 35%** calm (floor, low contrast): sprites
  stand there and speech bubbles sit over the top half. A clear horizon at 55-65% height.
- **Variants:** for World Changes, a location may get a variant (e.g. `-invoices-taped`), same framing, a few changed
  props.
- **Path:** `app/assets/story/backdrops/<location-slug>.webp` and `<location-slug>@half.webp`; variants
  `<location-slug>--<variant>.webp`. The slug matches the existing landscape file name where the place exists (e.g.
  `first-aid-certification-classroom`).
- **First batch:** the locations named by the demo chapters (listed in the demo package's `chapter.json` files once M1
  lands; at least: a home kitchen dojo, a community hall falling class, a canteen counter, a bento stall, a lunch rush
  queue, the Department lobby, the night reception kiosk).

## 3. Space-type icons

- 13 icons: start (Front Desk), bout, elite, boss-gate, event (?), shop (vending machine), rest (teacup), story (ink
  star), treasure (supply box), hazard, crossroads, shortcut (pneumatic tube), witness (eye).
- **Size and format:** SVG preferred (single ink colour, `currentColor`, 24 x 24 viewBox, 2 px strokes); otherwise
  256 x 256 transparent webp. Each also as a **tile** 160 x 160 transparent webp: the icon on a paper chip with a
  clipped corner, in three states: `ahead`, `passed` (pencil tick), `landed` (ink stamp ring).
- **Path:** `app/assets/story/icons/<kind>.svg`, `app/assets/story/tiles/<kind>-<state>.webp`.
- **Stamps:** 5 outcome stamps for landed spaces (WON, SEEN, PAID, RESTED, FILED), 200 x 200 transparent webp, slightly
  rotated ink: `app/assets/story/stamps/<name>.webp`.

## 4. Boards (one per chapter, or a tile set)

- **Board sheet:** 1080 x 1920 portrait webp (≤ 260 KB) plus 540 x 960 (≤ 90 KB). A drawn place seen from above or at
  a slight angle, with a **visible looping path** of 24-40 spots, at least one branch and one shortcut. Paper texture,
  ink lines. **Do not draw the icons on the spots**; leave each spot as a blank paper disc 96-120 px across, and keep
  the space between spots clear enough for a 64 px peg.
- **With every board, a JSON file** listing each spot's centre as percentages and the path: `tiles[{ id, x, y }]` and
  `edges[[from, to]]` (framework §3.1). We fill in the kinds; the writer may suggest kinds for story stops and the boss
  gate.
- **Landmarks:** 2-4 vignettes drawn into the sheet that match the chapter (the casserole dish, the invoice printer).
- **Path:** `app/assets/story/boards/<board-id>.webp`, `<board-id>@half.webp`, and
  `content/story/packages/<package>/chapters/<chapter-id>/board.json`.
- **Or, a tile set** (if a sheet per chapter is too much): 8 path segments (straight, curve, branch, merge, tube in,
  tube out, start, gate) at 160 x 160 transparent webp, plus 6 floor textures 1080 x 1920 per location type.

## 5. Dice, wheel and peg

- **Dice:** a d6 at 160 x 160, transparent webp: six faces (`d6-1` to `d6-6`) and a 6-frame tumble strip
  (`d6-tumble.webp`, 960 x 160). Variants with distinct trims for the build dice: slow, sprint, third, loaded.
  Path: `app/assets/story/dice/<die-id>-<face>.webp`.
- **Wheel:** an SVG wheel rim and hub with no segments (we draw segments to the real odds), 600 x 600; a pointer
  64 x 96. Path: `app/assets/story/wheel/`.
- **Peg:** one peg per protagonist (a paper standee of the fighter's head and shoulders on a round base), 160 x 220
  transparent webp, plus a neutral peg. Path: `app/assets/story/pegs/<fighter-slug>.webp`. The existing board token
  is the fallback.

## 6. Event illustrations

- **Size and format:** 1080 x 720 webp (≤ 120 KB) plus 540 x 360; a small scene with props only or with generic
  silhouettes; no text in the image.
- **Path:** `app/assets/story/events/<event-id>.webp` (event IDs from the package, e.g. `ev-laminator-warm`).
- **First 20:** the laminator, the vending machine giving change, the stapler, the fire drill, the blank WX-19 form,
  Thursday leftovers, the lost-and-found box, the coupon, the wobbly chair, the practice dummy, the elevator, the
  suggestion box, the copier carbon, the receipt roll, the wet-floor sign, the breakroom microwave, the shredder, the
  prize wheel, the courier with an invoice, the Kata Problem whiteboard.
- **Space vignettes** (shown when landing on the kind): vending machine, Thursday dinner table, practice dummy, supply
  closet, pneumatic tube, boss gate. Same size and path pattern: `app/assets/story/vignettes/<kind>.webp`.

## 7. Sprites: dialogue poses and expressions

- **Contract:** the existing sprite pack (canvas 1147 x 1372, `groundAnchorY` 1360, transparent webp, ≤ 180 KB). Add
  these **dialogue poses** to each fighter in a story scene, numbered after the 32 combat poses:
  `33-talk`, `34-talk-gesture`, `35-point`, `36-listen`, `37-surprised`, `38-laugh`, `39-sad`, `40-annoyed`,
  `41-walk`, `42-sit`, `43-arms-crossed`, `44-shrug`.
- **Expressions:** a **bust crop** per expression for speech bubbles, 512 x 512 transparent webp: `neutral`, `happy`,
  `angry`, `flat`, `worried`, `smug`, `shocked`, `tired`. Path:
  `app/assets/fighters/<slug>/expressions/<expression>.webp`.
- **Update `manifest.json`** with the new poses (`number`, `key`, `file`).
- **Fighters with no sprites (12):** Baron von Backflip, Crash Test Dummy, Disco Dojo Dan, Some Guy Named Steve, The
  Belt Collector, The Nerfhammer, The Rebooter, Three Squirrels in One Gi, Tia Three Gates, Venue Val, Wavey Davey,
  Whirlwind Wynn. Steve first (Arc 3 of the demo).
- **Non-fighter cast:** the Night Receptionist (narrator; a bust and 4 expressions is enough), the Recording
  Secretary, the Temp Auditor, and the bosses who appear in scenes (Clipwell first): ready, talk, point, annoyed, plus
  the 8 expressions. Path: `app/assets/story/cast/<slug>/`.

## 8. Arc covers and chapter title cards

- **Arc cover:** 720 x 1080 portrait webp (≤ 150 KB): the protagonist in a signature pose on a manila case-file cover,
  the arc title space left blank (we set the type). Path: `app/assets/story/covers/<arc-id>.webp`. A locked
  silhouette version: `<arc-id>--locked.webp`.
- **Chapter title cards:** the existing chapter illustrations are used. For new chapters (the 4th-6th chapters of an
  arc), 1920 x 1080 webp to the same style, plus a 1080 x 1350 portrait crop. Path:
  `app/assets/story/campaigns/<NNN>/<NNN>-chapter-<K>.webp` and `...-portrait.webp`.

## 9. UI frames

All transparent webp or SVG, 9-slice friendly (state the slice insets in a sidecar JSON):
speech bubble (left and right tails, plus a narrator caption strip), the bottom-sheet card edge (taped top), the
receipt paper (top and bottom tear edges, 1080 px wide), the run-strip ribbon, the brass rarity seals (common,
uncommon, rare, legendary), the Bulletin header, and the "Crossed Paths" stamp. Path: `app/assets/story/ui/`.

## 10. Data the writer delivers with the art

For each chapter, one **chapter content pack** (framework §2): `chapter.json`, `script.json` or `script.md` (speaker,
pose, expression, backdrop and side per beat; choices with their effects), `board.json` (spots and path from §4),
`events.json` (8-12 chapter events), and `assets.json` listing every file in the pack with its size. `npm run
story:check` will reply with plain sentences for anything that does not fit.
