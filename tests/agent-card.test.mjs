// The Field Agent ID card's content (app/agent-card-model.ts, docs/design/nav-shell/plan.md M5). One model for all three
// designs, so the owner's pick is a renderer swap; Settings is one tap from the opened card in every variant.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CARD_VARIANT, LIGHTING_CHOICES, accountStrip, nextUnlockLine, packsButton, photoStamp } from "../app/agent-card-model.ts";

test("the stamp on the photo says the account state at a glance", () => {
  assert.deepEqual(photoStamp("local", "off"), { word: "Saved here", kind: "local" });
  assert.deepEqual(photoStamp("out", "signed-out"), { word: "Local only", kind: "local" });
  assert.deepEqual(photoStamp("in", "synced"), { word: "On file", kind: "onfile" });
  assert.equal(photoStamp("attention", "offline").word, "Offline");
  assert.equal(photoStamp("attention", "attention").word, "Needs a look");
  assert.equal(photoStamp("framed", "signed-out").word, "Own tab only");
});

test("the account strip leads to sign-in when signed out, to the account when on file, nowhere without cloud or in a frame", () => {
  assert.equal(accountStrip("out", "signed-out", null).goesTo, "sign-in");
  assert.equal(accountStrip("in", "synced", "2 min ago").line, "Synced 2 min ago");
  assert.equal(accountStrip("in", "working", null).line, "Filing now…");
  assert.equal(accountStrip("attention", "offline", null).goesTo, "account");
  assert.equal(accountStrip("local", "off", null).goesTo, null, "no sign-in in a build without cloud settings");
  assert.equal(accountStrip("framed", "signed-out", null).goesTo, null, "no account buttons inside a frame");
});

test("the next unlock, Packs and Lighting read honestly", () => {
  assert.equal(nextUnlockLine({ level: 15, names: ["Quarterly Review"] }), "Lv 15 opens Quarterly Review");
  assert.equal(nextUnlockLine(null), "Every mode is open");
  assert.deepEqual(packsButton(1, 2), { label: "Packs", note: "Opens Lv 2", sealedAt: 2 });
  assert.deepEqual(packsButton(3, null), { label: "Packs", note: "3 ready", sealedAt: null });
  assert.deepEqual(LIGHTING_CHOICES.map((choice) => choice.id), ["system", "light", "dark"], "Device keeps following the device");
});

test("the card is one renderer swap away from the owner's pick, and Settings is on its front", () => {
  assert.equal(CARD_VARIANT, "c", "the owner's pick (Dec 12)");
  const card = readFileSync(new URL("../app/agent-card.tsx", import.meta.url), "utf8");
  assert.match(card, /onKeyDown=\{\(event\) => trapTab\(event, ref\.current\)\}/, "Tab stays inside the card");
  assert.match(card, /props\.face === "front"\s*\? <section key="front"/, "only the face in view is drawn: the hidden face is never in the tab order");
  const shell = readFileSync(new URL("../app/companion-app.tsx", import.meta.url), "utf8");
  assert.match(shell, /<AgentCard open=\{userMenuOpen\} variant=\{CARD_VARIANT\}/, "the ID card is the user menu");
  assert.doesNotMatch(shell, /user-menu-panel/, "the old menu panel is gone");
  for (const kept of ["<AgentNameForm", "<TimesheetMeter", "openBeforeYouGo()", 'goTo("settings")']) assert.ok(shell.includes(kept), `the card keeps ${kept}`);
  assert.match(card, /const FRONTS: Record<CardVariant,/);
  assert.match(card, /useModalDialog\(ref, props\.open\)/, "a modal dialog: focus kept inside, Escape closes, focus back on the badge");
  assert.match(card, /<b>Settings<\/b>/);
  assert.match(card, /role="radiogroup"/);
  assert.match(card, /props\.extras && <div className="agent-card-extras">/, "room for the Timesheet, Before you go and While you were out");
  assert.match(card, /<summary>Change your name<\/summary>\{props\.nameForm\}/, "the card hosts the change-name form");
  assert.match(card, /discriminatorFor\(agent\.agentSeed\)/, "the dealt handle's number");
  assert.doesNotMatch(card, /Accent/, "the read-only Accent row is gone");
  assert.match(card, /<LevelMeter state=\{props\.career\} compact underHeading \/>/, "the Clearance meter is the shared one: Merit toward the level, the rest Merit only (decision 268)");
});
