// The Badge Office's steps (app/badge-office.ts, docs/design/nav-shell/plan.md M6): the cloud security rules first, then
// every cloud state mapped to a step, the e-mail check, a 60-second resend wait and a guarded Delete.
import assert from "node:assert/strict";
import test from "node:test";
import { OFFICE_STAMP, STEP_FOR_STATE, deleteEnabled, emailProblem, maskedEmail, officeStep, resendLabel, resendLeft, showsAccountButtons, socialButtons } from "../app/badge-office.ts";

const facts = (over = {}) => ({ configured: true, framed: false, state: "signed-out", signedIn: false, action: null, ...over });

test("no cloud settings or a framed page: no sign-in, Sign out or Delete, whatever else is true", () => {
  for (const state of ["off", "signed-out", "synced", "attention"]) assert.equal(officeStep(facts({ configured: false, state, signedIn: true })), "local");
  for (const action of [null, "sent", "delete"]) assert.equal(officeStep(facts({ framed: true, state: "synced", signedIn: true, action })), "framed");
  assert.equal(showsAccountButtons("framed"), false);
  assert.equal(showsAccountButtons("local"), false);
  assert.equal(showsAccountButtons("account"), true);
});

test("every cloud state maps to a step, and the steps follow what the player did", () => {
  for (const [state, step] of Object.entries(STEP_FOR_STATE)) assert.equal(officeStep(facts({ state, signedIn: state !== "signed-out" && state !== "off" })), step, state);
  assert.equal(officeStep(facts({ action: "sent" })), "sent");
  assert.equal(officeStep(facts({ action: "senderror" })), "senderror");
  assert.equal(officeStep(facts({ action: "failed" })), "failed");
  assert.equal(officeStep(facts({ state: "synced", signedIn: true, action: "merged" })), "merged", "after the reload, Welcome back");
  assert.equal(officeStep(facts({ state: "synced", signedIn: true, action: "delete" })), "delete");
  assert.equal(officeStep(facts({ state: "synced", signedIn: true, action: "sent" })), "account", "a stale step never shows once signed in");
  assert.equal(officeStep(facts({ action: "shredded" })), "shredded");
  for (const step of Object.values(STEP_FOR_STATE)) assert.ok(OFFICE_STAMP[step], step);
});

test("the e-mail check, the resend wait and the delete guard", () => {
  assert.equal(emailProblem("agent@example.com"), null);
  assert.match(emailProblem("") ?? "", /Type the e-mail/);
  assert.match(emailProblem("agent@") ?? "", /doesn't look like/);
  assert.equal(resendLeft(null, 5_000), 0);
  assert.equal(resendLeft(0, 1_000), 59);
  assert.equal(resendLeft(0, 59_500), 1);
  assert.equal(resendLeft(0, 60_000), 0);
  assert.equal(resendLabel(9), "Send it again in 0:09");
  assert.equal(resendLabel(0), "Send it again");
  assert.equal(deleteEnabled(false, false), false, "Delete stays disabled until the box is ticked");
  assert.equal(deleteEnabled(true, true), false);
  assert.equal(deleteEnabled(true, false), true);
});

test("social buttons follow VITE_AUTH_PROVIDERS only; addresses are masked", () => {
  assert.deepEqual(socialButtons([]), []);
  assert.deepEqual(socialButtons(["discord"]), ["discord"]);
  assert.deepEqual(socialButtons(["discord", "google", "github"]), ["google", "discord"]);
  assert.equal(maskedEmail("falcon.6611@example.com"), "f•••••@example.com");
  assert.equal(maskedEmail(null), "");
});
