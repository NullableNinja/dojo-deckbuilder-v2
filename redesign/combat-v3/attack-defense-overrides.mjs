import { readFileSync } from 'node:fs';

// Frozen input only. This module authors data; it does not execute combat or modify
// the production catalog. The parent must export these programs into its sidecar.
const frozen = JSON.parse(readFileSync(new URL('./baseline/models.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const assigned = frozen.models.filter(m => ['Attack', 'Defense'].includes(m.sourceCategory));
const originals = new Map(assigned.map(m => [m.id, m]));
const version = 'paper-fu-combat-v3-playtest-01';

const E = (action, target, amount, extra = {}) => ({ action, ...(target ? { target } : {}), ...(amount !== undefined ? { amount } : {}), ...extra });
const at = (trigger, action, target, amount, extra) => ({ trigger, ...E(action, target, amount, extra) });
const P = (...a) => at('onPlay', ...a);
const R = (...a) => at('afterResolve', ...a);
const H = (...a) => at('onHit', ...a);
const B = (...a) => at('onBlock', ...a);
const C = (kind, extra = {}) => ({ kind, ...extra });
const has = (status, target = 'opponent') => C('hasStatus', { status, target });
const own = C('ownTurn', { target: 'self' });
const status = (name, extra = {}) => ({ status: name, ...extra });
const onceTurn = { scope: 'turn', count: 1, sharedBy: 'player+sourceCatalogId' };
const onceAction = { scope: 'sourceAction', count: 1 };
const choose = (trigger, options, extra = {}) => ({ trigger, action: 'choice', target: 'self', options, ...extra });
const optional = (trigger, costs, effects, label = 'Pay the printed cost') => choose(trigger, [
  { label, costs, effects }, { label: 'Decline', effects: [] },
], { optionsPolicy: undefined });
const branch = (trigger, conditions, then, otherwise = []) => ({ trigger, action: 'conditional', conditions, then, else: otherwise });
const move = (from, to, filter, extra = {}) => E('inspect', 'self', 1, { options: { resolver: 'selectAndMove', from, to, filter, ...extra } });
const inspect = (count, options) => E('inspect', 'self', count, { options: { from: 'deckTop', reshuffle: false, ...options } });

// Children are continuations of their parent's trigger, never new event listeners.
function normalize(node, inherited = 'onPlay') {
  const n = { ...node, trigger: node.trigger ?? inherited };
  for (const key of ['then', 'else']) if (n[key]) n[key] = n[key].map(x => normalize(x, n.trigger));
  if (n.action === 'choice') n.options = n.options.map(o => ({ ...o,
    ...(o.costs ? { costs: o.costs.map(x => normalize(x, n.trigger)) } : {}),
    effects: (o.effects ?? []).map(x => normalize(x, n.trigger)),
  }));
  delete n.optionsPolicy;
  return n;
}
function walk(program, fn) {
  for (const n of program) {
    fn(n);
    for (const k of ['then', 'else']) if (n[k]) walk(n[k], fn);
    if (n.action === 'choice') for (const o of n.options) {
      walk(o.costs ?? [], fn); walk(o.effects ?? [], fn);
    }
  }
}
const simplePredicates = new Set(['hasStatus', 'previousHadStatus', 'attackZone', 'attackTag', 'attackHit', 'attackBlocked', 'hasEquipment', 'hasJunk', 'hasTempo', 'firstAttack', 'firstDefense', 'ownTurn', 'cardType', 'missingHP']);
const commonRuling = 'Use actual post-Barrier HP loss for Hit/Block. Defense Practice resolves no program. Normal Reversals retain the existing once/round, nonchaining allowance; this card never creates another. Direct/status HP loss bypasses Guard, Armor and Barrier and grants no Momentum. Repeated strikes are not new Attack plays. Costs are paid atomically before benefits; failed or declined costs grant nothing. Printed Focus is handled once by the host, only in a legal own-turn play/Practice window. Effects stay with the affected fighter through tags; finish source riders before KO replacement.';
const statusRules = {
  'Ink Blot': 'Ink Blot caps at 3. At each Honor lose HP equal to current stacks, then remove 1 stack. It has no healing penalty and no next-turn expiry; only consumption/explicit removal clears it.',
  Scorch: 'Scorch caps at 3. At each of two future Honors lose HP equal to current stacks; application refreshes the shared two-tick counter. Applying it removes Laminate without a tear bonus.',
  Laminate: 'Laminate has one token: Speed -2 (floor 0); the next legal Attack declaration suffers -2 first-strike Power and consumes it. Alternatively an actual Hit tears it for +1 pre-cap damage. Explicit removal gives no tear. Reapply only after the next Honor following removal; expiry is the affected controller\'s next-turn Hide.',
  Stapled: 'Stapled has one recorded-zone token. Before the next Attack declaration its controller may discard 1 card to remove it; otherwise that Attack must legally use the recorded zone, then consume it. It creates no zone permission. It expires at the affected controller\'s next-turn Hide.',
  Denied: 'Denied has one token. The next positive printed Focus gain on the affected player\'s own turn is reduced by 1 (floor 0), then consumed; bonus Focus is unaffected. It expires at that controller\'s next-turn Hide and never cancels a play.',
  'Paper Cut': 'Paper Cut caps at 2. Each actual Attack-card play, including a normal Reversal, loses HP equal to current stacks and removes 1; continue only if conscious. Repeats do not retax. It expires at the affected controller\'s next-turn Hide.',
  'Wet Floor': 'Wet Floor has one token: Speed -2 and Character DEF -1 (each floor 0), never Armor/Guard reduction or initiative reordering. It expires at the affected controller\'s next-turn Hide.',
  Barrier: 'Barrier caps at 3 and expires at the affected controller\'s next-turn Hide. Spend only stacks actually used, after positive strike damage bonuses and strike caps, to absorb 1 strike damage each. Zero actual HP loss is a Block. It cannot absorb direct/status HP loss.',
  'Rush Order': 'Rush Order has one token: Speed +2 and one draw at the next Initiate beginning after application. Same-token refresh never requeues a consumed draw. Removing it loses its Speed and any pending draw. Expiry is the controller\'s next-turn Hide; initiative and spent Tempo never reset.',
  Crumpled: 'Crumpled caps at 2. A strike with positive pre-Barrier damage gains +1 per stack before the strike cap and Barrier; consume all only on an actual Hit. It never reduces Guard. Expiry is the affected controller\'s next-turn Hide.',
};
const records = [];
function author(id, fields, program, notes, extra = {}) {
  const base = originals.get(id);
  if (!base) throw Error(`Unassigned ID ${id}`);
  const [decision, weakness, ruling, example] = notes;
  if (records.some(m => m.id === id)) throw Error(`Duplicate authored ID ${id}`);
  const effectProgram = program.map(n => normalize({ ...n, limit: n.limit ?? onceAction }));
  const touchedStatuses = new Set();
  const custom = new Set();
  walk(effectProgram, n => {
    if (n.status) touchedStatuses.add(n.status);
    for (const c of n.conditions ?? []) {
      if (c.status) touchedStatuses.add(c.status);
      if (!simplePredicates.has(c.kind)) custom.add(`predicate:${c.kind}`);
    }
    if (n.options?.resolver) custom.add(`resolver:${n.options.resolver}`);
  });
  const artNeedsRevision = Boolean(extra.artConcept);
  const m = { ...structuredClone(base), ...fields, sourceCategory: base.type,
    decision, weakness, ruling: [ruling, ...[...touchedStatuses].map(s => statusRules[s]), commonRuling].filter(Boolean).join(' '), example,
    effectProgram, mechanicsContract: version, identityFooter: 'COMBAT V3 PLAYTEST',
    reviewStatus: 'Individually assessed v3 proposal; runtime adapter and match balance unverified',
    parentReviewPending: true, artNeedsRevision,
    triggerLabel: extra.triggerLabel ?? [...new Set(effectProgram.map(n => ({ onPlay: 'ON PLAY', onHit: 'ON HIT', onBlock: 'ON BLOCK', afterResolve: 'AFTER RESOLUTION', passive: 'WHILE RESOLVING' })[n.trigger] ?? n.trigger))].join(' / '),
    limitLabel: extra.limitLabel ?? 'PER ACTUAL CARD PLAY',
    reminder: 'Printed Focus is not awarded again by effectProgram. Practice resolves no effects. Status caps, consumption and expiry follow combat v3.',
    runtimeNotes: [
      'PROPOSED DATA ONLY: no Game integration is proved by importing this module. Replace the old effect registry entry, do not append to it. Normalize legal zones; separate Attack-card plays, action IDs and strike IDs; preserve fighter hooks and one normal Reversal.',
      'The adapter must serialize choices and continuations. Option costs are atomic; optional means a genuine choice. Children inherit the parent event and run in sequence, never register duplicate listeners. onPlay is after declaration costs and before Reactions; afterResolve on a Defense means its defended strike. Positive Focus here is bonus Focus, not printed Focus.',
      ...[...custom].sort().map(s => `UNSUPPORTED UNTIL ADAPTED AND TESTED: ${s}. Its exact behavior is specified by the printed rules, node options and ruling; never silently skip it.`),
      ...(extra.runtimeNotes ?? []),
    ],
    designAssessment: extra.assessment ?? 'Individually authored v3 costs, stat line, timing, finite resource exchange and counterplay; retained the illustrated core when appropriate.',
  };
  // Retire obsolete arithmetic fixtures and art claims when changing mechanics.
  delete m.exampleCheck;
  delete m.powerLabel;
  if (artNeedsRevision) {
    m.artBrief = `${extra.artConcept} Preserve the existing illustration-only cast (${base.artCastIds.join(', ') || 'object-only'}), silhouettes and approved tinted Material geometry with tactile paper/felt depth and heavy soft shadows. No playable fighter likeness, text, UI or frame. Separate 1536x1152 composition.`;
    m.plannedArtBrief = m.artBrief;
    m.plannedArtCastIds = [...base.artCastIds];
    m.artStatus = 'Revision required; existing art is reference only; no image generated';
    m.approvedPrototype = false;
  }
  m.rail = [{ label: m.type === 'Attack' ? 'Power' : 'Guard', value: m.power ?? m.guard, role: 'power' }, { label: 'Zone', value: m.zone, role: 'zone' }];
  m.sourceFields = Object.fromEntries(['sourceCatalogId', 'name', 'type', 'cost', 'focus', 'timing', 'zone', m.type === 'Attack' ? 'power' : 'guard', 'rules', 'flavor', 'tags', 'archetypes', 'triggerLabel', 'limitLabel'].map(k => [k, structuredClone(m[k])]));
  records.push(m);
}

// ATTACKS — canonical slots, then the twelve retained candidate slots.
author('PF-P01', { cost: 4, focus: 1, zone: 'High', power: 2,
  rules: 'If the first strike is Blocked, you may repeat it once against the same fighter and zone with +1 Attack Power. This remains one Attack play; the repeat grants no additional Focus or XP.' },
  [optional('onBlock', [], [E('repeatStrike', 'opponent', 1, { options: { resolver: 'resubmitStrike', powerBonus: 1, sameTarget: true, sameZone: true, onlyFirstStrike: true, normalReversalBeforeRepeat: true }, limit: onceAction })], 'Repeat the blocked first strike')],
  ['Force two High responses when the original submission fails.', 'A first Hit prevents the repeat, and both strikes face passive protection.', 'Only the first strike can enable the single repeat. Resolve a legal normal Reversal before resubmission; lose the repeat if its original target is no longer legal. Recompute current stats but do not reuse spent first-strike bonuses. One action means one Momentum/Stagger/wear settlement.', 'A first strike of 5 faces DEF 4 and Guard 2: Block. The repeat has total 6; against DEF 4 with no second Guard it deals 2.'], { limitLabel: 'ONE REPEAT / ATTACK' });

author('PF-P02', { cost: 3, focus: 1, zone: 'Low', power: 2,
  rules: 'Choose 1 Armor card protecting Low. This strike ignores that card\'s Armor DEF.' },
  [P('piercing', 'opponent', undefined, { options: { resolver: 'selectedArmorOnly', count: 1, zone: 'Low' }, duration: 'thisStrike' })],
  ['Cut one armor seam while leaving other defense layers relevant.', 'Character DEF, Guard, Barrier and other matching Armor remain.', 'Select only currently matching Armor before the Reaction Window. No Armor is a legal zero-effect resolution; do not reduce the combined Defense total.', 'Two Low Armor cards give 2 and 1 DEF. Choose the 2: the other 1, Character DEF and Guard still apply.']);

author('PF-P03', { cost: 3, focus: 0, zone: 'Copy', power: 0,
  rules: 'Choose a non-Follow-up Memo Attack with numeric printed Power you resolved earlier this Yell against this fighter. Copy its printed Power (maximum 5) and declared zone, but none of its rules.' },
  [P('modifyAttackPower', 'source', undefined, { options: { resolver: 'copyEarlierAttackBaseAndZone', excludeCatalogId: 'DDB-ATK-CORE-003', maxPrintedPower: 5, sameOpponent: true, ownYellOnly: true } })],
  ['Replay an earlier heavy profile without duplicating its engine riders.', 'Needs an earlier eligible Attack and gives no printed Focus.', 'Validate the source and copied legal zone before declaration; otherwise this cannot be played. Copy only numeric base Power and the actual declared zone, never temporary bonuses, tags, rules or Flow. Copy has no inherent Reversal permission.', 'An earlier printed Power 4 Attack used Low with a temporary +2. Memo becomes Low Power 4, with no copied +2 or on-Hit rider.'], { runtimeNotes: ['UNSUPPORTED: predeclaration history selection and zone validation are required; onPlay must not occur after the defender has committed.'] });

author('PF-A004', { cost: 4, focus: 0, zone: 'High', power: 3, tags: ['Kick', 'Leg', 'Crumpled', 'Anti-Armor'], archetypes: ['Heavy Aggro', 'Vulnerability Setup'],
  rules: 'Choose one before Reactions: ignore up to 2 matching Armor DEF for this strike; or apply 1 Crumpled to the target after this resolves.' },
  [choose('onPlay', [{ label: 'Cut the armor seam', effects: [E('piercing', 'opponent', 2, { duration: 'thisStrike' })] }, { label: 'Fold the target for later', effects: [E('applyStatus', 'opponent', 1, { status: 'Crumpled', duration: 'afterThisStrike' })] }])],
  ['Choose immediate armor penetration or a vulnerability for the next card.', 'The setup mode gives no damage bonus to this strike.', 'The deferred Crumpled application resolves after this strike, Hit or Block, and cannot amplify it. Piercing bypasses Armor only; choose the mode before the Reaction Window.', 'Choose the fold mode. Even a Block leaves Crumpled 1 for the next distinct strike.'], { artConcept: 'The descending axe kick splits a cardboard helmet seam while a spare folded corner beneath the target shows the alternative of creasing its next layer.', assessment: 'Rebuilt armor-or-vulnerability fork; no automatic status on every kick.', runtimeNotes: ['UNSUPPORTED: duration afterThisStrike queues this chosen application for afterResolve; it must never apply before current damage.'] });

author('PF-A005', { cost: 4, focus: 1, zone: 'Low', power: 3,
  rules: 'After this resolves, you may set aside 1 other Attack from hand face down. Add it to your new hand after this turn\'s Hide draw. It cannot be played before then.' },
  [optional('afterResolve', [move('hand', 'sourceEscrow', { type: 'Attack', other: true })], [], 'Reserve an Attack for after Hide')],
  ['Carry a selected finisher into the next hand.', 'Locks a card away during the remaining Yell and draws nothing now.', 'Escrow retains physical identity and is inaccessible until after the current turn\'s normal Hide draw. Return it even if this Attack was Blocked; returning is not drawing or playing.', 'Reserve a High Attack after the Low kick; finish Hide and its normal draw, then add the reserved Attack.'], { runtimeNotes: ['UNSUPPORTED: selectAndMove sourceEscrow must schedule return after current Hide draw and prevent premature use.'] });

author('PF-A006', { cost: 3, focus: 1, zone: 'High', power: 2,
  rules: 'Once per turn after this resolves, you may put 1 Defense from your discard on top of your deck, then put this Attack on top of it.' },
  [optional('afterResolve', [move('discard', 'deckTop', { type: 'Defense' })], [move('source', 'deckTop', { source: true })], 'Stack a Defense beneath this Attack')],
  ['Fix the order of the next Attack and Defense draws.', 'No immediate cards; can repeat a weak topdeck instead of finding new tools.', 'The once/turn allowance is player+catalog shared across copies. Require a Defense in discard before choosing. Move the Defense first, then this physical Attack.', 'Move a Defense from discard to the top, then this card above it; the next two draws are this Attack and that Defense.'], { limitLabel: 'SHARED ONCE / TURN', runtimeNotes: ['UNSUPPORTED: the outer choice uses the shared onceTurn limit; it must commit only on successful movement.'] });
records.at(-1).effectProgram[0].limit = onceTurn;

author('PF-A007', { cost: 3, focus: 0, zone: 'Low', power: 1, tags: ['Kick', 'Leg', 'Spin', 'Wet Floor', 'Zone Combo'], archetypes: ['Spill Tempo', 'Zone Sequence'],
  rules: 'Apply Wet Floor. Your next Attack this Yell gets +1 first-strike Attack Power if it targets this fighter in a different zone; otherwise the bonus is lost.' },
  [P('applyStatus', 'opponent', 1, status('Wet Floor')), P('modifyAttackPower', 'self', 1, { duration: 'nextAttackThisYell', options: { resolver: 'nextAttackDifferentZoneSameTarget', firstStrikeOnly: true, sourceZone: 'Low', consumeOnAnyNextAttack: true } })],
  ['Spill the chair lane and change zones to exploit the opening.', 'Low base Power and no printed Focus make it a setup investment.', 'Wet Floor applies before Reactions. The preparation attaches to the next actual Attack play this Yell, not a repeated strike, and expires at Hide even if unused.', 'Play this Low, then a High Attack against the same fighter: the second Attack gains +1 on its first strike.'], { artConcept: 'The swivel-chair kick sends a tiny cup spill under the paper dummy while its rolling seat points toward a higher follow-up lane.', assessment: 'Rebuilt as a low-cost spill and zone setup rather than raw burst.' });

author('PF-A008', { cost: 3, focus: 0, zone: 'High', power: 3,
  rules: 'During your Yell, you may give this strike -1 Attack Power to gain 1 bonus Focus. Choose before Reactions.' },
  [optional('onPlay', [E('modifyAttackPower', 'source', -1, { duration: 'thisStrike' })], [E('gainFocus', 'self', 1)], 'Trade 1 Power for 1 bonus Focus')],
  ['Convert offense into a small purchase resource.', 'Taking the Focus makes the High strike easier to stop.', 'Only legal during own Yell; bonus Focus does not trigger Denied or printed-Focus copying. Resolve the choice before Reactions.', 'Choose the cut: Power becomes 2 for this strike and gain 1 bonus Focus.'], { runtimeNotes: ['The onPlay choice requires own Yell; it is not offered during a normal Reversal.'] });
records.at(-1).effectProgram[0].conditions = [own];

author('PF-A009', { cost: 5, focus: 1, zone: 'Mid', power: 2,
  rules: 'Ignore up to 3 matching Armor DEF for this strike. After this resolves, remove 1 Barrier from the target, even if this was Blocked.' },
  [P('piercing', 'opponent', 3, { duration: 'thisStrike' }), R('removeStatus', 'opponent', 1, status('Barrier'))],
  ['Open an armor seam now and peel a surviving shield layer afterward.', 'Modest Power still faces Character DEF, Guard and current Barrier.', 'Removal happens after current damage and cannot retroactively change Hit/Block. If combat already spent all Barrier, remove zero.', 'Barrier 3 absorbs 1 current damage, leaving 2; the after-resolution removal leaves 1.']);

author('PF-A010', { cost: 3, focus: 0, zone: 'High', power: 2, tags: ['Punch', 'Hand', 'Ink Blot', 'Hand Commitment'], archetypes: ['Ink Pressure', 'Guard Aggro'],
  rules: 'Apply 1 Ink Blot. You may reveal a Defense from hand for +1 Attack Power on this strike. Keep it in hand; it cannot pay another cost during this combat.' },
  [P('applyStatus', 'opponent', 1, status('Ink Blot')), optional('onPlay', [E('inspect', 'self', 1, { options: { resolver: 'revealAndReserveHandCard', filter: { type: 'Defense' }, release: 'combatEnd' } })], [E('modifyAttackPower', 'source', 1, { duration: 'thisStrike' })], 'Commit a Defense as the receipt')],
  ['Seed poison while retaining a visible defensive follow-up.', 'No printed Focus, and the revealed Defense is temporarily committed.', 'The reveal is information and a reservation, never a discard or second card play. Ink applies whether the strike later Hits or Blocks.', 'With no Defense to reveal, still apply Ink Blot 1 and resolve the printed Power 2 strike.'], { artConcept: 'A notary palm presses one dark ink droplet onto the dummy while a blank blue guard form is held openly in the spare hand.', assessment: 'Rebuilt as an accessible poison source with a small defense-hand payoff.' });

author('PF-A011', { cost: 4, focus: 1, zone: 'Mid', power: 3,
  rules: 'If a Defense you played Blocked this fighter since your last Hide, you may destroy that Defense from your discard to draw 1 card after this resolves.' },
  [optional('afterResolve', [E('inspect', 'self', 1, { options: { resolver: 'destroyRecordedBlockingDefense', from: 'discard', sameOpponent: true, since: 'lastOwnHide' } })], [E('draw', 'self', 1)], 'Destroy the recorded blocking Defense')],
  ['Turn a spent successful guard into deck thinning and a replacement draw.', 'Consumes a real Defense and needs the matching opponent history.', 'Require the exact recorded Defense instance in discard; a Defense still in play is ineligible. Destroy is permanent ordinary destruction, not equipment break/Scrap.', 'A Defense that Blocked this opponent is in discard. Destroy it after this knee resolves and draw one real card.']);

author('PF-A012', { cost: 4, focus: 1, zone: 'Mid', power: 2, tags: ['Knee', 'Leg', 'Stapled', 'Status Payoff'], archetypes: ['Zone Control', 'Control Conversion'],
  rules: 'If the target is Stapled when you play this, this strike gets +2 Attack Power. Otherwise apply Stapled after this resolves, recording Mid.' },
  [branch('onPlay', [has('Stapled')], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' })], [E('applyStatus', 'opponent', 1, { status: 'Stapled', duration: 'afterThisStrike', options: { recordedZone: 'Mid' } })])],
  ['Reward an existing pin or file a new Mid notice for the next exchange.', 'The setup branch gives no present strike bonus and leaves a discard escape.', 'Snapshot Stapled at onPlay; later removal does not switch branches. A deferred application records Mid regardless of Hit/Block. It does not change the current Attack\'s legal zone.', 'Against Stapled, Power 2 becomes 4; against an unpinned fighter, Power stays 2 and the Mid staple arrives after the strike.'], { artConcept: 'The knee folds a blank final notice into a single Mid-height paper staple, with a prior pinned form visible on the alternative side.', assessment: 'Replaced an extra bespoke notice condition with a bounded Stapled source/payoff fork.', runtimeNotes: ['UNSUPPORTED: duration afterThisStrike must defer the selected else-branch application until after current resolution.'] });

author('PF-A013', { cost: 4, focus: 1, zone: 'Low', power: 3,
  rules: 'If played as your normal Reversal, you may return the Defense that enabled it from your play area or discard to your hand after this resolves.' },
  [R('inspect', 'self', 1, { conditions: [C('normalReversal')], options: { resolver: 'returnEnablingDefense', from: ['play', 'discard'], to: 'hand', optional: true } })],
  ['Reuse the exact guard that opened the normal counter window.', 'Requires the normal Reversal and the Defense still in a permitted zone.', 'Returning the Defense does not draw it or grant another Reversal. Check the recorded enabling instance; never substitute a duplicate.', 'A Low Defense Blocks and enables this normal Reversal. After the kick, return that Defense from play to hand.']);

author('PF-A014', { cost: 3, focus: 1, zone: 'Low', power: 3,
  rules: 'On Hit, each other opposing active fighter loses 1 HP. Do not affect this target again or any benched fighter.' },
  [H('loseHP', 'opponent', 1, { limit: onceAction, options: { resolver: 'otherOpposingActiveFighters', excludeOriginalTarget: true, excludeBench: true, damageKind: 'direct' } })],
  ['Spread a small reply through multiplayer without hitting the recipient twice.', 'In a duel there is no extra victim, and a Block sends no reply.', 'Resolve the secondary direct HP loss once per Attack action, not per repeat. It is neither a new strike nor an Attack play.', 'In a three-player game, Hit one opponent: the other opposing active fighter loses 1; the original victim takes no second packet.']);

author('PF-A015', { cost: 4, focus: 0, zone: 'Mid', power: 1,
  rules: 'Ignore up to 3 Character DEF for this strike. This strike can deal at most 2 damage before Barrier, including all vulnerability bonuses.' },
  [P('piercing', 'opponent', 3, { options: { resolver: 'characterDefenseOnly', damageCapBeforeBarrier: 2 }, duration: 'thisStrike' })],
  ['Pressure a high-DEF fighter with a tightly capped precision strike.', 'Armor, Guard and Barrier still work; damage never exceeds 2 before Barrier.', 'This named exception bypasses Character DEF only, not normal Armor piercing. Add Laminate/Crumpled bonuses before the cap, then consume Barrier.', 'Calculated damage 5 is capped to 2; Barrier 1 then leaves 1 actual HP loss.']);

author('PF-A016', { cost: 5, focus: 0, zone: 'Mid', power: 2,
  rules: 'You may reveal 1 other Attack and 1 Defense from hand for +4 Attack Power. Keep both in hand; neither may pay another cost during this combat.' },
  [optional('onPlay', [E('inspect', 'self', 2, { options: { resolver: 'revealAndReserveHandCard', exactTypes: ['Attack', 'Defense'], distinctInstances: true, release: 'combatEnd' } })], [E('modifyAttackPower', 'source', 4, { duration: 'thisStrike' })], 'Present both authentication cards')],
  ['Build a mixed hand to unlock one large strike without discarding it.', 'Requires two distinct remaining cards, exposes information and gives no Focus.', 'Both cards must be present and eligible before committing the reveal. Neither is played. Reservations end when this combat finishes.', 'Reveal an Attack and a Defense still in hand: printed Power 2 becomes 6 for this strike.']);

author('PF-A017', { cost: 3, focus: 0, zone: 'Low', power: 2, tags: ['Kick', 'Leg', 'Stapled', 'Equipment Tempo'], archetypes: ['Equipment Control', 'Zone Pressure'],
  rules: 'You may exhaust 1 ready Equipment on the target before Reactions. After this resolves, apply Stapled to that fighter, recording Low. Exhausted Equipment keeps its passive stats.' },
  [P('exhaustSource', 'chosenEquipment', 1, { options: { resolver: 'chooseOpponentReadyEquipment', optional: true }, duration: 'untilNormalReady' }), R('applyStatus', 'opponent', 1, { status: 'Stapled', options: { recordedZone: 'Low' } })],
  ['Tie the low lane while denying a ready item\'s next activation.', 'Equipment passives remain, and the staple can be escaped with a card.', 'An absent ready item does not prevent the later Stapled application. External exhaustion is not an item activation and creates no natural durability use by itself.', 'Exhaust a ready shield: its passive defense still counts now. After the kick, record a Low staple.'], { artConcept: 'A cable-management sweep loops one loose desk cord around the dummy\'s Low lane and tips a ready gadget sideways without breaking it.', assessment: 'Rebuilt as item activation pressure plus a bounded Low pin.' });

author('PF-A018', { cost: 4, focus: 0, zone: 'High', power: 2, tags: ['Head', 'Strike', 'Barrier', 'Recovery'], archetypes: ['Sustain', 'Defensive Aggro'],
  rules: 'After this resolves, gain 1 Barrier. If this was Blocked, also recover 1 HP, capped at Max HP.' },
  [R('applyStatus', 'self', 1, status('Barrier')), B('heal', 'self', 1)],
  ['Take a future shield layer even when the headbutt lands, with comfort on rejection.', 'No Focus and only modest High pressure; healing needs a Block.', 'Barrier is gained after current combat, so it does not protect against a normal Reversal that resolves earlier in the source sequence unless the host orders that window after afterResolve. Use the combat contract\'s single explicit order. Healing is unaffected by Ink Blot.', 'Blocked at 18/20 HP: heal to 19 and gain Barrier 1 after resolution.'], { artConcept: 'The supporting headbutt meets a soft paper cushion while a single translucent protective fold settles around the trainee afterward.', assessment: 'Rebuilt rejected-hit sustain with bounded future strike protection.', runtimeNotes: ['UNSUPPORTED: enforce onBlock heal then afterResolve Barrier before opening this strike\'s normal Reversal window; do not offer conflicting window orders.'] });

author('PF-A019', { cost: 5, focus: 1, zone: 'Mid', power: 2, tags: ['Kick', 'Leg', 'Jump', 'Tempo', 'Burst'],
  rules: 'Spending Tempo on this gives +3 Attack Power instead of +1. If you do and this is Blocked, discard 1 card after this resolves, if able.' },
  [P('modifyAttackPower', 'source', 2, { conditions: [C('tempoSpentOnSource')], duration: 'thisStrike', options: { resolver: 'replaceNormalTempoBonus', totalBonus: 3 } }), R('discard', 'self', 1, { conditions: [C('tempoSpentOnSource'), C('attackBlocked')], options: { from: 'hand', ifAble: true } })],
  ['Spend the normal faster-fighter opportunity on a larger Mid kick.', 'A stopped Tempo burst costs another hand card if one remains.', 'No permission to spend used or otherwise illegal Tempo. The extra +2 combines with normal +1 to total +3 exactly; correct the old Punch/Hand tags to Kick/Leg.', 'A legal Tempo spend adds 3 total Power. If Blocked with an empty hand, discard nothing.']);

author('PF-A020', { cost: 3, focus: 0, zone: 'Any', power: 1, tags: ['Punch', 'Hand', 'Feint', 'Scorch'], archetypes: ['Scorch Setup', 'Zone Feint'],
  rules: 'Choose a legal zone. Apply 1 Scorch. After Reactions, you may discard 1 card to change this strike\'s zone once; a Defense already played still gives its Guard.' },
  [P('chooseZone', 'source', undefined, { options: { zones: ['High', 'Mid', 'Low'], stage: 'declaration' } }), P('applyStatus', 'opponent', 1, status('Scorch')), optional('onPlay', [E('discard', 'self', 1, { options: { from: 'hand' } })], [E('chooseZone', 'source', undefined, { options: { resolver: 'postReactionZoneChange', zones: ['High', 'Mid', 'Low'], retainCommittedGuard: true, recalculateMatchingArmor: true } })], 'Discard after Reactions to change the zone')],
  ['Seed heat cheaply and pay a card to route around a matching armor piece.', 'Low base Power and the paid feint do not erase committed Guard.', 'Suspend the final optional choice until after all Reactions. Scorch applies before Reactions and removes Laminate without a tear bonus. Recompute Armor for the new zone, keeping the played Defense\'s Guard.', 'Declare High and apply Scorch 1. After a High Defense commits, discard and switch Low: that Defense still contributes Guard.'], { artConcept: 'A fire-drill feint sends one small rust ember onto a paper form as the glove changes from a High route to a Low arrow made of bent paper.', assessment: 'Rebuilt low-cost heat source with an expensive, answerable zone feint.', runtimeNotes: ['UNSUPPORTED: serialize this source\'s last choice at the post-Reaction stage despite its onPlay listener; never prompt or charge it early.'] });

author('PF-A021', { cost: 4, focus: 1, zone: 'Mid', power: 2,
  rules: 'Once per turn on Hit, you may cause a Scene Change after this combat finishes.' },
  [H('inspect', 'source', 1, { limit: onceTurn, options: { resolver: 'sceneChangeAfterCombat', optional: true } })],
  ['Trade into a new Location after landing the elbow.', 'A Block gives no change; the replacement Location may help the opponent.', 'An ordinary Scene Change reveals one Location and does not reset round, initiative, Tempo or survival XP. Resolve combat and required riders before the change.', 'Land a Hit, accept the optional change, finish combat and reveal the next Location without restarting Honor.']);

author('PF-A022', { cost: 3, focus: 0, zone: 'Mid', power: 1, tags: ['Kick', 'Leg', 'Jump', 'Rush Order'], archetypes: ['Speed Engine', 'Delayed Draw'],
  rules: 'After this resolves, gain Rush Order. It gives +2 Speed and one draw at your next Initiate; refreshing the same token never queues another draw.' },
  [R('applyStatus', 'self', 1, status('Rush Order'))],
  ['Book a future delivery while accelerating later current-Speed checks.', 'No immediate draw, no printed Focus and a weak present strike.', 'The next Initiate must begin after application. Do not draw at the present late Initiate hook or reorder existing initiative. The one token retains its consumed-draw flag on refresh.', 'Gain Rush Order after this kick. At the next new Initiate draw one extra; a later refresh of that same token adds no second delivery.'], { artConcept: 'The Air-Mail kick launches one sealed blank envelope toward a future desk tray while a single folded speed ribbon trails the ankle.', assessment: 'Rebuilt a low-cost Rush Order entry point with delayed rather than immediate card value.' });

author('PF-A023', { cost: 6, focus: 0, zone: 'High', power: 5,
  rules: 'If this strike deals at least 4 actual HP damage, draw 2 cards after combat, then destroy this Attack.' },
  [R('draw', 'self', 2, { conditions: [C('sourceStrikeHPDamage', { operator: '>=', value: 4 })], then: [E('destroySource', 'source', 1, { options: { destination: 'destroyed' } })] })],
  ['Commit to a heavy High breach that replaces itself only after a large real Hit.', 'No Focus; enough protection denies the draw, and success consumes the card.', 'Measure actual HP lost after caps/Barrier, limited by remaining HP. Draw resolves before ordinary card destruction. Overkill never supplies missing qualifying damage.', 'A 5-damage calculation against a fighter at 3 HP loses only 3 actual HP, so no draw or destruction.']);

author('PF-A024', { cost: 3, focus: 1, zone: 'Any', power: 2,
  rules: 'Choose a legal zone. Your next Attack this Yell may use any zone except this one. This permission ends after that Attack or at Hide.' },
  [P('chooseZone', 'source', undefined, { options: { zones: ['High', 'Mid', 'Low'], stage: 'declaration' } }), R('chooseZone', 'self', undefined, { duration: 'nextAttackThisYell', options: { resolver: 'nextAttackZonePermission', excludeSourceDeclaredZone: true, consumeOnAnyNextAttack: true } })],
  ['Rotate a fixed-zone follow-up into either of the other lanes.', 'Adds no direct Power or draw and cannot repeat the same lane.', 'Record the final zone used by this strike. The next actual Attack consumes the permission; choose its zone legally before the Reaction Window. Stapled still constrains the resulting legal options.', 'Use this in Mid, then declare a normally High follow-up as Low under the one-use permission.']);

author('PF-A025', { cost: 2, focus: 0, zone: 'High', power: 1, tags: ['Punch', 'Hand', 'Ink Blot', 'Cycling'], archetypes: ['Ink Opener', 'Hand Cycling'],
  rules: 'After this resolves, apply 1 Ink Blot. If this was your first Attack play this Yell, draw 1 card, then put 1 card from hand on the bottom of your deck.' },
  [R('applyStatus', 'opponent', 1, status('Ink Blot')), branch('afterResolve', [C('firstAttack', { value: true }), own], [E('draw', 'self', 1), E('bottomDeck', 'self', 1, { options: { from: 'hand' } })])],
  ['Open an ink deck with a cheap poison seed and a modest hand filter.', 'No Focus, low Power and no net hand gain from the draw-bottom sequence.', 'First Attack means actual Attack-card play this Yell, not first successful strike. Ink applies after resolution even if Blocked. The filter never repeats from a second strike.', 'As the first Attack, apply Ink 1, draw one and bottom one; the hand filter itself nets zero cards.'], { artConcept: 'A first-draft jab flicks one ink droplet from a rough blank form while a fresh sheet replaces a rejected sheet in a bottom tray.', assessment: 'Rebuilt inexpensive poison opener; reduced a two-card draw to filtering.' });

author('PF-A026', { cost: 3, focus: 0, zone: 'Mid', power: 2,
  rules: 'On Hit, mark 1 Armor protecting Mid. Your next Attack this Yell ignores that card only if it targets this fighter in Mid. That next Attack consumes the mark regardless.' },
  [H('piercing', 'opponent', undefined, { duration: 'nextAttackThisYell', options: { resolver: 'markArmorForNextAttack', count: 1, matchingZone: 'Mid', sameTarget: true, consumeOnAnyNextAttack: true, optional: true } })],
  ['Mark a precise armor seam for a Mid follow-up.', 'The setup must Hit, and a zone change wastes the mark.', 'Mark an instance, not an equipment name. Removing or moving that instance cannot transfer the mark to a replacement. Hide clears it.', 'Hit Mid and mark Armor worth 2; the next Mid Attack against that fighter ignores that card, leaving other protection intact.']);

author('PF-A027', { cost: 3, focus: 0, zone: 'Mid', power: 2, tags: ['Punch', 'Hand', 'Stapled'], archetypes: ['Zone Control', 'Pin Setup'],
  rules: 'After this resolves, apply Stapled, recording Mid. If the target was already Stapled when you declared this, this strike gets +1 Attack Power instead and does not refresh it.' },
  [branch('onPlay', [has('Stapled')], [E('modifyAttackPower', 'source', 1, { duration: 'thisStrike' })], [E('applyStatus', 'opponent', 1, { status: 'Stapled', duration: 'afterThisStrike', options: { recordedZone: 'Mid' } })])],
  ['Secure a Mid pin through a Block, or exploit a pin already filed.', 'The initial pin adds no present damage and has a discard escape.', 'Snapshot the token before Reactions. The deferred branch never creates a second token or rewrites an existing recorded zone.', 'An unpinned target Blocks; afterward it gains a Mid staple. A pinned target instead faces Power 3.'], { artConcept: 'A downward stapler hammerfist pins one blank form at the dummy torso, with a single staple and a clear Mid lane.' });

author('PF-A028', { cost: 4, focus: 0, zone: 'High', power: 3,
  rules: 'Before Reactions, the target may reveal and reserve a Defense in hand until combat ends. If they decline, ignore up to 3 Armor DEF from their Head slot this strike.' },
  [P('inspect', 'opponent', 1, { options: { resolver: 'opponentRevealOrHeadPierce', filter: { type: 'Defense' }, reserveUntil: 'combatEnd', reservation: 'mayPlayAsDefenseButCannotPayOtherCosts', decline: { armorSlot: 'Head', piercing: 3 } } })],
  ['Demand visible defense or take the helmet seam.', 'The defender can reveal a real guard; other Armor and Character DEF remain.', 'The defender owns this choice and may still play the revealed Defense normally. Revealing is not playing or discarding. Decide before Reactions.', 'The target declines; ignore Head Armor 2, but a second matching Armor card outside Head still counts.']);

author('PF-A029', { cost: 4, focus: 0, zone: 'Low', power: 3,
  rules: 'Once per turn on Hit, you may return 1 Gear equipped by the target to its owner\'s hand. It keeps its hidden condition and cannot be re-equipped during this combat.' },
  [H('inspect', 'opponent', 1, { limit: onceTurn, options: { resolver: 'bounceEquippedGear', count: 1, to: 'ownerHand', optional: true, preserveCondition: true, equipLock: 'combatEnd' } })],
  ['Unhook a utility item without permanently destroying it.', 'Must Hit; returning Gear gives the opponent a real card.', 'Only Gear qualifies, not Weapon or Armor. This move does not repair, ready or reset condition; re-equipping later follows ordinary timing.', 'Hit and return a worn holster to hand; its condition stays worn.'], { limitLabel: 'SHARED ONCE / TURN' });

author('PF-A030', { cost: 5, focus: 0, zone: 'Mid', power: 3,
  rules: 'Once per turn on Hit during your Yell, return 1 other Attack you played this Yell that was Blocked from your play area to hand. Exclude all Callback Hooks.' },
  [H('inspect', 'self', 1, { conditions: [own], limit: onceTurn, options: { resolver: 'returnBlockedAttackThisYell', from: 'play', to: 'hand', excludeCatalogIds: ['DDB-ATK-CORE-030'], optional: true } })],
  ['Recover a failed setup after landing the callback.', 'Needs a prior Block and a present Hit, and cannot recycle itself.', 'Track the actual card instance and this Yell only. Returning is not playing; any replay must be legal and pays all Attack-play taxes again.', 'An earlier First Draft Jab was Blocked. Hit with Callback and return that Jab once this turn.'], { limitLabel: 'SHARED ONCE / TURN' });

author('PF-A031', { cost: 4, focus: 0, zone: 'Mid', power: 2, tags: ['Elbow', 'Hand', 'Crumpled', 'Discard'], archetypes: ['Empty Hand', 'Vulnerability Setup'],
  rules: 'You may discard your entire remaining hand, at least 2 cards, for +2 Attack Power. If you pay, apply 1 Crumpled after this resolves, even on a Block.' },
  [optional('onPlay', [E('discard', 'self', undefined, { options: { resolver: 'entireHand', minimum: 2 } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' }), E('applyStatus', 'opponent', 1, { status: 'Crumpled', duration: 'afterThisStrike' })], 'Clear at least two cards from the desk')],
  ['Spend a cluttered hand on a firm strike and a future crease.', 'Clearing your defenses exposes you; a single leftover card cannot pay.', 'Snapshot and discard the whole remaining hand atomically. The new crease arrives after current damage and cannot boost this strike.', 'Discard three remaining cards: Power becomes 4, then apply Crumpled 1 after resolution.'], { artConcept: 'The clearing elbow sweeps a whole small stack of blank forms off the desk and leaves one visible crease in the paper dummy.' });

author('PF-A032', { cost: 3, focus: 0, zone: 'High', power: 1, tags: ['Kick', 'Leg', 'Kata Search'], archetypes: ['Kata Bridge', 'Topdeck'],
  rules: 'Once per turn, look at up to 3 top cards without reshuffling. You may reveal 1 Kata and put it in hand; bottom the rest in any order.' },
  [P('inspect', 'self', 3, { limit: onceTurn, options: { resolver: 'searchTop', from: 'deckTop', reshuffle: false, take: { type: 'Kata', max: 1, optional: true, reveal: true, to: 'hand' }, rest: 'deckBottom', restOrder: 'chosen' } })],
  ['Find a Kata to feed knee and tray engines.', 'Weak High pressure; a miss bottoms cards without replacing the Attack.', 'Look only at available deck cards. Finding a card is not a draw, and declining bottoms all inspected cards.', 'See Attack, Kata, Defense; reveal and take the Kata, bottom the other two.'], { limitLabel: 'SHARED ONCE / TURN' });

author('PF-A033', { cost: 4, focus: 0, zone: 'Low', power: 3, tags: ['Knee', 'Leg', 'Scorch', 'Kata Cost'], archetypes: ['Scorch Pressure', 'Kata Conversion'],
  rules: 'You may discard 1 Kata before Reactions for +1 Attack Power and apply 1 Scorch. Defense cards remain legal.' },
  [optional('onPlay', [E('discard', 'self', 1, { options: { from: 'hand', filter: { type: 'Kata' } } })], [E('modifyAttackPower', 'source', 1, { duration: 'thisStrike' }), E('applyStatus', 'opponent', 1, status('Scorch'))], 'Feed a Kata into the heater')],
  ['Convert a found Kata into heat and a harder Low strike.', 'Consumes a useful engine card; Guard still answers the attack.', 'Pay before Reactions. Scorch removes Laminate without its tear bonus and still applies if this is Blocked.', 'Discard a Kata: Power 4 and Scorch 1, with the normal Defense window intact.'], { artConcept: 'A low under-desk knee folds a spare practice Kata sheet against a small warm desk vent, leaving one browned corner on the dummy.' });

author('PF-A034', { cost: 2, focus: 0, zone: 'Mid', power: 2,
  rules: 'Before Reactions, you may remove exactly 1 or 2 Barrier from the target. This strike gets -1 Attack Power per stack actually removed.' },
  [choose('onPlay', [0, 1, 2].map(n => ({ label: n ? 'Peel ' + n + ' Barrier' : 'Keep the edge', costs: n ? [E('removeStatus', 'opponent', n, { status: 'Barrier', options: { requireExact: true } })] : [], effects: n ? [E('modifyAttackPower', 'source', -n, { duration: 'thisStrike' })] : [] })))],
  ['Peel a shield efficiently by sacrificing immediate pressure.', 'The smaller strike can Block even after removing protection.', 'Offer only amounts available to pay. Removal is not absorption and changes no Hit/Block result from an earlier strike.', 'Remove two of Barrier 3: printed Power becomes 0 and Barrier 1 remains.']);

author('PF-A035', { cost: 4, focus: 0, zone: 'Mid', power: 3, tags: ['Punch', 'Hand', 'Equipment Audit'], archetypes: ['Purchase Economy', 'Anti-Equipment'],
  rules: 'Once per turn on Hit during your Yell, gain 1 bonus Focus if the target has any permanent Equipment; gain 2 instead if they have at least 3.' },
  [H('gainFocus', 'self', undefined, { conditions: [own, C('hasEquipment', { target: 'opponent', amount: 1, operator: '>=' })], limit: onceTurn, options: { resolver: 'equipmentCountFocus', target: 'opponent', countKinds: ['Weapon', 'Armor', 'Gear'], base: 1, threshold: 3, thresholdAmount: 2, cap: 2 } })],
  ['Turn an over-equipped opponent into purchase funds.', 'A Block or bare opponent gives no bonus; no immediate card refill.', 'Count equipped permanent instances after the Hit, not hand cards or Consumables. Bonus Focus is not printed Focus.', 'Hit a target with two permanent items: gain 1 bonus Focus; with three gain 2.'], { limitLabel: 'SHARED ONCE / TURN' });

author('PF-A036', { cost: 4, focus: 0, zone: 'Mid', power: 2,
  rules: 'Once per turn, you may discard 1 Weapon from hand. Add its printed Attack Bonus, maximum +2, to this strike; if paid, draw 1 after combat.' },
  [optional('onPlay', [E('discard', 'self', 1, { options: { from: 'hand', filter: { type: 'Weapon' }, rememberAs: 'freight' } })], [E('modifyAttackPower', 'source', undefined, { duration: 'thisStrike', options: { resolver: 'paidCardPrintedAttackBonus', binding: 'freight', minimum: 0, cap: 2 } }), E('draw', 'self', 1, { duration: 'afterCombat' })], 'Unload one Weapon')],
  ['Cycle a spare Weapon while adding modest strike weight.', 'Requires a real Weapon in hand; draw replaces the discarded card, not both cards.', 'Commit the shared limit only when paid. A hand Weapon is discarded, not equipped or activated, and gets no durability roll.', 'Discard a Weapon with printed bonus 3: add 2 now, draw one after combat.'], { limitLabel: 'SHARED ONCE / TURN' });
records.at(-1).effectProgram[0].limit = onceTurn;

author('PF-A037', { cost: 4, focus: 0, zone: 'Low', power: 3,
  rules: 'You may exhaust 1 ready equipped Weapon for +2 Attack Power. It keeps its passive bonus. This is a qualifying use of that item; settle its normal wear once after its full use.' },
  [optional('onPlay', [E('exhaustSource', 'chosenEquipment', 1, { options: { resolver: 'chooseOwnReadyEquipment', filter: { type: 'Weapon' }, qualifyingItemUse: true, dedupWearBy: 'itemInstance+action' } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' })], 'Commit a ready Weapon')],
  ['Commit a loaded Weapon to a forceful Low kick.', 'The item is exhausted and risks ordinary hidden wear after use.', 'No readying or condition reset. Resolve the entire use even if the later wear roll breaks it; deduplicate its natural use for this action.', 'Exhaust a ready sword: add 2 while retaining its passive bonus, then settle one qualifying wear event.']);

author('PF-A038', { cost: 3, focus: 0, zone: 'Mid', power: 2,
  rules: 'Once per turn after this resolves, you may discard 1 Attack to return 1 Kata from your discard to hand. Choose an existing Kata before paying.' },
  [optional('afterResolve', [E('inspect', 'self', 1, { options: { resolver: 'reserveDiscardSelection', filter: { type: 'Kata' }, rememberAs: 'outTray' } }), E('discard', 'self', 1, { options: { from: 'hand', filter: { type: 'Attack' } } })], [move('discard', 'hand', { binding: 'outTray' })], 'Exchange an Attack for a filed Kata')],
  ['Trade surplus offense into your setup engine.', 'Nets no extra card and requires a Kata already discarded.', 'Reserve the exact Kata before the atomic payment. The Attack just played is in play and cannot pay the hand cost.', 'Discard a spare kick and return the reserved Kata from discard.'], { limitLabel: 'SHARED ONCE / TURN' });
records.at(-1).effectProgram[0].limit = onceTurn;

author('PF-A039', { cost: 5, focus: 0, zone: 'High', power: 4,
  rules: 'Before Reactions, you may spend exactly 1 or 2 Focus for +1 Attack Power per Focus spent. No Focus is refunded on a Block.' },
  [choose('onPlay', [0, 1, 2].map(n => ({ label: n ? 'Allocate ' + n + ' Focus' : 'Use base Power', costs: n ? [E('gainFocus', 'self', -n, { options: { requireAvailable: true, isPayment: true } })] : [], effects: n ? [E('modifyAttackPower', 'source', n, { duration: 'thisStrike' })] : [] })))],
  ['Convert purchase resources into a bounded heavy finisher.', 'Spent Focus cannot buy market cards and is lost if stopped.', 'Spend only current Focus, never future printed gains. Negative gainFocus is an explicit proposed payment adapter, not a debt.', 'Spend 2 available Focus: Power 4 becomes 6 before Reactions.']);

author('PF-A040', { cost: 5, focus: 0, zone: 'High', power: 4,
  rules: 'Once per turn, if your hand is empty immediately after declaration, draw 2 after combat. If you draw this way, you cannot play more Attacks this Yell.' },
  [R('inspect', 'self', 1, { limit: onceTurn, conditions: [own, C('handEmptyAtDeclaration')], options: { resolver: 'drawThenCloseAttackWindow', draw: 2, forbid: 'AttackCardPlay', until: 'thisYellEnd', onlyIfDrewAtLeastOne: true } })],
  ['End an exhausted hand with a useful two-card refill.', 'Requires an empty hand and closes further offense after drawing.', 'Snapshot after source leaves hand, before other effects. The close applies even if the refill finds Attack cards; it does not stop Defense reactions.', 'Declare with no other cards; after combat draw two and end your Attack plays this Yell.'], { limitLabel: 'SHARED ONCE / TURN' });

author('PF-A041', { cost: 3, focus: 0, zone: 'High', power: 2,
  rules: 'You may destroy 1 Junk from hand for +2 Attack Power. If you pay and this is Blocked, draw 1 after combat, once per turn.' },
  [optional('onPlay', [E('destroyJunk', 'self', 1, { options: { from: 'hand', requireExact: true, rememberAs: 'severed' } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' }), E('draw', 'self', 1, { conditions: [C('attackBlocked')], duration: 'afterCombat', limit: onceTurn })], 'Sever one Junk contract')],
  ['Thin a clogged hand and recover a replacement if the palm fails.', 'Without Junk it is a plain modest High Attack; success gives no draw.', 'Destroy is permanent ordinary removal. Evaluate Block at resolution, not when choosing the payment.', 'Destroy Junk to reach Power 4; if Blocked draw one after combat.']);

author('PF-A042', { cost: 3, focus: 0, zone: 'Mid', power: 3, tags: ['Kick', 'Leg', 'Ink Blot', 'Topdeck'], archetypes: ['Ink Pressure', 'Recurring Setup'],
  rules: 'If this is Blocked, apply 1 Ink Blot. Once per turn after that Block, you may put this Attack from play on top of your deck.' },
  [B('applyStatus', 'opponent', 1, status('Ink Blot')), B('inspect', 'source', 1, { limit: onceTurn, options: { resolver: 'moveSourceAfterCombat', from: 'play', to: 'deckTop', optional: true } })],
  ['Punish a guard with ink and reserve another try.', 'A Hit gives no ink; repeated topdecking delays new cards.', 'The topdeck move occurs after combat, never replaying the current Attack. Apply poison once per action even if a repeat is also Blocked.', 'The roundhouse is Blocked: apply Ink 1 and optionally put it atop your deck.'], { artConcept: 'A pop-up roundhouse springs from a folded paper tab; its blocked edge splashes one dark ink dot and curls toward the top of a tray.' });

author('PF-A043', { cost: 4, focus: 0, zone: 'High', power: 2, tags: ['Punch', 'Hand', 'Scorch', 'Sequence'], archetypes: ['Scorch Setup', 'Attack Chain'],
  rules: 'Apply 1 Scorch. Your next Attack play this Yell gets +1 first-strike Attack Power, then the preparation ends. It does not affect this Attack or a repeat.' },
  [P('applyStatus', 'opponent', 1, status('Scorch')), R('modifyAttackPower', 'self', 1, { duration: 'nextAttackThisYell', options: { resolver: 'nextActualAttackBonus', firstStrikeOnly: true, excludeSource: true, consumeOnAnyNextAttack: true } })],
  ['Start a warm one-two sequence without banking endless clock tokens.', 'Needs another Attack in hand to use the bonus; no immediate draw.', 'Only one next-Attack bonus from this catalog may be pending per player; reapplication replaces it. Hide clears it.', 'Scorch the target, then the next actual kick gains +1 only on its first strike.'], { artConcept: 'A punch-clock uppercut leaves one warm brown stamp on a paper dummy and one small pending clock tab for a follow-up.', runtimeNotes: ['UNSUPPORTED: nextActualAttackBonus registrations are player+catalog unique and replace rather than stack.'] });

author('PF-A044', { cost: 3, focus: 0, zone: 'Any', power: 2,
  rules: 'Declare a legal zone. Before Reactions, the target may reveal a Defense from hand. If they do, you may change to a different legal zone now; otherwise this gains Flow.' },
  [P('chooseZone', 'source', undefined, { options: { zones: ['High', 'Mid', 'Low'], stage: 'declaration' } }), P('inspect', 'opponent', 1, { options: { resolver: 'clarificationRevealFork', revealType: 'Defense', revealOptional: true, ifRevealed: { attackerMayChangeZone: true, mustDiffer: true, stage: 'beforeReactions' }, ifDeclined: { grantFlow: true } } })],
  ['Ask for information or a Flow route into another card.', 'Flow retains its normal shared limit; a revealed Defense remains playable.', 'The opponent chooses whether to reveal. Zone changes obey all current restrictions and finish before Defense commitment.', 'Declare High; the target reveals a Defense; switch to Low before their Reaction choice.']);

author('PF-A045', { cost: 3, focus: 0, zone: 'Mid', power: 2,
  rules: 'You may put 1 other Attack from hand on top of your deck to use its numeric printed Power, maximum 4, instead of this card\'s Power for this strike.' },
  [optional('onPlay', [move('hand', 'deckTop', { type: 'Attack', numericPower: true, other: true }, { reveal: true, rememberAs: 'carbon' })], [E('modifyAttackPower', 'source', undefined, { duration: 'thisStrike', options: { resolver: 'setPowerFromPaidCard', binding: 'carbon', field: 'power', cap: 4 } })], 'Place an Attack on the carbon sheet')],
  ['Exchange a future draw for the printed weight of a heavier card.', 'Loses another hand card now and copies no effects or temporary bonuses.', 'Use a replacement base, not an additive bonus. The source cannot select itself or nonnumeric Power.', 'Topdeck a printed Power 5 Attack: Carbon-Back uses Power 4, with none of that card\'s rules.']);

author('PF-A046', { cost: 4, focus: 0, zone: 'Low', power: 1, tags: ['Thrust', 'Leg', 'Ink Blot', 'Junk Pressure'], archetypes: ['Ink Control', 'Junk Pressure'],
  rules: 'Apply 1 Ink Blot. Once per turn on Hit, you may put 1 Junk from the target\'s discard on top of their deck. Do not create a new Junk card.' },
  [P('applyStatus', 'opponent', 1, status('Ink Blot')), H('inspect', 'opponent', 1, { limit: onceTurn, options: { resolver: 'selectAndMove', from: 'discard', to: 'deckTop', filter: { type: 'Junk' }, optional: true } })],
  ['Deliver poison reliably and return existing clutter only through a Hit.', 'Low Power, no Focus, and the deck rider needs real discarded Junk.', 'Never inspect the target deck or create a Junk instance. Move one public discard instance; this does not draw it.', 'Apply Ink 1. If the thrust Hits, put an existing Junk on the target deck.'], { artConcept: 'A low return-address thrust sends an ink-spotted blank envelope toward the dummy while one crumpled waste sheet waits in its outbound tray.' });

author('PF-A047', { cost: 2, focus: 0, zone: 'High', power: 1,
  rules: 'Once per turn on Hit during your Yell, you may put 1 card from hand on the bottom of your deck to gain 1 bonus Focus.' },
  [optional('onHit', [E('bottomDeck', 'self', 1, { options: { from: 'hand' } })], [E('gainFocus', 'self', 1)], 'File a receipt for 1 bonus Focus')],
  ['Turn an accurate light jab and a spare hand card into purchase money.', 'The small strike must Hit; loses a card and has no printed Focus.', 'Only own Yell permits the exchange. Bottoming is a cost, not discarding or drawing.', 'Hit, bottom an unwanted hand card, and gain 1 bonus Focus.'], { limitLabel: 'SHARED ONCE / TURN' });
records.at(-1).effectProgram[0].conditions = [own];
records.at(-1).effectProgram[0].limit = onceTurn;

author('PF-A048', { cost: 3, focus: 0, zone: 'Mid', power: 2,
  rules: 'You may spend 1 Focus before Reactions for +2 Attack Power. If you paid and this is Blocked, refund exactly that 1 Focus after combat.' },
  [optional('onPlay', [E('gainFocus', 'self', -1, { options: { requireAvailable: true, isPayment: true } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' }), E('gainFocus', 'self', 1, { conditions: [C('attackBlocked')], duration: 'afterCombat', options: { refundOnly: true } })], 'Pay the refundable charge')],
  ['Risk one purchase resource on a Mid burst with a failed-strike refund.', 'A successful Hit spends the Focus; no available Focus means no boost.', 'The refund occurs only if this exact paid strike is Blocked. It creates no extra printed-Focus event.', 'Pay 1: Power 4. If Blocked, regain 1 after combat; if Hit, keep no refund.']);

author('PF-A049', { cost: 3, focus: 0, zone: 'Mid', power: 2,
  rules: 'For this strike, replace your Character ATK with the target\'s printed Character ATK, maximum 4. Your Weapons add no Attack Bonus to this strike.' },
  [P('modifyAttackPower', 'source', undefined, { duration: 'thisStrike', options: { resolver: 'reverseCharacterContribution', copy: 'opponentPrintedCharacterATK', cap: 4, replaceSelfCharacterATK: true, suppressOwnWeaponBonus: true } })],
  ['Borrow a strong opponent\'s base strength for a weaponless counter-profile.', 'A low-ATK target or your own better Weapon setup can make this worse.', 'Copy the printed Character stat only, excluding equipment, statuses and temporary modifiers. Do not add both Character contributions.', 'Opponent printed ATK 5 is capped to 4; use 4 plus Power 2, with no Weapon bonus.']);

author('PF-A050', { cost: 4, focus: 0, zone: 'Any', power: 2,
  rules: 'Choose a legal zone. Once per turn after this resolves during your Yell, you may put 1 Kata from your play area on the bottom of your deck, then draw 1.' },
  [P('chooseZone', 'source', undefined, { options: { zones: ['High', 'Mid', 'Low'], stage: 'declaration' } }), optional('afterResolve', [move('play', 'deckBottom', { type: 'Kata' })], [E('draw', 'self', 1)], 'Circulate one resolved Kata')],
  ['Cash a spent Kata into one real draw while preserving it for a later cycle.', 'Requires an eligible Kata already in play and cannot replay it now.', 'Only completed Katas without unresolved or escrow obligations can move. The new draw uses ordinary deck/reshuffle rules.', 'Bottom a completed Kata from play, then draw one card.'], { limitLabel: 'SHARED ONCE / TURN' });
records.at(-1).effectProgram[1].conditions = [own];
records.at(-1).effectProgram[1].limit = onceTurn;

author('PF-A051', { cost: 4, focus: 0, zone: 'Mid', power: 2, tags: ['Punch', 'Hand', 'Ink Answer', 'Selection'], archetypes: ['Deck Selection', 'Status Recovery'],
  rules: 'After this resolves, choose: remove 1 Ink Blot from yourself; or, only on Hit, look at up to 2 top cards without reshuffling, take 1 into hand and bottom the rest.' },
  [choose('afterResolve', [{ label: 'Treat one ink mark', effects: [E('removeStatus', 'self', 1, status('Ink Blot'))] }, { label: 'Take a second opinion after a Hit', conditions: [C('attackHit')], effects: [inspect(2, { resolver: 'searchTop', take: { max: 1, to: 'hand' }, rest: 'deckBottom', restOrder: 'chosen' })] }])],
  ['Choose reliable poison relief or a successful-hit card selection.', 'The search needs a Hit; choosing treatment draws nothing.', 'Offer the search branch only after an actual Hit. No cards available means take zero. Removing Ink does not alter healing.', 'Blocked with Ink 2: treat one to reach Ink 1. On Hit instead choose one of the top two cards.'], { artConcept: 'A second-opinion straight is paired with two blank medical-office forms and a small blotting cloth, showing a choice between a fresh form and wiping one ink spot.' });

author('PF-A052', { cost: 4, focus: 0, zone: 'Low', power: 3, tags: ['Kick', 'Leg', 'Barrier'], archetypes: ['Defensive Aggro', 'Shield Setup'],
  rules: 'After this resolves, gain 2 Barrier. You cannot play another Attack this Yell; normal Defense reactions remain available.' },
  [R('applyStatus', 'self', 2, status('Barrier')), R('inspect', 'self', 1, { conditions: [own], options: { resolver: 'closeAttackWindow', forbid: 'AttackCardPlay', until: 'thisYellEnd' } })],
  ['End a sequence behind a two-layer partition.', 'Shields arrive after this combat and cost the rest of your own offense.', 'A normal Reversal outside your Yell creates no extra future restriction. Barrier follows its ordinary cap and expiry and cannot stop poison.', 'Finish a Low kick with Barrier 0: gain 2 and end further own-Yell Attack plays.'], { artConcept: 'A partition side kick pushes a lightweight cubicle panel into place; two translucent folded layers settle behind the kicking leg.' });

author('PF-A053', { cost: 2, focus: 0, zone: 'Low', power: 1,
  rules: 'If at least 4 cards remain in your hand after declaration, this gets +2 Attack Power. Otherwise this gains Flow. Snapshot the hand before Reactions.' },
  [branch('onPlay', [C('handSizeAtDeclaration', { operator: '>=', value: 4 })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' })], [E('grantFlow', 'source', 1, { duration: 'thisAttack', options: { normalSharedFlowLimit: true } })])],
  ['Reward a full hand with force or a thin hand with a normal Flow route.', 'Light base Power; Flow gives no extra cards or additional shared use.', 'The branches are exclusive and never change after a later draw or discard. Flow grants only its existing once-per-turn permission.', 'With four remaining cards use Power 3; with two remaining use Power 1 and Flow.']);

author('PF-A054', { cost: 2, focus: 0, zone: 'High', power: 2,
  rules: 'Look at the top card without reshuffling. You may exchange it with 1 card from hand; the chosen hand card becomes the top card.' },
  [P('inspect', 'self', 1, { options: { resolver: 'exchangeDeckTopAndHand', reshuffle: false, optional: true, atomic: true } })],
  ['Fix a draw or set up a cost-check Defense without adding cards.', 'No top card means no exchange; exposes no extra future depth.', 'This is an exchange, not draw plus discard. Do not move the current Attack back to hand.', 'See an unwanted top card; exchange it with a costly hand card to prepare Inspection-Grade Tilt.']);

author('PF-A055', { cost: 4, focus: 0, zone: 'High', power: 2, tags: ['Elbow', 'Hand', 'Gear', 'Crumpled'], archetypes: ['Gear Aggro', 'Vulnerability Setup'],
  rules: 'You may exhaust 1 ready equipped Gear to give this Flow. If you pay, apply 1 Crumpled after this resolves. The Gear keeps its passive effects; settle normal item-use wear once.' },
  [optional('onPlay', [E('exhaustSource', 'chosenEquipment', 1, { options: { resolver: 'chooseOwnReadyEquipment', filter: { type: 'Gear' }, qualifyingItemUse: true, dedupWearBy: 'itemInstance+action' } })], [E('grantFlow', 'source', 1, { duration: 'thisAttack', options: { normalSharedFlowLimit: true } }), E('applyStatus', 'opponent', 1, { status: 'Crumpled', duration: 'afterThisStrike' })], 'Lean on one ready Gear')],
  ['Spend a utility item use to leave a crease for the next attacker.', 'Needs ready Gear, risks wear, and grants no present damage bonus.', 'The crease is deferred through damage resolution. Exhaustion preserves passives; a later break never cancels the completed use.', 'Exhaust a ready chair gadget: gain normal Flow and leave Crumpled 1 after combat.'], { artConcept: 'An office-chair elbow tilts one ready desk gadget sideways and creases a single edge of the paper dummy, leaving a clear open follow-up lane.' });

author('PF-A056', { cost: 3, focus: 0, zone: 'Low', power: 2, tags: ['Kick', 'Leg', 'Wet Floor', 'Tempo Bait'], archetypes: ['Spill Tempo', 'Speed Pressure'],
  rules: 'Apply Wet Floor. If the target legally spends Tempo on its Defense against this strike, this gets +1 Attack Power after that spend.' },
  [P('applyStatus', 'opponent', 1, status('Wet Floor')), at('onDefenseDeclared', 'modifyAttackPower', 'source', 1, { conditions: [C('defenderSpentTempoOnThisStrike')], duration: 'thisStrike' })],
  ['Create a slippery Low lane that makes defensive Tempo less efficient.', 'Defender can save Tempo; no Focus and only modest base Power.', 'Apply before the Reaction Window; initiative never changes. Check Tempo legality using the current-Speed rules, then add the single bonus if actually spent.', 'Target spends legal defensive Tempo: your Power becomes 3, while its normal Guard bonus remains.'], { artConcept: 'A lanyard hook kick drags a loose cord past a small cup spill, drawing the dummy foot into a slippery Low lane.' });

author('PF-A057', { cost: 5, focus: 0, zone: 'High', power: 5,
  rules: 'If this is your first Attack play this Yell, it gets -3 Attack Power. If it is your third or later Attack this Yell, it ignores 1 matching Armor DEF.' },
  [P('modifyAttackPower', 'source', -3, { conditions: [C('firstAttack'), own], duration: 'thisStrike' }), P('piercing', 'opponent', 1, { conditions: [own, C('attackPlayOrdinalThisYell', { operator: '>=', value: 3 })], duration: 'thisStrike' })],
  ['Reserve a heavy fly-in for a prepared late sequence.', 'Opening with it yields Power 2; assembling a chain consumes hand resources.', 'Count actual Attack plays, including Blocked cards, never repeated strikes. Outside own Yell neither sequence rider applies.', 'Play two other Attacks first; Fly-In uses Power 5 and ignores 1 Armor DEF.']);

author('PF-A058', { cost: 2, focus: 0, zone: 'High / Low', power: 2,
  rules: 'Declare High or Low. If your immediately previous Attack play this Yell used the other of those zones, this gains Flow. Mid does not qualify.' },
  [P('chooseZone', 'source', undefined, { options: { zones: ['High', 'Low'], stage: 'declaration' } }), P('grantFlow', 'source', 1, { conditions: [own, C('previousAttackOppositeHighLow')], duration: 'thisAttack', options: { normalSharedFlowLimit: true } })],
  ['Alternate the two outer lanes for an efficient Flow bridge.', 'A Mid opener, repeated zone or absent prior Attack gives no rider.', 'Record actual declared zone after legal changes, not the prior card\'s printed zone. No added Flow allowance.', 'Follow a High Attack with a Low Swan Kick to gain normal Flow.']);

author('PF-A059', { cost: 4, focus: 0, zone: 'High', power: 4,
  rules: 'After Reactions, you may change this strike from High to a legal Low and give it -1 Attack Power. Keep any committed Defense Guard; recompute matching Armor.' },
  [P('inspect', 'source', 1, { options: { resolver: 'postReactionChangeOrder', fromZone: 'High', toZone: 'Low', optional: true, powerChange: -1, retainCommittedGuard: true, recalculateMatchingArmor: true, stage: 'afterReactions' } })],
  ['Pay one Power to steer a heavy kick past Head armor.', 'Committed Guard remains, and zone restrictions can forbid the change.', 'Offer exactly one late choice. The defender never loses a paid Defense because the zone moved.', 'A High Defense gives Guard 2; change to Low Power 3, keep Guard 2 and use Low Armor.']);

author('PF-A060', { cost: 3, focus: 0, zone: 'Low', power: 2, tags: ['Kick', 'Leg', 'Paper Cut'], archetypes: ['Attack Deterrence', 'Slow Aggro'],
  rules: 'On Hit, apply 1 Paper Cut. If the target has a Weapon equipped, apply a second stack, to the cap of 2.' },
  [H('applyStatus', 'opponent', 1, status('Paper Cut')), H('applyStatus', 'opponent', 1, { status: 'Paper Cut', conditions: [C('hasEquipment', { target: 'opponent', value: 'Weapon' })] })],
  ['Discourage repeated weapon-led attacks with a bounded play tax.', 'Must Hit; a target can wait out or remove the cut.', 'Check equipped Weapons after the Hit. Two applications still cap at 2 and never charge the current already-declared Attack.', 'Hit a Weapon user: apply Paper Cut 2; its next Attack play loses 2 HP then consumes one stack.'], { artConcept: 'A do-not-disturb teep presses a sharp blank door hanger against the paper dummy near its holstered weapon, leaving two tiny edge nicks at most.' });

author('PF-A061', { cost: 5, focus: 0, zone: 'Mid', power: 2,
  rules: 'During your Yell, you may reveal and reserve 2 other Attacks in hand for +2 Attack Power. After combat release them; they gain no free plays or cost reductions.' },
  [optional('onPlay', [E('inspect', 'self', 2, { options: { resolver: 'revealAndReserveHandCard', filter: { type: 'Attack' }, distinctInstances: true, exactCount: 2, release: 'combatEnd' } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' })], 'Present two queued Attacks')],
  ['Build a full offensive inbox for a reliable Mid strike.', 'Needs two remaining Attacks and leaves a defense-light hand exposed.', 'Only own Yell offers the choice. Cards stay in hand but cannot pay other costs during combat. Each later play is a separate legal Attack.', 'Reveal two kicks, use Power 4, then release them after combat; playing either later follows normal rules.'], { artConcept: 'An inbox blitz drives one Mid strike while two clearly separate blank Attack envelopes wait in hand, with no extra strikes occurring in the scene.' });
records.at(-1).effectProgram[0].conditions = [own];

author('PF-A062', { cost: 4, focus: 0, zone: 'Any', power: 2,
  rules: 'Choose a legal zone. Once per turn, if this completes three consecutive Attack plays this Yell in three different zones, draw 1 after combat and you may destroy 1 Junk from discard.' },
  [P('chooseZone', 'source', undefined, { options: { zones: ['High', 'Mid', 'Low'], stage: 'declaration' } }), R('draw', 'self', 1, { conditions: [own, C('lastThreeAttackZonesDistinct')], limit: onceTurn, then: [E('destroyJunk', 'self', 1, { options: { from: 'discard', optional: true } })] })],
  ['Reward a complete three-zone route with refill and thinning.', 'Needs two preceding Attack cards, legal zones and a three-card investment.', 'Intervening non-Attacks do not count as Attacks; only the last three Attack plays matter. Repeats never advance the sequence.', 'High, Low, then this in Mid qualifies even if one earlier Attack was Blocked.'], { limitLabel: 'SHARED ONCE / TURN' });

author('PF-A063', { cost: 4, focus: 0, zone: 'High', power: 2,
  rules: 'If you played both a Punch and a Kick plus a Kata earlier this Yell, this gets +3 Attack Power and ignores 1 matching Armor DEF.' },
  [P('modifyAttackPower', 'source', 3, { conditions: [own, C('playedPunchKickKataThisYell')], duration: 'thisStrike' }), P('piercing', 'opponent', 1, { conditions: [own, C('playedPunchKickKataThisYell')], duration: 'thisStrike' })],
  ['Close a mixed Kata and limb sequence with a real payoff.', 'Requires three setup types before this card; otherwise only Power 2.', 'This source does not supply its own prerequisites. A card with both Punch and Kick may satisfy both tag checks, but a prior Kata is still required.', 'After Punch, Kata and Kick, the roundhouse uses Power 5 and pierces 1 Armor.']);

author('PF-A064', { cost: 4, focus: 0, zone: 'High', power: 2,
  rules: 'You may discard exactly 1 or 2 cards for +1 Attack Power each. If at least 1 discarded card was Junk, this also gains Flow.' },
  [choose('onPlay', [0, 1, 2].map(n => ({ label: n ? 'Shred ' + n + ' cards' : 'Keep the hand', costs: n ? [E('discard', 'self', n, { options: { from: 'hand', requireExact: true, rememberAs: 'vortex' } })] : [], effects: n ? [E('modifyAttackPower', 'source', n, { duration: 'thisStrike' }), E('grantFlow', 'source', 1, { conditions: [C('paidCardsIncludeJunk', { value: 'vortex' })], duration: 'thisAttack', options: { normalSharedFlowLimit: true } })] : [] })))],
  ['Feed clutter into a limited discard burst with a Junk-specific Flow reward.', 'Each Power costs a hand card; ordinary discards do not grant Flow.', 'Discarded cards are not destroyed. Snapshot the actual paid instances; unavailable amounts cannot be selected.', 'Discard an Attack and a Junk: Power 4 and normal Flow, with both cards in discard.']);

author('PF-A065', { cost: 4, focus: 0, zone: 'Mid', power: 2, tags: ['Kick', 'Leg', 'Scorch', 'Self Mill'], archetypes: ['Scorch Pressure', 'Discard Engine'],
  rules: 'You may discard up to 3 top cards without reshuffling. This gets +1 Attack Power per Attack actually discarded, maximum +2. If any Junk was discarded, apply 1 Scorch.' },
  [P('inspect', 'self', 3, { options: { resolver: 'millAndCountTypes', countChoice: [0, 1, 2, 3], from: 'deckTop', to: 'discard', reshuffle: false, powerPerAttack: 1, maxPowerBonus: 2, ifAnyJunk: { applyStatus: 'Scorch', target: 'opponent', amount: 1 } } })],
  ['Load the discard for retrieval and burn unwanted paper into heat.', 'Can discard needed defenses and can miss both bonuses.', 'Reveal all cards actually milled. No reshuffle extends the mill; bonuses use their types, not tags on this source.', 'Mill two Attacks and Junk: gain +2 Power and apply Scorch 1.'], { artConcept: 'A paper-storm round kick sweeps three blank forms from a deck tray, two crisp strike sheets and one waste scrap with a single browned corner.' });

author('PF-A066', { cost: 6, focus: 0, zone: 'Any', power: 1,
  rules: 'During your Yell, strike High, Mid and Low once each in a chosen order, each at Power 1 and capped at 2 damage before Barrier. Outside your Yell, make one normal strike at a legal chosen zone, with the same cap.' },
  [P('inspect', 'source', 1, { options: { resolver: 'threeZoneStrikeSchedule', ownYellZones: ['High', 'Mid', 'Low'], chooseOrder: true, otherwiseStrikeCount: 1, printedPowerPerStrike: 1, damageCapBeforeBarrier: 2, firstStrikeBonusesOnce: true, actionCount: 1, reactionsPerStrike: true, stopOnKO: true, normalReversalPerCombatRules: true } })],
  ['Spread bounded chip across three armor lanes using one Attack card.', 'Low Power meets passive defense three times, and each strike permits a Defense.', 'Cap after vulnerability bonuses and before Barrier. Paper Cut, Focus, XP, Momentum and natural item wear settle per the single action, never three card plays. No retarget after KO.', 'Three pre-Barrier results of 4, 1 and 0 become 2, 1 and 0 before any Barrier absorption.']);

author('PF-A067', { cost: 4, focus: 0, zone: 'Mid', power: 2, tags: ['Kick', 'Leg', 'Laminate', 'Anti-Armor'], archetypes: ['Laminate Control', 'Armor Routing'],
  rules: 'After this resolves, choose: apply Laminate if its reapply lock permits; or, only on Hit, make 1 Armor on the target protect Mid instead of its printed zones until this Yell ends.' },
  [choose('afterResolve', [{ label: 'Seal the next sheet', effects: [E('applyStatus', 'opponent', 1, status('Laminate'))] }, { label: 'Turn a hit armor panel to Mid', conditions: [C('attackHit'), own], effects: [E('inspect', 'opponent', 1, { options: { resolver: 'replaceArmorZones', count: 1, zones: ['Mid'], duration: 'thisYellEnd' } })] }])],
  ['Choose future Attack friction or reroute one armor panel after a Hit.', 'Laminate can be locked; routing armor to Mid can strengthen the current lane.', 'Neither branch changes damage already resolved. Only the selected Armor instance changes zones, not its stats or other text.', 'After a Block, seal with Laminate if eligible; after a Hit, move a High panel to Mid to open High for later.'], { artConcept: 'A turn-the-page side kick rotates one binder armor page while an alternative clear sealing sheet curls above the dummy; exactly one panel moves.' });

author('PF-A068', { cost: 3, focus: 0, zone: 'Mid', power: 2, tags: ['Kick', 'Leg', 'Rush Order', 'Tempo'], archetypes: ['Speed Engine', 'Tempo Conversion'],
  rules: 'After this resolves, gain Rush Order. Once per turn, if you legally spent Tempo on this Attack, draw 1 after combat.' },
  [R('applyStatus', 'self', 1, status('Rush Order')), R('draw', 'self', 1, { conditions: [C('tempoSpentOnSource')], limit: onceTurn })],
  ['Reward a legal Speed advantage and book the next delivery.', 'No legal Tempo means no immediate draw; Rush never resets Tempo.', 'The draw is bonus card value from a real legal spend. Rush refresh preserves its pending/consumed draw state and cannot reorder initiative.', 'Spend legal Tempo, resolve the kick, gain Rush and draw one; its next-Initiate draw remains a separate single pending delivery.'], { limitLabel: 'ONE TEMPO DRAW / TURN', artConcept: 'A turnstile side kick passes through a single folded gate, with one express envelope and a spent wooden tempo bead on the desk.' });

author('PF-A069', { cost: 3, focus: 0, zone: 'High', power: 2, tags: ['Punch', 'Hand', 'Status Answer'], archetypes: ['Control Escape', 'Counter Aggro'],
  rules: 'Before declaration, you may remove Stapled or Laminate from yourself. If you do, this strike gets +2 Attack Power. No tear damage is awarded for removal.' },
  [optional('onPlay', [E('inspect', 'self', 1, { options: { resolver: 'removeOneChosenStatus', statuses: ['Stapled', 'Laminate'], requirePresent: true, removeAllOfChosen: true, stage: 'beforeDeclaration', noTearBonus: true } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' })], 'Lift a staple or sealing sheet')],
  ['Turn a real control token into a forceful escape attack.', 'Without a removable token it is a modest High strike.', 'Offer before zone validation so removing Stapled can enable High. Removing Laminate still starts its reapply lock. No generic free cleanse.', 'Remove a Low-recorded Stapled token before declaration, then legally declare this High at Power 4.'], { artConcept: 'A staple-lifter uppercut lifts one metal paper staple or a clear laminate flap from the trainee sleeve as the fist rises.', runtimeNotes: ['UNSUPPORTED: predeclaration optional cost must be offered before zone validation and before Laminate Attack consumption; onPlay here is a proposed authoring hook only.'] });

author('PF-A070', { cost: 3, focus: 0, zone: 'High', power: 3,
  rules: 'If the target is currently faster, you may discard 1 card for +2 Attack Power. If paid, it cannot spend Tempo on a Defense against this strike.' },
  [optional('onPlay', [E('discard', 'self', 1, { options: { from: 'hand' } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' }), E('inspect', 'opponent', 1, { options: { resolver: 'forbidDefensiveTempo', duration: 'thisStrike' } })], 'Raise a speed exception')],
  ['Pay a card to challenge a faster opponent without its Tempo guard bonus.', 'No boost against equal or slower targets; ordinary Guard remains legal.', 'Compare current Speed when offering the choice. It prevents only this defensive spend, never marks Tempo used or reorders turns.', 'Target Speed 6 versus your 4: discard to use Power 5 and forbid its defensive Tempo on this strike.']);
records.at(-1).effectProgram[0].conditions = [C('opponentFaster')];

author('PF-A071', { cost: 5, focus: 0, zone: 'High', power: 2,
  rules: 'This gets +1 Attack Power per different zone used by your other Attack plays earlier this Yell, maximum +3. If all three zones qualify, ignore 1 matching Armor DEF too.' },
  [P('modifyAttackPower', 'source', undefined, { conditions: [own], duration: 'thisStrike', options: { resolver: 'countPriorDistinctAttackZones', max: 3, excludeSource: true } }), P('piercing', 'opponent', 1, { conditions: [own, C('priorDistinctAttackZoneCount', { operator: '>=', value: 3 })], duration: 'thisStrike' })],
  ['Pay off a broad route with a heavy final High kick.', 'Needs a long hand sequence; repeated strikes do not supply zones.', 'Use only actual declared zones of earlier Attack plays this Yell. This card never counts itself.', 'Earlier High, Low and Mid Attacks give +3: Power 5 and 1 Armor piercing.']);

author('PF-AP001', { cost: 4, focus: 0, zone: 'High', power: 2, tags: ['Punch', 'Hand', 'Scorch'], archetypes: ['Scorch Conversion', 'Scorch Supplier'],
  rules: 'You may remove 1 Scorch from the target before Reactions for +2 Attack Power. After this resolves, apply 1 Scorch, even on a Block.' },
  [optional('onPlay', [E('removeStatus', 'opponent', 1, { status: 'Scorch', options: { requireExact: true } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' })], 'Cash one toasted corner'), R('applyStatus', 'opponent', 1, status('Scorch'))],
  ['Seed heat without setup or convert one existing stack into immediate power.', 'Spending a stack loses its current future damage before the fresh application.', 'The new application respects cap 3, refreshes the shared two-Honor ticks, and removes Laminate without tear damage.', 'With no Scorch, use Power 2 and apply one after combat; with one stack, spend it for Power 4 then reapply one.']);

author('PF-AP002', { cost: 3, focus: 0, zone: 'Low', power: 2, tags: ['Kick', 'Leg', 'Laminate', 'Wet Floor Payoff'], archetypes: ['Laminate Control', 'Spill Conversion'],
  rules: 'After this resolves, you may apply Laminate. If this Hit and the target has Wet Floor, you may remove Wet Floor first to draw 1, once per turn. Laminate still obeys its reapply lock.' },
  [optional('afterResolve', [E('removeStatus', 'opponent', 1, { status: 'Wet Floor', options: { requireExact: true } })], [E('draw', 'self', 1)], 'Convert a hit spill into a cold-storage receipt'), R('applyStatus', 'opponent', 1, { status: 'Laminate', options: { optional: true } })],
  ['Supply a sealing token reliably and optionally convert a Hit spill into refill.', 'Removing Wet Floor restores its penalties; Laminate can be locked.', 'Offer the draw choice only on actual Hit. Paying does not bypass Laminate eligibility, and failure to apply Laminate never refunds the removed spill.', 'Hit a wet target, remove Wet Floor and draw one, then apply Laminate if unlocked.'], { artConcept: 'A cold-storage kick slides a single clear sleeve over the dummy leg while a small spill is wiped into a folded receipt.', limitLabel: 'ONE SPILL DRAW / TURN' });
records.at(-1).effectProgram[0].conditions = [C('attackHit')];
records.at(-1).effectProgram[0].limit = onceTurn;

author('PF-AP003', { cost: 3, focus: 0, zone: 'Mid', power: 2,
  rules: 'You may remove Laminate from the target before Reactions for +2 Attack Power. If you pay, ignore 1 matching Armor DEF. Explicit removal gives no Laminate tear bonus.' },
  [optional('onPlay', [E('removeStatus', 'opponent', 1, { status: 'Laminate', options: { requireExact: true, noTearBonus: true } })], [E('modifyAttackPower', 'source', 2, { duration: 'thisStrike' }), E('piercing', 'opponent', 1, { duration: 'thisStrike' })], 'Rip an existing seal')],
  ['Convert a supplied seal into a bounded armor-breaking strike.', 'No token means no bonus; removal restores the target\'s Speed and Attack freedom.', 'Removing Laminate starts its ordinary reapply lock. Never award both the removal bonus and the normal tear damage.', 'Remove Laminate: Power becomes 4 and ignore 1 Armor DEF, with no extra tear damage.']);

author('PF-AP004', { cost: 3, focus: 0, zone: 'High', power: 2, tags: ['Punch', 'Hand', 'Denied'], archetypes: ['Focus Pressure', 'Blocked Attack Payoff'],
  rules: 'After this resolves, apply Denied. If this fighter Blocked one of your earlier Attacks since your last Hide, this strike gets +1 Attack Power.' },
  [P('modifyAttackPower', 'source', 1, { conditions: [C('targetBlockedEarlierAttackSinceOwnHide')], duration: 'thisStrike' }), R('applyStatus', 'opponent', 1, status('Denied'))],
  ['File a small Focus penalty even if the appeal is Blocked again.', 'Denied reduces only one future positive printed gain and expires normally.', 'Snapshot the prior Block before the present strike; this Attack cannot qualify itself. Never cancel a card or alter bonus Focus.', 'A prior Block makes this Power 3. After combat apply Denied, whose next qualifying printed gain of 2 becomes 1.'], { artConcept: 'An appeal-rejected palm places one blank rejection slip into the dummy tray, beside a single previously blocked form.' });

author('PF-AP005', { cost: 2, focus: 0, zone: 'Mid', power: 1, tags: ['Punch', 'Hand', 'Paper Cut'], archetypes: ['Attack Deterrence', 'Sharp Setup'],
  rules: 'After this resolves, apply 1 Paper Cut. If this was your first Attack play this Yell and it Hit, you may bottom 1 card from hand to draw 1.' },
  [R('applyStatus', 'opponent', 1, status('Paper Cut')), optional('afterResolve', [E('bottomDeck', 'self', 1, { options: { from: 'hand' } })], [E('draw', 'self', 1)], 'Exchange one sharp opening memo')],
  ['Seed the Attack-play tax through Guard with a conditional opening filter.', 'Light Power and no Focus; filtering requires a first-play Hit and a spare card.', 'Paper Cut arrives after current resolution. Bottoming before drawing is an atomic cost and gives no net card gain.', 'First-play Hit: apply Paper Cut 1, bottom a spare card and draw one.'], { artConcept: 'A sharp memo palm slides one clean paper edge across the dummy and exchanges a spare blank note between two trays.' });
records.at(-1).effectProgram[1].conditions = [own, C('firstAttack'), C('attackHit')];

author('PF-AP006', { cost: 2, focus: 0, zone: 'Low', power: 1, tags: ['Kick', 'Leg', 'Wet Floor'], archetypes: ['Spill Setup', 'Flow Conversion'],
  rules: 'Before Reactions, choose: apply Wet Floor; or remove existing Wet Floor from the target to give your next Attack this Yell Flow. You cannot do both.' },
  [choose('onPlay', [{ label: 'Spill the lane', effects: [E('applyStatus', 'opponent', 1, status('Wet Floor'))] }, { label: 'Cash an existing spill', conditions: [own, has('Wet Floor')], costs: [E('removeStatus', 'opponent', 1, { status: 'Wet Floor', options: { requireExact: true } })], effects: [E('grantFlow', 'self', 1, { duration: 'nextAttackThisYell', options: { resolver: 'nextActualAttackFlow', normalSharedFlowLimit: true, consumeOnAnyNextAttack: true, playerCatalogUnique: true } })] }])],
  ['Choose reliable spill setup or trade one spill for a follow-up route.', 'Conversion restores the target\'s stats and has no payoff without another Attack.', 'Choose before applying anything. The Flow registration is player+catalog unique, replaces on refresh and expires at Hide.', 'With no spill, apply Wet Floor. With a spill, remove it now and grant only the next Attack normal Flow.']);

author('PF-AP007', { cost: 4, focus: 0, zone: 'Mid', power: 2, tags: ['Punch', 'Hand', 'Denied', 'Equipment Control'], archetypes: ['Focus Pressure', 'Equipment Control'],
  rules: 'You may exhaust 1 ready Gear on the target before Reactions; it keeps passive effects. On Hit, apply Denied. No Attack or Defense play is canceled.' },
  [P('exhaustSource', 'chosenEquipment', 1, { options: { resolver: 'chooseOpponentReadyEquipment', filter: { type: 'Gear' }, optional: true, qualifyingItemUse: false }, duration: 'untilNormalReady' }), H('applyStatus', 'opponent', 1, status('Denied'))],
  ['Jam one utility activation and earn a Focus penalty only through a Hit.', 'Needs a ready Gear for the item rider; Guard stops Denied.', 'External exhaustion creates no natural item-use wear. Existing Gear passives, legal plays and unused Tempo remain intact.', 'Exhaust the target\'s ready holster. If the Mid strike Hits, give Denied; otherwise only the exhaustion remains.'], { artConcept: 'A photocopier jam traps a single blank utility form in a sideways feed slot while a separate small rejection slip waits for a successful strike.', assessment: 'Entirely redesigned as Gear exhaustion plus Hit-gated Focus pressure; no retired effect carried forward.' });

author('PF-AP008', { cost: 4, focus: 0, zone: 'High', power: 3,
  rules: 'Once per turn on Hit, you may remove your Rush Order to draw 2 after combat. You lose its Speed and any still-pending Initiate draw.' },
  [optional('onHit', [E('removeStatus', 'self', 1, { status: 'Rush Order', options: { requireExact: true, cancelPendingDraw: true } })], [E('draw', 'self', 2, { duration: 'afterCombat' })], 'Cash your express delivery')],
  ['Turn a real speed token and a successful heavy delivery into immediate refill.', 'Requires Rush and a Hit; sacrifices Speed and its unspent future draw.', 'Commit the shared limit only on payment. Removing a consumed-draw token is legal, but reapplying later never resets Tempo or initiative.', 'Hit with Rush active; remove it, cancel the pending draw if any, then draw two after combat.'], { limitLabel: 'SHARED ONCE / TURN' });
records.at(-1).effectProgram[0].limit = onceTurn;

author('PF-AP009', { cost: 3, focus: 0, zone: 'Low', power: 1, tags: ['Kick', 'Leg', 'Crumpled'], archetypes: ['Vulnerability Setup', 'Discard Conversion'],
  rules: 'After this resolves, apply 1 Crumpled. You may then discard 1 card to apply a second stack, to the cap of 2. Neither stack boosts this strike.' },
  [R('applyStatus', 'opponent', 1, status('Crumpled')), optional('afterResolve', [E('discard', 'self', 1, { options: { from: 'hand' } })], [E('applyStatus', 'opponent', 1, status('Crumpled'))], 'Deepen the crease')],
  ['Prepare a vulnerability through a Block with an optional deeper crease.', 'Low present Power and paying the second stack shrinks the follow-up hand.', 'Do not offer the paid option when already at cap. Vulnerability only adds damage to a later positive pre-Barrier strike and consumes on actual Hit.', 'After a Block, apply Crumpled 1; discard one spare card to reach Crumpled 2.'], { artConcept: 'A low kick presses one broad crease into the dummy with a spare blank sheet showing the optional second fold; no text or status icons.' });
records.at(-1).effectProgram[1].conditions = [C('statusStacksBelowCap', { target: 'opponent', status: 'Crumpled', value: 2 })];

author('PF-AP010', { cost: 5, focus: 0, zone: 'Mid', power: 2, tags: ['Punch', 'Hand', 'Crumpled Payoff', 'Paper Cut'], archetypes: ['Vulnerability Conversion', 'Attack Deterrence'],
  rules: 'You may remove exactly 1 or 2 Crumpled from the target for +2 Attack Power per stack. If you paid and this Hits, apply 1 Paper Cut. Removed stacks give no normal vulnerability bonus.' },
  [choose('onPlay', [0, 1, 2].map(n => ({ label: n ? 'Shred ' + n + ' creases' : 'Leave creases intact', costs: n ? [E('removeStatus', 'opponent', n, { status: 'Crumpled', options: { requireExact: true } })] : [], effects: n ? [E('modifyAttackPower', 'source', 2 * n, { duration: 'thisStrike' }), E('applyStatus', 'opponent', 1, { status: 'Paper Cut', conditions: [C('attackHit')], duration: 'afterThisStrike' })] : [] })))],
  ['Exchange future vulnerability for a bounded strong strike and a Hit rider.', 'A Block wastes spent creases and prevents Paper Cut; no setup gives only Power 2.', 'Check Hit after current damage; the deferred cut is conditional on this paid strike. Never retain removed vulnerability in the damage formula.', 'Remove Crumpled 2: Power becomes 6; if it Hits apply Paper Cut 1, with no extra +2 vulnerability.'], { artConcept: 'A paper-shredder strike feeds two visibly creased blank sheets into a compact office shredder; a single sharp offcut points toward the dummy.' });

author('PF-AP011', { cost: 3, focus: 0, zone: 'Mid', power: 1, tags: ['Punch', 'Hand', 'Ink Blot', 'Draw Payoff'], archetypes: ['Ink Engine', 'Draw Payoff'],
  rules: 'You may reveal and reserve 1 card still in hand that you drew earlier this Yell. Add its printed Focus Value, maximum +2, to this strike. If you pay, apply 1 Ink Blot after resolution.' },
  [optional('onPlay', [E('inspect', 'self', 1, { options: { resolver: 'revealDrawnCardThisYell', from: 'hand', reserveUntil: 'combatEnd', rememberAs: 'footnote', requireActualDraw: true } })], [E('modifyAttackPower', 'source', undefined, { duration: 'thisStrike', options: { resolver: 'paidCardPrintedFocus', binding: 'footnote', cap: 2, minimum: 0 } }), E('applyStatus', 'opponent', 1, { status: 'Ink Blot', duration: 'afterThisStrike' })], 'Cite a card drawn this Yell')],
  ['Reward actual draw engines with ink and a small printed-Focus conversion.', 'Needs a retained drawn card; searched or returned cards do not qualify.', 'The reveal reserves but does not play or discard the card. Use printed Focus Value, not purchase cost, and apply ink even if Blocked.', 'Reveal a card actually drawn this Yell with Focus 1: Power becomes 2 and ink arrives after combat.'], { artConcept: 'A footnote feint points from one freshly drawn blank sheet toward a small ink droplet on the dummy; the cited sheet remains visibly in hand.' });

author('PF-AP012', { cost: 2, focus: 0, zone: 'Low', power: 2,
  rules: 'Once per turn, you may bottom 1 card from your discard. If it is Junk, gain Flow; otherwise gain +1 Attack Power. If it is a Defense, you may also remove 1 Ink Blot from yourself.' },
  [optional('onPlay', [move('discard', 'deckBottom', {}, { reveal: true, rememberAs: 'recycled' })], [E('inspect', 'source', 1, { options: { resolver: 'recycledTypeBenefits', binding: 'recycled', ifJunk: { grantFlow: true, normalSharedFlowLimit: true }, otherwise: { powerBonus: 1 }, ifDefense: { removeStatus: 'Ink Blot', target: 'self', amount: 1, optional: true } } })], 'Recycle one real discard')],
  ['Choose clutter routing, a small power lift or defense-fed poison relief.', 'Does not draw now and puts the selected card farther from the next draw.', 'Move only ordinary discard cards, never destroyed cards or Scrap. Branches use that exact instance; no condition reset applies to equipment.', 'Bottom a Defense: gain +1 Power and optionally remove one Ink stack; bottom Junk instead for normal Flow.'], { limitLabel: 'SHARED ONCE / TURN', artConcept: 'A recycling kick guides a used blank form into a bottom tray while a blue guard sheet wipes one ink spot from the trainee sleeve.' });
records.at(-1).effectProgram[0].limit = onceTurn;

// Saved partial snapshot at the user's wrap request. Only individually authored
// models are exported; the 53 Defense slots remain explicitly pending.
export const designs = records;
export const pendingIds = assigned.filter(m => !records.some(d => d.id === m.id)).map(m => m.id);
const completedAttackIds = assigned.filter(m => m.sourceCategory === 'Attack').map(m => m.id);
if (designs.length !== 83 || new Set(designs.map(m => m.id)).size !== 83 || completedAttackIds.some(id => !designs.some(m => m.id === id))) {
  throw Error('Incomplete or duplicate completed Attack snapshot; expected exactly the 83 assigned Attack IDs.');
}
if (pendingIds.length !== 53 || pendingIds.some(id => originals.get(id).sourceCategory !== 'Defense')) {
  throw Error('Pending snapshot must identify exactly the 53 uncompleted Defense slots.');
}
