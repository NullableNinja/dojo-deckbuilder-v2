// Copied from app/quick-duel-table.tsx, b06fb4f9642b3f551b3084c4b4104911b3d67aed, lines 566–596.
// TypeScript type annotations removed; rule-free presentation only.
const LAND_WORD = { burn: "FWOOSH!", poison: "SPLORT!", freeze: "SEALED!", stapled: "KA-CHUNK!", redtape: "ZZZIP!", denied: "DENIED!", papercut: "SHHK!", wetfloor: "SPLOOSH!", barrier: "SNAP!", shock: "ZZZT!", haste: "RUSH!", brittle: "CRUMPLE!" };
const HEAVY = new Set(["stapled", "denied", "shock", "brittle"]);
export function arenaCueFor(event) {
  const effect = String(event.effect ?? ""); const amount = Number(event.amount ?? 0);
  switch (event.kind) {
    case "applied": case "stacked": return { cue: LAND_WORD[effect] ?? `${String(event.effectName ?? effect).toUpperCase()}!`, accent: effect, shake: HEAVY.has(effect), rank: 8 };
    case "tear": return { cue: "RIIIP!", accent: "freeze", shake: true, rank: 9 };
    case "tick": return { cue: effect === "burn" ? `SIZZLE −${amount}` : `DRIP −${amount}`, accent: effect, shake: false, rank: 7 };
    case "jolt": return { cue: `ZZZT! −${amount}`, accent: "shock", shake: true, rank: 8 };
    case "denied": return { cue: "VOID!", accent: "denied", shake: true, rank: 8 };
    case "cut": return { cue: `SHHK! −${amount}`, accent: "papercut", shake: false, rank: 6 };
    case "crease": return { cue: `CRINKLE +${amount}`, accent: "brittle", shake: false, rank: 5 };
    case "absorbed": return { cue: `FILED! −${amount}`, accent: "barrier", shake: false, rank: 6 };
    case "reimburse": return { cue: `KA-CHING! +${amount}`, accent: "reimburse", shake: false, rank: 6 };
    case "zone-locked": return { cue: "PINNED!", accent: "stapled", shake: false, rank: 4 };
    case "rush-draw": return { cue: "+1 CARD", accent: "haste", shake: false, rank: 3 };
    case "resisted": return { cue: "RESISTED", accent: "stapled", shake: false, rank: 3 };
    default: return null;
  }
}
export function arenaVfx(events, side) {
  const cues = events.filter((event) => event.type === "arena-effect").map((event) => ({ event, cue: arenaCueFor(event) })).filter((entry) => Boolean(entry.cue));
  if (!cues.length) return null;
  const top = cues.reduce((best, entry) => (entry.cue.rank > best.cue.rank ? entry : best), cues[0]);
  const who = side(top.event.player);
  const announcement = `${who === "human" ? "You" : "The opponent"}: ${top.cue.cue.toLowerCase()}`;
  return {
    cue: top.cue.cue, cueScale: top.cue.rank >= 8 ? 1.35 : 1.1, announcement, overrideAttack: top.event.kind === "tear" || top.event.kind === "applied" || top.event.kind === "stacked", accent: top.cue.accent, shake: top.cue.shake,
    vfx: { screen: top.cue.shake ? "impact" : undefined, cue: top.cue.cue, cueScale: top.cue.rank >= 8 ? 1.35 : 1.1, tone: "summary", announcement, accent: top.cue.accent },
  };
}
