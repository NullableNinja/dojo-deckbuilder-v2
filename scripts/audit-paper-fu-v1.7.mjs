import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const reviewDir = path.join(root, "review", "paper-fu-v1.7");

const readJson = (relativePath) =>
  JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));

const writeJson = (relativePath, value) => {
  const target = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(value, null, 2) + "\n", "utf8");
};

const fail = (message) => {
  throw new Error(message);
};

const assert = (condition, message) => {
  if (!condition) fail(message);
};

const canonical = readJson("content/cards.json");
const rules = readJson("content/rules.json");
const effectsEnvelope = readJson("content/card-effects.json");
const runtimeCards = readJson("app/data/cards.json");
const runtimeRules = readJson("app/data/rules.json");
const newProposal = readJson("review/paper-fu-v1.7/new-cards.json");
const retuneProposal = readJson("review/paper-fu-v1.7/retunes.json");
const statusProposal = readJson("review/paper-fu-v1.7/status-rules.json");
const scenarios = readJson("review/paper-fu-v1.7/scenarios.json");

const cards = canonical.cards;
const effectMap = effectsEnvelope.cards ?? effectsEnvelope;
const byId = new Map(cards.map((card) => [card.catalogId, card]));
const ids = cards.map((card) => card.catalogId);
const newCards = newProposal.cards;
const retunes = retuneProposal.cards;
const newIds = newCards.map((card) => card.id);
const retuneIds = retunes.map((card) => card.catalogId);

assert(canonical.total === 597, "content/cards.json total is " + canonical.total + ", expected 597");
assert(cards.length === 597, "content/cards.json has " + cards.length + " cards, expected 597");
assert(canonical.version === "v2.3 — definitive Core catalog", "unexpected catalog version: " + canonical.version);
assert(rules.version === "v2.3 — Official Rules", "unexpected rules version: " + rules.version);
assert(fs.existsSync(path.join(root, "content", "cards.json")), "missing canonical content/cards.json");
assert(fs.existsSync(path.join(root, "content", "rules.json")), "missing governing content/rules.json");
assert(!fs.existsSync(path.join(root, "content", "experimental", "experimental-cards.json")), "unexpected experimental source file appeared in main");
assert(newCards.length === 49, "proposal contains " + newCards.length + " new cards, expected 49");
assert(retunes.length === 26, "proposal contains " + retunes.length + " retunes, expected 26");
assert(new Set(ids).size === ids.length, "canonical catalog IDs are not unique");
assert(new Set(newIds).size === newIds.length, "new proposal IDs are not unique");
assert(newIds.every((id) => !byId.has(id)), "a proposed new-card ID already exists in the canonical catalog");
assert(retuneIds.every((id) => byId.has(id)), "a retune ID is missing from the canonical catalog");
assert(retunes.every((item) => byId.get(item.catalogId).name === item.name), "a retune name does not match its canonical catalog card");
assert(new Set(Object.keys(effectMap)).size === Object.keys(effectMap).length, "structured effect keys are not unique");
assert(cards.every((card) => Object.prototype.hasOwnProperty.call(effectMap, card.catalogId)), "one or more canonical cards lack structured effect coverage");
assert(JSON.stringify(canonical) === JSON.stringify(runtimeCards), "generated app/data/cards.json differs from content/cards.json");
assert(JSON.stringify(rules) === JSON.stringify(runtimeRules), "generated app/data/rules.json differs from content/rules.json");
assert(statusProposal.rules.length === 13, "status proposal has " + statusProposal.rules.length + " entries, expected 13");
assert(scenarios.scenarios.length === 15, "scenario matrix has " + scenarios.scenarios.length + " entries, expected 15");

const countBy = (items, getter) => {
  const counts = {};
  for (const item of items) {
    const key = getter(item) ?? "Unspecified";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
};

const tagsFor = (card) => Array.isArray(card.tags) ? card.tags : [];
const pathsFor = (card) => Array.isArray(card.buildPaths) ? card.buildPaths : [];
const textFor = (card) => String(card.rulesText ?? "");
const statusReferences = [...new Set(newCards.flatMap((card) => card.statusReferences ?? []))];
const glossaryTerms = new Set((rules.glossary ?? []).map((entry) => entry.term));
const statusNamesAlreadyInRules = ["Stunned", "Disarmed", "Exhausted", "Untargetable", "Silenced"];
const missingStatusTerms = statusReferences.filter((status) => !glossaryTerms.has(status) && !statusNamesAlreadyInRules.includes(status));

const inventory = cards.map((card) => ({
  catalogId: card.catalogId,
  name: card.name,
  source: "canonical",
  cardType: card.cardType,
  subtype: card.subtype,
  deck: card.deck,
  focusCost: card.fpCost,
  focusValue: card.focusValue,
  rulesVersion: card.rulesVersion,
  availability: card.availability,
  v2Status: card.v2Status,
  tags: tagsFor(card),
  buildPaths: pathsFor(card),
  rulesText: card.rulesText,
  flavorText: card.flavorText,
  image: card.image,
  flags: {
    hasStructuredEffect: Object.prototype.hasOwnProperty.call(effectMap, card.catalogId),
    hasFlavor: Boolean(String(card.flavorText ?? "").trim()),
    hasImage: Boolean(card.image),
    hasBuildPath: pathsFor(card).length > 0,
    mentionsDraw: /\bdraw\b/i.test(textFor(card)),
    mentionsDiscard: /\bdiscard\b/i.test(textFor(card)),
    mentionsDestroy: /\bdestroy\b/i.test(textFor(card)),
    mentionsEquipment: /\bequipment\b|\barmor\b/i.test(textFor(card)),
    hasRetuneProposal: retuneIds.includes(card.catalogId)
  }
}));

const reviewScope = {
  schemaVersion: "paper-fu-v1.7/review-scope@1",
  status: "review only; no production merge implied",
  checkedAt: "2026-11-28",
  canonicalSource: {
    repository: "NullableNinja/dojo-deckbuilder",
    branch: "origin/main",
    canonicalCardsPath: "content/cards.json",
    governingRulesPath: "content/rules.json",
    generatedCardsPath: "app/data/cards.json",
    generatedRulesPath: "app/data/rules.json",
    catalogVersion: canonical.version,
    rulesVersion: rules.version,
    cardCount: cards.length,
    declaredTotal: canonical.total
  },
  inventory: {
    existingCards: cards.length,
    newCandidates: newCards.length,
    retunesToExistingCards: retunes.length,
    uniqueReviewScope: cards.length + newCards.length,
    expectedUniqueReviewScope: 646
  },
  existingCatalogIds: ids,
  newCandidateIds: newIds,
  retuneCatalogIds: retuneIds,
  missingStatusTerms,
  unsupportedExperimentalSourceFiles: [
    "content/experimental/experimental-cards.json",
    "content/experimental/retunes.json",
    "content/experimental/experiments.json",
    "content/experimental/status-effects.json"
  ],
  productionBoundary: {
    canonicalCardsModified: false,
    canonicalRulesModified: false,
    generatedRuntimeModified: false,
    experimentalPackageWiredIntoRuntime: false
  }
};

const auditSummary = {
  schemaVersion: "paper-fu-v1.7/audit-summary@1",
  status: "verified findings plus hypotheses; proposal package is nonproduction",
  checkedAt: "2026-11-28",
  sourceGate: {
    repository: "NullableNinja/dojo-deckbuilder",
    canonicalBranch: "origin/main",
    catalogPath: "content/cards.json",
    rulesPath: "content/rules.json",
    generatedPath: "app/data/",
    catalogVersion: canonical.version,
    rulesVersion: rules.version,
    cardCount: cards.length,
    declaredTotal: canonical.total,
    exactCountGatePassed: cards.length === 597 && canonical.total === 597,
    generatedParityPassed: JSON.stringify(canonical) === JSON.stringify(runtimeCards) && JSON.stringify(rules) === JSON.stringify(runtimeRules)
  },
  worklistReconciliation: {
    workbookPath: "C:\\Users\\Thoma\\Downloads\\v1.7-card-worklist.xlsx",
    newCandidates: newCards.length,
    retunes: retunes.length,
    newIdsAbsentFromCatalog: newIds.filter((id) => byId.has(id)),
    retuneIdsMissingFromCatalog: retuneIds.filter((id) => !byId.has(id)),
    retuneNameMismatches: retunes.filter((item) => byId.get(item.catalogId).name !== item.name).map((item) => item.catalogId),
    currentDecisionCounts: countBy(newCards, (item) => item.worklistDecision),
    retuneDecisionCounts: countBy(retunes, (item) => item.worklistDecision),
    artStatusCounts: countBy(newCards, (item) => item.artStatus)
  },
  canonicalInventory: {
    byCardType: countBy(cards, (card) => card.cardType),
    bySubtype: countBy(cards, (card) => card.subtype),
    byDeck: countBy(cards, (card) => card.deck),
    byAvailability: countBy(cards, (card) => card.availability),
    byBuildPath: countBy(cards.flatMap((card) => pathsFor(card)), (value) => value),
    byTag: countBy(cards.flatMap((card) => tagsFor(card)), (value) => value),
    structuredEffectEntries: Object.keys(effectMap).length,
    cardsWithoutStructuredEffect: cards.filter((card) => !Object.prototype.hasOwnProperty.call(effectMap, card.catalogId)).length,
    cardsWithoutImage: cards.filter((card) => !card.image).length,
    cardsWithoutBuildPath: cards.filter((card) => pathsFor(card).length === 0).length,
    rulesMentions: {
      draw: cards.filter((card) => /\bdraw\b/i.test(textFor(card))).length,
      discard: cards.filter((card) => /\bdiscard\b/i.test(textFor(card))).length,
      destroy: cards.filter((card) => /\bdestroy\b/i.test(textFor(card))).length,
      junk: cards.filter((card) => /\bjunk\b/i.test(textFor(card))).length,
      equipmentOrArmor: cards.filter((card) => /\bequipment\b|\barmor\b/i.test(textFor(card))).length,
      tempo: cards.filter((card) => /\btempo\b/i.test(textFor(card))).length,
      flow: cards.filter((card) => /\bflow\b/i.test(textFor(card))).length
    },
    proposalStatusReferences: statusReferences,
    proposalStatusTermsMissingFromRulesGlossary: missingStatusTerms
  },
  interpretation: {
    verified: [
      "The fetched origin/main catalog passes the exact 597-card and v2.3 source gate.",
      "All 49 candidate IDs are absent from the canonical catalog and all 26 retune IDs resolve with exact name matches.",
      "The canonical structured-effect registry covers all 597 catalog IDs.",
      "The generated card and rules files are JSON-equal to their canonical sources at audit time."
    ],
    hypotheses: [
      "The mixed seven-card Market may make narrow draw, deck-thin, and status plans less reliable than Fortress or generic Pressure plans.",
      "Fortress density and passive all-zone protection may need targeted counterplay rather than a global nerf.",
      "The 13 proposed status/keyword terms require timing and runtime certification before any candidate becomes production-ready.",
      "Art consistency is an open production task because the canonical catalog has cards without image references."
    ],
    unverified: [
      "No win-rate claim is made. The proposal is not wired into the combat engine.",
      "The supplied website could not be fetched as a visual reference in this environment.",
      "The workbook-referenced experimental source files are not present in fetched origin/main; the workbook rows are preserved as the proposal source."
    ]
  }
};

writeJson("review/paper-fu-v1.7/review-scope.json", reviewScope);
writeJson("review/paper-fu-v1.7/canonical-inventory.json", {
  schemaVersion: "paper-fu-v1.7/canonical-inventory@1",
  status: "generated from canonical content/cards.json; read-only audit inventory",
  count: inventory.length,
  cards: inventory
});
writeJson("review/paper-fu-v1.7/audit-summary.json", auditSummary);

const qaLines = [
  "# Paper-Fu v1.7 audit QA report",
  "",
  "Status: review-only proposal package. No production card, rules, or generated runtime files are changed by this package.",
  "",
  "## Gate results",
  "",
  "- PASS: content/cards.json contains exactly " + cards.length + " cards and declares total " + canonical.total + ".",
  "- PASS: canonical catalog version is " + canonical.version + ".",
  "- PASS: governing rules version is " + rules.version + ".",
  "- PASS: canonical source is under content/ and generated parity is clean at audit time.",
  "- PASS: worklist reconciles to " + newCards.length + " new candidates and " + retunes.length + " retunes.",
  "- PASS: every retune ID and name matches an existing canonical card.",
  "- PASS: structured effects cover every canonical catalog ID.",
  "",
  "## Review boundary",
  "",
  "- The branch contains a nonproduction proposal package only.",
  "- The canonical 597-card catalog is inventoried but not replaced.",
  "- The 49 candidates are carried as review candidates, not approved cards.",
  "- The 26 retunes are carried as review candidates, not applied retunes.",
  "- New status rules are written as a proposal and are not added to content/rules.json.",
  "",
  "## Open certification gates",
  "",
  ...missingStatusTerms.map((term) => "- OPEN: define and runtime-certify " + term + " before approving any card that uses it."),
  "- OPEN: wire the experimental package into a disposable engine dataset before reporting combat win rates.",
  "- OPEN: run the 15 scenario matrix; the current package records pass criteria and method but does not claim combat results.",
  "- OPEN: generate and visually review new art assets; the manifest is a planning list and all 49 new-card art entries remain To do.",
  "",
  "## Generated outputs",
  "",
  "- review-scope.json",
  "- canonical-inventory.json",
  "- audit-summary.json",
  "- new-cards.json",
  "- retunes.json",
  "- status-rules.json",
  "- art-manifest.json",
  "- scenarios.json"
];
fs.writeFileSync(path.join(reviewDir, "qa-report.md"), qaLines.join("\n") + "\n", "utf8");

console.log(JSON.stringify({
  ok: true,
  cardCount: cards.length,
  newCandidates: newCards.length,
  retunes: retunes.length,
  reviewScope: cards.length + newCards.length,
  missingStatusTerms,
  outputDir: path.relative(root, reviewDir)
}, null, 2));
