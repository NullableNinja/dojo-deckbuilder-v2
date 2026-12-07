// Department Case Files (#cases): four Boss Blitz ladders with chosen Bosses, a briefing, a twist and a
// suggested task force of three. Cases open in order; the finale is the cabinet from the Backstory. One case per page
// (app/page-tabs.tsx): the tabs say which cases are closed, open or sealed; swipe, the trackpad or the arrow keys
// move between them.
import { useState } from "react";
import cardsJson from "./data/cards.json";
import { artistUrl, fighterIllustrationUrl } from "./card-art";
import { CASE_FILES, caseOpen, readCaseProgress, type CaseFile, type CaseProgress } from "./case-files.ts";
import { queueLaunch } from "./launch-queue.ts";
import { matchTable } from "./match-edition";
import { newSeed } from "./engine-session.ts";
import { navigate } from "./routing";
import { PageTabs, type PageTab } from "./page-tabs";
import "./cases.css";
import { HeroIntro } from "./hero-intro";

type Card = { catalogId: string; name: string; cardType: string; subtype?: string; flavorText?: string | null };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const byId = new Map(CARDS.map((card) => [card.catalogId, card]));
const FIGHTERS = CARDS.filter((card) => card.cardType === "Character").sort((a, b) => a.name.localeCompare(b.name));
const STAGES = ["Rival", "Mini-Boss", "Final Boss"];
const shortName = (name = "") => name.split(/[,:]/)[0];

function openCase(file: CaseFile, team: string[]) {
  queueLaunch({ mode: "dojo-drama", fighterId: team[0], opponentId: team[0], team, seed: newSeed(), table: matchTable("case", { ...file.table }, "dojo-drama"), difficulty: "certified", event: { kind: "case", id: file.id }, bossProfiles: file.bosses });
  navigate({ page: "playtest" });
}

type CaseRecord = CaseProgress[string] | undefined;

/** Where a case stands, in a few words: the tab's hint and the line under the briefing's title. */
function caseStatus(open: boolean, record: CaseRecord) {
  if (!open) return "Sealed";
  if (record?.closed) return "Closed";
  return record ? `Open · best ${record.bestStage} of 3` : "Open";
}

function Briefing({ file, record }: { file: CaseFile; record: CaseRecord }) {
  const [team, setTeam] = useState<string[]>(file.team);
  return <section className={`case-briefing${record?.closed ? " is-closed" : ""}`} aria-labelledby="case-briefing-title">
    <span className="case-stamp" aria-hidden="true">{record?.closed ? "CLOSED" : `CASE ${file.number}`}</span>
    <span className="eyebrow">Case {file.number} · {caseStatus(true, record)}</span>
    <h2 id="case-briefing-title">{file.title}</h2>
    <p>{file.briefing}</p>
    <ol className="case-ladder">{file.bosses.map((id, index) => { const boss = byId.get(id); return <li key={id}><img src={boss ? fighterIllustrationUrl(boss) ?? artistUrl(boss) : undefined} alt="" /><small>{STAGES[index]}</small><b>{shortName(boss?.name)}</b></li>; })}</ol>
    <p className="case-twist"><b>Twist:</b> {file.twist}</p>
    <fieldset className="case-team"><legend>Your task force</legend>{team.map((id, index) => <label key={index}><span>Fighter {index + 1}</span><select value={id} onChange={(event) => setTeam(team.map((entry, at) => at === index ? event.target.value : entry))}>{FIGHTERS.map((fighter) => <option key={fighter.catalogId} value={fighter.catalogId} disabled={team.includes(fighter.catalogId) && fighter.catalogId !== id}>{fighter.name}</option>)}</select></label>)}</fieldset>
    <button type="button" className="bout-fight pf-pinned-cta" onClick={() => openCase(file, team)}>{record?.closed ? "Reopen the case" : "Open the case"} <span aria-hidden="true">→</span></button>
  </section>;
}

/** A case that is not open yet: its title and what opens it, without the briefing. */
function SealedCase({ file, finale }: { file: CaseFile; finale: boolean }) {
  return <section className="case-briefing is-sealed" aria-labelledby="case-briefing-title">
    <span className="case-stamp" aria-hidden="true">SEALED</span>
    <span className="eyebrow">Case {file.number} · Sealed</span>
    <h2 id="case-briefing-title">{file.title}</h2>
    <p>{finale ? "This file stays in the cabinet until every other case is closed." : "This file opens when the case before it is closed."}</p>
  </section>;
}

/** The case to open on: the first open case not yet closed, else the first. */
const startingCase = (progress: CaseProgress) => CASE_FILES[Math.max(0, CASE_FILES.findIndex((file, index) => caseOpen(index, progress) && !progress[file.id]?.closed))].id;

export default function CasesPage() {
  const [progress] = useState(readCaseProgress);
  const [chosen, setChosen] = useState(() => startingCase(progress));
  const closed = CASE_FILES.filter((file) => progress[file.id]?.closed).length;
  const tabs: PageTab<string>[] = CASE_FILES.map((file, index) => ({ id: file.id, label: `Case ${file.number}`, hint: caseStatus(caseOpen(index, progress), progress[file.id]) }));
  const at = Math.max(0, CASE_FILES.findIndex((file) => file.id === chosen));
  const file = CASE_FILES[at];
  return <main className="page-shell shell cases-page" aria-labelledby="cases-title">
    <header className="page-hero"><div><span className="eyebrow">Boss Fight series · three Bosses per case</span><h1 id="cases-title">Department Case Files</h1><HeroIntro>Four cases, every Boss on file. Pick a task force of three and take each ladder from Rival to Final Boss. Close the first three and the original case reopens.</HeroIntro></div><div className="page-hero-tally"><b>{closed}</b><span>of {CASE_FILES.length} closed</span></div></header>
    <PageTabs id="cases" label="Case files" className="case-file-tabs" tabs={tabs} value={file.id} onChange={setChosen}>
      {caseOpen(at, progress) ? <Briefing key={file.id} file={file} record={progress[file.id]} /> : <SealedCase file={file} finale={at === CASE_FILES.length - 1} />}
    </PageTabs>
  </main>;
}
