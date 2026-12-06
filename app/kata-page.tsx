// Kata Problems (#kata): three Forms of puzzles on the real engine, each a position with one goal, a difficulty
// and a stamp once solved on this device (CLEAN for a first-try solve without the hint). Later Forms open as you
// solve, and the reward ladder pays card backs, a mat frame and titles from the Wardrobe.
import { useState } from "react";
import { KATA_FORMS, KATA_PROBLEMS, FORM_OPENS_AFTER, formOpen } from "./kata-problems.ts";
import { readKataProgress, tallyKata } from "./kata-progress.ts";
import { KATA_REWARDS, isUnlocked, requirementLabel } from "./cosmetics";
import { CosmeticSwatch, SLOT_NAME } from "./wardrobe";
import { launchKata } from "./kata-launch.ts";
import { navigate } from "./routing";
import "./kata.css";
import { HeroIntro } from "./hero-intro";

const stars = (count: number) => "★".repeat(count) + "☆".repeat(3 - count);

export default function KataPage() {
  const [progress] = useState(readKataProgress);
  const tally = tallyKata(progress);
  const solved = (id: string) => Boolean(progress[id]?.solvedAt);
  const next = KATA_REWARDS.find(({ item }) => !isUnlocked(item, 0, tally));
  return <main className="page-shell shell kata-page" aria-labelledby="kata-title">
    <header className="page-hero"><div><span className="eyebrow">Department of Competitive Safety · practice forms</span><h1 id="kata-title">Kata Problems</h1><HeroIntro>Short puzzles on the real engine. Each one drops you into the middle of a fight at the start of your Yell with one goal: the knockout, this turn. The defender's HP is exactly the most damage the position can deal, so only the best order wins. Solve on your first try without the hint for a clean stamp.</HeroIntro></div><div className="page-hero-tally"><b>{tally.solved}</b><span>of {KATA_PROBLEMS.length} solved · {tally.clean} clean</span></div></header>

    <section className="kata-ladder" aria-labelledby="kata-ladder-title">
      <header><span className="eyebrow">Unlockables</span><h2 id="kata-ladder-title">The reward ladder</h2><p>{next ? <>Next: <b>{next.item.name}</b> ({SLOT_NAME[next.slot].toLowerCase()}), {requirementLabel(next.item).replace(/^S/, "s")}.</> : "Every Kata reward is yours."} Wear what you earn from the Wardrobe.</p></header>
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
    </section>

    {KATA_FORMS.map((form) => {
      const open = formOpen(form, solved);
      const done = form.problems.filter((problem) => solved(problem.id)).length;
      const previous = KATA_FORMS.find((entry) => entry.number === form.number - 1);
      return <section key={form.number} className={`kata-form${open ? "" : " is-locked"}`} aria-labelledby={`kata-form-${form.number}`}>
        <header><span className="kata-form-number">Form {["I", "II", "III", "IV"][form.number - 1] ?? form.number}</span><div><h2 id={`kata-form-${form.number}`}>{form.title}</h2><p>{open ? form.blurb : `Opens after ${FORM_OPENS_AFTER} solves in Form ${["I", "II", "III"][form.number - 2]}: ${previous?.title}.`}</p></div><span className="kata-form-count">{done}/{form.problems.length}</span></header>
        <ol className="kata-list">{form.problems.map((problem) => {
          const entry = progress[problem.id];
          return <li key={problem.id}><button type="button" disabled={!open} onClick={() => launchKata(problem)} className={entry?.solvedAt ? "is-solved" : ""}>
            <span className="kata-list-number">No. {problem.number}</span>
            <b>{problem.title}</b>
            <span className="kata-list-brief">{open ? problem.brief : "Sealed until this Form opens."}</span>
            <span className="kata-list-meta"><span aria-label={`Difficulty ${problem.difficulty} of 3`}>{stars(problem.difficulty)}</span>{entry?.attempts ? ` · ${entry.attempts} ${entry.attempts === 1 ? "attempt" : "attempts"}` : ""}</span>
            {entry?.solvedAt && <span className={`kata-list-stamp${entry.clean ?? entry.attempts === 1 ? " is-clean" : ""}`} aria-label={entry.clean ?? entry.attempts === 1 ? "Solved clean" : "Solved"}>{entry.clean ?? entry.attempts === 1 ? "CLEAN" : "SOLVED"}</span>}
          </button></li>;
        })}</ol>
      </section>;
    })}
  </main>;
}
