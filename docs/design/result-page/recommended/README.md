# Recommended: the Beats summary, settled on paper

This is a clickable static prototype (plain HTML, CSS and JS). It is a design study only: nothing was committed, pushed or edited in any repository or merge station. The full plan is in `../plan.md`, and the owner overview is `../gallery.html`.

## Open it

- Open `index.html` directly (`file://` works).
- The **Study** tab on the left edge switches:
  - the result,
  - the theme,
  - reduced motion,
  - "arrived from the Auto pop-up",
  - the card-placeholder outline.

## URL parameters

| Parameter | Values |
|---|---|
| `v` | `win`, `loss`, `auto`, `story`, `ladder`, `orientation` |
| `theme` | `light`, `dark` |
| `beat` | `ko`, `summary` |
| `hold` | `1` freezes the K.O. beat |
| `sheet` | `ir`, `pay`, `comic`, `sensei` |
| `tables` | `1` |
| `more` | `1` opens More numbers |
| `rm` | `1` for reduced motion |
| `from` | `popup` |
| `notes` | `1` |
| `chrome` | `0` hides the Study tab |

## Sources

- **Tokens:** `tokens.css` is copied verbatim from `app/globals.css` at `a7c0e9ec`. `styles.css` defines no colours of its own.
- **Art and fonts:** the repo's own fighter art and woff2 files.
- **Card:** the card is a **placeholder for the shape-language Fighter face** (decision 253: plain square badge, standard sheet, no spine pattern, labelled rail). `app/card-frame.ts` already defines this frame.

## Shots and measurements

- `shots/` holds 76 JPEGs at device scale 2:
  - every mode at 390 × 844 and 1440 × 900, light and dark;
  - 360 × 780;
  - the K.O. beat;
  - the Incident Report, payroll, comic and Sensei sheets (`--first-screen` plus a full-length shot);
  - reduced motion, pop-up arrival, keyboard focus and the placeholder outline.
- `shots/measure.json` holds the measurements.
- To retake them, run `node ../scripts/shoot-recommended.cjs "$PWD"`.
- **Results in every state:**
  - no console errors;
  - no horizontal scroll;
  - no tap target under 44 px;
  - exactly one primary button.
- **Text size:** no text under 12 px outside the card face. The face follows decision 253's 10 px floor.
- **Phone layout:** no phone result variant scrolls.
