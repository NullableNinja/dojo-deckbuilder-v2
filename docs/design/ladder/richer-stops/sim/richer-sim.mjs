// Corporate Ladder design study: "Richer stops, same length". Read-only against the repo.
// One run model, three variants, so they compare like for like:
//   --variant=today   the Ladder as it is (57 stops, 12 incidents, Infirmary rests, no forks/memos/cases/desk items)
//   --variant=richer  the proposal: same 57 stops; forks, Memos, Desk Cases, Desk Items, Break Room choices,
//                     multi-beat incidents, three-part threads, banded incident decks, "unseen first" career weighting
//   --variant=double  raw length: every floor played twice (Floor N, then N.5 with no boss), today's pools
// Every bout is played on the real engine (EngineSession, the same policies app/ladder-bout.ts autoBattle uses).
// Choices follow the real Standing Orders valuation (app/ladder-orders.ts gainValue / styleCardScore), extended for the
// new verbs (nextBout, desk, flag). The runs form one player's career in order, so "repeats per 10 runs" is one
// player's ten runs in a row, and "unseen first" weighting has a career to read.
// Usage: node --experimental-strip-types richer-sim.mjs --variant=richer --runs=60 --style=balanced --seed=1 [--fork=prize|safer]
const REPO = process.env.REPO ?? '/home/user/dojo-v2-check3';
const kit = await import(`${REPO}/app/run-kit.ts`);
const orders = await import(`${REPO}/app/ladder-orders.ts`);
const { EngineSession } = await import(`${REPO}/app/engine-session.ts`);
const { coachedPolicy, difficultyPolicy } = await import(`${REPO}/engine/difficulty.mjs`);
const { AUTO_STYLES, autoStyleById } = await import(`${REPO}/app/auto-styles.ts`);
const { withEdition } = await import(`${REPO}/app/editions.ts`);
const { BEAT_MS, reelBeats } = await import(`${REPO}/app/bout-reel.ts`);
const { Rng } = await import(`${REPO}/engine/rng.mjs`);
const { readFileSync } = await import('node:fs');
const D = await import('../data/richer-data.mjs');
const config = JSON.parse(readFileSync(`${REPO}/content/field-test.json`, 'utf8'));
const packs = JSON.parse(readFileSync(`${REPO}/content/packs.json`, 'utf8')).earnRules;

const arg = (name, fallback) => { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.split('=')[1] : fallback; };
const VARIANT = arg('variant', 'richer');
const RUNS = Number(arg('runs', 60));
const STYLE = arg('style', 'balanced');
const SEED = Number(arg('seed', 1));
const FORK = arg('fork', 'prize');
const THREADS = arg('threads', 'follow');
const BOUTS = arg('bouts', 'real'); // 'win': every bout a free win (the most content a clearing player sees)
const EDITION = 'first-printing';
const RICH = VARIANT === 'richer';

// ---------- Time and pay assumptions (the audit's, plus the new stop kinds) ----------
const HAND_BOUT_MIN = 9;
const HAND_STOP_SEC = { boon: 20, supply: 20, vending: 20, eventBeat: 30, infirmary: 8, break: 15, fork: 10, memo: 10 };
const WATCH_STEP_MS = 700, BRIEF_STEP_MS = 160, REEL_OPEN_MS = 700, REEL_CLOSE_MS = 1500;
const mult = packs.difficultyMeritMultipliers;
const effort = packs.eventMeritMultipliers['field-test'];
const autoShare = packs.tables.find((t) => t.id === 'auto-battle').meritShare;
const result = packs.matchResults;
const cmd = packs.fieldTestRun;
const THREAD_MERIT = 50; // proposed: a closed thread files a commendation like a cleared floor (hand-weighted)

// ---------- Values for the new verbs (proposed autoContinue.findValue additions) ----------
const FV = { ...orders.AUTO_CONTINUE.findValue, desk: 5, flag: 2, nextBout: { youHp: 0.5, youFocus: 1.5, themHp: -0.6, themFocus: -1.5, themXp: -0.5, themEquipment: -2 } };

// ---------- The plan ----------
const STOPS = (() => {
  if (VARIANT === 'richer') return D.FLOOR_PLAN.flatMap((floor, f) => floor.stops.map((kind, index) => ({ kind, floor: f, index, half: 0 })));
  if (VARIANT === 'double') return config.floors.flatMap((floor, f) => [...floor.stops.filter((k) => k !== 'boss').map((kind, index) => ({ kind, floor: f, index, half: 0 })), ...floor.stops.map((kind, index) => ({ kind, floor: f, index, half: 1 }))]);
  return config.floors.flatMap((floor, f) => floor.stops.map((kind, index) => ({ kind, floor: f, index, half: 0 })));
})();
const FLOORS = config.floors;
const isFight = (k) => k === 'bout' || k === 'elite' || k === 'boss';
const bandOf = (floor) => Object.entries(D.BANDS).find(([, fs]) => fs.includes(floor))[0];
const TABLE = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, EDITION);
const EQUIPMENT = kit.equipmentFor(EDITION).map((c) => c.catalogId);
const FIGHTERS = kit.FIGHTERS;
const rngFor = (run, stop, salt = 0) => kit.stepRng(run.seed, stop, salt);

// ---------- Incident deck ----------
const TODAY_EVENTS = new Map(config.events.map((e) => [e.id, e]));
const INCIDENTS = (RICH ? D.INCIDENTS : D.INCIDENTS.filter((i) => i.today)).map((i) => (i.today ? { ...i, ...TODAY_EVENTS.get(i.id), bands: i.bands, rarity: i.rarity } : i));
const DESK = new Map(D.DESK.map((d) => [d.id, d]));
const DESK_DEALT = D.DESK.filter((d) => !d.threadOnly);
const BOONS = RICH ? [...config.boons, ...D.FINDS_ADDED] : config.boons;
const ADDED_FIND = new Map(D.FINDS_ADDED.map((f) => [f.id, f]));

function incidentFor(run, stopIndex, career) {
  const stop = STOPS[stopIndex];
  const seen = new Set(run.eventsSeen);
  const rng = rngFor(run, stopIndex, 4);
  if (!RICH) { const fresh = INCIDENTS.filter((i) => !seen.has(i.id)); return rng.pick(fresh.length ? fresh : INCIDENTS); }
  const band = bandOf(stop.floor);
  const eligible = INCIDENTS.filter((i) => !seen.has(i.id) && i.bands.includes(band) && (i.heldBack ?? 0) <= career.runsDone && (i.requires ?? []).every((f) => run.flags.includes(f)));
  // An open thread's next part comes up first, most of the time.
  const threadNext = eligible.filter((i) => i.thread && i.part > 1);
  if (D.THREAD_OPENS_FIRST && run.eventsSeen.length === 0) {
    const openers = eligible.filter((i) => i.thread && i.part === 1);
    const least = Math.min(...openers.map((i) => career.closed[i.thread] ?? 0));
    const pick = rng.pick(openers.filter((i) => (career.closed[i.thread] ?? 0) === least));
    if (pick) return pick;
  }
  if (threadNext.length && rng.next() < D.THREAD_CHANCE) return rng.pick(threadNext);
  const pool = eligible.filter((i) => !(i.thread && i.part > 1));
  const weighted = (pool.length ? pool : eligible).map((i) => ({ i, weight: D.RARITY_WEIGHT[i.rarity] * ((career.seen[i.id] ?? 0) === 0 ? D.UNSEEN_WEIGHT : 1) }));
  if (!weighted.length) return rng.pick(INCIDENTS.filter((i) => !seen.has(i.id) && !i.requires)) ?? rng.pick(INCIDENTS);
  return kit.pickWeighted(rng, weighted, 1)[0].i;
}

// ---------- Effects: the run kit's, plus nextBout / flag / desk ----------
function deal(run, effects, rng) {
  const dealt = kit.dealEffects(run, effects, rng, EDITION);
  const fixDesk = (d) => { if (!d) return d; if (d.desk === 'random') d.desk = pickDesk(run, rng); if (d.gamble) { fixDesk(d.gamble.win); fixDesk(d.gamble.lose); } return d; };
  return fixDesk(dealt);
}
function pickDesk(run, rng) { const left = DESK_DEALT.filter((d) => !run.desk.includes(d.id)); return (rng.pick(left.length ? left : DESK_DEALT)).id; }
const addTwist = (a = {}, b = {}) => {
  const seat = (x = {}, y = {}) => ({ hp: (x.hp ?? 0) + (y.hp ?? 0), focus: (x.focus ?? 0) + (y.focus ?? 0), xp: (x.xp ?? 0) + (y.xp ?? 0), equipment: (x.equipment ?? 0) + (y.equipment ?? 0) });
  return { you: seat(a.you, b.you), them: seat(a.them, b.them), table: { houseRules: [...new Set([...(a.table?.houseRules ?? []), ...(b.table?.houseRules ?? [])])] } };
};
function apply(run, dealt) {
  let next = kit.applyEffects(run, dealt);
  if (dealt.nextBout) next = { ...next, nextBout: addTwist(next.nextBout ?? {}, dealt.nextBout) };
  if (dealt.flag) next = { ...next, flags: [...next.flags, dealt.flag] };
  if (dealt.desk) next = takeDesk(next, dealt.desk);
  return next;
}
function takeDesk(run, id) {
  if (run.desk.includes(id)) return run;
  const item = DESK.get(id);
  let next = { ...run, desk: [...run.desk, id] };
  if (item.grant) next = kit.applyEffects(next, item.grant);
  return next;
}
const perks = (run) => run.desk.map((id) => DESK.get(id).perk ?? {});
const memoOf = (run, floor) => (RICH ? D.MEMOS.find((m) => m.id === run.memos[floor]) : null);
const dailyOf = (run) => (RICH ? D.MEMOS.find((m) => m.id === run.daily) : null);
function rule(run, floor, name, combine = (a, b) => a + b, start = 0) {
  const sources = [memoOf(run, floor)?.rules, dailyOf(run)?.rules, ...perks(run)].filter(Boolean);
  return sources.reduce((acc, r) => (r[name] === undefined ? acc : combine(acc, r[name])), start);
}

// ---------- Valuing a change (Standing Orders) ----------
function value(before, after) {
  let v = orders.gainValue(before, after, STYLE);
  const nb = (after.nextBout ?? {}), pb = (before.nextBout ?? {});
  const d = (side, key) => ((nb[side]?.[key] ?? 0) - (pb[side]?.[key] ?? 0));
  v += FV.nextBout.youHp * d('you', 'hp') + FV.nextBout.youFocus * d('you', 'focus') + FV.nextBout.themHp * d('them', 'hp') + FV.nextBout.themFocus * d('them', 'focus');
  v += FV.desk * (after.desk.length - before.desk.length) + FV.flag * (after.flags.length - before.flags.length);
  return v;
}
const belowLine = (run) => run.hp < orders.AUTO_CONTINUE.hpLine * run.maxHp;
// Outcomes of a dealt choice (a gamble has two).
const outcomes = (run, dealt) => (dealt.gamble
  ? [{ chance: dealt.gamble.chance, after: apply(run, kit.settleGamble(dealt, true).effects) }, { chance: 1 - dealt.gamble.chance, after: apply(run, kit.settleGamble(dealt, false).effects) }]
  : [{ chance: 1, after: apply(run, dealt) }]);
// A beat's choices, each scored; a choice with a second beat scores as its best follow-up.
function scoreBeat(run, choices, rng, mode) {
  return choices.map((choice, index) => {
    if (choice.then) {
      const inner = scoreBeat(run, choice.then.choices, rng, mode);
      const top = pickBest(inner, mode);
      return { index, worstHp: top.worstHp, expected: top.expected, then: choice.then, inner };
    }
    const dealt = deal(run, choice.effects ?? {}, rng);
    const res = outcomes(run, dealt);
    return { index, dealt, worstHp: Math.min(...res.map((r) => r.after.hp - (r.after.nextBout?.you?.hp ?? 0) * 0)), expected: res.reduce((s, r) => s + r.chance * value(run, r.after), 0) };
  });
}
function pickBest(scored, mode) {
  const sorted = [...scored].sort((a, b) => (mode === 'gamble' ? (b.expected - a.expected) : (b.worstHp - a.worstHp) || (b.expected - a.expected)) || a.index - b.index);
  return sorted[0];
}

// ---------- Bouts on the engine ----------
function yourPolicy() { const style = autoStyleById(STYLE); return coachedPolicy(AUTO_STYLES.base, style.habits, { peeksAtHand: AUTO_STYLES.peeksAtHand }); }
function seatPolicy(mine, theirs) {
  const seatOf = (game) => (game.pendingChoice ? game.pendingChoice.playerId : game.activePlayer);
  return { chooseAction: (game, legal) => (seatOf(game) === 0 ? mine : theirs).chooseAction(game, legal), chooseChoice: (game, pending) => (pending.playerId === 0 ? mine : theirs).chooseChoice(game, pending) };
}
function twistFor(run, stopIndex, kind) {
  const stop = STOPS[stopIndex];
  const applies = (t) => t && (!t.onlyFor || t.onlyFor.includes(kind));
  let t = addTwist({}, {});
  const parts = [memoOf(run, stop.floor)?.twist, dailyOf(run)?.twist, run.cases[stopIndex]?.twist, ...perks(run).map((p) => p.bout), run.nextBout];
  if (!run.floorFought.includes(stop.floor)) parts.push(...perks(run).map((p) => p.firstBoutOfFloor));
  for (const p of parts) if (applies(p)) t = addTwist(t, p);
  return t;
}
function playBout(run, stopIndex, kind, attempt) {
  const stop = STOPS[stopIndex];
  const floor = FLOORS[stop.floor];
  const t = twistFor(run, stopIndex, kind);
  const rng = rngFor(run, stopIndex, 50 + attempt);
  const opponentId = rngFor(run, stopIndex, 1).pick(FIGHTERS.filter((id) => id !== run.fighterId));
  const base = floor.opponentHp + (kind === 'boss' ? floor.bossHpBonus : 0) + (kind === 'elite' ? config.eliteHpBonus : 0);
  const themHp = Math.max(6, base + t.them.hp);
  const startHp = Math.max(1, Math.min(run.maxHp, run.hp + t.you.hp));
  const equip = (n) => Array.from({ length: n }, () => rng.pick(EQUIPMENT));
  const you = { ...kit.seatPosition({ ...run, hp: startHp }, { focus: t.you.focus, equipment: equip(t.you.equipment) }), xp: t.you.xp || undefined };
  const them = { maxHp: themHp, hp: themHp, focus: t.them.focus || undefined, xp: t.them.xp || undefined, equipment: equip(t.them.equipment) };
  const difficulty = kind === 'elite' ? kit.stepUp(floor.difficulty) : floor.difficulty;
  const table = { ...TABLE, houseRules: t.table.houseRules };
  const seed = (kit.stepRng(run.seed, stopIndex, 3 + attempt).next() * 2 ** 31) >>> 0 || 1;
  if (BOUTS === 'win') return { won: true, hpAfter: startHp, startHp, rounds: 0, opponentId, difficulty, reelMs: 0, houseRules: t.table.houseRules };
  const session = new EngineSession({ mode: 'quick-duel', seed, fighters: [run.fighterId, opponentId], humanSeats: [], rulesVersion: 'field-test', table, difficulty, position: { seats: [you, them] }, event: { kind: 'field-test', id: `${run.seed}:${stopIndex}:${attempt}` } }, seatPolicy(yourPolicy(), difficultyPolicy(difficulty)));
  const game = session.game;
  const hpNow = () => [game.players[0].hp, game.players[1].hp];
  const start = hpNow(); const snapshots = [];
  for (let g = 0; g < 3000 && game.winner === null; g++) { session.stepBots(200); snapshots.push({ events: game.events.length, hp: hpNow() }); }
  const beats = reelBeats({ events: game.events, snapshots, start, winner: game.winner, reason: game.reason });
  return { won: game.winner === 0, hpAfter: game.players[0].hp, startHp, rounds: game.round, opponentId, difficulty, reelMs: REEL_OPEN_MS + REEL_CLOSE_MS + beats.reduce((s, b) => s + BEAT_MS[b.kind], 0), houseRules: t.table.houseRules };
}

// ---------- One run ----------
function newRun(index, seed, career) {
  const fighterId = FIGHTERS[index % FIGHTERS.length];
  const hp = config.startingHp;
  const run = { seed, fighterId, stop: 0, hp, maxHp: hp, focus: 0, equipment: [], added: [], removed: [], picks: [], spares: config.spareUniforms, rerolls: config.rerollsPerRun, rerolled: {}, eventsSeen: [], flags: [], desk: [], nextBout: null, memos: [], daily: null, cases: {}, forks: {}, floorFought: [], status: 'active' };
  if (RICH) {
    // Memos: one per floor from its band, no repeat in a run. The Building Notice: one "daily" memo for the day.
    const used = new Set();
    run.daily = kit.pickWeighted(kit.stepRng(seed ^ 0, 9000 + career.runsDone, 0), D.MEMOS.filter((m) => m.daily).map((m) => ({ m, weight: 1 })), 1)[0].m.id;
    for (let f = 0; f < FLOORS.length; f++) {
      const pool = D.MEMOS.filter((m) => m.bands.includes(bandOf(f)) && !used.has(m.id) && m.id !== run.daily);
      const memo = kit.stepRng(seed, 7000 + f, 0).pick(pool); used.add(memo.id); run.memos.push(memo.id);
    }
    // Desk Cases: elites and bosses always, bouts at CASE_CHANCE; no case twice in a run.
    const usedCases = new Set();
    STOPS.forEach((s, i) => {
      const kinds = typeof s.kind === 'object' ? s.kind.fork.filter(isFight) : [s.kind].filter(isFight);
      for (const k of kinds) {
        const r = kit.stepRng(seed, i, 8);
        if (r.next() >= D.CASE_CHANCE[k]) continue;
        const pool = D.CASES.filter((c) => c.for.includes(k) && !usedCases.has(c.id) && (!c.bands || c.bands.includes(bandOf(s.floor))));
        const c = r.pick(pool.length ? pool : D.CASES.filter((x) => x.for.includes(k) && (!x.bands || x.bands.includes(bandOf(s.floor)))));
        usedCases.add(c.id); run.cases[i] = c;
      }
    });
  }
  return run;
}

function advance(run) {
  const next = run.stop + 1;
  if (next >= STOPS.length) return { ...run, stop: next, status: 'won' };
  const newFloor = STOPS[next].floor !== STOPS[run.stop].floor;
  if (!newFloor) return { ...run, stop: next };
  const maxHp = run.maxHp + rule(run, STOPS[next].floor, 'floorMaxHp');
  return { ...run, stop: next, maxHp, hp: maxHp };
}

function playRun(index, seed, career) {
  let run = newRun(index, seed, career);
  const rec = { fighterId: run.fighterId, seed, stops: 0, kinds: {}, events: [], beatsSeen: [], decisions: 0, steps: 0, eventBeats: 0, forks: 0, bouts: 0, wins: 0, losses: 0, rounds: 0, reelMs: 0, handMerit: 0, autoMerit: 0, fights: [], threadsClosed: 0, closedThreads: [], deskItems: 0, flavor: {} };
  if (RICH) rec.beatsSeen.push(`memo:${run.daily}`);
  let floorShown = -1;
  for (let guard = 0; guard < 600 && run.status === 'active'; guard++) {
    const i = run.stop; const stop = STOPS[i];
    if (RICH && stop.floor !== floorShown) { floorShown = stop.floor; rec.beatsSeen.push(`memo:${run.memos[stop.floor]}`); rec.steps += 1; rec.memoReads = (rec.memoReads ?? 0) + 1; }
    let kind = stop.kind;
    if (typeof kind === 'object') {
      // A fork: two doors for one slot. Orders: "prize" takes the fight door above the HP line; "safer" never does.
      const [a, b] = kind.fork; const fightDoor = [a, b].find(isFight); const paperDoor = [a, b].find((k) => !isFight(k));
      const pref = ['event', 'boon', 'supply', 'vending'];
      kind = fightDoor ? ((FORK === 'prize' && !belowLine(run)) ? fightDoor : paperDoor) : pref.find((k) => k === a || k === b);
      run = { ...run, forks: { ...run.forks, [i]: kind } }; rec.forks += 1; rec.decisions += 1; rec.steps += 1;
      if (!isFight(kind) && run.cases[i]) { const { [i]: _, ...rest } = run.cases; run = { ...run, cases: rest }; }
    }
    rec.stops += 1; rec.kinds[kind] = (rec.kinds[kind] ?? 0) + 1;
    // Flavor: today 12 lines a kind; richer adds 6 per floor for bouts/finds (counted, not written) and a case's own line.
    const flavorPool = (config.flavor[kind === 'break' ? 'infirmary' : kind] ?? ['']).length + (RICH && ['bout', 'boon', 'elite'].includes(kind) ? 6 : 0);
    const flavorKey = RICH && run.cases[i] ? `case:${run.cases[i].id}` : `${kind}:${RICH && ['bout', 'boon', 'elite'].includes(kind) ? (rngFor(run, i, 99).next() < 6 / flavorPool ? `f${stop.floor}-` : '') : ''}${Math.floor(rngFor(run, i, 98).next() * flavorPool)}`;
    (rec.flavor[kind] ??= []).push(flavorKey);

    if (isFight(kind)) {
      let attempt = 0;
      if (run.cases[i]) rec.beatsSeen.push(`case:${run.cases[i].id}`);
      for (;;) {
        const b = playBout(run, i, kind, attempt);
        rec.steps += 1; rec.bouts += 1; rec.rounds += b.rounds; b.won ? rec.wins++ : rec.losses++; rec.reelMs += b.reelMs;
        rec.fights.push({ stop: i, kind, floor: stop.floor, won: b.won, rounds: b.rounds, houseRules: b.houseRules });
        const m = mult[b.difficulty] ?? 1; const baseMerit = (b.won ? result.win.merit : result.loss.merit) * m;
        rec.handMerit += Math.floor(baseMerit * effort); rec.autoMerit += Math.floor(baseMerit * autoShare);
        // The twist's own HP change is paid by the run (a Fire Drill costs real HP).
        const before = { ...run, hp: b.startHp, nextBout: null, floorFought: [...new Set([...run.floorFought, stop.floor])] };
        const winHeal = Math.max(config.winHealShareOfLost, rule(run, stop.floor, 'winHealShare', Math.max, 0));
        const { kit: after, outcome } = kit.afterBout(before, { won: b.won, hpAfter: b.hpAfter }, { winHealShareOfLost: winHeal });
        if (outcome === 'spare') { run = after; attempt += 1; continue; }
        if (outcome === 'out') { run = { ...after, status: 'lost' }; break; }
        run = after;
        const prize = run.cases[i]?.prize;
        if (prize) { const dealt = deal(run, prize, rngFor(run, i, 61)); if (dealt.desk) rec.deskItems += 1; run = apply(run, dealt); }
        if (kind === 'elite') { const keys = RICH ? Math.max(1, rule(run, stop.floor, 'eliteKeys', Math.max, 1)) : 1; for (let k = 0; k < keys; k++) run = { ...run, equipment: [...run.equipment, rngFor(run, i, 6 + k).pick(EQUIPMENT)] }; }
        run = advance(run); break;
      }
      continue;
    }
    rec.steps += 1;
    if (kind === 'infirmary' || kind === 'break') {
      const extra = rule(run, stop.floor, 'breakHeal');
      if (!RICH) { run = advance({ ...run, hp: Math.min(run.maxHp, run.hp + config.infirmaryHeal) }); continue; }
      rec.decisions += 1;
      const options = D.BREAK_ROOM.map((o) => ({ ...o, effects: { ...o.effects, hp: (o.effects.hp ?? 0) + extra } }));
      const rng = rngFor(run, i, 2);
      const scored = options.map((o, index) => { const dealt = deal(run, o.effects, rng); const after = apply(run, dealt); return { index, dealt, heal: after.hp - run.hp, v: value(run, after) }; });
      // Orders "Break Room": rest below 70% HP, else the best value.
      const pick = run.hp < 0.7 * run.maxHp ? scored.sort((a, b) => b.heal - a.heal || b.v - a.v)[0] : scored.sort((a, b) => b.v - a.v)[0];
      run = apply(run, pick.dealt);
      rec.beatsSeen.push(`break:${options[pick.index].id}`);
      if (rule(run, stop.floor, 'breakFind', (a, b) => a || b, false)) { run = takeFind(run, i, rec, 3); }
      run = advance(run); continue;
    }
    if (kind === 'event') {
      const incident = incidentFor(run, i, career);
      rec.events.push(incident.id); rec.beatsSeen.push(`incident:${incident.id}`);
      run = { ...run, eventsSeen: [...run.eventsSeen, incident.id] };
      const rng = rngFor(run, i, 4);
      const mode = orders.defaultOrders(STYLE).choices.incident === 'gamble' && !belowLine(run) ? 'gamble' : 'safe';
      let beat = incident.choices;
      for (let depth = 0; depth < 3; depth++) {
        rec.decisions += 1; rec.eventBeats += 1; if (depth > 0) rec.steps += 1;
        const scored = scoreBeat(run, beat, rng, mode);
        const carries = (e) => e.dealt && (e.dealt.flag || (incident.thread && e.dealt.desk));
        const follow = THREADS === 'follow' && incident.thread && !belowLine(run) ? scored.filter(carries) : [];
        const best = follow.length ? pickBest(follow, mode) : pickBest(scored, mode);
        if (best.then) { beat = best.then.choices; continue; }
        let dealt = best.dealt;
        if (dealt.gamble) dealt = kit.settleGamble(dealt, rngFor(run, i, 7 + depth).next() < dealt.gamble.chance).effects;
        if (dealt.desk) rec.deskItems += 1;
        run = apply(run, dealt);
        if (incident.thread && incident.part === 3 && dealt.desk) { rec.threadsClosed += 1; rec.closedThreads.push(incident.thread); rec.beatsSeen.push(`thread:${incident.thread}`); }
        break;
      }
      run = advance(run); continue;
    }
    // Finds, the closet and vending.
    run = takeFind(run, i, rec, null, kind);
    run = advance(run);
  }
  const floors = run.status === 'won' ? FLOORS.length : STOPS[Math.min(run.stop, STOPS.length - 1)].floor;
  const passed = run.status === 'won';
  const commendation = floors * cmd.meritPerFloorCleared + (passed ? cmd.pass.merit : 0) + rec.threadsClosed * THREAD_MERIT;
  rec.status = run.status; rec.floorReached = passed ? FLOORS.length : STOPS[run.stop].floor + 1; rec.floorsCleared = floors;
  rec.handMerit += commendation; rec.autoMerit += Math.floor(commendation * autoShare);
  rec.desk = run.desk;
  const sec = Object.entries(rec.kinds).filter(([k]) => !isFight(k)).reduce((s, [k, n]) => s + (k === 'event' ? 0 : n * (HAND_STOP_SEC[k] ?? 15)), 0) + rec.eventBeats * HAND_STOP_SEC.eventBeat + rec.forks * HAND_STOP_SEC.fork + (rec.memoReads ?? 0) * HAND_STOP_SEC.memo;
  rec.handMinutes = rec.bouts * HAND_BOUT_MIN + sec / 60;
  rec.watchMinutes = (rec.reelMs + rec.steps * WATCH_STEP_MS) / 60000;
  rec.watch2xMinutes = (rec.reelMs / 2 + rec.steps * WATCH_STEP_MS) / 60000;
  rec.briefMinutes = (rec.steps * BRIEF_STEP_MS) / 60000;
  return rec;
}

function takeFind(run, i, rec, forceCount, kind = 'boon') {
  const floor = STOPS[i].floor;
  const rng = kit.offerRng(run.seed, i, 0, 2);
  let offers;
  if (kind === 'supply' || kind === 'vending') {
    const count = Math.max(1, config.offers + rule(run, floor, 'closetOffers'));
    const cost = kind === 'vending' ? Math.max(1, config.vendingHpCost + rule(run, floor, 'vendingCost')) : undefined;
    offers = kit.dealCardOffers(rng, count, { edition: EDITION, vendingCost: cost });
  } else offers = kit.dealFinds(run, rng, BOONS, forceCount ?? (config.offers + rule(run, floor, 'offers')), new Set(), EDITION);
  rec.decisions += 1;
  const takeInto = (r, offer) => {
    const added = ADDED_FIND.get(offer.boon);
    if (!added) return kit.takeOfferInto(r, offer);
    const base = { ...r, picks: [...r.picks, offer.boon] };
    return apply(base, deal(base, added.effects, rngFor(r, i, 30 + offers.indexOf(offer))));
  };
  const o = orders.defaultOrders(STYLE).choices;
  let valued = offers.map((offer, index) => { const after = takeInto(run, offer); return { index, offer, after, v: value(run, after), heal: after.hp - run.hp }; }).filter((e) => kit.canAfford(run, e.offer));
  if (kind === 'supply' && o.supply === 'skip') valued = [];
  if (kind === 'vending') valued = o.vending === 'never' ? [] : valued.filter((e) => e.after.hp >= orders.AUTO_CONTINUE.vendingAbove * run.maxHp);
  const chosen = (kind === 'boon' && belowLine(run) ? valued.sort((a, b) => b.heal - a.heal || b.v - a.v) : valued.sort((a, b) => b.v - a.v || a.index - b.index))[0];
  for (const offer of offers) rec.beatsSeen.push(`find:${offer.boon}`);
  if (!chosen || chosen.v <= 0) return run;
  if (chosen.after.desk.length > run.desk.length) rec.deskItems += 1;
  return chosen.after;
}

// ---------- The career: one player's runs in order ----------
const t0 = Date.now();
const seedRng = new Rng(SEED);
const career = { runsDone: 0, seen: {}, beats: new Set(), closed: {} };
const runs = [];
for (let n = 0; n < RUNS; n++) {
  const seed = (seedRng.next() * 2 ** 31) >>> 0 || 1;
  const rec = playRun(n, seed, career);
  rec.newBeats = [...new Set(rec.beatsSeen)].filter((b) => !career.beats.has(b)).length;
  for (const b of rec.beatsSeen) career.beats.add(b);
  for (const e of rec.events) career.seen[e] = (career.seen[e] ?? 0) + 1;
  for (const t of rec.closedThreads) career.closed[t] = (career.closed[t] ?? 0) + 1;
  career.runsDone += 1;
  runs.push(rec);
  if (process.env.VERBOSE) console.error(n, rec.status, rec.floorReached, rec.events.length, rec.desk.join(','));
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r1 = (x) => Math.round(x * 10) / 10;
const windows = [];
for (let i = 0; i + 10 <= runs.length; i += 10) {
  const seen = runs.slice(i, i + 10).flatMap((r) => r.events);
  windows.push({ shown: seen.length, distinct: new Set(seen).size, repeats: seen.length - new Set(seen).size });
}
let firstAll = null; { const s = new Set(); const pool = INCIDENTS.length; runs.forEach((r, i) => { r.events.forEach((e) => s.add(e)); if (firstAll === null && s.size === pool) firstAll = i + 1; }); }
const flavor = {};
for (const kind of new Set(runs.flatMap((r) => Object.keys(r.flavor)))) {
  const n = runs.reduce((s, r) => s + (r.flavor[kind]?.length ?? 0), 0), d = runs.reduce((s, r) => s + new Set(r.flavor[kind] ?? []).size, 0);
  flavor[kind] = n ? r1(100 * (n - d) / n) : 0;
}
const byFloorLoss = {}; for (const r of runs) if (r.status === 'lost') byFloorLoss[r.floorReached] = (byFloorLoss[r.floorReached] ?? 0) + 1;
const lossKind = {}; for (const r of runs) for (const f of r.fights) if (!f.won) lossKind[f.kind] = (lossKind[f.kind] ?? 0) + 1;
const passedRuns = runs.filter((r) => r.status === 'won');
const summary = {
  variant: VARIANT, bouts: BOUTS, style: STYLE, fork: RICH ? FORK : null, runs: RUNS, seconds: r1((Date.now() - t0) / 1000),
  plan: { stops: STOPS.length, forks: STOPS.filter((s) => typeof s.kind === 'object').length, incidentPool: INCIDENTS.length, threads: RICH ? 4 : 0, memos: RICH ? D.MEMOS.length : 0, cases: RICH ? D.CASES.length : 0, deskItems: RICH ? D.DESK.length : 0 },
  passRate: r1(100 * passedRuns.length / RUNS),
  floorReached: { mean: r1(mean(runs.map((r) => r.floorReached))), median: pct(runs.map((r) => r.floorReached), 0.5) },
  lostOnFloor: byFloorLoss, lossesByKind: lossKind,
  stopsSeen: { mean: r1(mean(runs.map((r) => r.stops))), median: pct(runs.map((r) => r.stops), 0.5) },
  boutsPerRun: r1(mean(runs.map((r) => r.bouts))), boutsPassedRun: r1(mean(passedRuns.map((r) => r.bouts))), winRate: r1(100 * mean(runs.map((r) => r.wins / (r.bouts || 1)))), roundsPerBout: r1(mean(runs.map((r) => r.rounds / (r.bouts || 1)))),
  eventStopsPerRun: r1(mean(runs.map((r) => r.events.length))), eventStopsPassedRun: r1(mean(passedRuns.map((r) => r.events.length))),
  distinctEventsPerRun: r1(mean(runs.map((r) => new Set(r.events).size))),
  eventBeatsPerRun: r1(mean(runs.map((r) => r.eventBeats))),
  eventRepeatsPer10Runs: windows.length ? { shownPer10: r1(mean(windows.map((w) => w.shown))), distinctPer10: r1(mean(windows.map((w) => w.distinct))), repeatsPer10: r1(mean(windows.map((w) => w.repeats))), repeatShare: r1(100 * mean(windows.map((w) => w.repeats / (w.shown || 1)))) } : null,
  repeatsInsideOneRun: r1(mean(runs.map((r) => r.events.length - new Set(r.events).size))),
  runsToSeeWholeEventPool: firstAll,
  threadsClosedPerRun: r1(mean(runs.map((r) => r.threadsClosed))), threadsClosedPassedRun: r1(mean(passedRuns.map((r) => r.threadsClosed))),
  deskItemsPerRun: r1(mean(runs.map((r) => r.desk.length))),
  decisionsPerRun: r1(mean(runs.map((r) => r.decisions))), decisionsPassedRun: r1(mean(passedRuns.map((r) => r.decisions))),
  distinctContentPerRun: r1(mean(runs.map((r) => new Set(r.beatsSeen).size))),
  newContentPerRun: { runs1to10: r1(mean(runs.slice(0, 10).map((r) => r.newBeats))), runs11to30: r1(mean(runs.slice(10, 30).map((r) => r.newBeats))), runs31to60: r1(mean(runs.slice(30, 60).map((r) => r.newBeats))) },
  flavorRepeatShareInRun: flavor,
  houseRuleBoutShare: r1(100 * mean(runs.flatMap((r) => r.fights.map((f) => (f.houseRules?.length ? 1 : 0))))),
  minutes: { hand: r1(mean(runs.map((r) => r.handMinutes))), handPassedRun: r1(mean(passedRuns.map((r) => r.handMinutes))), autoWatch1x: r1(mean(runs.map((r) => r.watchMinutes))), autoWatch1xPassed: r1(mean(passedRuns.map((r) => r.watchMinutes))), autoWatch2x: r1(mean(runs.map((r) => r.watch2xMinutes))), autoBriefSec: r1(60 * mean(runs.map((r) => r.briefMinutes))) },
  decisionsPerHandHour: r1(mean(runs.map((r) => r.decisions)) / (mean(runs.map((r) => r.handMinutes)) / 60)),
  newContentPerHandHourRuns1to10: r1(mean(runs.slice(0, 10).map((r) => r.newBeats)) / (mean(runs.slice(0, 10).map((r) => r.handMinutes)) / 60)),
  merit: { handPerRun: Math.round(mean(runs.map((r) => r.handMerit))), handPassedRun: Math.round(mean(passedRuns.map((r) => r.handMerit))), handPerHour: Math.round(mean(runs.map((r) => r.handMerit)) / (mean(runs.map((r) => r.handMinutes)) / 60)), autoPerRun: Math.round(mean(runs.map((r) => r.autoMerit))), autoPassedRun: Math.round(mean(passedRuns.map((r) => r.autoMerit))), timesheetDaily: packs.timesheet.dailyMerit, timesheetDaysPerPassedAutoRun: r1(mean(passedRuns.map((r) => r.autoMerit)) / packs.timesheet.dailyMerit) },
};
console.log(JSON.stringify(summary, null, 2));
if (arg('dump')) (await import('node:fs')).writeFileSync(arg('dump'), JSON.stringify(runs.map(({ fights, flavor, beatsSeen, ...r }) => ({ ...r, fights: fights.map((f) => `${f.floor + 1}${f.kind[0]}${f.won ? 'W' : 'L'}`).join(' ') })), null, 1));
