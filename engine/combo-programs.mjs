// Learned Combos as equipped ultimates (combat-v3 Combo policy, `comboMode` on each card): what the interpreter accepts
// of their choice operations, and the card facts it reads. Framework-free and pure: no state, no randomness.
//
// A Learned Combo's program runs under the "activate" trigger. Its choice operations, each in exactly the shape the
// cards print (every other shape keeps its card blocked under a named reason):
//   select              bind one conscious, legally targetable opposing active fighter ("target"), or one Attack you
//                       played this Yell that is still in your play area and was wholly Blocked
//   moveCards           move the card a select bound from the play area to the top of the deck
//   playPhysicalAttack  play one actual Attack from hand against the bound fighter, with riders that change that
//                       Attack only (+N or "N + a bound count" first-strike Power, Piercing, any legal zone, an on-Hit
//                       and an after-resolve effect)
//   endAttacks          "you cannot play more Attacks this Yell"
// A Combo also runs only in the default window (its own Yell) and only when its authors call its program complete.
// The Attack itself goes through the normal pipeline: costs, Stapled, Reactions, Defenses, Barrier, Reversal windows.

const ZONES = ["High", "Mid", "Low"];
const only = (options, allowed) => Object.keys(options ?? {}).filter((field) => !allowed.includes(field));
/** Deep equality of plain JSON values, whatever the order of their keys (undefined fields are absent). */
const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => [key, canonical(value[key])])) : value;
const same = (left, right) => JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));

/** The one activation window the engine offers a Learned Combo in (the Combo policy's default window). */
export const OWN_YELL_WINDOW = "Own Yell, between completely resolved actions";
/** The authors' own disclosure of a program that leaves part of the printed payoff out. */
const COMPLETE_PROGRAM = "complete-proposed";

/** Reasons a Learned Combo cannot run as printed beyond its operations: its window, and an incomplete program. */
export function learnedComboReasons(card) {
  if (card?.designType !== "Learned Combo") return [];
  const reasons = [];
  const window = card.combo?.activationWindow;
  if (window !== OWN_YELL_WINDOW) reasons.push(`combo window ${window}`);
  if (card.programCoverage !== undefined && card.programCoverage !== COMPLETE_PROGRAM) reasons.push(`combo program ${card.programCoverage}`);
  return reasons;
}

// ---------- Card facts the choice operations filter on ----------

/** A card's printed zones; "Any" names no specific zone (Combo policy: "A printed Any is not a printed specific zone"). */
export const printedSpecificZones = (card) => String(card?.zone ?? "").split(/\s*[,/]\s*/).filter((zone) => ZONES.includes(zone));
const hasTag = (card, tag) => Boolean(card?.tags?.includes(tag));

/** Card-filter fields for actual tags and printed zones (read with the interpreter's type filter). */
export const ACTUAL_FILTER_FIELDS = ["actualType", "actualTag", "actualTagIncludesAny", "printedZoneIncludes", "anyDoesNotMatch"];
export function matchesActualFilter(card, filter = {}) {
  if (filter.actualTag !== undefined && !hasTag(card, filter.actualTag)) return false;
  if (filter.actualTagIncludesAny !== undefined && !filter.actualTagIncludesAny.some((tag) => hasTag(card, tag))) return false;
  if (filter.printedZoneIncludes !== undefined && !printedSpecificZones(card).includes(filter.printedZoneIncludes)) return false;
  return true;
}
export function actualFilterReasons(filter = {}) {
  const reasons = [];
  if (filter.actualTagIncludesAny !== undefined && (!Array.isArray(filter.actualTagIncludesAny) || !filter.actualTagIncludesAny.length)) reasons.push("filter actualTagIncludesAny");
  if (filter.printedZoneIncludes !== undefined && !ZONES.includes(filter.printedZoneIncludes)) reasons.push(`filter printedZoneIncludes ${filter.printedZoneIncludes}`);
  // "The inspected cards need not contain one": a reminder that the pick may be empty, nothing more.
  if (filter.anyDoesNotMatch !== undefined && filter.anyDoesNotMatch !== true) reasons.push("filter anyDoesNotMatch");
  return reasons;
}

// ---------- select ----------

/** "Choose a conscious, legally targetable opposing active fighter", bound for what follows. */
const TARGET_SELECT = { operation: "select", owner: "opponent", from: "activeFighters", min: 1, max: 1, filter: { conscious: true, legallyTargetable: true }, distinctInstances: true };
export const isTargetSelect = (options) => typeof options?.bind === "string" && same({ ...options, bind: undefined }, { ...TARGET_SELECT, bind: undefined });
/** "Choose an Attack you played earlier this Yell, still in your play area, whose every strike was Blocked". */
const BLOCKED_ATTACK_SELECT = { operation: "select", owner: "self", from: "playArea", min: 1, max: 1, filter: { actualType: "Attack", playedThisYell: true, completeAction: true, allStrikesBlocked: true, movable: true }, distinctInstances: true };
export const isBlockedAttackSelect = (options) => typeof options?.bind === "string" && same({ ...options, bind: undefined }, { ...BLOCKED_ATTACK_SELECT, bind: undefined });
/** "Put it on top of your deck": the card a select bound, if it is still in the play area. */
const isBoundMove = (options) => typeof options?.bind === "string" && same({ ...options, bind: undefined }, { operation: "moveCards", bind: undefined, from: "playArea", to: "deckTop", mandatoryPayment: true });

// ---------- playPhysicalAttack ----------

const PLAY_ATTACK = { from: "hand", owner: "self", min: 1, max: 1, mode: "play", bind: "attack", mandatoryCostPreflight: true, provenance: "comboRoot" };
const PLAY_ATTACK_FIELDS = ["operation", ...Object.keys(PLAY_ATTACK), "filter", "targetBind", "program", "declaredZone"];
const ATTACK_FILTER_FIELDS = ["actualTag", "actualTagIncludesAny", "legalDeclaredZone"];
const ANY_ZONE = { zones: ZONES, chooseBeforeReactions: true, respectProhibitions: true };
const ACTION_LIMIT = { per: "action", max: 1 };
const FIRST_STRIKE = { strikeOrdinals: [1] };
/** "N + bound", a computed Power: the constant and the name of a count bound earlier ("2 + sleeves"). */
const FORMULA = /^(\d+) \+ ([A-Za-z]\w*)$/;
export function formulaParts(formula) { const match = FORMULA.exec(String(formula ?? "")); return match ? { base: Number(match[1]), bound: match[2] } : null; }

const conditionsAre = (op, ...allowed) => allowed.some((conditions) => same(op.conditions ?? [], conditions));
const HIT = [{ kind: "attackHit", value: true }];
const FIRST_STRIKE_HIT = [...HIT, { kind: "strikeOrdinal", value: 1 }];
const FINISHED = [{ kind: "selectedActionFinished", value: true }];

/** A rider on the played Attack, in one of the exact shapes the cards print. */
function riderReasons(op, inspectOp) {
  const reasons = [];
  const named = `playPhysicalAttack rider ${op.trigger} ${op.action}`;
  const { nativeEffect: _label, ...options } = op.options ?? {};
  if (op.target !== "source") return [named];
  if (op.trigger === "onAttackDeclared" && op.action === "modifyAttackPower") {
    const formula = options.amountFormula !== undefined && formulaParts(options.amountFormula);
    const fixed = Number.isInteger(op.amount) && same(options, FIRST_STRIKE);
    const computed = formula && op.amount === undefined && same(only(options, ["amountFormula", "min", "max"]).sort(), ["strikeOrdinals"]) && same(options.strikeOrdinals, [1]) && Number.isInteger(options.min) && Number.isInteger(options.max) && options.min <= options.max;
    return fixed || computed ? [] : [named];
  }
  if (op.trigger === "onAttackDeclared" && op.action === "piercing") return Number.isInteger(op.amount) && op.amount > 0 && same(options, { ...FIRST_STRIKE, matchingArmorOnly: true }) ? [] : [named];
  if (op.trigger === "onAttackDeclared" && op.action === "chooseZone") return same(options, ANY_ZONE) ? [] : [named];
  if (op.action === "conditional" && same(op.limit, ACTION_LIMIT) && !Object.keys(options).length && !op.else) {
    const shaped = (op.trigger === "onHit" && conditionsAre(op, HIT, FIRST_STRIKE_HIT)) || (op.trigger === "afterResolve" && conditionsAre(op, FINISHED));
    if (!shaped) return [named];
    for (const child of [].concat(op.then ?? [])) inspectOp(child, reasons);
    return reasons;
  }
  return [named];
}

function playAttackReasons(options, inspectOp) {
  const reasons = [];
  if (only(options, PLAY_ATTACK_FIELDS).length || Object.entries(PLAY_ATTACK).some(([key, value]) => options[key] !== value)) reasons.push("playPhysicalAttack shape");
  if (options.targetBind !== "target") reasons.push(`playPhysicalAttack target ${options.targetBind}`);
  const filter = options.filter ?? {};
  if (only(filter, ATTACK_FILTER_FIELDS).length) reasons.push(`playPhysicalAttack filter ${only(filter, ATTACK_FILTER_FIELDS).join(", ")}`);
  reasons.push(...actualFilterReasons(filter));
  // "Play a High Attack": the zone it must be legally declared in is the zone it is declared in.
  if ((filter.legalDeclaredZone !== undefined || options.declaredZone !== undefined) && (!ZONES.includes(filter.legalDeclaredZone) || filter.legalDeclaredZone !== options.declaredZone)) reasons.push("playPhysicalAttack declared zone");
  if (!Array.isArray(options.program)) reasons.push("playPhysicalAttack program");
  for (const rider of options.program ?? []) reasons.push(...riderReasons(rider, inspectOp));
  return reasons;
}

/** Does this filter accept the Attack (its actual tags), and may it be declared in the zone the filter names? */
export function attackFilterAccepts(card, filter = {}, legalZones = []) {
  if (!matchesActualFilter(card, filter)) return false;
  return filter.legalDeclaredZone === undefined || legalZones.includes(filter.legalDeclaredZone);
}
/** The rider that lets the played Attack use any legal zone. */
export const grantsAnyZone = (riders = []) => riders.some((rider) => rider.trigger === "onAttackDeclared" && rider.action === "chooseZone");

// ---------- endAttacks ----------

const END_ATTACKS = { operation: "endAttacks", expires: "thisYellEnd", subject: "originalSourceFighter" };

/**
 * Reasons a Learned Combo choice operation cannot run, or null when the operation is not one of these. `inspectOp`
 * is the interpreter's own inspector, for the effects a rider runs.
 */
export function comboChoiceReasons(op, inspectOp) {
  const options = op.options ?? {};
  if (options.operation === "select") return isTargetSelect(options) || isBlockedAttackSelect(options) ? [] : [`choice operation select from ${options.from}`];
  // A move of cards bound earlier (a Location's own moves have no binding and are read by the interpreter).
  if (options.operation === "moveCards" && options.bind !== undefined) return isBoundMove(options) ? [] : ["moveCards shape"];
  if (options.operation === "playPhysicalAttack") return playAttackReasons(options, inspectOp);
  if (options.operation === "endAttacks") return same(options, END_ATTACKS) ? [] : ["endAttacks shape"];
  return null;
}

/**
 * A Learned Combo's whole program: the Attack it plays is the last thing it does (what follows the Attack belongs in
 * its after-resolve rider), and that Attack's target was chosen earlier in the same program.
 */
export function comboProgramReasons(program) {
  const reasons = [];
  // A bound move moves what an earlier select of the same program bound.
  program.forEach((op, index) => {
    if (op.options?.operation === "moveCards" && op.options.bind !== undefined && !program.slice(0, index).some((earlier) => earlier.options?.operation === "select" && earlier.options.bind === op.options.bind)) reasons.push("moveCards without a selection");
  });
  program.forEach((op, index) => {
    if (op.options?.operation !== "playPhysicalAttack") return;
    if (index !== program.length - 1) reasons.push("playPhysicalAttack before other effects");
    if (!program.slice(0, index).some((earlier) => earlier.options?.operation === "select" && earlier.options.bind === op.options.targetBind)) reasons.push("playPhysicalAttack without a chosen target");
  });
  return reasons;
}
