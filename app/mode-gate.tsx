// Mode unlocks on screen (app/mode-unlocks.ts has the rules): the friendly page a locked mode shows instead of a dead
// end, the small "Level N" seal used by navigation, Home and Play, and the route wrapper that notes each mode the
// player opens so it stays open for them. Presentation only.
import { useEffect, useMemo, type ReactNode } from "react";
import { careerStore, collectionActive, economy, type CareerSnapshot } from "./career";
import { rewardLabel } from "./career-labels";
import { useCareer } from "./use-career";
import { LevelMeter } from "./level-meter";
import { modeAccess, modeById, modeOfPlayCard, modeOfRoute, type ModeAccess, type ModeInfo } from "./mode-unlocks";
import { navigate, type SiteRoute } from "./routing";
import "./mode-gate.css";

/** Access to every mode for a career snapshot; with no career in use, every mode is open. */
export function modeAccessFor(snapshot: CareerSnapshot) {
  const state = snapshot.state;
  const everything = economy.unlockEverything || !collectionActive(snapshot);
  const facts = { level: economy.levelOf(state), used: new Set(state?.modesUsed ?? []), everything, unlockLevel: economy.modeUnlockLevel };
  const of = (mode: ModeInfo | null): ModeAccess | null => (mode ? modeAccess(mode, facts) : null);
  return {
    forMode: (id: string) => of(modeById(id)),
    forRoute: (route: SiteRoute) => of(modeOfRoute(route)),
    /** A navigation item's page (its whole mode: "cards" is the Library browser). */
    forPage: (page: string) => of(modeOfRoute({ page } as SiteRoute)),
    forPlayCard: (id: string) => of(modeOfPlayCard(id)),
  };
}

/** Access to every mode for the career on this device, kept current as the career changes. */
export function useModeAccess() {
  const career = useCareer();
  return useMemo(() => modeAccessFor(career), [career]);
}

/** Whether this player can open a mode now (true for a mode the track does not gate), so links can skip a sealed page. */
export function modeIsOpen(id: string, snapshot: CareerSnapshot = careerStore.get()) {
  return modeAccessFor(snapshot).forMode(id)?.open ?? true;
}

/** The Clearance Level at which this player can open Booster packs (the Collection's Pack Counter), or null when they can now. */
export function packsLockedAt(snapshot: CareerSnapshot = careerStore.get()) {
  const counter = modeAccessFor(snapshot).forMode("collection");
  return counter && !counter.open ? counter.level : null;
}

/** The seal a locked mode wears in menus and cards. Its words are for screen readers too. */
export function LockSeal({ access, compact = false }: { access: ModeAccess | null; compact?: boolean }) {
  if (!access || access.open) return null;
  return <span className={`mode-seal${compact ? " is-compact" : ""}`}><span aria-hidden="true">Lv {access.level}</span><span className="sr-only">, locked: unlocks at Clearance Level {access.level}</span></span>;
}

/** Wraps a page: a locked mode shows its gate; an open one is noted as played, so it stays open for good. */
export function ModeGate({ route, children }: { route: SiteRoute; children: ReactNode }) {
  const access = useModeAccess().forRoute(route);
  const playable = access?.open && access.reason !== "everything" && access.reason !== "played";
  useEffect(() => { if (playable && access) careerStore.noteModesUsed([access.mode.id]); }, [playable, access?.mode.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (access && !access.open) return <LockedMode access={access} />;
  return <>{children}</>;
}

/** The gate page: what the mode is, the level that opens it, how far away that is, and two ways to keep playing. */
export function LockedMode({ access }: { access: ModeAccess }) {
  const career = useCareer();
  const state = career.state;
  const level = economy.levelOf(state);
  const target = economy.levels.find((entry) => entry.level === access.level);
  const opensWith = (target?.rewards ?? []).filter((reward) => reward.kind !== "unlock-mode" || reward.mode !== access.mode.id).slice(0, 3);
  const left = target && state ? Math.max(0, target.meritTotal - state.merit) : null;
  return <main className="page-shell shell mode-gate" aria-labelledby="mode-gate-title">
    <section className="mode-gate-card">
      <span className="mode-gate-stamp" aria-hidden="true">Sealed</span>
      <span className="eyebrow">Unlocks at Clearance Level {access.level}</span>
      <h1 id="mode-gate-title">{access.mode.name}</h1>
      <p className="mode-gate-pitch">{access.mode.pitch}</p>
      <p className="mode-gate-where">You are Clearance Level {level}.{left !== null && left > 0 ? ` About ${left.toLocaleString()} Merit to go: every match you finish counts.` : ""}</p>
      {state && <LevelMeter state={state} />}
      {opensWith.length > 0 && <div className="mode-gate-also"><b>Level {access.level} also brings</b><ul>{opensWith.map((reward, index) => <li key={index}>{rewardLabel(reward)}</li>)}</ul></div>}
      <div className="mode-gate-actions">
        <button type="button" className="button primary" onClick={() => navigate({ page: "playtest" })}>Play Quick Duel <span aria-hidden="true">→</span></button>
        <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", story: {} })}>Story Mode</button>
        <button type="button" className="button ghost" onClick={() => navigate({ page: "fieldtest" })}>The Corporate Ladder</button>
      </div>
    </section>
  </main>;
}
