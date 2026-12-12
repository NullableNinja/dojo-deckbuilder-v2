// Corporate Ladder half-floors (mezzanines) simulator. Read-only against the repo: it imports the real run bookkeeping
// (app/field-test.ts), the real Standing Orders (app/ladder-orders.ts), the run kit (app/run-kit.ts) and plays every bout
// on the engine exactly as app/ladder-bout.ts autoBattle does. The mezzanine content comes from ../data/half-floors.json.
//
// --mode=off   today's Ladder (must reproduce the audit's sim/ladder-sim.mjs numbers: same seeds, same code paths)
// --mode=on    today's seven floors, plus a mezzanine (Floor N½) before floors 2-7, the office deck grown by 6, Petty Cash
// --bouts=real|win   real engine bouts, or every bout won at no cost (the most content a clearing player sees)
// --lane=rich-above-line|quiet   Standing Orders at the fork; --shop=style|save; --policy=line|worst (incident rule)
// Usage: node --experimental-strip-types half-sim.mjs --runs=60 --mode=on --bouts=real --style=balanced --seed=1
const REPO = process.env.REPO ?? '/home/user/dojo-v2-check3';
const ft = await import(`${REPO}/app/field-test.ts`);
const orders = await import(`${REPO}/app/ladder-orders.ts`);
const kit = await import(`${REPO}/app/run-kit.ts`);
const { EngineSession } = await import(`${REPO}/app/engine-session.ts`);
const { coachedPolicy, difficultyPolicy } = await import(`${REPO}/engine/difficulty.mjs`);
const { AUTO_STYLES, autoStyleById } = await import(`${REPO}/app/auto-styles.ts`);
const { reelBeats, BEAT_MS } = await import(`${REPO}/app/bout-reel.ts`);
const { withEdition } = await import(`${REPO}/app/editions.ts`);
const { Rng } = await import(`${REPO}/engine/rng.mjs`);
const { readFileSync, writeFileSync } = await import('node:fs');
const HERE = new URL('.', import.meta.url).pathname;
const config = JSON.parse(readFileSync(`${REPO}/content/field-test.json`, 'utf8'));
const packs = JSON.parse(readFileSync(`${REPO}/content/packs.json`, 'utf8')).earnRules;
const HF = JSON.parse(readFileSync(`${HERE}../data/half-floors.json`, 'utf8'));

const arg = (name, fallback) => { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.split('=')[1] : fallback; };
const RUNS = Number(arg('runs', 60));
const MODE = arg('mode', 'on');
const BOUTS = arg('bouts', 'real');
const STYLE = arg('style', 'balanced');
const SEED = Number(arg('seed', 1));
const LANE = arg('lane', 'rich-above-line');
const SHOP = arg('shop', 'style');
const POLICY = arg('policy', 'line');
const ON = MODE === 'on';
const HP_FROM = Number(arg('hpFrom', 99)), HP_ADD = Number(arg('hpAdd', 0));
const TABLE = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, 'first-printing');
const EDITION = 'first-printing';

// Time model (same as the audit): hand bout 9 min; hand stop seconds; Watch = reel + 700 ms a step; Brief = 160 ms a step.
const HAND_BOUT_MIN = Number(arg('handBoutMin', 9));
const HAND_STOP_SEC = { boon: 20, supply: 20, vending: 20, event: 30, infirmary: 8, landing: 30, door: 30, wager: 30, errand: 30, payoff: 20, breakroom: 20, shop: 45, fork: 5 };
const WATCH_STEP_MS = 700, BRIEF_STEP_MS = 160, REEL_OPEN_MS = 700, REEL_CLOSE_MS = 1500;
const mult = packs.difficultyMeritMultipliers, effort = packs.eventMeritMultipliers['field-test'];
const autoShare = packs.tables.find((t) => t.id === 'auto-battle').meritShare;
const result = packs.matchResults, cmd = packs.fieldTestRun;
const AC = orders.AUTO_CONTINUE;
const VALUE = HF.orders.value;

// ---------- Content ----------
const OFFICE = [...config.events.map((e) => ({ ...e, deck: 'office' })), ...HF.incidents.filter((e) => e.deck === 'office')];
const deck = (name) => HF.incidents.filter((e) => e.deck === name);
const EVENT_POOL = ON ? [...OFFICE, ...['landing', 'door', 'wager', 'errand', 'payoff'].flatMap(deck)] : config.events;
const MEZZ = HF.mezzanines;

// ---------- Bouts (app/ladder-bout.ts autoBattle, with a setup we may adjust) ----------
function seatPolicy(mine, theirs) {
  const seatOf = (game) => game.pendingChoice ? game.pendingChoice.playerId : game.activePlayer;
  return { chooseAction: (game, legal) => (seatOf(game) === 0 ? mine : theirs).chooseAction(game, legal), chooseChoice: (game, pending) => (pending.playerId === 0 ? mine : theirs).chooseChoice(game, pending) };
}
const yourPolicy = (styleId) => coachedPolicy(AUTO_STYLES.base, autoStyleById(styleId).habits, { peeksAtHand: AUTO_STYLES.peeksAtHand });
function playBout(setup) {
  if (BOUTS === 'win') return { won: true, hpAfter: setup.position.seats[0].hp, rounds: 0, beats: [] };
  const policy = seatPolicy(yourPolicy(STYLE), difficultyPolicy(setup.difficulty));
  const session = new EngineSession({ mode: 'quick-duel', seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: 'field-test', table: TABLE, difficulty: setup.difficulty, position: setup.position, event: setup.event }, policy);
  const game = session.game;
  const hpNow = () => [game.players[0].hp, game.players[1].hp];
  const start = hpNow(); const snapshots = [];
  for (let guard = 0; guard < 3000 && session.game.winner === null; guard += 1) { session.stepBots(200); snapshots.push({ events: game.events.length, hp: hpNow() }); }
  const beats = reelBeats({ events: game.events, snapshots, start, winner: game.winner, reason: game.reason });
  return { won: game.winner === 0, hpAfter: game.players[0].hp, rounds: game.round, beats };
}

// ---------- Extended effects: Petty Cash, quest flags, one-bout edges, rerolls ----------
const NUMERIC = ['hp', 'maxHp', 'focus', 'spare', 'cash', 'rerolls'];
function settle(dealt, lucky) {
  if (!dealt.gamble) return dealt;
  const { gamble, ...rest } = dealt; const outcome = lucky ? gamble.win : gamble.lose;
  const merged = { ...rest, ...outcome };
  for (const key of NUMERIC) if (rest[key] !== undefined || outcome[key] !== undefined) merged[key] = (rest[key] ?? 0) + (outcome[key] ?? 0);
  return merged;
}
function applyExt(run, dealt) {
  let next = kit.applyEffects(run, dealt);
  next = { ...next, cash: Math.max(0, (run.cash ?? 0) + (dealt.cash ?? 0)), flags: [...(run.flags ?? [])], edges: [...(run.edges ?? [])] };
  if (dealt.flag) next.flags.push(dealt.flag);
  if (dealt.unflag) next.flags = next.flags.filter((f) => f !== dealt.unflag);
  if (dealt.edge) next.edges.push(dealt.edge);
  if (dealt.rerolls) next.rerolls = (run.rerolls ?? 0) + dealt.rerolls;
  return next;
}
const affordable = (run, effects) => (effects.cash ?? 0) >= 0 || (run.cash ?? 0) >= -effects.cash;
function extValue(before, after) {
  const edgeValue = (edges) => edges.reduce((s, e) => s + (e.focus ?? 0) * VALUE.edgeFocus + -(e.opponentHp ?? 0) * VALUE.edgeOpponentHp, 0);
  return orders.gainValue(before, after, STYLE) + VALUE.cash * ((after.cash ?? 0) - (before.cash ?? 0)) + VALUE.flag * ((after.flags?.length ?? 0) - (before.flags?.length ?? 0)) + edgeValue(after.edges ?? []) - edgeValue(before.edges ?? []) + 3 * ((after.rerolls ?? 0) - (before.rerolls ?? 0));
}
const belowLine = (run) => run.hp < AC.hpLine * run.maxHp;

/** Standing Orders' incident choice. 'worst': today's rule (best worst-case HP). 'line': best value among choices whose worst case stays above the HP line. */
function pickChoice(run, choices) {
  const scored = choices.map((choice, index) => {
    const outs = choice.dealt.gamble ? [{ p: choice.dealt.gamble.chance, after: applyExt(run, settle(choice.dealt, true)) }, { p: 1 - choice.dealt.gamble.chance, after: applyExt(run, settle(choice.dealt, false)) }] : [{ p: 1, after: applyExt(run, choice.dealt) }];
    return { index, ok: affordable(run, choice.dealt), worstHp: Math.min(...outs.map((o) => o.after.hp)), expected: outs.reduce((s, o) => s + o.p * extValue(run, o.after), 0) };
  }).filter((s) => s.ok);
  const byKeys = (items, ...keys) => [...items].sort((a, b) => { for (const k of keys) { const d = k(b) - k(a); if (d) return d; } return a.index - b.index; })[0];
  if (POLICY === 'worst') return byKeys(scored, (s) => s.worstHp, (s) => s.expected).index;
  const line = AC.hpLine * run.maxHp;
  const safe = scored.filter((s) => s.worstHp >= line);
  return safe.length ? byKeys(safe, (s) => s.expected).index : byKeys(scored, (s) => s.worstHp, (s) => s.expected).index;
}

/** Deal an incident's choices from the run's seed, play the orders' choice, roll a gamble. */
function resolveIncident(run, incident, key) {
  const rng = kit.stepRng(run.seed, key, 4);
  const choices = incident.choices.map((c) => ({ label: c.label, dealt: kit.dealEffects(run, c.effects, rng, EDITION) }));
  const index = pickChoice(run, choices);
  const lucky = kit.stepRng(run.seed, key, 7).next() < (choices[index].dealt.gamble?.chance ?? 0);
  const after = applyExt({ ...run, eventsSeen: [...(run.eventsSeen ?? []), incident.id] }, settle(choices[index].dealt, lucky));
  return { run: after, choice: choices[index].label };
}
function drawIncident(run, pool, key) {
  const fresh = pool.filter((e) => !(run.eventsSeen ?? []).includes(e.id));
  return kit.stepRng(run.seed, key, 5).pick(fresh.length ? fresh : pool);
}

// ---------- Main floor: advance as app/field-test.ts does ----------
function advance(run) {
  const next = run.stop + 1;
  if (next >= ft.STOPS.length) return { ...run, stop: next, status: 'won' };
  const newFloor = config.newFloorFullHeal && ft.STOPS[next].floor !== ft.STOPS[run.stop]?.floor;
  return { ...run, stop: next, hp: newFloor ? run.maxHp : run.hp };
}

// ---------- Mezzanine ----------
const mezzKey = (m, pos, salt = 0) => 10000 + m.floor * 100 + pos * 7 + salt;
function enterMezzanine(run, floor) {
  const place = MEZZ.find((m) => m.before === floor);
  if (!place) return run;
  const layout = kit.stepRng(run.seed, 9000 + floor, 1).pick(HF.mezzanineShape.layouts);
  return { ...run, mezz: { floor, place: place.id, layout: layout.id, lane: null, pos: 0, last: floor === Math.max(...MEZZ.map((m) => m.before)) } };
}
function mezzPath(m) {
  const layout = HF.mezzanineShape.layouts.find((l) => l.id === m.layout);
  const lane = layout.lanes.find((l) => l.id === m.lane);
  return [...HF.mezzanineShape.head, ...(lane ? lane.stops : [{ kind: 'fork' }]), ...HF.mezzanineShape.tail];
}
function nextBoss(run, floor) { const index = ft.STOPS.findIndex((s) => s.floor === floor && s.kind === 'boss'); return ft.opponentFor({ ...run, stop: index }); }

function mezzStep(run, rec) {
  const m = run.mezz; const path = mezzPath(m); const here = path[m.pos];
  const move = (r) => { const pos = m.pos + 1; return pos >= mezzPath({ ...m }).length ? { ...r, mezz: null } : { ...r, mezz: { ...m, ...(r.mezz ?? {}), pos } }; };
  const visit = (kind) => { rec.stops += 1; rec.kinds[kind] = (rec.kinds[kind] ?? 0) + 1; rec.handSec += HAND_STOP_SEC[kind] ?? 20; rec.steps += 1; };
  if (here.kind === 'fork') {
    // Choose a lane on Standing Orders: the fight lane while above the HP line, else the quiet lane.
    const layout = HF.mezzanineShape.layouts.find((l) => l.id === m.layout);
    const wantFight = LANE === 'rich-above-line' && !belowLine(run);
    const lane = layout.lanes.find((l) => l.tags.includes(wantFight ? 'fight' : 'quiet')) ?? layout.lanes[0];
    rec.lanes[lane.tags.includes('fight') ? 'fight' : 'quiet'] += 1; rec.handSec += HAND_STOP_SEC.fork; rec.steps += 1;
    // The fork is not a stop: replace it with the lane's first stop.
    return { ...run, mezz: { ...m, lane: lane.id } };
  }
  if (here.kind === 'event') {
    let incident; const key = mezzKey(m, m.pos);
    if (here.deck === 'landing' || here.deck === 'door') {
      // A quest's payoff takes the stop: at this door, or at the next landing for an errand carried up a floor.
      const due = (run.pending ?? []).find((p) => (here.deck === 'door' ? p.at === 'door' && p.floor === m.floor : p.at === 'next-landing' && p.floor < m.floor) && (run.flags ?? []).includes(p.flag));
      if (due) { incident = HF.incidents.find((e) => e.deck === 'payoff' && e.requires === due.flag); run = { ...run, pending: run.pending.filter((p) => p !== due) }; rec.questsDone += 1; }
    }
    if (!incident) {
      let pool = deck(here.deck);
      if (here.deck === 'landing') pool = pool.filter((e) => !e.places || e.places.includes(m.place));
      if (here.deck === 'errand' && m.last) pool = pool.filter((e) => e.payoff !== 'next-landing');
      incident = drawIncident(run, pool, key);
    }
    const kind = incident.deck === 'payoff' ? 'payoff' : here.deck;
    visit(kind);
    if (here.deck === 'breakroom') rec.rests.push(incident.id); else rec.events.push(incident.id);
    const flagsBefore = run.flags?.length ?? 0;
    let { run: after } = resolveIncident(run, incident, key);
    if (incident.deck === 'errand' && (after.flags?.length ?? 0) > flagsBefore) { after = { ...after, pending: [...(after.pending ?? []), { flag: after.flags.at(-1), at: incident.payoff, floor: m.floor }] }; rec.questsTaken += 1; }
    return move(after);
  }
  if (here.kind === 'shop') {
    visit('shop');
    const shop = kit.stepRng(run.seed, mezzKey(m, m.pos), 11).pick(HF.shops);
    rec.shops.push(shop.id);
    const rng = kit.stepRng(run.seed, mezzKey(m, m.pos), 12);
    const stock = kit.pickWeighted(rng, shop.stock, shop.offers).map((item) => ({ ...item, dealt: { ...kit.dealEffects(run, item.effects, rng, EDITION), cash: -item.price } }));
    let bought = true; const left = [...stock];
    while (SHOP === 'style' && bought) {
      bought = false;
      const options = left.map((item) => ({ item, value: extValue(run, applyExt(run, { ...item.dealt, cash: 0 })) })).filter((o) => o.value > o.item.price * VALUE.cash * 0.5 && (run.cash ?? 0) >= o.item.price).sort((a, b) => b.value / b.item.price - a.value / a.item.price);
      if (options.length) { const { item } = options[0]; run = applyExt(run, item.dealt); left.splice(left.indexOf(item), 1); rec.bought += 1; rec.cashSpent += item.price; rec.steps += 1; bought = true; }
    }
    return move(run);
  }
  if (here.kind === 'boon') {
    visit('boon');
    const rng = kit.stepRng(run.seed, mezzKey(m, m.pos), 2);
    const offers = kit.dealFinds(run, rng, ft.BOONS, config.offers, new Set(), EDITION);
    const valued = offers.map((offer, index) => { const after = kit.takeOfferInto(run, offer); return { index, offer, value: orders.gainValue(run, after, STYLE), heal: after.hp - run.hp }; });
    const chosen = [...valued].sort((a, b) => (belowLine(run) ? b.heal - a.heal : 0) || b.value - a.value || a.index - b.index)[0];
    return move(chosen && chosen.value > 0 ? kit.takeOfferInto(run, chosen.offer) : run);
  }
  if (here.kind === 'rival') {
    visit('rival');
    const variant = kit.stepRng(run.seed, mezzKey(m, m.pos), 13).pick(HF.rival.variants);
    const rng = kit.stepRng(run.seed, mezzKey(m, m.pos), 14);
    const beaten = [...new Set(run.bouts.filter((b) => b.won).map((b) => b.opponentId))];
    const others = kit.FIGHTERS.filter((id) => id !== run.fighterId);
    const opponentId = variant.opponent === 'beaten-this-run' && beaten.length ? rng.pick(beaten) : variant.opponent === 'next-boss' ? nextBoss(run, m.floor) : rng.pick(others);
    const floor = ft.FLOORS[m.floor]; const hp = floor.opponentHp + (variant.hpBonus ?? 0) + (variant.bossHp ? floor.bossHpBonus : 0) + (m.floor >= HP_FROM ? HP_ADD : 0);
    const theirs = { maxHp: hp, hp, focus: variant.opponentFocus ?? 0, ...(variant.opponentEquipment ? { equipment: [rng.pick(kit.equipmentFor(EDITION)).catalogId] } : {}) };
    const setup = { fighterId: run.fighterId, opponentId, seed: (rng.next() * 2 ** 31) >>> 0 || 1, difficulty: kit.stepUp(floor.difficulty, variant.difficultyStep ?? 0), position: { seats: [kit.seatPosition(run), theirs] }, event: { kind: 'field-test', id: `${run.id}:rival:${m.floor}` } };
    const bout = playBout(setup);
    rec.rivals += 1; rec.rounds += bout.rounds; rec.reelMs += REEL_OPEN_MS + REEL_CLOSE_MS + bout.beats.reduce((s, b) => s + BEAT_MS[b.kind], 0);
    rec.handSec += HAND_BOUT_MIN * 60 - (HAND_STOP_SEC.rival ?? 20);
    if (bout.won) {
      rec.rivalWins += 1;
      const healed = kit.afterBout(run, { won: true, hpAfter: bout.hpAfter }, config).kit;
      const reward = kit.dealEffects(healed, variant.win, rng, EDITION);
      return move(applyExt(healed, { ...reward, cash: (reward.cash ?? 0) + HF.pettyCash.perWin.rival }));
    }
    return move({ ...run, hp: Math.max(1, Math.ceil(HF.rival.lossHpShare * run.maxHp)) });
  }
  throw new Error(`unknown mezzanine stop ${here.kind}`);
}

// ---------- One run ----------
const seedRng = new Rng(SEED);
const fighters = kit.FIGHTERS;
const ordersDefault = { ...orders.defaultOrders(STYLE) };

function playRun(index) {
  const fighterId = fighters[index % fighters.length];
  const seed = (seedRng.next() * 2 ** 31) >>> 0 || 1;
  let run = { ...ft.newRun(fighterId, seed, '2026-12-12T00:00:00.000Z'), cash: HF.pettyCash.start, flags: [], edges: [], pending: [], mezz: null };
  const rec = { fighterId, seed, stops: 0, kinds: {}, events: [], rests: [], shops: [], bouts: 0, wins: 0, rivals: 0, rivalWins: 0, rounds: 0, reelMs: 0, steps: 0, handSec: 0, handMerit: 0, autoMerit: 0, fights: [], lanes: { fight: 0, quiet: 0 }, questsTaken: 0, questsDone: 0, bought: 0, cashSpent: 0, cashEarned: 0, mezzanines: 0 };
  let lastStop = -1;
  for (let guard = 0; guard < 600 && run.status === 'active'; guard += 1) {
    if (run.mezz) { if (run.mezz.pos === 0 && !run.mezz.counted) { rec.mezzanines += 1; run = { ...run, mezz: { ...run.mezz, counted: true } }; } run = mezzStep(run, rec); continue; }
    const stop = ft.currentStop(run);
    if (run.stop !== lastStop) {
      lastStop = run.stop; rec.stops += 1; rec.kinds[stop.kind] = (rec.kinds[stop.kind] ?? 0) + 1;
      if (!ft.isFight(stop.kind)) rec.handSec += HAND_STOP_SEC[stop.kind] ?? 15;
      if (!ON && stop.kind === 'event') rec.events.push(ft.incidentFor(run).id);
    }
    const floorBefore = stop.floor;
    if (ON && stop.kind === 'event') {
      const incident = drawIncident(run, OFFICE, run.stop);
      rec.events.push(incident.id); rec.steps += 1;
      run = advance(resolveIncident(run, incident, run.stop).run);
    } else if (ft.isFight(stop.kind)) {
      rec.steps += 1;
      const setup = structuredClone(ft.boutSetup(run));
      // One-bout edges from incidents (ON only): your Focus, their HP or Focus, for the next bout or the next floor boss.
      const using = (run.edges ?? []).filter((e) => e.on === 'any' || (e.on === 'boss' && stop.kind === 'boss'));
      for (const e of using) { const [mine, theirs] = setup.position.seats; mine.focus += e.focus ?? 0; theirs.maxHp = Math.max(1, theirs.maxHp + (e.opponentHp ?? 0)); theirs.hp = theirs.maxHp; theirs.focus = (theirs.focus ?? 0) + (e.opponentFocus ?? 0); }
      if (using.length) run = { ...run, edges: run.edges.filter((e) => !using.includes(e)) };
      // Optional back-half retune (--hpFrom=floor index, --hpAdd=HP): tougher floors to answer the mezzanines' extra power.
      if (stop.floor >= HP_FROM) { const theirs = setup.position.seats[1]; theirs.maxHp += HP_ADD; theirs.hp = theirs.maxHp; }
      const bout = playBout(setup);
      rec.bouts += 1; rec.rounds += bout.rounds; bout.won ? rec.wins++ : 0;
      rec.fights.push({ stop: run.stop, kind: stop.kind, floor: stop.floor, won: bout.won });
      rec.reelMs += REEL_OPEN_MS + REEL_CLOSE_MS + bout.beats.reduce((s, b) => s + BEAT_MS[b.kind], 0);
      rec.handSec += HAND_BOUT_MIN * 60;
      const base = (bout.won ? result.win.merit : result.loss.merit) * (mult[setup.difficulty] ?? 1);
      rec.handMerit += Math.floor(base * effort); rec.autoMerit += Math.floor(base * autoShare);
      const cashBefore = run.cash;
      run = ft.recordBout(run, { stop: run.stop, won: bout.won, hpAfter: bout.hpAfter, opponentId: setup.opponentId, auto: true });
      if (ON && bout.won) { const earned = HF.pettyCash.perWin[stop.kind] ?? 0; run = { ...run, cash: (cashBefore ?? 0) + earned }; rec.cashEarned += earned; }
    } else {
      const step = orders.decide(run, run.orders ?? ordersDefault, { handFloor: 99, timesheetFull: false, unpaid: false, ack: run.stop });
      rec.steps += 1;
      if (step.kind === 'stop') { if (step.reason === 'run-over') break; throw new Error(`unexpected stop ${step.reason} at ${run.stop}`); }
      run = orders.applyStep(run, step);
    }
    const now = ft.currentStop(run);
    if (ON && run.status === 'active' && now && now.floor !== floorBefore) run = enterMezzanine(run, now.floor);
  }
  const floors = ft.floorsCleared(run);
  const passed = run.status === 'won';
  const commendation = floors * cmd.meritPerFloorCleared + (passed ? cmd.pass.merit : 0);
  rec.status = run.status; rec.floorReached = ft.floorReached(run); rec.floorsCleared = floors;
  rec.handMerit += commendation; rec.autoMerit += Math.floor(commendation * autoShare);
  rec.handMinutes = rec.handSec / 60;
  rec.watchMinutes = (rec.reelMs + rec.steps * WATCH_STEP_MS) / 60000;
  rec.watch2xMinutes = (rec.reelMs / 2 + rec.steps * WATCH_STEP_MS) / 60000;
  rec.briefMinutes = (rec.steps * BRIEF_STEP_MS) / 60000;
  rec.cashLeft = run.cash ?? 0; rec.maxHpEnd = run.maxHp; rec.addedEnd = run.added.length; rec.equipEnd = run.equipment.length;
  return rec;
}

const t0 = Date.now();
const runs = Array.from({ length: RUNS }, (_, i) => playRun(i));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r1 = (x) => Math.round(x * 10) / 10;
const windows = (pick) => { const out = []; for (let i = 0; i + 10 <= runs.length; i += 10) { const seen = runs.slice(i, i + 10).flatMap(pick); out.push({ shown: seen.length, distinct: new Set(seen).size, repeats: seen.length - new Set(seen).size }); } return out; };
const summarize = (w) => w.length ? { windows: w.length, shownPer10: r1(mean(w.map((x) => x.shown))), distinctPer10: r1(mean(w.map((x) => x.distinct))), repeatsPer10: r1(mean(w.map((x) => x.repeats))), repeatShare: r1(100 * mean(w.map((x) => x.repeats / (x.shown || 1)))) } : null;
const firstAll = (pick, size) => { const s = new Set(); for (let i = 0; i < runs.length; i += 1) { pick(runs[i]).forEach((e) => s.add(e)); if (s.size >= size) return i + 1; } return `not within ${runs.length} (${s.size}/${size})`; };
const inRunRepeats = mean(runs.map((r) => r.events.length - new Set(r.events).size));
const byFloorLoss = {}; for (const r of runs) if (r.status === 'lost') byFloorLoss[r.floorReached] = (byFloorLoss[r.floorReached] ?? 0) + 1;
const lossKind = {}; for (const r of runs) for (const f of r.fights) if (!f.won) lossKind[f.kind] = (lossKind[f.kind] ?? 0) + 1;
const passedRuns = runs.filter((r) => r.status === 'won');
const nonPayoffPool = EVENT_POOL.filter((e) => e.deck !== 'payoff').length;

const summary = {
  mode: MODE, bouts: BOUTS, hpFrom: HP_FROM, hpAdd: HP_ADD, style: STYLE, lane: LANE, shop: SHOP, policy: POLICY, runs: RUNS, seconds: r1((Date.now() - t0) / 1000),
  plan: ON ? { floors: 7, mezzanines: MEZZ.length, mainStops: ft.STOPS.length, mezzanineStopsVisited: MEZZ.length * 6, mezzanineNodesOnMap: MEZZ.length * 8, eventPool: EVENT_POOL.length, eventPoolWithoutPayoffs: nonPayoffPool, breakroomMenus: deck('breakroom').length } : { floors: 7, stops: ft.STOPS.length, eventPool: EVENT_POOL.length },
  passRate: r1(100 * passedRuns.length / RUNS),
  floorReached: { mean: r1(mean(runs.map((r) => r.floorReached))), median: pct(runs.map((r) => r.floorReached), 0.5) },
  lostOnFloor: byFloorLoss, lossesByKind: lossKind,
  stopsSeen: { mean: r1(mean(runs.map((r) => r.stops))), median: pct(runs.map((r) => r.stops), 0.5), passedRun: r1(mean(passedRuns.map((r) => r.stops))) },
  kindsSeenMean: Object.fromEntries([...new Set(runs.flatMap((r) => Object.keys(r.kinds)))].map((k) => [k, r1(mean(runs.map((r) => r.kinds[k] ?? 0)))])),
  boutsPerRun: r1(mean(runs.map((r) => r.bouts))), floorBoutWinRate: r1(100 * mean(runs.map((r) => r.wins / (r.bouts || 1)))),
  rivals: ON ? { perRun: r1(mean(runs.map((r) => r.rivals))), winRate: r1(100 * mean(runs.filter((r) => r.rivals).map((r) => r.rivalWins / r.rivals))), lanes: { fight: r1(mean(runs.map((r) => r.lanes.fight))), quiet: r1(mean(runs.map((r) => r.lanes.quiet))) } } : null,
  pettyCash: ON ? { earnedFromFightsPerRun: r1(mean(runs.map((r) => r.cashEarned))), spentAtShopsPerRun: r1(mean(runs.map((r) => r.cashSpent))), itemsBoughtPerRun: r1(mean(runs.map((r) => r.bought))), leftAtEnd: r1(mean(runs.map((r) => r.cashLeft))) } : null,
  quests: ON ? { takenPerRun: r1(mean(runs.map((r) => r.questsTaken))), paidOffPerRun: r1(mean(runs.map((r) => r.questsDone))) } : null,
  distinctEventsPerRun: r1(mean(runs.map((r) => new Set(r.events).size))), distinctEventsPassedRun: r1(mean(passedRuns.map((r) => new Set(r.events).size))),
  eventRepeatsInsideOneRun: r1(inRunRepeats),
  eventRepeatsPer10Runs: summarize(windows((r) => r.events)),
  runsToSeeWholeEventPool: firstAll((r) => r.events.filter((e) => !HF.incidents.some((i) => i.id === e && i.deck === 'payoff')), nonPayoffPool),
  breakroom: ON ? { perRun: r1(mean(runs.map((r) => r.rests.length))), repeatsPer10: summarize(windows((r) => r.rests)) } : null,
  minutes: { hand: r1(mean(runs.map((r) => r.handMinutes))), handPassedRun: r1(mean(passedRuns.map((r) => r.handMinutes))), autoWatch1x: r1(mean(runs.map((r) => r.watchMinutes))), autoWatch1xPassed: r1(mean(passedRuns.map((r) => r.watchMinutes))), autoWatch2x: r1(mean(runs.map((r) => r.watch2xMinutes))), autoWatch2xPassed: r1(mean(passedRuns.map((r) => r.watch2xMinutes))), autoBriefSecondsPassed: r1(60 * mean(passedRuns.map((r) => r.briefMinutes))) },
  merit: { handPerRun: Math.round(mean(runs.map((r) => r.handMerit))), handPassedRun: Math.round(mean(passedRuns.map((r) => r.handMerit))), handPerHour: Math.round(mean(runs.map((r) => r.handMerit)) / (mean(runs.map((r) => r.handMinutes)) / 60)), autoPerRun: Math.round(mean(runs.map((r) => r.autoMerit))), autoPassedRun: Math.round(mean(passedRuns.map((r) => r.autoMerit))), timesheetDaysPerPassedAutoRun: r1(mean(passedRuns.map((r) => r.autoMerit)) / packs.timesheet.dailyMerit) },
  endOfRunBuild: { maxHp: r1(mean(runs.map((r) => r.maxHpEnd))), cardsAdded: r1(mean(runs.map((r) => r.addedEnd))), equipment: r1(mean(runs.map((r) => r.equipEnd))) },
};
console.log(JSON.stringify(summary, null, 2));
if (arg('dump')) writeFileSync(arg('dump'), JSON.stringify(runs, null, 1));
