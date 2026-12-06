// Kata Problems (#kata, #kata/<printing>): one set of puzzles per printing, as two tabs that are always open. Each set
// is Forms of puzzles on the real engine, each a position with one goal, a difficulty and a stamp once solved on this
// device (CLEAN for a first-try solve without the hint). Later Forms of a set open as you solve that set. The reward
// ladder counts solves from both sets, and pays card backs, a mat frame and titles from the Wardrobe.
import { useState } from "react";
import { formNumeral, formOpen, KATA_SETS, kataSet, type KataForm, type KataSet } from "./kata-catalog.ts";
import { readKataProgress, tallyFor, tallyKata, type KataProgress } from "./kata-progress.ts";
import { KATA_REWARDS, isUnlocked, requirementLabel } from "./cosmetics";
import { CosmeticSwatch, SLOT_NAME } from "./wardrobe";
import { launchKata } from "./kata-launch.ts";
import { navigate, replaceRoute } from "./routing";
import { defaultMatchEdition } from "./edition-policy.ts";
import { EDITIONS, type Edition } from "./editions.ts";
import { PageTabs, type PageTab } from "./page-tabs";
import "./kata.css";
import { HeroIntro } from "./hero-intro";

const stars = (count: number) => "★".repeat(count) + "☆".repeat(3 - count);

/** What each printing's set is, in a line at the top of its tab. */
const SET_BLURB: Record<Edition, string> = {
  "first-printing": "The original puzzles, on the original cards. Always dealt in the First Printing.",
  "second-printing": "New puzzles on the redesigned cards: statuses, Gear riders and Katas with conditions. Always dealt in the Second Printing, whichever printing your matches use.",
};

const solvedIn = (progress: KataProgress) => (id: string) => Boolean(progress[id]?.solvedAt);
const setTally = (set: KataSet, progress: KataProgress) => tallyFor(progress, set.problems.map((problem) => problem.id));

function RewardLadder({ progress }: { progress: KataProgress }) {
  const tally = tallyKata(progress);
  const next = KATA_REWARDS.find(({ item }) => !isUnlocked(item, 0, tally));
  return <section className="kata-ladder" aria-labelledby="kata-ladder-title">
    <header><span className="eyebrow">Unlockables · both printings count</span><h2 id="kata-ladder-title">The reward ladder</h2><p>{next ? <>Next: <b>{next.item.name}</b> ({SLOT_NAME[next.slot].toLowerCase()}), {requirementLabel(next.item).replace(/^S/, "s")}.</> : "Every Kata reward is yours."} Solves in either printing's set count. Wear what you earn from the Wardrobe.</p></header>
    <ol>{KATA_REWARDS.map(({ slot, item }) => {
      const earned = isUnlocked(item, 0, tally);
      const need = item.kata ?? item.clean ?? 0;
      const have = item.kata !== undefined ? tally.solved : tally.clean;
      return <li key={item.id} className={earned ? "is-earned" : ""}>
        <CosmeticSwatch slot={slot} item={item} />
        <span className="kata-ladder-copy"><small>{SLOT_NAME[slot]}</small><b>{item.name}</b><span>{earned ? "Earned" : `${requirementLabel(item)} · ${Math.min(have, need)}/${need}`}</span></span>
        <i role="meter" aria-label={`${item.name} progress`} aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.min(have, need)}><em style={{ width: `${Math.min(1, have / need) * 100}%` }} /></i>
      </li>;
    })}</ol>
    <button type="button" className="button ghost kata-ladder-go" onClick={() => navigate({ page: "collection" })}>Open the Wardrobe <span aria-hidden="true">→</span></button>
  </section>;
}

function FormSection({ set, form, progress }: { set: KataSet; form: KataForm; progress: KataProgress }) {
  const solved = solvedIn(progress);
  const open = formOpen(set, form, solved);
  const done = form.problems.filter((problem) => solved(problem.id)).length;
  const previous = set.forms.find((entry) => entry.number === form.number - 1);
  const titleId = `kata-${set.edition}-form-${form.number}`;
  return <section className={`kata-form${open ? "" : " is-locked"}`} aria-labelledby={titleId}>
    <header><span className="kata-form-number">Form {formNumeral(form.number)}</span><div><h2 id={titleId}>{form.title}</h2><p>{open ? form.blurb : `Opens after ${set.opensAfter} solves in Form ${formNumeral(form.number - 1)}: ${previous?.title}.`}</p></div><span className="kata-form-count">{done}/{form.problems.length}</span></header>
    <ol className="kata-list">{form.problems.map((problem) => {
      const entry = progress[problem.id];
      const clean = entry?.clean ?? entry?.attempts === 1;
      return <li key={problem.id}><button type="button" disabled={!open} onClick={() => launchKata(problem)} className={entry?.solvedAt ? "is-solved" : ""}>
        <span className="kata-list-number">No. {problem.number}</span>
        <b>{problem.title}</b>
        <span className="kata-list-brief">{open ? problem.brief : "Sealed until this Form opens."}</span>
        <span className="kata-list-meta"><span aria-label={`Difficulty ${problem.difficulty} of 3`}>{stars(problem.difficulty)}</span>{entry?.attempts ? ` · ${entry.attempts} ${entry.attempts === 1 ? "attempt" : "attempts"}` : ""}</span>
        {entry?.solvedAt && <span className={`kata-list-stamp${clean ? " is-clean" : ""}`} aria-label={clean ? "Solved clean" : "Solved"}>{clean ? "CLEAN" : "SOLVED"}</span>}
      </button></li>;
    })}</ol>
  </section>;
}

function SetPanel({ set, progress }: { set: KataSet; progress: KataProgress }) {
  const tally = setTally(set, progress);
  return <div className="kata-set">
    <p className="kata-set-intro"><span className="kata-set-printing">{EDITIONS[set.edition].name}</span><span>{SET_BLURB[set.edition]}</span><b>{tally.solved} of {set.problems.length} solved · {tally.clean} clean</b></p>
    {set.forms.map((form) => <FormSection key={form.number} set={set} form={form} progress={progress} />)}
  </div>;
}

/** `edition` is the set the address names; without one the page opens on the printing new matches deal. */
export default function KataPage({ edition }: { edition?: Edition }) {
  const [progress] = useState(readKataProgress);
  const shown = kataSet(edition ?? defaultMatchEdition());
  const total = KATA_SETS.reduce((count, set) => count + set.problems.length, 0);
  const tally = tallyKata(progress);
  const tabs: PageTab<Edition>[] = KATA_SETS.map((set) => ({ id: set.edition, label: EDITIONS[set.edition].name, hint: `${setTally(set, progress).solved} of ${set.problems.length} solved` }));
  return <main className="page-shell shell kata-page" aria-labelledby="kata-title">
    <header className="page-hero"><div><span className="eyebrow">Department of Competitive Safety · practice forms</span><h1 id="kata-title">Kata Problems</h1><HeroIntro>Short puzzles on the real engine, in two sets: one for each printing. Each one drops you into the middle of a fight at the start of your Yell with one goal: the knockout, this turn. The defender's HP is exactly the most damage the position can deal, so only the best order wins. Solve on your first try without the hint for a clean stamp.</HeroIntro></div><div className="page-hero-tally"><b>{tally.solved}</b><span>of {total} solved · {tally.clean} clean</span></div></header>

    <RewardLadder progress={progress} />

    <PageTabs id="kata-sets" label="Kata Problem sets by printing" tabs={tabs} value={shown.edition} onChange={(next) => replaceRoute({ page: "kata", edition: next })}>
      <SetPanel set={shown} progress={progress} />
    </PageTabs>
  </main>;
}
