// Story Mode's drawers (docs/story-mode-build-plan.md §4.3), each in the shared paper modal (focus trap, Escape,
// focus restored): the Corkboard (what the Recruit has learned, grouped by kind, exhibits marked), the Record (the
// Recruit's registration card, struck lines shown struck and said in words) and the run's deck. Presentation only.
import cardsJson from "./data/cards.json";
import { DetailModal } from "./detail-modal";
import { cardName, STARTER_DECK } from "./run-kit";
import { corkboardView, recordView, type Facts, type StoryProgress, type StoryRun } from "./story-mode";
import { CORK_KIND_ORDER, CORK_KIND_TITLE, campaignById } from "./story-mode-data";

type Card = { catalogId: string; name: string; cardType: string };
const CHARACTERS = new Map((cardsJson as unknown as { cards: Card[] }).cards.filter((card) => card.cardType === "Character").map((card) => [card.catalogId, card.name]));
const nameOf = (id: string) => (CHARACTERS.get(id) ?? id).split(",")[0];

/** Case files by id, as the Corkboard names them ("case-orange-dish" -> "Orange dish"). */
const caseTitle = (id: string) => id.replace(/^case-/, "").replace(/-/g, " ").replace(/^./, (letter) => letter.toLocaleUpperCase());

export function CorkboardDrawer({ story, facts, onClose }: { story: StoryProgress; facts: Facts; onClose: () => void }) {
  const view = corkboardView(story, facts);
  const groups = CORK_KIND_ORDER.map((kind) => ({ kind, items: view.items.filter((item) => item.kind === kind) })).filter((group) => group.items.length);
  const empty = !view.items.length && !view.clues.length && !view.rulings.length;
  return <DetailModal eyebrow="Story Mode" title="The Corkboard" accent="gold" onClose={onClose}>
    <div className="sm-drawer sm-cork">
      {empty && <p className="sm-drawer-empty">Nothing pinned yet. Torn Pages, key objects and the clues of chapters you win go up here.</p>}
      {groups.map((group) => <section key={group.kind} aria-labelledby={`sm-cork-${group.kind}`}>
        <h3 id={`sm-cork-${group.kind}`}>{CORK_KIND_TITLE[group.kind]}</h3>
        <ul className="sm-cork-grid">{group.items.map((item) => <li key={item.id} className={`sm-cork-item is-${item.kind}`}>
          <i className="sm-cork-pin" aria-hidden="true" />
          {item.exhibit ? <span className="sm-cork-exhibit">Exhibit {item.exhibit}</span> : null}
          <b>{item.title}</b>
          {item.text.filter((box) => !box.draft).map((box, index) => <p key={index}>{box.text}</p>)}
        </li>)}</ul>
      </section>)}
      {view.clues.length > 0 && <section aria-labelledby="sm-cork-clues">
        <h3 id="sm-cork-clues">Clues from the chapters</h3>
        <ul className="sm-cork-list">{view.clues.map((clue) => <li key={`${clue.caseFileId}-${clue.nodeId}`}><b>{caseTitle(clue.caseFileId)}</b> · from {nameOf(clue.fighterId)}'s testimony</li>)}</ul>
      </section>}
      {view.rulings.length > 0 && <section aria-labelledby="sm-cork-rulings">
        <h3 id="sm-cork-rulings">Interim Rulings</h3>
        <ol className="sm-cork-list">{view.rulings.map((ruling) => <li key={ruling.n}><b>Interim Ruling {ruling.n}: {ruling.title}.</b> {ruling.findings.join(" ")}</li>)}</ol>
      </section>}
    </div>
  </DetailModal>;
}

export function RecordDrawer({ story, onClose }: { story: StoryProgress; onClose: () => void }) {
  const lines = recordView(story);
  return <DetailModal eyebrow="Department of Competitive Safety" title="The Recruit's record" accent="red" onClose={onClose}>
    <div className="sm-drawer sm-record">
      <p className="sm-record-head"><span>Registration card</span><span>White belt · certified</span></p>
      {lines.length ? <ol className="sm-record-lines">{lines.map((line) => <li key={line.line} className={line.struck ? "is-struck" : ""}>
        <span className="sm-record-no">{line.line}</span>
        {line.struck ? <><del>{line.text}</del><small>Struck by Interim Ruling {line.struckBy}</small></> : <span>{line.text}</span>}
      </li>)}</ol> : <p className="sm-drawer-empty">Nothing on your record yet. The Department adds a line when it decides something about you.</p>}
    </div>
  </DetailModal>;
}

/** The run's deck: the starter deck less what was shredded, plus picks, this page's loaners and the Locker. */
export function DeckDrawer({ run, onClose }: { run: StoryRun; onClose: () => void }) {
  const deck = [...STARTER_DECK];
  for (const id of run.removed) { const at = deck.indexOf(id); if (at >= 0) deck.splice(at, 1); }
  deck.push(...run.added);
  const counts = new Map<string, number>();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  const rows = [...counts.entries()].map(([id, count]) => ({ id, count, name: cardName(id) })).sort((a, b) => a.name.localeCompare(b.name));
  return <DetailModal eyebrow={`${campaignById(run.page)?.title ?? "Story Mode"} · this run`} title={`Your deck · ${deck.length} cards`} accent="gold" onClose={onClose}>
    <div className="sm-drawer sm-deck">
      <ul className="sm-deck-list">{rows.map((row) => <li key={row.id}><span>{row.name}</span><b>×{row.count}</b></li>)}</ul>
      {run.loaners.length > 0 && <p><b>Loaners for this page:</b> {run.loaners.map(cardName).join(", ")}</p>}
      {run.equipment.length > 0 && <p><b>Locker (equipped at the start of every bout):</b> {run.equipment.map(cardName).join(", ")}</p>}
      {run.removed.length > 0 && <p><b>Shredded:</b> {run.removed.map(cardName).join(", ")}</p>}
    </div>
  </DetailModal>;
}
