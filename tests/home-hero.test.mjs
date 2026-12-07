// Home's hero leads with the player's own game (owner, Dec 7): a Story Mode run in progress, else the Renewal Hearing
// in session, else a calm Play preview of the fighter played last. The Daily Bout is a quiet row in Today, never the hero.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homeFighter, homeHero, sparringPartner } from "../app/home-hero.ts";

const ROSTER = ["F1", "F2", "F3", "F4"];
const NO_STORY = { active: null, actsFiled: [], awaitingChapter: null, finale: "none" };
const record = (lastPlayed, matches = 1) => ({ matches, wins: 0, damage: 0, biggest: 0, fastestWin: null, cards: {}, lastPlayed });
const run = (overrides = {}) => ({ ...NO_STORY, active: { act: "II", page: "F3", fighterId: "F2", hp: 14, maxHp: 20, ...overrides } });

test("a fresh profile gets Play, previewing the first fighter on the roster against the next", () => {
  assert.deepEqual(homeHero(NO_STORY, {}, ROSTER), { kind: "play", faceOff: { fighterId: "F1", opponentId: "F2" }, lastPlayed: false });
});

test("Play previews the fighter played most recently; ties go to more matches, then to roster order", () => {
  const records = { F2: record("2026-12-01T10:00:00Z", 9), F3: record("2026-12-06T10:00:00Z", 1), F4: record("2026-12-03T10:00:00Z", 4) };
  assert.deepEqual(homeFighter(records, ROSTER), { id: "F3", lastPlayed: true });
  assert.equal(homeFighter({ F2: record("2026-12-06T10:00:00Z", 2), F4: record("2026-12-06T10:00:00Z", 5) }, ROSTER).id, "F4");
  assert.equal(homeFighter({ F2: record("2026-12-06T10:00:00Z", 2), F4: record("2026-12-06T10:00:00Z", 2) }, ROSTER).id, "F2");
  assert.deepEqual(homeHero(NO_STORY, records, ROSTER), { kind: "play", faceOff: { fighterId: "F3", opponentId: "F4" }, lastPlayed: true });
});

test("fighters without a match, or not on Home's roster, are not anyone's last fighter", () => {
  assert.deepEqual(homeFighter({ F3: record("2026-12-06T10:00:00Z", 0), X9: record("2026-12-07T10:00:00Z", 3) }, ROSTER), { id: "F1", lastPlayed: false });
});

test("the sparring partner is the next fighter on the roster, wrapping round, and nobody when there is no one else", () => {
  assert.equal(sparringPartner("F4", ROSTER), "F1");
  assert.equal(sparringPartner("F1", ["F1"]), null);
});

test("a Story Mode run in progress leads: act, page and HP, the run fighter alone (the page's fighter is on its side)", () => {
  assert.deepEqual(homeHero(run(), { F4: record("2026-12-06T10:00:00Z") }, ROSTER), {
    kind: "story", act: "II", page: "F3", hp: 14, maxHp: 20, faceOff: { fighterId: "F2", opponentId: null },
  });
});

test("a run whose fighter Home cannot show stands the page's fighter, else the player's own", () => {
  assert.deepEqual(homeHero(run({ fighterId: "X9" }), { F4: record("2026-12-06T10:00:00Z") }, ROSTER).faceOff, { fighterId: "F3", opponentId: null });
  assert.deepEqual(homeHero(run({ fighterId: "", page: "X8" }), { F4: record("2026-12-06T10:00:00Z") }, ROSTER).faceOff, { fighterId: "F4", opponentId: null });
});

test("the Renewal Hearing in session leads when no run is active, with the player's fighter alone on the stage", () => {
  const hearing = { ...NO_STORY, actsFiled: ["I", "II", "III", "IV", "V", "VI"], finale: "hearing" };
  assert.deepEqual(homeHero(hearing, {}, ROSTER), { kind: "hearing", faceOff: { fighterId: "F1", opponentId: null } });
  assert.equal(homeHero({ ...hearing, active: run().active }, {}, ROSTER).kind, "story", "a run in progress comes first");
  assert.equal(homeHero({ ...hearing, finale: "renewed" }, {}, ROSTER).kind, "play");
});

test("Home's hero no longer launches the Daily Bout; Today keeps it as a quiet row and The Fundamentals is no gate", () => {
  const shell = readFileSync(new URL("../app/companion-app.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(shell, /launchDailyBout|Fight the Daily Bout|Bout of the day/);
  const today = readFileSync(new URL("../app/today-checklist.tsx", import.meta.url), "utf8");
  assert.match(today, /navigate\(\{ page: "daily" \}\)/);
  assert.doesNotMatch(today, /Begin with The Fundamentals|fundamentals-progress|Today's bout is waiting/);
});
