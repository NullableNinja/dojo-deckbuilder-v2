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
  const effectProgram = program.map(n => normalize(n));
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
  const m = { ...structuredClone(base), ...fields,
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
    designAssessment: extra.assessment ?? 'Retained the individually assessed core mechanism; costs, stat line, timing and implementation plan reviewed for v3.',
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
