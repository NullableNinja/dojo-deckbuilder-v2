# Site audit, 2026-12-04

Every public route in a real browser (Chromium via Playwright, local dev build of `main`), at three sizes
(desktop 1440×900, tablet iPad Mini, phone iPhone 13) in both themes: 20 routes × 6 = 120 views. Each view was
screenshot and checked for sideways scrolling, broken images, console errors, heading structure, touch targets
under 44px and text contrast under WCAG AA, then reviewed by eye as contact sheets. This also covers ChatGPT's
I06 (live continuity crawl) for the routes below; it does not play full matches of every mode.

Routes: home, #play, #quickstart, #story, #rules, #cards, #collection, #daily, #kata, #printing, #fieldtest,
#forge, #personnel, #cases, #rulings, #glossary, #settings, #search, #duel, #replay. The phone game mat was
audited separately the same day (`docs/phone-mat.md`).

## Clean on every route, size and theme
No sideways scroll, no broken images, no console errors.

## Found and fixed
| # | Finding | Where | Fix |
|---|---|---|---|
| 1 | Primary buttons in dark mode: cream text on the light ember fill, 2.6:1 | every page (Play, Start, Open…) | New `--pf-on-action` token (cream by day, ink at night); 31 rules that hard-coded cream on the action fill use it. Dark ember lifted slightly (`#f3866c`), hover lightens instead of darkening at night. |
| 2 | Primary buttons in light mode just under AA (4.44:1) | every page | Ember one step deeper (`#bf4630`, 4.9:1). |
| 3 | Ember as small text on paper (eyebrows, chapter numbers, labels, stamps) 3.2–3.8:1 | site-wide | New `--pf-action-text` (the ember deepened for text); eyebrows, rules chapter numbers, reading record, step stamps, preview labels, stamps use it. |
| 4 | Muted grey on the page canvas 3.5:1 | site-wide secondary text | `--pf-muted` darkened to `#535d6e` (4.6:1 on canvas). |
| 5 | Brass as small text on paper | card type counts, Card of the Day stamp, Brass mode cards | `--pf-brass-text`. |
| 6 | Mode numbers 02 / 04 invisible on the navy mode cards (1.4:1) | Home, Quick Start | Light on-ink versions of the blue and violet tones on ink cards. |
| 7 | "Already in your collection" in grey on the navy Card of the Day panel (1.8:1) | Card Library | On-ink colours inside that panel. |
| 8 | "Style Authority" card: cream on the ember fill, unreadable at night | Settings | `--pf-on-action`. |
| 9 | Opening a page from a button or link kept the previous page's scroll position; on phones most pages opened at their footer | site-wide (only the header and search reset it) | One rule: a new page starts at its top, however it was reached. |
| 10 | Two `<h1>` on Rules | Rules | The chapter title is an `<h2>` (same look). |
| 11 | Touch targets under 44px | Rulings filters and Cite, Glossary A–Z and related terms | 44px; the A–Z rail becomes one scrolling row of 44px keys on touch-sized screens. |
| 12 | The invite/postcard paste field unstyled (26px tall) | Fight a Friend | Its style was only in the Replay stylesheet; now a shared `paste-field.css`. |
| 13 | Field Test described as "three floors" / "lose once and it's over" | navigation, Play, code comments (ChatGPT P08) | Copy is now written from `content/field-test.json` (`app/field-test-pitch.ts`): six floors, one Spare Uniform. |
| 14 | Field Test: a bout won above its starting HP gave a negative patch-up; any stop could be "passed" | `app/field-test.ts` (ChatGPT P14) | Lost HP clamped at 0; bouts cannot be passed. Tests added. |
| 15 | README pointed at the old site and the retired Test Arena | README (ChatGPT P10, P11) | v2 URL; the playground is the engineering lab. |

## Checked and left as they are
- Inline glossary terms inside rules text are under 44px tall: they are links in running text, which the target-size
  rule exempts.
- Checkboxes and radios under 44px sit inside full-size clickable labels.
- Text on the small card faces in grids (Second Printing proofs) is the printed card at thumbnail size; open a card
  to read it.
- The once-per-visit "Booster Ticket waiting" toast covers the bottom of the hero on phones for about five seconds.
  It is dismissible and does not return that visit; worth a look if toasts move to the top on phones.

## ChatGPT's continuity audit (Command Center v3), status after today
- P05 (Field Test edition changes mid-run): the Field Test now always plays the First Printing (fixed earlier today).
- P08, P10, P11, P14: fixed above.
- P06 (save import hardening), P07 (campaign completion checks), P09 (sprite README), P12 (Field Test narrative,
  waits on ChatGPT's text), P01–P04 and P16 (Second Printing coverage and mechanics): open.
