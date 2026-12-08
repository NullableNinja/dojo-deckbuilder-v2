// The Corporate Ladder's map: the building as a ladder of floors you climb (left; a strip on phones) and the floor
// you are on as a winding paper path of stops, with your board token (app/board-token.tsx) where you stand and the
// floor boss waiting at the end. Presentation only: it reads the run and the floor plan (app/field-test.ts).
import { useEffect, useRef, type ReactNode } from "react";
import { BoardToken, useTokenHop } from "./board-token";
import { facingProps } from "./card-art";
import { FLOORS, STOPS, opponentFor, type FieldRun, type StopKind } from "./field-test";
import "./ladder-map.css";

export const STOP_LABEL: Record<StopKind, string> = { bout: "Bout", elite: "Elite", boss: "Floor boss", boon: "Lucky find", supply: "Supply Closet", vending: "Vending", event: "Incident", infirmary: "Infirmary" };

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** One small line icon per kind of stop. */
const LADDER_ICONS: Record<StopKind, ReactNode> = {
  bout: <><path {...stroke} d="M5 19 15 9M15 9l2-5 3 3-5 2M7 14l3 3M4 20l2-2" /></>,
  elite: <><path {...stroke} d="M4 18h16M5 18 4 8l5 4 3-6 3 6 5-4-1 10" /><circle cx="12" cy="14" r="1.4" fill="currentColor" /></>,
  boss: <><path {...stroke} d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z" /></>,
  boon: <><path {...stroke} d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></>,
  supply: <><path {...stroke} d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" /></>,
  vending: <><rect {...stroke} x="5" y="3" width="14" height="18" rx="2" /><path {...stroke} d="M8 7h5M8 11h5M8 15h5M16 7v8" /></>,
  event: <><path {...stroke} d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.2-1.5 2.3M12 18h.01" /><circle {...stroke} cx="12" cy="12" r="9" /></>,
  infirmary: <><path {...stroke} d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" /></>,
};

/**
 * Every path icon, by kind: the Ladder's stops and Story Mode's spaces (app/story-board.tsx). One drawing per meaning,
 * so a bout, an elite, a find or a vending machine looks the same on both boards.
 */
export const PATH_ICONS: Record<string, ReactNode> = {
  ...LADDER_ICONS,
  encounter: LADDER_ICONS.bout,
  "act-elite": LADDER_ICONS.boss,
  mystery: LADDER_ICONS.event,
  chapter: <><path {...stroke} d="M5 21V4M5 4h11l-2 4 2 4H5" /></>,
  fork: <><path {...stroke} d="M12 21v-7M12 14 6 8M12 14l6-6M6 8V4M6 4 3.5 6.5M6 4l2.5 2.5M18 8V4M18 4l-2.5 2.5M18 4l2.5 2.5" /></>,
  special: <><path {...stroke} d="M6 3h9l3 3v15H6zM15 3v3h3M9 11h6M9 15h6" /></>,
  "key-object": <><circle {...stroke} cx="8" cy="12" r="4" /><path {...stroke} d="M12 12h9M18 12v3M21 12v2" /></>,
  "torn-page": <><path {...stroke} d="M6 3h12v9l-2 2 2 2-2 2 2 2v1H6zM9 8h6M9 12h4" /></>,
  witness: <><circle {...stroke} cx="12" cy="8" r="3.5" /><path {...stroke} d="M5 20c1-4 4-6 7-6s6 2 7 6" /></>,
  dinner: <><path {...stroke} d="M3 12h18M5 12c0 4 3 7 7 7s7-3 7-7M9 9c0-2 1-2 1-4M13 9c0-2 1-2 1-4" /></>,
  dummy: <><circle {...stroke} cx="12" cy="12" r="8" /><circle {...stroke} cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /></>,
  "lost-found": <><path {...stroke} d="M4 9h16v11H4zM4 9l2-5h12l2 5M10 13h4" /></>,
  auditor: <><path {...stroke} d="M8 4h8v3H8zM6 6H5v15h14V6h-1M8 12h8M8 16h5" /></>,
  tease: <><path {...stroke} d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14" /></>,
  bridge: <><path {...stroke} d="M3 17c3-6 15-6 18 0M3 17h18M8 13v4M16 13v4M12 12v5" /></>,
};
PATH_ICONS.opening = PATH_ICONS.tease;
PATH_ICONS.ending = PATH_ICONS.tease;
PATH_ICONS["post-credits"] = PATH_ICONS.special;

export const StopIcon = ({ kind }: { kind: string }) => <svg className="ladder-icon" viewBox="0 0 24 24" aria-hidden="true">{PATH_ICONS[kind] ?? PATH_ICONS.event}</svg>;

export function LadderMap({ run, portrait }: { run: FieldRun; portrait: (catalogId: string) => string | undefined }) {
  const here = run.status === "active" ? STOPS[run.stop] : null;
  const floorIndex = here?.floor ?? (run.status === "won" ? FLOORS.length - 1 : STOPS[Math.min(run.stop, STOPS.length - 1)]?.floor ?? 0);
  const path = STOPS.map((stop, index) => ({ ...stop, index })).filter((stop) => stop.floor === floorIndex);
  const done = (index: number) => index < run.stop || run.status === "won";
  // Keep the stop you are on in view along the path (phones scroll it sideways), without moving the page.
  const pathRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const path = pathRef.current;
    const current = path?.querySelector<HTMLElement>("[aria-current='step']");
    if (path && current) path.scrollLeft = current.offsetLeft - path.clientWidth / 2 + current.offsetWidth / 2;
  }, [run.stop]);
  useTokenHop(pathRef, `floor-${floorIndex}`, `${run.status}:${run.stop}`);
  return <section className="ladder-map" aria-label="The Corporate Ladder">
    <ol className="ladder-rungs" aria-label="Floors, from the ground up">
      {FLOORS.map((floor, index) => {
        const state = index < floorIndex || run.status === "won" ? "done" : index === floorIndex ? "here" : "ahead";
        return <li key={floor.id} className={`ladder-rung is-${state}`} aria-current={state === "here" ? "step" : undefined}>
          <span className="ladder-rung-number">{index + 1}</span><span className="ladder-rung-name">{floor.name.replace(/^The /, "")}</span>
          <span className="sr-only">{state === "done" ? ", cleared" : state === "here" ? ", you are on this floor" : ""}</span>
        </li>;
      })}
    </ol>
    <div className="ladder-floor">
      <header><span className="eyebrow">Floor {floorIndex + 1} of {FLOORS.length}</span><b>{FLOORS[floorIndex].name}</b></header>
      <ol ref={pathRef} className="ladder-path" tabIndex={0} aria-label={`${FLOORS[floorIndex].name}: stops`}>
        {path.map((stop, step) => {
          const state = done(stop.index) ? "done" : here && stop.index === run.stop ? "here" : "ahead";
          const boss = stop.kind === "boss" ? opponentFor({ ...run, stop: stop.index }) : null;
          return <li key={stop.index} className={`ladder-stop is-${state} is-${stop.kind}${step % 2 ? " is-low" : ""}`} aria-current={state === "here" ? "step" : undefined}>
            {state === "here" && <BoardToken className="ladder-token" />}
            <span className="ladder-node">
              {boss && state !== "done" ? <img className="ladder-boss" src={portrait(boss)} alt="" {...facingProps(portrait(boss))} /> : <StopIcon kind={stop.kind} />}
              {state === "done" && <span className="ladder-check" aria-hidden="true">✓</span>}
            </span>
            <span className="ladder-label">{STOP_LABEL[stop.kind]}</span>
            <span className="sr-only">{state === "done" ? ", cleared" : state === "here" ? ", you are here" : ""}</span>
          </li>;
        })}
      </ol>
    </div>
  </section>;
}
