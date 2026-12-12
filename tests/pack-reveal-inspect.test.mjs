// Reading a pulled card in the pack opening (owner, Dec 11: "the natural thing to do is to click the card to inspect
// it"). A face-down card flips on tap; a face-up card opens the shared Dossier for that card, in the printing it was
// pulled in and as a foil when it came foil; closing it leaves the reveal as it was, focus back on the card, and the
// series celebration is never played twice. The reveal model is pure (app/pack-reading.ts); the ceremony's wiring is
// checked in its source, as the other pack-opening tests do.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { closeReading, collectionKey, readingNeighbours, readTarget, tapRevealCard } from "../app/pack-reading.ts";
import { claimCelebrations, markCelebrated } from "../app/series-celebration.ts";

const read = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
const ceremony = read("pack-ceremony.tsx");
const firstCards = JSON.parse(read("data/cards.json")).cards;
const secondCards = JSON.parse(readFileSync(new URL("../content/editions/second-printing/collectible.json", import.meta.url), "utf8")).cards;
const PREFIX = JSON.parse(readFileSync(new URL("../content/packs.json", import.meta.url), "utf8")).secondPrinting.keyPrefix;

/** A five-card reveal with cards 0 and 2 face up. */
const view = (reading = null) => ({ faceUp: new Set([0, 2]), reading });

function memoryStorage() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}

test("a tap on a face-up card opens the Dossier for that card, by its collection key and printing", () => {
  const { view: after, tap } = tapRevealCard(view(), 2);
  assert.deepEqual(tap, { kind: "read", index: 2 });
  assert.equal(after.reading, 2);

  const first = firstCards[0].catalogId;
  assert.deepEqual(readTarget(first, false), { key: first, printing: "first-printing", catalogId: first, foil: false });
  const key = secondCards[0].catalogId; // the collectible list is filed by collection key
  assert.ok(key.startsWith(PREFIX));
  const second = key.slice(PREFIX.length);
  assert.deepEqual(readTarget(key, true), { key, printing: "second-printing", catalogId: second, foil: true }, "a Second Printing foil pull opens as that card, foil");
  // The Care Package's engine cards carry their printing, not a collection key.
  assert.equal(collectionKey(second, "second-printing"), key);
  assert.equal(collectionKey(key, "second-printing"), key, "a key is never prefixed twice");
  assert.equal(collectionKey(first, "first-printing"), first);
});

test("a tap on a face-down card flips it instead, and opens nothing", () => {
  const before = view();
  const { view: after, tap } = tapRevealCard(before, 1);
  assert.deepEqual(tap, { kind: "flip", index: 1 });
  assert.equal(after, before, "the reveal is unchanged until the flip turns the card");
  assert.equal(after.reading, null);
});

test("closing the Dossier leaves the face-up cards as they were and puts focus back on the card that was read", () => {
  const open = tapRevealCard(view(), 2).view;
  const { view: closed, focus } = closeReading(open);
  assert.equal(closed.reading, null);
  assert.equal(closed.faceUp, open.faceUp, "the same face-up cards, untouched: nothing turns again");
  assert.equal(focus, 2);
  assert.equal(closeReading(view()).focus, null, "nothing was read: focus is left alone");
});

test("the Dossier pages only through the cards that are face up, in reveal order", () => {
  assert.deepEqual(readingNeighbours(view(0), 5), { previous: null, next: 2 });
  assert.deepEqual(readingNeighbours(view(2), 5), { previous: 0, next: null });
  assert.deepEqual(readingNeighbours({ faceUp: new Set([0, 1, 2, 3, 4]), reading: 3 }, 5), { previous: 2, next: 4 });
  assert.deepEqual(readingNeighbours(view(), 5), { previous: null, next: null });
});

test("the ceremony routes every card tap through the reveal model and opens the shared Dossier", () => {
  assert.match(ceremony, /className="pack-card-button" data-index=\{index\} aria-label=\{cardLabel\(slot, index\)\} onClick=\{\(\) => tapCard\(index\)\}/);
  assert.match(ceremony, /tapRevealCard\(\{ faceUp: turned\.current, reading \}, index\)/);
  assert.match(ceremony, /if \(tap\.kind === "read"\) setReading\(index\); else flip\(index\);/);
  assert.match(ceremony, /\? `Read \$\{slot\.card\.name\}\./, "a face-up card is labelled \"Read <name>\"");
  assert.match(ceremony, /\{allUp && <p className="pack-read-hint">Tap a card to read it<\/p>\}/);
  assert.match(ceremony, /target=\{readTarget\(cardKeyOf\(read\.card\), read\.foil\)\}/, "the card read is the slot's own card and finish");
  const dossier = read("pack-card-dossier.tsx");
  assert.match(dossier, /import \{ CardInspector \} from "\.\/card-inspector";/, "the same inspector as the Card Library and the hand");
  assert.match(dossier, /finish=\{target\.foil \? "foil" : "plain"\}/, "a Second Printing card shows the finish it was pulled in");
  assert.match(dossier, /stageOverlay=\{target\.foil \? <><span className="foil-sheen[^>]*\/><span className="foil-badge/, "a First Printing foil pull shows the sheen and a Foil badge");
  assert.match(read("care-package-parts.tsx"), /cardKeyOf=\{\(entry\) => \{[^}]*collectionKey\(/);
});

test("while a card is read the ceremony stands aside, and closing restores focus to that card", () => {
  assert.match(ceremony, /if \(readingRef\.current !== null\) return; \/\/ the Dossier is open/, "Escape and Tab belong to the Dossier while it is open");
  assert.match(ceremony, /if \(readingRef\.current === null\) dialogRef\.current\?\.querySelector/, "a late flip never pulls focus out of the Dossier");
  assert.match(ceremony, /if \(focus !== null\) focusSoon\(`\.pack-card-button\[data-index="\$\{focus\}"\]`\);/);
  assert.match(ceremony, /onClose=\{stopReading\}/);
});

test("reading a card never plays the series celebration a second time", () => {
  // The ceremony marks a completion celebrated from its summary beat alone, and reading never changes the beat.
  assert.match(ceremony, /if \(phase === "summary" && completion\) markCelebrated\(\[completion\.seriesId\]\);\n  \}, \[phase, completion\]\);/);
  for (const handler of ["tapCard", "stopReading"]) {
    const body = ceremony.slice(ceremony.indexOf(`const ${handler} = `), ceremony.indexOf("};", ceremony.indexOf(`const ${handler} = `)));
    assert.doesNotMatch(body, /setPhase|markCelebrated|PaperConfetti|setFlipped|setTurning|setSpotlight/, `${handler} leaves the reveal as it is`);
  }
  assert.match(ceremony, /<PaperConfetti key=\{packNumber\}/, "the confetti is keyed by the pack, not remounted by a read");
  // A summary that came due while a card was read waits for the Dossier to close, then plays once.
  assert.match(ceremony, /if \(readingRef\.current !== null\) summaryWaiting\.current = true;\n      else showSummary\(\);/);
  // And the device record holds: a completion the pack opening celebrated is never claimed again.
  const storage = memoryStorage();
  claimCelebrations([], storage);
  markCelebrated(["iron-wall"], storage);
  assert.deepEqual(claimCelebrations(["iron-wall"], storage), []);
});

test("the reveal model never branches on a card", () => {
  for (const file of ["pack-reading.ts", "pack-card-dossier.tsx"]) assert.doesNotMatch(read(file), /DDB-[A-Z]{3}-/, file);
});
