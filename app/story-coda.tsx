// The coda (docs/story-mode-build-plan.md §5.3; docs/story/story-mode.md §5.7): four images with one line each (the
// roofers, the tarp folded, Ida in the empty chair, mustard on the side), the coda's Thursday Dinner line, then the
// post-credits and the Board's full ruling as an unlockable document. The images are paper compositions drawn from the
// site's own primitives; a coda panel's `src` in the data (new art, an owner question) replaces its drawing. The
// narrator's line under each image shows once it is written (until then, the image's caption). Presentation only.
import { useEffect, useState, type ReactNode } from "react";
import { DetailModal } from "./detail-modal";
import { fighterShortName } from "./fighter-roster";
import { navigate } from "./routing";
import { useCommit } from "./story-commit";
import {
  FINALE_SCENES, codaDinner, codaPanels, fullRulingView, markCodaSeen, markSceneSeen, postCreditsBoxes, type Facts, type StorySave,
} from "./story-mode";
import { boxesToScript } from "./story-scenes";
import { Heading, Lines, type SceneRequest } from "./story-space";

/** The drawings, by the data's image name: ink lines on paper, in the theme's own colours. */
const DRAWINGS: Record<string, ReactNode> = {
  roofers: <>
    <path className="ink" d="M8 62 L60 22 L112 62" />
    <path className="paper" d="M18 62 V92 H102 V62" />
    <path className="ink thin" d="M30 52 L60 30 L90 52" />
    <circle className="ink fill-brass" cx="44" cy="30" r="4" /><path className="ink" d="M44 34 L40 44 M44 34 L50 42" />
    <circle className="ink fill-brass" cx="78" cy="32" r="4" /><path className="ink" d="M78 36 L74 46 M78 36 L84 44" />
    <path className="ink thin" d="M96 92 L108 46 M104 92 L116 46 M98 84 H106 M100 74 H109 M103 62 H112" />
  </>,
  tarp: <>
    <rect className="paper" x="30" y="40" width="60" height="40" rx="2" />
    <path className="ink thin" d="M30 54 H90 M30 66 H90 M60 40 V80" />
    <rect className="tape" x="50" y="34" width="22" height="10" transform="rotate(-6 61 39)" />
    <path className="ink thin" d="M20 88 H100" />
  </>,
  "empty-chair": <>
    <path className="ink" d="M38 30 V86 M38 58 H82 V86 M82 58 V30" />
    <path className="ink" d="M38 30 H82" />
    <rect className="paper" x="46" y="36" width="28" height="12" rx="1" />
    <path className="ink thin" d="M50 42 H70" />
    <path className="ink thin" d="M14 90 H106" />
  </>,
  mustard: <>
    <ellipse className="paper" cx="52" cy="66" rx="34" ry="12" />
    <path className="ink" d="M18 66 Q52 92 86 66" />
    <ellipse className="ink fill-brass" cx="96" cy="58" rx="10" ry="5" />
    <path className="ink" d="M86 58 Q96 72 106 58" />
    <path className="ink thin" d="M12 90 H108" />
  </>,
};

function CodaImage({ image, src }: { image: string; src?: string }) {
  if (src) return <img className="sm-coda-art" src={src} alt="" loading="lazy" decoding="async" />;
  return <svg className="sm-coda-art" viewBox="0 0 120 100" aria-hidden="true" focusable="false">{DRAWINGS[image] ?? <rect className="paper" x="20" y="20" width="80" height="60" />}</svg>;
}

/** The Board's full written ruling: exhibits, how exhibit 4 was admitted, the findings, the orders and the annex. */
function FullRuling({ save, facts, onClose }: { save: StorySave; facts: Facts; onClose: () => void }) {
  const ruling = fullRulingView(save.story, facts);
  if (!ruling) return null;
  return <DetailModal eyebrow="The Licensing Board · the full ruling" title={ruling.title} accent="gold" onClose={onClose}>
    <div className="sm-drawer sm-full-ruling">
      <section aria-labelledby="sm-full-exhibits"><h3 id="sm-full-exhibits">Exhibits entered</h3><ol>{ruling.exhibits.map((entry) => <li key={entry}>{entry}</li>)}</ol></section>
      <section aria-labelledby="sm-full-admission"><h3 id="sm-full-admission">How exhibit 4 was admitted</h3>{ruling.admission.map((entry) => <p key={entry}>{entry}</p>)}</section>
      <section aria-labelledby="sm-full-findings"><h3 id="sm-full-findings">Findings</h3><ol className="sm-full-findings">{ruling.findings.map((entry) => <li key={entry}>{entry}</li>)}</ol></section>
      <section aria-labelledby="sm-full-orders"><h3 id="sm-full-orders">Ordered</h3><p>{ruling.orders}</p></section>
      <section aria-labelledby="sm-full-annex"><h3 id="sm-full-annex">Annex: precedents from the side testimonies</h3>
        {ruling.annex.length ? <ul>{ruling.annex.map((entry) => <li key={`${entry.ruling}-${entry.campaign}`}><b>{fighterShortName(entry.campaign)}.</b> {entry.precedent}</li>)}</ul>
          : <p className="sm-drawer-empty">No side testimonies on the record yet. Each one you finish adds its precedent here.</p>}
      </section>
    </div>
  </DetailModal>;
}

/** `focus`: take focus on arrival (when the player opens it; not when it is already on the page they return to). */
export function StoryCoda({ save, facts, play, focus }: { save: StorySave; facts: Facts; play: (scene: SceneRequest) => void; focus: boolean }) {
  const commit = useCommit();
  const [reading, setReading] = useState(false);
  const seen = save.story.finale.codaSeen;
  useEffect(() => { if (!seen) commit((base) => ({ ...base, story: markCodaSeen(base.story) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dinner = codaDinner();
  const credits = () => play({
    label: "After the credits", scripts: [boxesToScript(postCreditsBoxes(), { sceneId: FINALE_SCENES.postCredits, title: "After the credits", kicker: "Post-credits" })],
    onDone: () => commit((base) => ({ ...base, story: markSceneSeen(base.story, FINALE_SCENES.postCredits) })),
  });
  return <section className="sm-stage paper-stack sm-coda" aria-labelledby="sm-coda-title">
    <Heading id="sm-coda-title" kicker="Coda" focus={focus}>Thursday Dinner</Heading>
    <ol className="sm-coda-strip">{codaPanels().map((panel, index) => <li key={panel.image} className="sm-coda-panel" style={{ ["--sm-coda-i" as string]: index }}>
      <figure>
        <CodaImage image={panel.image} src={panel.src} />
        <figcaption>{panel.line ? <><span className="sm-coda-line">{panel.line}</span><small>{panel.caption}</small></> : <span>{panel.caption}</span>}</figcaption>
      </figure>
    </li>)}</ol>
    {dinner.length > 0 && <Lines boxes={dinner} />}
    <div className="field-actions">
      <button type="button" className="button primary" onClick={credits}>Read the post-credits <span aria-hidden="true">→</span></button>
      <button type="button" className="button ghost" aria-haspopup="dialog" onClick={() => setReading(true)}>The Board's full ruling</button>
      <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", story: { view: "night-book" } })}>Open the Night Book</button>
    </div>
    {reading && <FullRuling save={save} facts={facts} onClose={() => setReading(false)} />}
  </section>;
}
