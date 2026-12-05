# Dojo Deckbuilder Universe Hub

Start with `index.html` (standalone review page). It embeds the prior Personnel Archive v7 and Command Center v3; the included source copies and JSON remain independently accessible.

Source checkpoint: `9c48db18c586fa478415d7ae7879cf0bf754d4ed` on main. No production edits. `expansion.json` is a versioned additive **development proposal**, not a runtime replacement. `personnel/roster.json` is the preserved Draft 7 narrative candidate; the current repo generator still requires a conflict-aware migration before deployment. Keep both separate until reviewed.

`canon.json` distinguishes verified repository facts, approved direction, proposals and unresolved items. `projects.json` and `Project_Assignment_Prompts.md` are the assignable work packages. `source-briefing.txt` is the founder-provided complete original briefing. `World_Backstory.md` is the proposed revised game backstory. `prior/` contains previous command center and source audit. `validation.json` records actual structural checks.

No factions; organizations are contextual institutions only. No new art required; optional work remains low priority. Card Crew is retained as an unresolved source-recovery task, not rewritten. Corporate Ladder has seven floors. 18 existing kata exercises are linked to the four proposed introductory encounters, not mandatory unlock gates. Reward mappings need approval.

Before integration, verify current HEAD, AGENTS.md, actual current canonical IDs and edition support; use a review branch. Never hand edit generated files. Run actual build, tests, and browser checks; report exact scope and decisions.
