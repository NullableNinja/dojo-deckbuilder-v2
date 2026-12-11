// The spotlight tour engine, pure (docs/spotlight-tutorial-plan.md, Part 3). A tour is data (content/tours/*.json): a
// list of steps, each with a short note, the controls it lights and a condition that moves it on. This module checks a
// tour file, evaluates its conditions against facts a surface provides (app/tour/mat-tour-facts.ts for the mat), fills
// the {fact.path} placeholders in its copy and works out which step applies now. It knows nothing about the game, the
// page or React; cards are named only by the tour file, never by code.

/** A fact's value: what a fact provider hands in. */
export type FactValue = string | number | boolean | null | readonly string[] | { readonly [key: string]: FactValue };
export type Facts = { readonly [key: string]: FactValue };

/** The closed condition vocabulary. `has` asks whether a list fact holds a value. */
export type Condition =
  | { fact: string; is: string | number | boolean | null }
  | { fact: string; atLeast: number }
  | { fact: string; atMost: number }
  | { fact: string; has: string }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

/**
 * A control a step lights, by its `data-tour` hook. `card` narrows it to one catalog card, `kind` to one kind of card
 * (attack, defense, ...). `look` lights it without letting it be pressed (something to read, not to tap). `when` lights
 * it only while a condition holds, so a step that spans two moments (Proceed, then throw) never lights a control the
 * player cannot use yet.
 */
export type TourTarget = { tour: string; card?: string; kind?: string; look?: boolean; when?: Condition };

export type TourStep = {
  id: string;
  title: string;
  text: string;
  /**
   * The step's action in one short line, shown when the note has to fold to a strip (a card standing up on a phone
   * leaves no room for the full note), so the player never has to open "More" to learn what to press.
   */
  brief?: string;
  /** No targets: a centred note. Several: any of them. */
  targets: TourTarget[];
  /** "next": an explain step (a Next button). A condition: a do step, which moves on when the condition holds. */
  advance: "next" | { when: Condition };
  /** The step waits (the overlay steps aside, a small chip shows `waitText`) until this holds. */
  waitFor?: Condition;
  waitText?: string;
  /** The step is passed over while this does not hold (branches, and catching up after the player moved on). */
  showIf?: Condition;
  /** An optional branch: not counted in "Step n of m" until the player reaches it. */
  optional?: boolean;
  /**
   * Alternative endings share a branch name: "Step n of m" gives the branch one slot, whichever of its steps the player
   * sees, and however many. A step with a branch is optional.
   */
  branch?: string;
};

export type Tour = {
  id: string;
  version: number;
  surface: string;
  title: string;
  summary: string;
  guide: { name: string };
  /** What the note says when the tour runs out of steps before the surface is done ("You've got it from here"). */
  outro: string;
  steps: TourStep[];
  /** Surface-specific data the tour carries (the first match's table); the engine never reads it. */
  extra: Record<string, unknown>;
};

// ---------- Checking a tour file ----------

const STEP_KEYS = new Set(["id", "title", "text", "brief", "target", "advance", "waitFor", "waitText", "showIf", "optional", "branch"]);
/** `match`: the surface's own data (the first match's table), carried in `extra` and never read here. */
const TOUR_KEYS = new Set(["$comment", "id", "version", "surface", "title", "summary", "guide", "outro", "steps", "match"]);
const TARGET_KEYS = new Set(["tour", "card", "kind", "look", "when"]);
const ID = /^[a-z][a-z0-9-]*$/;

type Json = unknown;
const isObject = (value: Json): value is Record<string, Json> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: Json): value is string => typeof value === "string" && value.trim().length > 0;

function conditionErrors(value: Json, path: string): string[] {
  if (!isObject(value)) return [`${path}: a condition is an object`];
  const keys = Object.keys(value);
  if ("all" in value || "any" in value) {
    const list = value.all ?? value.any;
    if (keys.length !== 1 || !Array.isArray(list) || !list.length) return [`${path}: "all" or "any" holds a non-empty list and nothing else`];
    return list.flatMap((entry, index) => conditionErrors(entry, `${path}.${keys[0]}[${index}]`));
  }
  if ("not" in value) return keys.length === 1 ? conditionErrors(value.not, `${path}.not`) : [`${path}: "not" stands alone`];
  if (!isText(value.fact)) return [`${path}: a condition names a "fact"`];
  const tests = keys.filter((key) => key !== "fact");
  if (tests.length !== 1) return [`${path}: one test per fact (is, atLeast, atMost or has)`];
  const [testKey] = tests;
  const operand = value[testKey];
  if (testKey === "is") return ["string", "number", "boolean"].includes(typeof operand) || operand === null ? [] : [`${path}.is: a string, number, true/false or null`];
  if (testKey === "atLeast" || testKey === "atMost") return typeof operand === "number" ? [] : [`${path}.${testKey}: a number`];
  if (testKey === "has") return isText(operand) ? [] : [`${path}.has: a string`];
  return [`${path}: unknown test "${testKey}"`];
}

function targetErrors(value: Json, path: string): string[] {
  if (!isObject(value)) return [`${path}: a target is an object`];
  const errors = Object.keys(value).filter((key) => !TARGET_KEYS.has(key)).map((key) => `${path}: unknown field "${key}"`);
  if (!isText(value.tour) || !ID.test(value.tour)) errors.push(`${path}.tour: a data-tour id (lower-case words and dashes)`);
  if (value.card !== undefined && !isText(value.card)) errors.push(`${path}.card: a catalog id`);
  if (value.kind !== undefined && !isText(value.kind)) errors.push(`${path}.kind: a card kind`);
  if (value.look !== undefined && typeof value.look !== "boolean") errors.push(`${path}.look: true or false`);
  if (value.when !== undefined) errors.push(...conditionErrors(value.when, `${path}.when`));
  return errors;
}

function stepErrors(value: Json, path: string): string[] {
  if (!isObject(value)) return [`${path}: a step is an object`];
  const errors = Object.keys(value).filter((key) => !STEP_KEYS.has(key)).map((key) => `${path}: unknown field "${key}"`);
  if (!isText(value.id) || !ID.test(value.id)) errors.push(`${path}.id: lower-case words and dashes`);
  if (!isText(value.title)) errors.push(`${path}.title: required`);
  if (!isText(value.text)) errors.push(`${path}.text: required`);
  if (value.brief !== undefined && !isText(value.brief)) errors.push(`${path}.brief: a short line`);
  if (value.target !== undefined) {
    const targets = Array.isArray(value.target) ? value.target : [value.target];
    errors.push(...targets.flatMap((target, index) => targetErrors(target, `${path}.target[${index}]`)));
  }
  if (value.advance !== "next") {
    if (!isObject(value.advance) || Object.keys(value.advance).join() !== "when") errors.push(`${path}.advance: "next" or { "when": condition }`);
    else errors.push(...conditionErrors(value.advance.when, `${path}.advance.when`));
  }
  if (value.waitFor !== undefined) errors.push(...conditionErrors(value.waitFor, `${path}.waitFor`));
  if (value.waitFor !== undefined && !isText(value.waitText)) errors.push(`${path}.waitText: a step that waits says what it waits for`);
  if (value.showIf !== undefined) errors.push(...conditionErrors(value.showIf, `${path}.showIf`));
  if (value.optional !== undefined && typeof value.optional !== "boolean") errors.push(`${path}.optional: true or false`);
  if (value.branch !== undefined && (!isText(value.branch) || !ID.test(value.branch))) errors.push(`${path}.branch: lower-case words and dashes`);
  return errors;
}

/** Everything wrong with a tour file, as readable lines; empty when it is a valid tour. */
export function tourErrors(value: Json): string[] {
  if (!isObject(value)) return ["a tour is an object"];
  const extra = Object.keys(value).filter((key) => !TOUR_KEYS.has(key));
  const errors = extra.map((key) => `unknown field "${key}"`);
  if (!isText(value.id) || !ID.test(value.id)) errors.push("id: lower-case words and dashes");
  if (!Number.isInteger(value.version) || (value.version as number) < 1) errors.push("version: a whole number from 1");
  for (const key of ["surface", "title", "summary", "outro"]) if (!isText(value[key])) errors.push(`${key}: required`);
  if (!isObject(value.guide) || !isText(value.guide.name)) errors.push("guide.name: required");
  if (!Array.isArray(value.steps) || !value.steps.length) return [...errors, "steps: a non-empty list"];
  errors.push(...value.steps.flatMap((step, index) => stepErrors(step, `steps[${index}]`)));
  const ids = value.steps.map((step) => (isObject(step) ? step.id : null));
  ids.forEach((id, index) => { if (ids.indexOf(id) !== index) errors.push(`steps[${index}].id: "${String(id)}" is used twice`); });
  return errors;
}

/** A checked tour, ready to run. Throws with every problem listed when the file is not a valid tour. */
export function parseTour(value: Json): Tour {
  const errors = tourErrors(value);
  if (errors.length) throw new Error(`Invalid tour${isObject(value) && isText(value.id) ? ` "${value.id}"` : ""}:\n  ${errors.join("\n  ")}`);
  const file = value as Record<string, Json> & { steps: Record<string, Json>[] };
  const { $comment: _comment, id, version, surface, title, summary, guide, outro, steps, ...extra } = file;
  return {
    id: id as string, version: version as number, surface: surface as string, title: title as string, summary: summary as string,
    guide: guide as Tour["guide"], outro: outro as string, extra,
    steps: steps.map((step) => ({
      ...(step as unknown as TourStep),
      targets: step.target === undefined ? [] : (Array.isArray(step.target) ? step.target : [step.target]) as TourTarget[],
    })),
  };
}

// ---------- Facts, conditions and copy ----------

/** A fact by its dotted path ("hp.them"), or undefined when the provider has no such fact. */
export function factAt(facts: Facts, path: string): FactValue | undefined {
  return path.split(".").reduce<FactValue | undefined>((value, key) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Facts)[key] : undefined), facts);
}

/** Whether a condition holds for these facts. A missing fact never satisfies a test. */
export function holds(condition: Condition, facts: Facts): boolean {
  if ("all" in condition) return condition.all.every((entry) => holds(entry, facts));
  if ("any" in condition) return condition.any.some((entry) => holds(entry, facts));
  if ("not" in condition) return !holds(condition.not, facts);
  const value = factAt(facts, condition.fact);
  if (value === undefined) return false;
  if ("is" in condition) return value === condition.is;
  if ("atLeast" in condition) return typeof value === "number" && value >= condition.atLeast;
  if ("atMost" in condition) return typeof value === "number" && value <= condition.atMost;
  return Array.isArray(value) && value.includes(condition.has);
}

/** The copy with each {fact.path} replaced by the live fact, so the numbers are the match's own. */
export function fillText(text: string, facts: Facts): string {
  return text.replace(/\{([\w.]+)\}/g, (whole, path: string) => {
    const value = factAt(facts, path);
    return value === undefined || value === null || typeof value === "object" ? whole : String(value);
  });
}

/** Every {fact.path} a tour's copy uses, so a test can check the provider gives each one. */
export const placeholders = (tour: Tour) => [...new Set(tour.steps.flatMap((step) => [...`${step.text} ${step.waitText ?? ""}`.matchAll(/\{([\w.]+)\}/g)].map((match) => match[1])))];

// ---------- Which step applies ----------

export const isDoStep = (step: TourStep) => step.advance !== "next";
const shown = (step: TourStep, facts: Facts) => !step.showIf || holds(step.showIf, facts);
const done = (step: TourStep, facts: Facts) => step.advance !== "next" && holds(step.advance.when, facts);

export type TourPosition = { index: number; step: TourStep; waiting: boolean };

/**
 * The step that applies now, from `from` on: the first step whose `showIf` holds and whose action has not already
 * happened. That is how a do step moves on, how a branch is passed over and how a resumed tour catches up with a
 * player who carried on alone. Null when no step is left.
 */
export function tourPosition(tour: Tour, facts: Facts, from = 0): TourPosition | null {
  for (let index = Math.max(0, from); index < tour.steps.length; index += 1) {
    const step = tour.steps[index];
    if (!shown(step, facts) || done(step, facts)) continue;
    return { index, step, waiting: Boolean(step.waitFor && !holds(step.waitFor, facts)) };
  }
  return null;
}

/** Where "Next" leads from an explain step. */
export const afterNext = (tour: Tour, facts: Facts, index: number) => tourPosition(tour, facts, index + 1);

/** The index of a saved step id (where a tour resumes), or 0 for an id the tour no longer has. */
export const stepIndex = (tour: Tour, id: string | null | undefined) => Math.max(0, tour.steps.findIndex((step) => step.id === id));

/**
 * "Step 3 of 13": the step's place in the tour, out of the steps every player sees, plus one slot per branch of
 * alternative endings (the player sees one ending, and a second one that follows it keeps the same slot, so the count
 * never jumps), plus the other optional steps this player reached. `reached` lists the ids reached so far (this one
 * included). Every step every player sees counts before this one, reached or not, so a reloaded tour (which has reached
 * nothing yet) or one that caught up with the player still reads "Step 9 of 13", never "Step 1".
 */
export function tourProgress(tour: Tour, reached: readonly string[], index: number) {
  const seen = new Set(reached);
  const counted = (step: TourStep) => (step.branch ? false : !step.optional || seen.has(step.id));
  const slots = (steps: readonly TourStep[]) => steps.filter(counted).length + new Set(steps.flatMap((step) => (step.branch ? [step.branch] : []))).size;
  const current = tour.steps[index];
  const before = tour.steps.slice(0, index).filter((step) => !current?.branch || step.branch !== current.branch);
  const number = slots(before) + 1;
  return { number, total: Math.max(number, slots(tour.steps)) };
}

/** The targets a step lights now: those without a `when`, and those whose `when` holds. */
export const litTargets = (step: TourStep, facts: Facts) => step.targets.filter((target) => !target.when || holds(target.when, facts));

/** Every data-tour hook a tour lights, so a test can check the surface renders each one. */
export const tourHooks = (tour: Tour) => [...new Set(tour.steps.flatMap((step) => step.targets.map((target) => target.tour)))];
/** Every catalog card a tour names. */
export const tourCards = (tour: Tour) => [...new Set(tour.steps.flatMap((step) => step.targets.flatMap((target) => (target.card ? [target.card] : []))))];
