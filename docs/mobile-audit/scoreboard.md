# Mobile page-length scoreboard

Measured on mobile-fix-20 (the designed cascade-layer order) with a veteran save, reduced motion, notes dismissed.
Widths 360x740 and 390x844, light and dark. Screens = the page's (or the sheet's own scroller's) height / the window height.
Budget: hubs 1.5 screens, reading pages 2.5 (hard cap 4). Primary on screen one = the page's main action is fully above the bottom bar on the first screen.
Small targets = buttons, links, tabs, inputs under 44px (words in running text and labelled checkboxes excepted). Screenshots are kept outside the repository.

| Page | Route | Budget | 360 light | 360 dark | 390 light | 390 dark | Primary on screen 1 (360 / 390) | Targets < 44px | Sideways scroll | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| Home | `#home` | 1.5 | **1.98** | **1.98** | **1.72** | **1.72** | yes / yes | none | none | over by 0.5 |
| Play (setup) | `#play` | 1.5 | 1.06 | 1.06 | 1.05 | 1.05 | yes / yes | none | none | ok |
| Play · Game sheet | `#play` | 1.5 | 0.97 | 0.97 | 0.85 | 0.85 | yes / yes | Search fighters 281x22, Search fighters 311x22 | none | small targets |
| Play · Fighter sheet | `#play` | 2.5 | 1.06 | 1.06 | 1.05 | 1.05 | yes / yes | none | none | ok |
| Play · Rules sheet | `#play` | 2.5 | 1.09 | 1.09 | 1.01 | 1.01 | yes / yes | none | none | ok |
| Story | `#campaigns` | 1.5 | **2.14** | **2.14** | **1.82** | **1.82** | n/a / n/a | none | none | over by 0.6 (Story team: measured only) |
| Corporate Ladder | `#ladder` | 1.5 | **4.77** | **4.77** | **4.41** | **4.41** | **no** / **no** | none | none | over by 3.3; action below the fold (Ladder team: measured only) |
| Job Board | `#jobs` | 1.5 | **4.37** | **4.37** | **3.81** | **3.81** | **no** / **no** | none | none | over by 2.9; action below the fold |
| Daily Bout | `#daily` | 1.5 | **2.11** | **2.11** | **1.84** | **1.84** | yes / yes | none | none | over by 0.6 |
| Quarterly Review | `#review` | 1.5 | 1.27 | 1.27 | 1.06 | 1.06 | yes / yes | none | none | ok |
| Fight a Friend | `#duel` | 1.5 | **3.11** | **3.11** | **2.62** | **2.62** | **no** / **no** | none | none | over by 1.6; action below the fold |
| Case Files | `#cases` | 1.5 | **1.7** | **1.7** | 1.39 | 1.39 | yes / yes | none | none | over by 0.2 |
| Card Library | `#cards` | 2.5 | **2.97** | **2.97** | **2.74** | **2.74** | yes / yes | none | none | over by 0.5 |
| Collection · Packs | `#collection/packs` | 1.5 | **1.56** | **1.56** | 1.35 | 1.35 | yes / yes | none | none | over by 0.1 |
| Collection · Supply | `#collection/supply` | 1.5 | **2.31** | **2.31** | **1.94** | **1.94** | **no** / yes | none | none | over by 0.8; action below the fold |
| Collection · Record | `#collection/record` | 1.5 | **2.2** | **2.2** | **1.88** | **1.88** | **no** / yes | none | none | over by 0.7; action below the fold |
| Collection · Unlocks | `#collection/unlocks` | 1.5 | **1.79** | **1.79** | **1.55** | **1.55** | yes / yes | none | none | over by 0.3 |
| Collection · Cards | `#collection/cards` | 1.5 | **2.11** | **2.11** | **1.85** | **1.85** | yes / yes | none | none | over by 0.6 |
| Collection · Wardrobe | `#collection/wardrobe` | 1.5 | **2.55** | **2.55** | **2.22** | **2.22** | yes / yes | none | none | over by 1.0 |
| Card Forge (home) | `#forge` | 1.5 | **3.16** | **3.16** | **2.67** | **2.67** | **no** / yes | none | none | over by 1.7; action below the fold |
| Forge · step 1 Type | `#forge/build/type` | 2.5 | 1.56 | 1.56 | 1.37 | 1.37 | yes / yes | none | none | ok |
| Forge · step 4 Look | `#forge/build/look` | 2.5 | 1.63 | 1.63 | 1.43 | 1.43 | yes / yes | none | none | ok |
| Forge · My cards | `#forge/binder` | 1.5 | **1.55** | **1.55** | 1.36 | 1.36 | yes / yes | none | none | over by 0.1 |
| Forge · Recipes | `#forge/recipes` | 1.5 | 1.49 | 1.49 | 1.28 | 1.28 | yes / yes | none | none | ok |
| Personnel Files | `#personnel` | 1.5 | 1.27 | 1.27 | 1.11 | 1.11 | yes / yes | none | none | ok |
| Personnel · Seals | `#personnel/seals` | 1.5 | 1.33 | 1.33 | 1.17 | 1.17 | yes / yes | none | none | ok |
| Personnel · Archive | `#personnel/archive` | 1.5 | 1.43 | 1.43 | 1.2 | 1.2 | yes / yes | none | none | ok |
| Personnel · fighter file | `#personnel/DDB-CHR-CORE-001` | 4 | 3.45 | 3.45 | 2.9 | 2.9 | yes / yes | none | none | ok |
| Learn · Quick Start | `#quickstart` | 2.5 | **2.8** | **2.8** | 2.41 | 2.41 | yes / yes | none | none | over by 0.3 |
| Learn · Full Rules | `#rules/8-combat` | 2.5 | **3.43** | **3.43** | **2.97** | **2.97** | **no** / **no** | none | none | over by 0.9; action below the fold |
| Learn · Field Manual | `#manual` | 2.5 | **2.91** | **2.91** | 2.48 | 2.48 | yes / yes | Hit 41x44, KO 42x44, XP 41x44 | none | over by 0.4; small targets |
| Learn · Fundamentals | `#fundamentals` | 1.5 | **2.18** | **2.18** | **1.88** | **1.88** | **no** / **no** | none | none | over by 0.7; action below the fold |
| Learn · Kata | `#kata` | 1.5 | **1.72** | **1.72** | **1.51** | **1.51** | yes / yes | none | none | over by 0.2 |
| Search | `#search` | 1.5 | 1.31 | 1.31 | 1.13 | 1.13 | yes / yes | none | none | ok |
| Settings | `#settings` | 2.5 | 1.67 | 1.67 | 1.43 | 1.43 | yes / yes | none | none | ok |
| Desk · Play | `#home` | 1.5 | 1.38 | 1.38 | 1.18 | 1.18 | yes / yes | none | none | ok |
| Desk · Today | `#home` | 1.5 | 0.84 | 0.84 | 0.86 | 0.86 | yes / yes | none | none | ok |
| Desk · Collect | `#home` | 1.5 | 1.22 | 1.22 | 1.01 | 1.01 | yes / yes | none | none | ok |
| Desk · Learn | `#home` | 1.5 | 1.12 | 1.12 | 0.95 | 0.95 | yes / yes | none | none | ok |
| ID card (sheet) | `#home` | 1.5 | 1.12 | 1.15 | 0.95 | 0.98 | yes / yes | none | none | ok |

Not measured by script: the result page and the K.O. poster (a match has to be played to its end) and the Ladder and Story bars during an active run; the lead eyeballs these.

## Over budget or flagged

- **Home** (`#home`): worst 1.98 screens against 1.5; over by 0.5
- **Play · Game sheet** (`#play`): worst 0.97 screens against 1.5; small targets
- **Story** (`#campaigns`): worst 2.14 screens against 1.5; over by 0.6 (Story team: measured only)
- **Corporate Ladder** (`#ladder`): worst 4.77 screens against 1.5; over by 3.3; action below the fold (Ladder team: measured only)
- **Job Board** (`#jobs`): worst 4.37 screens against 1.5; over by 2.9; action below the fold
- **Daily Bout** (`#daily`): worst 2.11 screens against 1.5; over by 0.6
- **Fight a Friend** (`#duel`): worst 3.11 screens against 1.5; over by 1.6; action below the fold
- **Case Files** (`#cases`): worst 1.70 screens against 1.5; over by 0.2
- **Card Library** (`#cards`): worst 2.97 screens against 2.5; over by 0.5
- **Collection · Packs** (`#collection/packs`): worst 1.56 screens against 1.5; over by 0.1
- **Collection · Supply** (`#collection/supply`): worst 2.31 screens against 1.5; over by 0.8; action below the fold
- **Collection · Record** (`#collection/record`): worst 2.20 screens against 1.5; over by 0.7; action below the fold
- **Collection · Unlocks** (`#collection/unlocks`): worst 1.79 screens against 1.5; over by 0.3
- **Collection · Cards** (`#collection/cards`): worst 2.11 screens against 1.5; over by 0.6
- **Collection · Wardrobe** (`#collection/wardrobe`): worst 2.55 screens against 1.5; over by 1.0
- **Card Forge (home)** (`#forge`): worst 3.16 screens against 1.5; over by 1.7; action below the fold
- **Forge · My cards** (`#forge/binder`): worst 1.55 screens against 1.5; over by 0.1
- **Learn · Quick Start** (`#quickstart`): worst 2.80 screens against 2.5; over by 0.3
- **Learn · Full Rules** (`#rules/8-combat`): worst 3.43 screens against 2.5; over by 0.9; action below the fold
- **Learn · Field Manual** (`#manual`): worst 2.91 screens against 2.5; over by 0.4; small targets
- **Learn · Fundamentals** (`#fundamentals`): worst 2.18 screens against 1.5; over by 0.7; action below the fold
- **Learn · Kata** (`#kata`): worst 1.72 screens against 1.5; over by 0.2
