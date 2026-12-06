// The Fundamentals (#fundamentals): four examiners in order, the Dummy prologue, then Alice, Bob and Formless. Each
// card is the examiner's dossier: who they are, what they teach, recommended Kata Problems (practice, never a gate),
// the techniques those exercises use (to read in the Card Library) and the exam itself. Logic: app/fundamentals.ts.
import { useMemo, useState } from "react";
import cardsJson from "./data/cards.json";
import { fighterIllustrationUrl } from "./card-art";
import { careerStore } from "./career";
import { readCollection } from "./collection";
import { matchTable } from "./match-edition";
import { newSeed } from "./engine-session";
import { certified, EXAMINERS, examOpen, examSetup, FUNDAMENTALS, passedCount, practiceFor, readFundamentals, techniquesFor, type Examiner } from "./fundamentals";
import { launchKata } from "./kata-launch";
import { readKataProgress } from "./kata-progress";
import { queueLaunch } from "./launch-queue";
import { navigate } from "./routing";
import "./fundamentals.css";
import { HeroIntro } from "./hero-intro";

type Card = { catalogId: string; name: string; cardType: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
// Exams are dealt with Locations off (a plain table for learning), in the printing the edition policy names.
const TABLE = () => matchTable("exam", { tempo: true, locations: false, balancedMarket: true, houseRules: [] as string[] });

function ExaminerCard({ examiner, index, fighterId, open, passed, attempts }: { examiner: Examiner; index: number; fighterId: string; open: boolean; passed: boolean; attempts: number }) {
  const portrait = fighterIllustrationUrl({ name: examiner.name, catalogId: "" });
  const solved = readKataProgress();
  const practice = practiceFor(examiner);
  const techniques = techniquesFor(examiner);
  const takeExam = () => {
    const setup = examSetup(examiner, fighterId, newSeed());
    queueLaunch({ ...setup, table: TABLE() });
    navigate({ page: "playtest" });
  };
  const titleId = `${examiner.id}-title`;
  return <article className={`exam-card paper-stack${passed ? " is-passed" : ""}${open ? "" : " is-locked"}`} aria-labelledby={titleId}>
    <div className="exam-portrait" aria-hidden="true">{portrait && <img src={portrait} alt="" loading="lazy" decoding="async" />}{passed && <span className="exam-stamp">Passed</span>}</div>
    <div className="exam-body">
      <span className="eyebrow">{String(index + 1).padStart(2, "0")} · {examiner.stage}</span>
      <h2 id={titleId}>{examiner.name}</h2>
      <p className="exam-bio">{examiner.bio}</p>
      <p className="exam-lesson"><b>Lesson:</b> {examiner.lesson}</p>
      <blockquote className="exam-intro">{examiner.intro}</blockquote>
      <div className="exam-practice">
        <h3>Recommended practice</h3>
        <ul>{practice.map((problem) => <li key={problem.id}><button type="button" onClick={() => launchKata(problem)}><span>{solved[problem.id]?.solvedAt ? "✓" : `#${problem.number}`}</span>{problem.title}</button></li>)}</ul>
      </div>
      {techniques.length > 0 && <div className="exam-techniques">
        <h3>Techniques to study</h3>
        <ul>{techniques.map((card) => <li key={card.catalogId}><button type="button" onClick={() => navigate({ page: "cards", cardId: card.catalogId })}>{card.name}</button></li>)}</ul>
      </div>}
      <p className="exam-facts">{examiner.hp} HP · {examiner.difficulty} difficulty · no special powers{attempts ? ` · ${attempts} attempt${attempts === 1 ? "" : "s"}` : ""}</p>
      <button type="button" className={`button ${passed ? "ghost" : "primary"}`} onClick={takeExam} disabled={!open || !fighterId}>
        {!open ? `Opens after ${EXAMINERS[index - 1].name}'s exam` : passed ? "Take it again" : "Take the exam"} {open && <span aria-hidden="true">→</span>}
      </button>
    </div>
  </article>;
}

export default function FundamentalsPage() {
  const progress = readFundamentals();
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = CARDS.filter((card) => card.cardType === "Character" && owns(card.catalogId));
  const [fighterId, setFighterId] = useState(() => roster[0]?.catalogId ?? "");
  const done = certified(progress);
  return <main className="page-shell shell fundamentals-page" aria-labelledby="fundamentals-title">
    <header className="page-hero">
      <div>
        <span className="eyebrow">Train · the four introductory encounters</span>
        <h1 id="fundamentals-title">{FUNDAMENTALS.title}</h1>
        <HeroIntro>New recruits start with a patient sack of flour and finish with an examiner who changes the question. Each exam teaches one part of the game; the Kata Problems beside it are good practice but never required. Exams pay Merit like any match, and passing all four earns the title Certified Recruit.</HeroIntro>
      </div>
      <div className="page-hero-tally"><b>{passedCount(progress)}</b><span>of {EXAMINERS.length} exams passed</span></div>
    </header>
    {done && <section className="exam-finale paper-stack" aria-label="Certification"><span className="eyebrow">Certified</span><p>{FUNDAMENTALS.finale.narration}</p><p><b>{FUNDAMENTALS.finale.certification}</b> {FUNDAMENTALS.finale.next}</p></section>}
    <label className="jobs-fighter exam-fighter"><span>Taking the exams as</span>
      <select value={fighterId} onChange={(event) => setFighterId(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select>
    </label>
    <ol className="exam-path">{EXAMINERS.map((examiner, index) => <li key={examiner.id}>
      <ExaminerCard examiner={examiner} index={index} fighterId={fighterId} open={examOpen(progress, index)} passed={Boolean(progress.passed[examiner.id])} attempts={progress.attempts[examiner.id] ?? 0} />
    </li>)}</ol>
  </main>;
}
