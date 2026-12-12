// Corporate Ladder design-study simulator (read-only against the repo). Walks seeded runs through the real run
// bookkeeping (app/field-test.ts) and the real Standing Orders policy (app/ladder-orders.ts decide/applyStep).
// Bouts: --bouts=real plays each bout on the engine (app/ladder-bout.ts autoBattle, your seat in an Auto style);
// --bouts=win files every bout as a win that cost nothing (the most content a clearing player can see).
// Usage: node --experimental-strip-types sim/ladder-sim.mjs --runs=60 --bouts=real --style=balanced --seed=1
const REPO = process.env.REPO ?? '/home/user/dojo-v2-check3';
const ft = await import(`${REPO}/app/field-test.ts`);
const orders = await import(`${REPO}/app/ladder-orders.ts`);
const { autoBattle } = await import(`${REPO}/app/ladder-bout.ts`);
const { withEdition } = await import(`${REPO}/app/editions.ts`);
const { FIGHTERS } = await import(`${REPO}/app/run-kit.ts`);
const { BEAT_MS } = await import(`${REPO}/app/bout-reel.ts`);
const { Rng } = await import(`${REPO}/engine/rng.mjs`);
const { readFileSync } = await import('node:fs');
const config = JSON.parse(readFileSync(`${REPO}/content/field-test.json`, 'utf8'));
const packs = JSON.parse(readFileSync(`${REPO}/content/packs.json`, 'utf8')).earnRules;

const arg = (name, fallback) => { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.split('=')[1] : fallback; };
const RUNS = Number(arg('runs', 40));
const MODE = arg('bouts', 'real');
const STYLE = arg('style', 'balanced');
const SEED = Number(arg('seed', 1));
const FIGHTER = arg('fighter', 'rotate'); // 'rotate' through fighters, or a catalog id
const TABLE = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, 'first-printing');

// Time assumptions (minutes / ms), stated once. Hand bout: docs/progression.md uses ~9 min a match on a phone.
const HAND_BOUT_MIN = Number(arg('handBoutMin', 9));
const HAND_STOP_SEC = { boon: 20, supply: 20, vending: 20, event: 30, infirmary: 8 };
const WATCH_STEP_MS = 700, BRIEF_STEP_MS = 160, REEL_OPEN_MS = 700, REEL_CLOSE_MS = 1500;

const mult = packs.difficultyMeritMultipliers;
const effort = packs.eventMeritMultipliers['field-test'];
const autoShare = packs.tables.find((t) => t.id === 'auto-battle').meritShare;
const result = packs.matchResults;
const cmd = packs.fieldTestRun;

const seedRng = new Rng(SEED);
const fighters = FIGHTER === 'rotate' ? FIGHTERS : [FIGHTER];
const ordersDefault = { ...orders.defaultOrders(STYLE) };
const flavorKinds = Object.keys(config.flavor);

function playRun(index) {
  const fighterId = fighters[index % fighters.length];
  const seed = (seedRng.next() * 2 ** 31) >>> 0 || 1;
  let run = ft.newRun(fighterId, seed, '2026-12-12T00:00:00.000Z');
  const rec = { fighterId, seed, stops: 0, kinds: {}, events: [], flavor: {}, bouts: 0, wins: 0, losses: 0, rounds: 0, reelMs: 0, steps: 0, handMerit: 0, autoMerit: 0, opponents: [], fights: [] };
  let lastStop = -1;
  for (let guard = 0; guard < 400 && run.status === 'active'; guard += 1) {
    const stop = ft.currentStop(run);
    if (run.stop !== lastStop) {
      lastStop = run.stop; rec.stops += 1; rec.kinds[stop.kind] = (rec.kinds[stop.kind] ?? 0) + 1;
      const line = ft.flavorFor(run); (rec.flavor[stop.kind] ??= []).push(line);
      if (stop.kind === 'event') rec.events.push(ft.incidentFor(run).id);
    }
    const step = orders.decide(run, run.orders ?? ordersDefault, { handFloor: 99, timesheetFull: false, unpaid: false, ack: run.stop });
    rec.steps += 1;
    if (step.kind === 'stop') { if (step.reason === 'run-over') break; throw new Error(`unexpected stop ${step.reason} at ${run.stop}`); }
    if (step.kind === 'fight') {
      let won, hpAfter, opponentId, rounds = 0, beats = [];
      const setup = ft.boutSetup(run);
      if (MODE === 'real') { const b = autoBattle(run, { table: TABLE, style: STYLE, names: String }); won = b.won; hpAfter = b.hpAfter; opponentId = b.setup.opponentId; rounds = b.rounds; beats = b.reel.beats; }
      else { won = true; hpAfter = run.hp; opponentId = setup.opponentId; }
      rec.bouts += 1; rec.rounds += rounds; won ? rec.wins++ : rec.losses++;
      rec.opponents.push(opponentId);
      rec.fights.push({ stop: run.stop, kind: stop.kind, floor: stop.floor, won, rounds });
      rec.reelMs += REEL_OPEN_MS + REEL_CLOSE_MS + beats.reduce((s, beat) => s + BEAT_MS[beat.kind], 0);
      const m = mult[setup.difficulty] ?? 1;
      const base = (won ? result.win.merit : result.loss.merit) * m;
      rec.handMerit += Math.floor(base * effort); rec.autoMerit += Math.floor(base * autoShare);
      run = orders.applyStep(run, step, { won, hpAfter, opponentId });
    } else run = orders.applyStep(run, step);
  }
  const floors = ft.floorsCleared(run);
  const passed = run.status === 'won';
  const commendation = floors * cmd.meritPerFloorCleared + (passed ? cmd.pass.merit : 0);
  rec.status = run.status; rec.floorReached = ft.floorReached(run); rec.floorsCleared = floors;
  rec.handMerit += commendation; rec.autoMerit += Math.floor(commendation * autoShare);
  const nonFight = Object.entries(rec.kinds).filter(([k]) => !ft.isFight(k));
  rec.handMinutes = rec.bouts * HAND_BOUT_MIN + nonFight.reduce((s, [k, n]) => s + n * (HAND_STOP_SEC[k] ?? 15), 0) / 60;
  rec.watchMinutes = (rec.reelMs + rec.steps * WATCH_STEP_MS) / 60000;
  rec.watch2xMinutes = (rec.reelMs / 2 + rec.steps * WATCH_STEP_MS) / 60000;
  rec.briefMinutes = (rec.steps * BRIEF_STEP_MS) / 60000;
  return rec;
}

const t0 = Date.now();
const runs = Array.from({ length: RUNS }, (_, i) => playRun(i));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r1 = (x) => Math.round(x * 10) / 10;

// Event exposure: repeats inside each window of 10 consecutive runs (one player, ten runs in a row).
const windows = [];
for (let i = 0; i + 10 <= runs.length; i += 10) {
  const seen = runs.slice(i, i + 10).flatMap((r) => r.events);
  windows.push({ shown: seen.length, distinct: new Set(seen).size, repeats: seen.length - new Set(seen).size });
}
// Runs until every incident in the pool has been seen at least once (from run 0).
let firstAll = null; { const s = new Set(); runs.forEach((r, i) => { r.events.forEach((e) => s.add(e)); if (firstAll === null && s.size === config.events.length) firstAll = i + 1; }); }
// Flavor: share of flavor lines shown inside one run that were already shown earlier in the same run.
const flavorRepeat = {};
for (const kind of flavorKinds) {
  const shown = runs.flatMap((r) => { const lines = r.flavor[kind] ?? []; return [{ n: lines.length, d: new Set(lines).size }]; });
  const n = shown.reduce((s, x) => s + x.n, 0), d = shown.reduce((s, x) => s + x.d, 0);
  flavorRepeat[kind] = { pool: config.flavor[kind].length, perRun: r1(n / runs.length), repeatShareInRun: n ? r1(100 * (n - d) / n) : 0 };
}
const byFloorLoss = {};
for (const r of runs) if (r.status === 'lost') byFloorLoss[r.floorReached] = (byFloorLoss[r.floorReached] ?? 0) + 1;
const lossKind = {};
for (const r of runs) for (const f of r.fights) if (!f.won) lossKind[f.kind] = (lossKind[f.kind] ?? 0) + 1;

const summary = {
  mode: MODE, style: STYLE, runs: RUNS, seconds: r1((Date.now() - t0) / 1000),
  plan: { floors: ft.FLOORS.length, stops: ft.STOPS.length, perFloor: ft.FLOORS.map((f) => f.stops.length), kinds: ft.STOPS.reduce((o, s) => ({ ...o, [s.kind]: (o[s.kind] ?? 0) + 1 }), {}), eventPool: config.events.length, eventStops: ft.STOPS.filter((s) => s.kind === 'event').length },
  passRate: r1(100 * runs.filter((r) => r.status === 'won').length / RUNS),
  floorReached: { mean: r1(mean(runs.map((r) => r.floorReached))), p25: pct(runs.map((r) => r.floorReached), 0.25), median: pct(runs.map((r) => r.floorReached), 0.5), p75: pct(runs.map((r) => r.floorReached), 0.75) },
  lostOnFloor: byFloorLoss, lossesByKind: lossKind,
  stopsSeen: { mean: r1(mean(runs.map((r) => r.stops))), median: pct(runs.map((r) => r.stops), 0.5) },
  kindsSeenMean: Object.fromEntries(Object.keys(runs.flatMap((r) => Object.keys(r.kinds)).reduce((o, k) => ({ ...o, [k]: 1 }), {})).map((k) => [k, r1(mean(runs.map((r) => r.kinds[k] ?? 0)))])),
  boutsPerRun: r1(mean(runs.map((r) => r.bouts))), winRate: r1(100 * mean(runs.map((r) => r.wins / (r.bouts || 1)))), roundsPerBout: r1(mean(runs.map((r) => r.rounds / (r.bouts || 1)))),
  distinctEventsPerRun: r1(mean(runs.map((r) => new Set(r.events).size))),
  eventRepeatsPer10Runs: windows.length ? { windows: windows.length, shownPer10: r1(mean(windows.map((w) => w.shown))), distinctPer10: r1(mean(windows.map((w) => w.distinct))), repeatsPer10: r1(mean(windows.map((w) => w.repeats))), repeatShare: r1(100 * mean(windows.map((w) => w.repeats / (w.shown || 1)))) } : null,
  runsToSeeWholeEventPool: firstAll,
  flavor: flavorRepeat,
  distinctOpponentsPerRun: r1(mean(runs.map((r) => new Set(r.opponents).size))),
  minutes: { hand: r1(mean(runs.map((r) => r.handMinutes))), handPassedRun: r1(mean(runs.filter((r) => r.status === 'won').map((r) => r.handMinutes))), autoWatch1x: r1(mean(runs.map((r) => r.watchMinutes))), autoWatch2x: r1(mean(runs.map((r) => r.watch2xMinutes))), autoBrief: r1(mean(runs.map((r) => r.briefMinutes))) },
  merit: { handPerRun: Math.round(mean(runs.map((r) => r.handMerit))), handPerHour: Math.round(mean(runs.map((r) => r.handMerit)) / (mean(runs.map((r) => r.handMinutes)) / 60)), autoPerRun: Math.round(mean(runs.map((r) => r.autoMerit))), timesheetDaily: packs.timesheet.dailyMerit, autoRunsPerTimesheetDay: r1(packs.timesheet.dailyMerit / mean(runs.map((r) => r.autoMerit))) },
};
console.log(JSON.stringify(summary, null, 2));
if (arg('dump')) (await import('node:fs')).writeFileSync(arg('dump'), JSON.stringify(runs, null, 1));
