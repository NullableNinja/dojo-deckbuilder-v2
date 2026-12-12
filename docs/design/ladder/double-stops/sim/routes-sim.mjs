// Corporate Ladder design study: "double stops with forks" (read-only against the repo).
// Models the proposed plan 3 (ladder-routes.study.json): each floor is trunks and forks (Floor N, then the Floor N½
// mezzanine), new stop kinds resolved by the generic resolvers (fight / offers / incident / rest), per-floor incident
// decks with chains, Stairwell Memos, hazards, the Water Cooler, the Trophy Case and elite twists.
//
// It drives the REAL run bookkeeping (app/field-test.ts: boutSetup, recordBout, takeOffer, passStop, advance via
// passStop, floor heals, Spare Uniform) and the REAL Standing Orders policy (app/ladder-orders.ts decide/applyStep,
// gainValue, styleCardScore) for every stop kind the game already has. The run's stop list (ft.STOPS, a mutable
// exported array) is rewritten in place each time a fork is chosen; stops before the fork never move, so the seeded
// per-stop generators deal exactly as the real code would. Bouts are played on the engine with the same setup as
// app/ladder-bout.ts autoBattle, plus the twist/memo/incident modifiers written into the engine position.
//
// Usage: node --experimental-strip-types routes-sim.mjs --runs=60 --bouts=real --style=balanced --route=orders --seed=1 [--cooldown=2]
const REPO = process.env.REPO ?? '/home/user/dojo-v2-check3';
const ft = await import(`${REPO}/app/field-test.ts`);
const orders = await import(`${REPO}/app/ladder-orders.ts`);
const kit = await import(`${REPO}/app/run-kit.ts`);
const { coachedPolicy, difficultyPolicy } = await import(`${REPO}/engine/difficulty.mjs`);
const { AUTO_STYLES, autoStyleById } = await import(`${REPO}/app/auto-styles.ts`);
const { EngineSession } = await import(`${REPO}/app/engine-session.ts`);
const { reelBeats, BEAT_MS } = await import(`${REPO}/app/bout-reel.ts`);
const { withEdition } = await import(`${REPO}/app/editions.ts`);
const { Rng } = await import(`${REPO}/engine/rng.mjs`);
const fs = await import('node:fs');
const path = await import('node:path');
const HERE = path.dirname(new URL(import.meta.url).pathname);
const study = JSON.parse(fs.readFileSync(`${HERE}/ladder-routes.study.json`, 'utf8'));
const packs = JSON.parse(fs.readFileSync(`${REPO}/content/packs.json`, 'utf8')).earnRules;
const ftConfig = JSON.parse(fs.readFileSync(`${REPO}/content/field-test.json`, 'utf8'));

const arg = (name, fallback) => { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.split('=')[1] : fallback; };
const RUNS = Number(arg('runs', 40));
const MODE = arg('bouts', 'real');
const STYLE = arg('style', 'balanced');
const ROUTE = arg('route', 'orders');
const SEED = Number(arg('seed', 1));
const COOLDOWN = Number(arg('cooldown', 0)); // runs whose incidents are held back while fresh ones remain
// --tune=1: the proposal's balance knobs. A won bout offers a card pick (1 of 3, take it only if it scores above 0,
// like the Supply Closet order), and the Trophy Case on a Supply route costs 2 Max HP (Fight routes keep it free).
const TUNE = Number(arg('tune', 0));
// --tune=2 (the proposal's setting): no card pick after wins; the Supply route's Trophy Case still costs 2 Max HP; and every
// fight on the Floor N½ mezzanine (bouts, elites and the boss) plays one difficulty step up with +2 HP: the second half
// of a floor is where it gets hard, whichever route you took.
const EDITION = 'first-printing';
const TABLE = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, EDITION);

// Time assumptions, as in the audit (docs/progression.md: ~9 min a hand bout on a phone).
const HAND_BOUT_MIN = Number(arg('handBoutMin', 9));
const HAND_STOP_SEC = { boon: 20, supply: 20, vending: 20, event: 30, memo: 25, hazard: 20, cooler: 10, trophy: 20, infirmary: 8, fork: 15 };
const WATCH_STEP_MS = 700, FORK_PREVIEW_MS = 800, BRIEF_STEP_MS = 160, REEL_OPEN_MS = 700, REEL_CLOSE_MS = 1500;
const mult = packs.difficultyMeritMultipliers;
const effort = packs.eventMeritMultipliers['field-test'];
const autoShare = packs.tables.find((t) => t.id === 'auto-battle').meritShare;
const result = packs.matchResults;
const cmd = packs.fieldTestRun;

// ---------- Data: floors 4-7 get placeholder decks (6 each) copied from floors 1-3's effect shapes ----------
const written = study.floors.slice(0, 3).flatMap((floor) => floor.deck);
const rename = (effects, prefix) => JSON.parse(JSON.stringify(effects), (key, value) => (key === 'flag' ? `${prefix}:${value}` : value));
study.floors.forEach((floor, f) => {
  if (floor.deck) return;
  floor.deck = Array.from({ length: 6 }, (_, k) => { const src = written[(f * 6 + k) % written.length]; return { ...src, id: `${floor.id}-placeholder-${k + 1}`, needs: src.needs ? `${floor.id}:${src.needs}` : undefined, choices: src.choices.map((c) => ({ ...c, effects: rename(c.effects, floor.id) })) }; });
});
const GENERAL = [...ftConfig.events, ...study.decks.general]; // today's 12 + the new general ones
const DECKS = { memo: study.decks.memo, hazard: study.decks.hazard, cooler: study.decks.cooler };
const TWISTS = Object.fromEntries(study.eliteTwists.map((t) => [t.id, t]));
const KIND_DEF = study.stopKinds;
const REAL_KINDS = new Set(['bout', 'elite', 'boss', 'boon', 'supply', 'vending', 'infirmary']);
const COUNTED_DECKS = new Set(['event', 'memo', 'hazard']); // the Water Cooler is a fixed rest card, not an incident
const ALL_INCIDENTS = new Set([...GENERAL, ...study.floors.flatMap((f) => f.deck), ...DECKS.memo, ...DECKS.hazard].map((i) => i.id));
const FIGHT_KINDS = new Set(['bout', 'elite', 'boss']);
const isFightEntry = (s) => FIGHT_KINDS.has(typeof s === 'string' ? s : s.kind);

// Make the real module's FLOORS carry plan 3's numbers (they already match plan 2's per floor).
study.floors.forEach((floor, f) => Object.assign(ft.FLOORS[f], { opponentHp: floor.opponentHp, bossHpBonus: floor.bossHpBonus, difficulty: floor.difficulty }));

/** The run's stop list for these route choices (unchosen forks show their first route as a placeholder). */
function buildStops(chosen) {
  const out = []; const forkAt = {};
  study.floors.forEach((floor, f) => {
    let half = false;
    for (const seg of floor.segments) {
      if (seg.half) half = true;
      const route = seg.fork ? seg.fork.routes[chosen[seg.fork.id] ?? 0] : null;
      if (seg.fork) forkAt[seg.fork.id] = out.length;
      for (const entry of seg.trunk ?? route.stops) {
        const e = typeof entry === 'string' ? { kind: entry } : entry;
        out.push({ kind: REAL_KINDS.has(e.kind) ? e.kind : 'deck', studyKind: e.kind, twist: e.twist ?? null, floor: f, half, fork: seg.fork?.id ?? null, route: route?.id ?? null, role: route?.role ?? null, index: out.length });
      }
    }
  });
  return { out, forkAt };
}
function installStops(chosen) { const { out, forkAt } = buildStops(chosen); ft.STOPS.length = 0; ft.STOPS.push(...out); return forkAt; }
const FORKS = study.floors.flatMap((floor) => floor.segments.filter((s) => s.fork).map((s) => s.fork));

// ---------- Route choice (the proposed Standing Orders row "At a fork") ----------
const HP_LINE = orders.AUTO_CONTINUE.hpLine;
function chooseRoute(run, fork, policy, rng) {
  const routes = fork.routes.map((r, i) => ({ i, role: r.role, len: r.stops.length, fights: r.stops.filter(isFightEntry).length }));
  const by = (...keys) => [...routes].sort((a, b) => { for (const k of keys) { const d = k(a) - k(b); if (d) return d; } return a.i - b.i; })[0].i;
  const hpFrac = run.hp / run.maxHp;
  switch (policy) {
    case 'fewest-fights': return by((r) => r.fights, (r) => r.len);
    case 'most-fights': return by((r) => -r.fights, (r) => r.len);
    case 'shortest': return by((r) => r.len, (r) => r.fights);
    case 'longest': return by((r) => -r.len, (r) => r.fights);
    case 'random': return Math.floor(rng.next() * routes.length);
    case 'see-everything': return by((r) => -(r.len - r.fights), (r) => r.fights); // most non-fight stops
    case 'orders': default: {
      // "Read the room" (proposed default): below the HP line take Express (or the fewest fights); healthy with a
      // Spare Uniform in hand take the Fight route; otherwise the Paper or Supply route with the fewest fights.
      if (hpFrac < HP_LINE) return by((r) => (r.role === 'express' ? 0 : 1), (r) => r.fights, (r) => r.len);
      if (hpFrac >= 0.8 && (run.spares ?? 0) >= 1) return by((r) => (r.role === 'fight' ? 0 : 1), (r) => r.len);
      return by((r) => (r.role === 'paper' || r.role === 'supply' ? 0 : 1), (r) => r.fights, (r) => r.len);
    }
  }
}

// ---------- Incidents: per-floor and general decks, chains (flag / needs), no repeats in a run ----------
const extrasValue = (e) => 4 * (e.rerolls ?? 0) + 1.2 * -(e.nextBout?.opponentHp ?? 0) + 4 * (e.nextBout?.focus ?? 0) + 1 * -(e.bossHp ?? 0) + 3 * (e.spareBonus ?? 0);
function candidatesFor(run, stop) {
  const decks = stop.studyKind === 'event' ? [study.floors[stop.floor].deck, GENERAL] : [DECKS[stop.studyKind]];
  const pool = decks.flat().filter((i) => !i.needs || (run._flags ?? []).includes(i.needs));
  if (stop.studyKind === 'cooler') return { list: pool, repeat: false };
  const seen = new Set(run.eventsSeen ?? []);
  const fresh = pool.filter((i) => !seen.has(i.id));
  const cool = new Set(run._cooldown ?? []);
  const rested = fresh.filter((i) => !cool.has(i.id));
  // A chain's follow-up, once it can happen, is dealt first: "the courier returns".
  const chained = rested.filter((i) => i.needs);
  if (chained.length) return { list: chained, repeat: false };
  if (rested.length) return { list: rested, repeat: false };
  if (fresh.length) return { list: fresh, repeat: false };
  return { list: pool, repeat: true };
}
function applyExtras(run, e, floor) {
  let next = { ...run };
  if (e.rerolls) next.rerolls = (next.rerolls ?? 0) + e.rerolls;
  if (e.nextBout) { const n = { ...(next._next ?? {}) }; for (const [k, v] of Object.entries(e.nextBout)) n[k] = (n[k] ?? 0) + v; next._next = n; }
  if (e.bossHp) next._boss = { ...(next._boss ?? {}), [floor]: (next._boss?.[floor] ?? 0) + e.bossHp };
  if (e.flag) next._flags = [...(next._flags ?? []), e.flag];
  return next;
}
function resolveIncident(run, stop, rec) {
  const rng = kit.stepRng(run.seed, run.stop, 4);
  const { list, repeat } = candidatesFor(run, stop);
  const incident = rng.pick(list);
  const dealt = incident.choices.map((c) => kit.dealEffects(run, c.effects, rng, EDITION));
  // Standing Orders "Play it safe": best worst-case HP, then the best expected value (app/ladder-orders.ts pickIncident).
  const outcomes = (d) => d.gamble ? [{ p: d.gamble.chance, e: kit.settleGamble(d, true).effects }, { p: 1 - d.gamble.chance, e: kit.settleGamble(d, false).effects }] : [{ p: 1, e: d }];
  const scored = dealt.map((d, index) => {
    const outs = outcomes(d).map((o) => ({ p: o.p, after: kit.applyEffects(run, o.e), e: o.e }));
    return { index, worstHp: Math.min(...outs.map((o) => o.after.hp)), expected: outs.reduce((s, o) => s + o.p * (orders.gainValue(run, o.after, STYLE) + extrasValue(o.e)), 0) };
  });
  const pick = [...scored].sort((a, b) => (b.worstHp - a.worstHp) || (b.expected - a.expected) || (a.index - b.index))[0].index;
  let effects = dealt[pick];
  if (effects.gamble) effects = kit.settleGamble(effects, kit.stepRng(run.seed, run.stop, 7).next() < effects.gamble.chance).effects;
  let next = applyExtras(kit.applyEffects(run, effects), effects, stop.floor);
  if (COUNTED_DECKS.has(stop.studyKind)) { next.eventsSeen = [...(next.eventsSeen ?? []), incident.id]; rec.events.push(incident.id); if (repeat) rec.inRunRepeats += 1; if (incident.needs) rec.chains += 1; }
  rec.storyStops += 1;
  return ft.passStop(next);
}
function resolveTrophy(run, rec, stop) {
  const rng = kit.stepRng(run.seed, run.stop, 2);
  const pool = kit.equipmentFor(EDITION);
  const n = 3 + (run._trophyExtra ?? 0);
  const dealt = []; for (let k = 0; k < 40 && dealt.length < n; k += 1) { const id = rng.pick(pool).catalogId; if (!dealt.includes(id)) dealt.push(id); }
  const best = [...dealt].sort((a, b) => orders.styleCardScore(b, STYLE) - orders.styleCardScore(a, STYLE))[0];
  rec.trophies += 1;
  const cost = TUNE && stop.role === 'supply' ? 2 : 0;
  const maxHp = run.maxHp - cost;
  return ft.passStop({ ...run, maxHp, hp: Math.min(run.hp, maxHp), equipment: [...run.equipment, best], _trophyExtra: 0 });
}

// ---------- Bouts on the engine (app/ladder-bout.ts autoBattle, with the position's modifiers) ----------
function seatPolicy(mine, theirs) {
  const seatOf = (game) => (game.pendingChoice ? game.pendingChoice.playerId : game.activePlayer);
  return { chooseAction: (game, legal) => (seatOf(game) === 0 ? mine : theirs).chooseAction(game, legal), chooseChoice: (game, pending) => (pending.playerId === 0 ? mine : theirs).chooseChoice(game, pending) };
}
const yourPolicy = () => coachedPolicy(AUTO_STYLES.base, autoStyleById(STYLE).habits, { peeksAtHand: AUTO_STYLES.peeksAtHand });
function setupFor(run, stop) {
  const setup = structuredClone(ft.boutSetup(run));
  const [you, them] = setup.position.seats;
  const bump = (seat, hp) => { seat.maxHp = Math.max(5, seat.maxHp + hp); seat.hp = Math.max(1, Math.min(seat.maxHp, seat.hp + hp)); };
  if (stop.kind === 'boss' && run._boss?.[stop.floor]) bump(them, run._boss[stop.floor]);
  const n = run._next ?? {};
  if (n.opponentHp) bump(them, n.opponentHp);
  if (n.focus) you.focus = Math.max(0, (you.focus ?? 0) + n.focus);
  // --tune=3: as 2, but the ½ step does not stack on an elite's own step (an elite on Floor 1½ plays certified, not master).
  if (TUNE >= 2 && stop.half) { if (!(TUNE >= 3 && stop.kind === 'elite')) setup.difficulty = kit.stepUp(setup.difficulty); bump(them, 2); }
  const twist = stop.twist ? TWISTS[stop.twist] : null;
  if (twist) {
    if (twist.opponent?.hp) bump(them, twist.opponent.hp);
    if (twist.opponent?.focus) them.focus = (them.focus ?? 0) + twist.opponent.focus;
    if (twist.opponent?.equipment) them.equipment = [kit.stepRng(run.seed, run.stop, 8).pick(kit.equipmentFor(EDITION)).catalogId];
    if (twist.you?.hp) you.hp = Math.max(1, you.hp + twist.you.hp);
    if (twist.difficultyStep === 0) setup.difficulty = ft.FLOORS[stop.floor].difficulty;
  }
  return setup;
}
function playBout(run, stop) {
  const setup = setupFor(run, stop);
  if (MODE !== 'real') return { won: true, hpAfter: run.hp, opponentId: setup.opponentId, rounds: 0, beats: [], difficulty: setup.difficulty };
  const session = new EngineSession({ mode: 'quick-duel', seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: 'field-test', table: TABLE, difficulty: setup.difficulty, position: setup.position, event: setup.event }, seatPolicy(yourPolicy(), difficultyPolicy(setup.difficulty)));
  const game = session.game;
  const hpNow = () => [game.players[0].hp, game.players[1].hp];
  const start = hpNow(); const snapshots = [];
  for (let guard = 0; guard < 3000 && session.game.winner === null; guard += 1) { session.stepBots(200); snapshots.push({ events: game.events.length, hp: hpNow() }); }
  const beats = reelBeats({ events: game.events, snapshots, start, winner: game.winner, reason: game.reason });
  return { won: game.winner === 0, hpAfter: game.players[0].hp, opponentId: setup.opponentId, rounds: game.round, beats, difficulty: setup.difficulty };
}
function twistPrize(run, before, twist) {
  const p = twist?.prize; if (!p) return run;
  let next = { ...run };
  if (p.noReward) next.equipment = before.equipment; // no Locker Key from this elite
  if (p.extraOffer) next._trophyExtra = (next._trophyExtra ?? 0) + p.extraOffer;
  if (p.card) next.added = [...next.added, kit.stepRng(run.seed, before.stop, 9).pick(kit.marketFor(EDITION)).catalogId];
  if (p.hp) next.hp = Math.min(next.maxHp, next.hp + p.hp);
  if (p.maxHp) { next.maxHp += p.maxHp; next.hp += p.maxHp; }
  if (p.spare) next.spares = (next.spares ?? 0) + p.spare;
  if (p.rerolls) next.rerolls = (next.rerolls ?? 0) + p.rerolls;
  return next;
}

// ---------- One run ----------
const FLAVOR_BOUT = 18; // proposed: 6 lines per floor + 12 general
const seedRng = new Rng(SEED);
const routeRng = new Rng(SEED + 7);
const fighters = ft.FIGHTERS ?? kit.FIGHTERS;
const ordersDefault = orders.defaultOrders(STYLE);
const cooldownQueue = [];

function playRun(index) {
  const fighterId = kit.FIGHTERS[index % kit.FIGHTERS.length];
  const seed = (seedRng.next() * 2 ** 31) >>> 0 || 1;
  const chosen = {};
  let forkAt = installStops(chosen);
  let run = ft.newRun(fighterId, seed, '2026-12-12T00:00:00.000Z');
  run._cooldown = cooldownQueue.flat();
  const rec = { fighterId, seed, stops: 0, kinds: {}, events: [], inRunRepeats: 0, chains: 0, storyStops: 0, trophies: 0, routes: [], forks: 0, flavorBout: [], bouts: 0, wins: 0, losses: 0, rounds: 0, reelMs: 0, steps: 0, handMerit: 0, autoMerit: 0, fights: [], perFloorStops: {} };
  let lastStop = -1;
  for (let guard = 0; guard < 600 && run.status === 'active'; guard += 1) {
    // A fork: choose the route the moment the run reaches it.
    const fork = FORKS.find((f) => chosen[f.id] === undefined && forkAt[f.id] === run.stop);
    if (fork) {
      chosen[fork.id] = chooseRoute(run, fork, ROUTE, routeRng);
      forkAt = installStops(chosen);
      rec.forks += 1; rec.steps += 1; rec.reelMs += FORK_PREVIEW_MS;
      rec.routes.push(fork.routes[chosen[fork.id]].role);
    }
    const stop = ft.currentStop(run);
    if (!stop) break;
    if (run.stop !== lastStop) {
      lastStop = run.stop; rec.stops += 1; rec.kinds[stop.studyKind] = (rec.kinds[stop.studyKind] ?? 0) + 1;
      rec.perFloorStops[stop.floor] = (rec.perFloorStops[stop.floor] ?? 0) + 1;
      if (stop.studyKind === 'bout') rec.flavorBout.push(kit.stepRng(run.seed, run.stop, 99).next() * FLAVOR_BOUT | 0);
    }
    rec.steps += 1;
    if (stop.kind === 'deck') { run = stop.studyKind === 'trophy' ? resolveTrophy(run, rec, stop) : resolveIncident(run, stop, rec); continue; }
    const step = orders.decide(run, run.orders ?? ordersDefault, { handFloor: 99, timesheetFull: false, unpaid: false, ack: run.stop });
    if (step.kind === 'stop') { if (step.reason === 'run-over') break; throw new Error(`unexpected stop ${step.reason} at ${run.stop} (${stop.studyKind})`); }
    if (step.kind !== 'fight') { run = orders.applyStep(run, step); continue; }
    const bout = playBout(run, stop);
    rec.bouts += 1; rec.rounds += bout.rounds; bout.won ? rec.wins++ : rec.losses++;
    rec.fights.push({ stop: run.stop, kind: stop.kind, floor: stop.floor, half: stop.half, role: stop.role, won: bout.won });
    rec.reelMs += REEL_OPEN_MS + REEL_CLOSE_MS + bout.beats.reduce((s, beat) => s + BEAT_MS[beat.kind], 0);
    const base = (bout.won ? result.win.merit : result.loss.merit) * (mult[bout.difficulty] ?? 1);
    rec.handMerit += Math.floor(base * effort); rec.autoMerit += Math.floor(base * autoShare);
    const before = run;
    run = orders.applyStep(run, step, { won: bout.won, hpAfter: bout.hpAfter, opponentId: bout.opponentId });
    run = { ...run, _next: undefined };
    if (bout.won && stop.twist) run = twistPrize(run, before, TWISTS[stop.twist]);
    if (TUNE === 1 && bout.won && stop.kind === 'bout' && run.status === 'active') {
      const rng = kit.stepRng(before.seed, before.stop, 12);
      const picks = [0, 1, 2].map(() => rng.pick(kit.marketFor(EDITION)).catalogId).sort((a, b) => orders.styleCardScore(b, STYLE) - orders.styleCardScore(a, STYLE));
      if (orders.styleCardScore(picks[0], STYLE) > 0) { run = { ...run, added: [...run.added, picks[0]] }; rec.winPicks = (rec.winPicks ?? 0) + 1; }
    }
  }
  const floors = ft.floorsCleared(run);
  const passed = run.status === 'won';
  const commendation = floors * cmd.meritPerFloorCleared + (passed ? cmd.pass.merit : 0);
  rec.status = run.status; rec.floorReached = ft.floorReached(run); rec.floorsCleared = floors;
  rec.handMerit += commendation; rec.autoMerit += Math.floor(commendation * autoShare);
  const nonFight = Object.entries(rec.kinds).filter(([k]) => !FIGHT_KINDS.has(k));
  rec.handMinutes = rec.bouts * HAND_BOUT_MIN + (nonFight.reduce((s, [k, n]) => s + n * (HAND_STOP_SEC[k] ?? 15), 0) + rec.forks * HAND_STOP_SEC.fork) / 60;
  rec.watchMinutes = (rec.reelMs + rec.steps * WATCH_STEP_MS) / 60000;
  rec.watch2xMinutes = (rec.reelMs / 2 + rec.steps * WATCH_STEP_MS) / 60000;
  rec.briefMinutes = (rec.steps * BRIEF_STEP_MS) / 60000;
  if (COOLDOWN > 0) { cooldownQueue.push([...new Set(rec.events)]); while (cooldownQueue.length > COOLDOWN) cooldownQueue.shift(); }
  return rec;
}

const t0 = Date.now();
const runs = Array.from({ length: RUNS }, (_, i) => playRun(i));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r1 = (x) => Math.round(x * 10) / 10;
const passedRuns = runs.filter((r) => r.status === 'won');
const windows = [];
for (let i = 0; i + 10 <= runs.length; i += 10) {
  const seen = runs.slice(i, i + 10).flatMap((r) => r.events);
  windows.push({ shown: seen.length, distinct: new Set(seen).size, repeats: seen.length - new Set(seen).size });
}
let firstAll = null; { const s = new Set(); runs.forEach((r, i) => { r.events.forEach((e) => s.add(e)); if (firstAll === null && s.size === ALL_INCIDENTS.size) firstAll = i + 1; }); }
const byFloorLoss = {}; for (const r of runs) if (r.status === 'lost') byFloorLoss[r.floorReached] = (byFloorLoss[r.floorReached] ?? 0) + 1;
const lossKind = {}; for (const r of runs) for (const f of r.fights) if (!f.won) { const k = `${f.kind}${f.half ? ' (½)' : ''}`; lossKind[k] = (lossKind[k] ?? 0) + 1; }
const roleCount = {}; for (const r of runs) for (const role of r.routes) roleCount[role] = (roleCount[role] ?? 0) + 1;
const totalRoutes = Object.values(roleCount).reduce((a, b) => a + b, 0) || 1;
const plan = buildStops({});
const flavorRepeat = (() => { let n = 0, d = 0; for (const r of runs) { n += r.flavorBout.length; d += new Set(r.flavorBout).size; } return n ? r1(100 * (n - d) / n) : 0; })();
const shortestWalk = study.floors.map((floor) => floor.segments.reduce((s, seg) => s + (seg.trunk ? seg.trunk.length : Math.min(...seg.fork.routes.map((r) => r.stops.length))), 0));
const longestWalk = study.floors.map((floor) => floor.segments.reduce((s, seg) => s + (seg.trunk ? seg.trunk.length : Math.max(...seg.fork.routes.map((r) => r.stops.length))), 0));
const onMap = study.floors.map((floor) => floor.segments.reduce((s, seg) => s + (seg.trunk ? seg.trunk.length : seg.fork.routes.reduce((t, r) => t + r.stops.length, 0)), 0));

const summary = {
  mode: MODE, style: STYLE, route: ROUTE, cooldownRuns: COOLDOWN, tune: TUNE, winPicksPerRun: r1(mean(runs.map((r) => r.winPicks ?? 0))), runs: RUNS, seconds: r1((Date.now() - t0) / 1000),
  plan: { floors: study.floors.length, forks: FORKS.length, stopsOnMapPerFloor: onMap, stopsOnMap: onMap.reduce((a, b) => a + b, 0), shortestWalkPerFloor: shortestWalk, shortestWalk: shortestWalk.reduce((a, b) => a + b, 0), longestWalkPerFloor: longestWalk, longestWalk: longestWalk.reduce((a, b) => a + b, 0), incidentPool: ALL_INCIDENTS.size, poolToday: ftConfig.events.length, poolNewWritten: ALL_INCIDENTS.size - ftConfig.events.length - 24, poolPlaceholders: 24 },
  passRate: r1(100 * passedRuns.length / RUNS),
  floorReached: { mean: r1(mean(runs.map((r) => r.floorReached))), p25: pct(runs.map((r) => r.floorReached), 0.25), median: pct(runs.map((r) => r.floorReached), 0.5), p75: pct(runs.map((r) => r.floorReached), 0.75) },
  lostOnFloor: byFloorLoss, lossesByKind: lossKind,
  routesTaken: Object.fromEntries(Object.entries(roleCount).map(([k, v]) => [k, `${r1(100 * v / totalRoutes)}%`])),
  stopsSeen: { mean: r1(mean(runs.map((r) => r.stops))), median: pct(runs.map((r) => r.stops), 0.5), passedRun: r1(mean(passedRuns.map((r) => r.stops))) },
  stopsPerFloorWalked: r1(mean(runs.flatMap((r) => Object.values(r.perFloorStops)))),
  boutsPerRun: r1(mean(runs.map((r) => r.bouts))), boutsPerPassedRun: r1(mean(passedRuns.map((r) => r.bouts))), winRate: r1(100 * mean(runs.map((r) => r.wins / (r.bouts || 1)))), roundsPerBout: r1(mean(runs.map((r) => r.rounds / (r.bouts || 1)))),
  incidents: {
    shownPerRun: r1(mean(runs.map((r) => r.events.length))),
    distinctPerRun: r1(mean(runs.map((r) => new Set(r.events).size))),
    distinctPerPassedRun: r1(mean(passedRuns.map((r) => new Set(r.events).size))),
    repeatsInsideOneRun: r1(mean(runs.map((r) => r.inRunRepeats))),
    chainFollowUpsPerRun: r1(mean(runs.map((r) => r.chains))),
    storyStopsPerRun: r1(mean(runs.map((r) => r.storyStops))),
    showingsPerIncidentPer10Runs: windows.length ? r1(mean(windows.map((w) => w.shown)) / ALL_INCIDENTS.size) : null,
    shareAlsoSeenLastRun: r1(100 * mean(runs.slice(1).map((r, i) => { const prev = new Set(runs[i].events); return r.events.length ? r.events.filter((e) => prev.has(e)).length / r.events.length : 0; }))),
    trophyCasesPerRun: r1(mean(runs.map((r) => r.trophies))),
  },
  eventRepeatsPer10Runs: windows.length ? { windows: windows.length, shownPer10: r1(mean(windows.map((w) => w.shown))), distinctPer10: r1(mean(windows.map((w) => w.distinct))), repeatsPer10: r1(mean(windows.map((w) => w.repeats))), repeatShare: r1(100 * mean(windows.map((w) => w.repeats / (w.shown || 1)))) } : null,
  runsToSeeWholeIncidentPool: firstAll,
  boutFlavorRepeatShareInRun: flavorRepeat,
  minutes: { hand: r1(mean(runs.map((r) => r.handMinutes))), handPassedRun: r1(mean(passedRuns.map((r) => r.handMinutes))), autoWatch1x: r1(mean(runs.map((r) => r.watchMinutes))), autoWatch1xPassedRun: r1(mean(passedRuns.map((r) => r.watchMinutes))), autoWatch2x: r1(mean(runs.map((r) => r.watch2xMinutes))), autoBriefSeconds: r1(60 * mean(runs.map((r) => r.briefMinutes))) },
  merit: { handPerRun: Math.round(mean(runs.map((r) => r.handMerit))), handPassedRun: Math.round(mean(passedRuns.map((r) => r.handMerit))), handPerHour: Math.round(mean(runs.map((r) => r.handMerit)) / (mean(runs.map((r) => r.handMinutes)) / 60)), autoPerRun: Math.round(mean(runs.map((r) => r.autoMerit))), autoPassedRun: Math.round(mean(passedRuns.map((r) => r.autoMerit))), timesheetDaily: packs.timesheet.dailyMerit, timesheetDaysPerPassedAutoRun: r1(mean(passedRuns.map((r) => r.autoMerit)) / packs.timesheet.dailyMerit) },
};
console.log(JSON.stringify(summary, null, 2));
if (arg('dump')) fs.writeFileSync(arg('dump'), JSON.stringify(runs, null, 1));
