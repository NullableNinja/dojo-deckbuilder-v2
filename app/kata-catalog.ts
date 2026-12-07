// Kata Problems as data: one set per printing, each in Forms (chapters of six), and the lookups pages need. No engine
// here, so the pages that list or link problems (the Kata page, The Fundamentals) can read sets without the solver.
// Setup, the solver and line replay live in app/kata-problems.ts.
// A position names catalog IDs, and those mean that printing's cards, so a problem always plays in its own printing.
import firstPrintingFile from "../content/kata-problems.json" with { type: "json" };
import secondPrintingFile from "../content/kata-problems-second-printing.json" with { type: "json" };
import type { SessionSetup } from "./engine-session.ts";
import { editionFor } from "./edition-policy.ts";
import type { Edition } from "./editions.ts";

export type KataProblem = {
  id: string; number: number; title: string; difficulty: 1 | 2 | 3; brief: string; hint: string; lesson: string;
  fighters: [string, string]; seed: number;
  position: NonNullable<SessionSetup["position"]>;
  /** The printing whose cards the position names, and so the printing it is dealt in. */
  edition: Edition;
  /** The intended winning line, as the solver labels its moves. Checked by a test, so a card change cannot quietly change the puzzle. */
  solution?: string[];
  /** Other lines that also win, only where they mirror the solution (the same idea, a different card chosen). Checked by a test, like the solution. */
  alsoWins?: string[][];
  /** Lines that look right and must lose (each played from the start, then the Yell ends). */
  nearMisses?: string[][];
};

export type KataForm = { number: number; title: string; blurb: string; problems: KataProblem[] };
/** A printing's problems, in Forms; a Form after the first opens after `opensAfter` solves in the one before. */
export type KataSet = { edition: Edition; problems: KataProblem[]; forms: KataForm[]; opensAfter: number };

type FormHeading = Omit<KataForm, "problems">;
type KataSetFile = { problems: unknown[]; forms?: FormHeading[]; formSize?: number; opensAfter?: number };

const DEFAULT_FORM_SIZE = 6;
const DEFAULT_OPENS_AFTER = 4;

/** A set's problems, each stamped with the set's printing, dealt into Forms by number. */
function setOf(file: KataSetFile, edition: Edition): KataSet {
  const problems = (file.problems as Omit<KataProblem, "edition">[]).map((problem) => ({ ...problem, edition }));
  const formSize = file.formSize ?? DEFAULT_FORM_SIZE;
  const forms = (file.forms ?? [])
    .map((form) => ({ ...form, problems: problems.filter((problem) => Math.ceil(problem.number / formSize) === form.number) }))
    .filter((form) => form.problems.length > 0);
  return { edition, problems, forms, opensAfter: file.opensAfter ?? DEFAULT_OPENS_AFTER };
}

/** The first set carries no printing label: the policy's Kata rule deals it (always the First Printing, never locked). */
const FIRST_SET = setOf(firstPrintingFile, editionFor("kata"));
/** The Second Printing set names its printing: positions built from Second Printing catalog IDs (docs/second-printing-backlog.md, item 1). */
const SECOND_FILE = secondPrintingFile as KataSetFile & { edition: Edition };
const SECOND_SET = setOf(SECOND_FILE, SECOND_FILE.edition);

/** Every set, First Printing first. Both are always open: a set is never locked behind the other or behind the policy switch. */
export const KATA_SETS: KataSet[] = [FIRST_SET, SECOND_SET];
/** The First Printing problems (older callers read these). */
export const KATA_PROBLEMS = FIRST_SET.problems;
/** Every set's problems in one list, First Printing first (the Bulletin's featured problem draws from it). */
export const KATA_POOL: KataProblem[] = KATA_SETS.flatMap((set) => set.problems);

/** The set of a printing. Every printing has one. */
export const kataSet = (edition: Edition): KataSet => KATA_SETS.find((set) => set.edition === edition) ?? FIRST_SET;

/** A problem by id, in any set, or null for an id no set files (a problem since retired). */
export const kataProblemById = (id: string): KataProblem | null => KATA_POOL.find((problem) => problem.id === id) ?? null;

export const formNumeral = (number: number) => ["I", "II", "III", "IV", "V", "VI"][number - 1] ?? String(number);

/** A Form is open when it is the first of its set, or when enough problems of the Form before it are solved. */
export function formOpen(set: KataSet, form: KataForm, solved: (id: string) => boolean) {
  const previous = set.forms.find((entry) => entry.number === form.number - 1);
  return !previous || previous.problems.filter((problem) => solved(problem.id)).length >= Math.min(set.opensAfter, previous.problems.length);
}

/** The next unsolved problem after this one in its own set, in a Form that is open, if any. */
export function nextOpenProblem(problem: KataProblem, solved: (id: string) => boolean): KataProblem | null {
  const set = kataSet(problem.edition);
  const openNow = (entry: KataProblem) => set.forms.some((form) => form.problems.includes(entry) && formOpen(set, form, solved));
  return set.problems.find((entry) => entry.number > problem.number && !solved(entry.id) && openNow(entry)) ?? null;
}
