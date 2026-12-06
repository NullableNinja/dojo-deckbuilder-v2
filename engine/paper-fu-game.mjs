import { Game } from './core.mjs';
import { attackPower, focus, guard } from './bots.mjs';
import {
  createDurabilityState, createDurabilityRng, settleDurabilityUse,
  moveDurabilityItem, setDurabilityReady, serializeDurabilityState,
} from './paper-fu-durability.mjs';

// Experimental, browser-safe adapter. Pass JSON data to the factory; this module
// never imports the filesystem loader, published authoring modules, or UI hosts.
export const PAPER_FU_VERSION = 'paper-fu-combat-v3-runtime-01';
export const PAPER_FU_STATUSES = Object.freeze({
  'Ink Blot': 3, Scorch: 3, Laminate: 1, Stapled: 1, Denied: 1,
  'Paper Cut': 2, 'Wet Floor': 1, Barrier: 3, 'Rush Order': 1, Crumpled: 2,
});
const EQUIPMENT = new Set(['Weapon', 'Gear', 'Defense Equipment']);
const ZONES = ['High', 'Mid', 'Low'];
const NATIVE = Object.freeze({ draw: 'core.draw', heal: 'core.heal', gainFocus: 'core.gainFocus',
  modifyAttackPower: 'combat.modifyAttackPower', modifyGuard: 'combat.modifyGuard' });
const TRIGGERS = new Set(['onPlay', 'onHit', 'onBlock', 'afterResolve', 'onEquip',
  'onInitiate', 'onHide', 'onAttackDeclared', 'onDefenseDeclared', 'passive', 'activate']);
const MODEL_TYPES = new Set(['Attack', 'Defense', 'Kata', 'Consumable', 'Weapon', 'Armor', 'Gear']);
const CONDITION_KINDS = new Set(['ownTurn', 'hasStatus', 'attackZone', 'attackTag', 'attackHit', 'attackBlocked', 'hasTempo']);
const clone = (value) => structuredClone(value);
const integer = (value) => Number.isSafeInteger(value);
const list = (value) => Array.isArray(value) ? value : value?.models;
const equipment = (card) => EQUIPMENT.has(card?.subtype);
const onlyKeys = (object, keys) => Object.keys(object ?? {}).every((key) => keys.includes(key));

export function normalizePaperFuStatus(value) {
  const key = String(value).replace(/[\s_-]/g, '').toLowerCase();
  if (key === 'staticshock' || key === 'redtape') throw new RangeError(`Removed status: ${value}`);
  if (key === 'dogeared') return 'Crumpled';
  if (key === 'haste') return 'Rush Order';
  const status = Object.keys(PAPER_FU_STATUSES).find((name) => name.replace(/ /g, '').toLowerCase() === key);
  if (!status) throw new RangeError(`Unknown Paper Fu status: ${value}`);
  return status;
}

function inspectOperation(op, model) {
  const errors = [];
  const reject = (reason) => errors.push(reason);
  if (!op || typeof op !== 'object') return ['Malformed operation'];
  if (!onlyKeys(op, ['trigger', 'action', 'target', 'amount', 'status', 'conditions', 'limit', 'options', 'duration'])) reject('Nested/extra operation fields need a continuation resolver');
  if (!TRIGGERS.has(op.trigger)) reject(`Unsupported trigger: ${op.trigger}`);
  if (!['self', 'opponent', 'source', undefined].includes(op.target)) reject(`Unsupported target: ${op.target}`);
  for (const condition of op.conditions ?? []) {
    if (!CONDITION_KINDS.has(condition.kind) || !onlyKeys(condition, ['kind', 'target', 'status', 'value', 'operator'])) reject(`Unsupported predicate: ${condition.kind}`);
    if (condition.operator && !['eq', 'neq', '==', '!='].includes(condition.operator)) reject(`Unsupported predicate operator: ${condition.operator}`);
    if (condition.target && !['self', 'opponent'].includes(condition.target)) reject('Unsupported predicate target');
    if (condition.kind === 'hasStatus') {
      try { normalizePaperFuStatus(condition.status); } catch (error) { reject(error.message); }
    }
  }
  if (op.limit && (!onlyKeys(op.limit, ['scope', 'count', 'sharedBy']) || op.limit.count !== 1 ||
    !['sourceAction', 'turn', 'round'].includes(op.limit.scope) ||
    op.limit.sharedBy && !['player+catalogId', 'player+sourceCatalogId'].includes(op.limit.sharedBy))) reject('Unsupported limit contract');
  if (op.duration && !['immediate', 'nextAttack', 'endOfTurn', 'endOfRound'].includes(op.duration)) reject(`Unsupported duration: ${op.duration}`);
  if (['applyStatus', 'removeStatus'].includes(op.action)) {
    try {
      const status = normalizePaperFuStatus(op.status);
      if (status === 'Stapled' && op.action === 'applyStatus' && !ZONES.includes(op.options?.zone)) reject('Stapled needs an explicit recorded zone');
    } catch (error) { reject(error.message); }
    if (!onlyKeys(op.options, ['zone'])) reject('Unsupported status options');
    if (op.action === 'applyStatus' && (!integer(op.amount) || op.amount < 1)) reject('Status amount must be a positive integer');
    if (op.action === 'removeStatus' && op.amount !== 'all' && (!integer(op.amount) || op.amount < 1)) reject('Invalid removal amount');
    if (!['self', 'opponent', undefined].includes(op.target)) reject('Status must target a fighter');
  } else if (op.action === 'loseHP') {
    if (!integer(op.amount) || op.amount < 0 || !onlyKeys(op.options, [])) reject('Unsupported direct HP loss');
    // This two-fighter adapter has no enumeration of every opponent (the Second Printing engine has).
    if (!['self', 'opponent', undefined].includes(op.target)) reject('Direct HP loss must target self or the opponent');
  } else if (Object.hasOwn(NATIVE, op.action)) {
    if (!integer(op.amount) || (['draw', 'heal', 'gainFocus'].includes(op.action) && op.amount < 0)) reject('Native amount must be a valid integer');
    if (!['self', undefined].includes(op.target)) reject('This native action supports self only');
    if (!onlyKeys(op.options, op.action === 'heal' ? ['capAtMaxHP', 'cannotRevive'] : [])) reject('Unsupported native options');
    if (op.action === 'heal' && Object.values(op.options ?? {}).some((value) => value !== true)) reject('Unsupported healing option value');
    if (['modifyAttackPower', 'modifyGuard'].includes(op.action) && !op.duration &&
      !(model.type === 'Attack' && ['onPlay', 'onAttackDeclared', 'passive'].includes(op.trigger) && op.action === 'modifyAttackPower') &&
      !(model.type === 'Defense' && op.trigger === 'onDefenseDeclared' && op.action === 'modifyGuard')) reject('Unscoped combat modifier');
  } else if (op.action === 'choice' && ['paperfu.weaponContribution', 'paperfu.armorContribution'].includes(op.options?.handler)) {
    const armor = op.options.handler === 'paperfu.armorContribution';
    if (op.trigger !== 'passive' || op.target !== 'self' || !integer(op.options.amount) || op.options.amount < 1 ||
      !onlyKeys(op.options, ['handler', 'amount', 'zones', 'scope', 'component', 'positiveContributionQualifiesForWear', 'remainsWhileExhausted']) ||
      op.options.scope !== 'whileEquipped' || (armor ? model.type !== 'Armor' : model.type !== 'Weapon') ||
      (armor && (!Array.isArray(op.options.zones) || !op.options.zones.length || op.options.zones.some((zone) => !ZONES.includes(zone))))) reject('Unsupported equipment contribution');
  } else reject(`Unimplemented action/resolver: ${op.options?.handler ?? op.options?.resolver ?? op.action}`);
  if (op.trigger === 'passive' && op.action !== 'choice') reject('Only explicit equipment contributions are supported as passives');
  return errors;
}

/** No flags or prose decide support. Every operation must pass an explicit
 * semantic allowlist; one unsupported clause excludes the entire card. */
export function inspectPaperFuModel(model) {
  const reasons = [];
  if (!MODEL_TYPES.has(model.type)) reasons.push(`Unsupported family: ${model.type}`);
  if (!Array.isArray(model.effectProgram) || !model.effectProgram.length) reasons.push('No executable nonempty effectProgram');
  for (const [index, op] of (model.effectProgram ?? []).entries()) reasons.push(...inspectOperation(op, model).map((reason) => `operation ${index}: ${reason}`));
  if (['Weapon', 'Armor', 'Gear'].includes(model.type) && !['Flimsy', 'Office Grade', 'OfficeGrade', 'Reinforced', 'Industrial'].includes(model.quality)) reasons.push('Equipment needs a reviewed quality');
  if (model.type === 'Attack' && (!integer(model.power) || model.power < 1)) reasons.push('Attack needs numeric printed Power');
  if (model.type === 'Defense' && (!integer(model.guard) || model.guard < 1)) reasons.push('Defense needs numeric printed Guard');
  if (['Attack', 'Defense'].includes(model.type) && !parseZones(model.zone).length) reasons.push('No explicit legal combat zones');
  if (model.type === 'Consumable' && (!Array.isArray(model.playWindows) || !model.playWindows.length ||
    model.playWindows.some(window => !['Yell', 'incoming-attack'].includes(window)))) reasons.push('Consumable needs explicit supported playWindows');
  // Optional costs, selections, repeated strikes, Bosses, Locations, ultimates
  // and the complete Reversal window intentionally fail closed in this adapter.
  return { catalogId: model.sourceCatalogId, name: model.name, supported: reasons.length === 0, reasons };
}

function parseZones(value) {
  if (Array.isArray(value)) return value.every((zone) => ZONES.includes(zone)) ? [...new Set(value)] : [];
  if (value === 'Any' || value === 'Universal') return [...ZONES];
  if (typeof value !== 'string') return [];
  const values = value.split(/\s*(?:\/|,)\s*/);
  return values.every((zone) => ZONES.includes(zone)) ? [...new Set(values)] : [];
}

function nativeCard(model, base) {
  const type = model.type;
  const card = clone(base ?? { id: model.id ?? model.sourceCatalogId, catalogId: model.sourceCatalogId });
  card.name = model.name; card.rulesText = model.rules; card.fpCost = String(model.cost ?? 0);
  card.focusValue = String(model.focus ?? 0); card.tags = [...(model.tags ?? [])]; card.timing = model.timing;
  card.cardType = ['Attack', 'Defense', 'Kata'].includes(type) ? 'Technique' : 'Item';
  card.subtype = type === 'Armor' ? 'Defense Equipment' : type;
  card.deck = card.cardType === 'Technique' ? 'Technique Deck' : 'Item Deck';
  card.stats = {}; // Remove every old printed combat value when replacing text.
  if (type === 'Attack') card.stats['Attack Power'] = String(model.power);
  if (type === 'Defense') card.stats.Guard = String(model.guard);
  card.zone = model.zone ?? 'Any';
  return card;
}

export function createPaperFuData(base, { models } = {}) {
  models = list(models);
  if (!Array.isArray(models)) throw new TypeError('Pass the complete JSON models array explicitly');
  const definitions = new Map(base.cards.map((card) => [card.catalogId, clone(card)]));
  const effects = new Map(); const programs = new Map(); const designById = new Map(); const support = [];
  const starters = new Set(base.definition.starterDeck.map((entry) => entry.catalogId));
  const retained = new Set(base.cards.filter((card) => card.cardType === 'Character' || starters.has(card.catalogId)).map((card) => card.catalogId));
  for (const id of retained) effects.set(id, clone(base.cardEffectById.get(id) ?? { name: definitions.get(id).name, effects: [] }));
  const playable = new Set(retained);
  for (const model of models) {
    const id = model.sourceCatalogId;
    if (!id || designById.has(id)) throw new Error(`Missing/duplicate sourceCatalogId: ${id}`);
    designById.set(id, clone(model));
    if (retained.has(id)) {
      support.push({ catalogId: id, name: definitions.get(id).name, supported: false, retainedCanonical: true,
        reasons: ['Unchanged canonical starter/fighter retained; redesigned wording and full fighter behavior are not certified'] });
      continue;
    }
    const result = inspectPaperFuModel(model); support.push(result);
    // Replace, never append/inherit the registry. Excluded cards also have empty
    // entries so an injected instance cannot accidentally reach legacy effects.
    effects.set(id, { name: model.name, effects: [] });
    if (!result.supported) continue;
    definitions.set(id, nativeCard(model, definitions.get(id)));
    programs.set(id, clone(model.effectProgram)); playable.add(id);
  }
  const cards = [...playable].map((id) => definitions.get(id));
  const definition = clone(base.definition);
  definition.economy.market.decks = ['Technique Deck', 'Item Deck'];
  return { ...base, definition, rules: clone(base.rules), cards, byId: new Map(cards.map((card) => [card.catalogId, card])),
    cardEffects: { ...clone(base.cardEffects), cards: Object.fromEntries(effects) }, cardEffectById: effects,
    comboRequirements: { ...clone(base.comboRequirements), cards: {} },
    paperFu: { version: PAPER_FU_VERSION, programs, designById, retained, playable, support,
      limitations: ['Quick Duel only', 'Canonical starter/fighter behavior retained, not recertified', 'No Boss, Location, ultimate, Momentum, Stagger/Guard Break, repeated-strike or normal Reversal continuation integration'] } };
}

export class UnsupportedPaperFuProgramError extends Error {
  constructor(id, reasons) { super(`Paper Fu program unavailable: ${id}: ${reasons.join('; ')}`); this.name = 'UnsupportedPaperFuProgramError'; this.catalogId = id; }
}

export class PaperFuGame extends Game {
  constructor(data, config = {}) {
    if (!data.paperFu) throw new TypeError('Construct using createPaperFuData');
    if (config.characters?.some((card) => card && !data.paperFu.retained.has(card.catalogId))) throw new Error('Only retained canonical fighters are selectable');
    super(data, config);
    this.paper().rollD100 = config.rollD100 ?? createDurabilityRng((this.seed ^ 0x70667533) >>> 0).rollD100;
    this.paper().strikeDamageCap = config.strikeDamageCap ?? data.definition.combat.strikeDamageCap ?? Infinity;
    if (!(this.paper().strikeDamageCap >= 0)) throw new RangeError('Invalid strikeDamageCap');
    for (const player of this.players) { player.scrap = []; player.supply = []; }
  }

  // Constructor-safe: Game invokes virtual methods before super() returns.
  paper() {
    return this._paper ??= { statuses: new Map(), ownerTurns: [0, 0], honor: 0, laminateLocks: [0, 0],
      items: new Map(), actionSerial: 0, action: null, combat: null, printed: [], usage: new Set(),
      startedTurn: null, diagnostics: [], rollD100: createDurabilityRng((this.seed ^ 0x70667533) >>> 0).rollD100 };
  }

  assertSupported(card) {
    if (!card || !this.data.paperFu.playable.has(card.catalogId)) {
      const record = this.data.paperFu.support.find((entry) => entry.catalogId === card?.catalogId);
      throw new UnsupportedPaperFuProgramError(card?.catalogId, record?.reasons ?? ['Not in the supported pool']);
    }
  }

  cardInstance(card) { this.assertSupported(card); return super.cardInstance(card); }
  statusMap(player) { const state = this.paper(); if (!state.statuses.has(player.id)) state.statuses.set(player.id, new Map()); return state.statuses.get(player.id); }
  statusStacks(player, status) { return this.statusMap(player).get(normalizePaperFuStatus(status))?.stacks ?? 0; }

  applyStatus(player, name, amount = 1, options = {}) {
    name = normalizePaperFuStatus(name);
    if (!integer(amount) || amount < 1) throw new RangeError('Status amount must be positive');
    if (name === 'Laminate' && this.paper().honor < this.paper().laminateLocks[player.id]) return false;
    if (name === 'Stapled' && !ZONES.includes(options.zone)) throw new RangeError('Stapled requires High, Mid or Low');
    if (name === 'Scorch') this.removePaperFuStatus(player, 'Laminate');
    const map = this.statusMap(player); const previous = map.get(name);
    const token = { ...previous, stacks: Math.min(PAPER_FU_STATUSES[name], (previous?.stacks ?? 0) + amount),
      expiresHide: this.paper().ownerTurns[player.id] + 1 };
    if (name === 'Scorch') token.honorTicks = 2;
    if (name === 'Stapled') token.zone = options.zone;
    if (name === 'Rush Order' && !previous) token.drawPending = true;
    map.set(name, token);
    this.emit({ type: 'paper-fu-status-applied', player: player.id, status: name, stacks: token.stacks });
    return true;
  }

  removePaperFuStatus(player, name, amount = 'all') {
    name = normalizePaperFuStatus(name);
    const map = this.statusMap(player); const token = map.get(name);
    if (!token) return false;
    if (amount !== 'all' && (!integer(amount) || amount < 1)) throw new RangeError('Invalid status removal');
    if (amount !== 'all' && token.stacks > amount) token.stacks -= amount;
    else { map.delete(name); if (name === 'Laminate') this.paper().laminateLocks[player.id] = this.paper().honor + 1; }
    this.emit({ type: 'paper-fu-status-removed', player: player.id, status: name });
    return true;
  }

  // Keep named status access consistent for callers using the base Game API.
  hasStatus(player, name) {
    try { return this.statusStacks(player, name) > 0; }
    catch (error) { if (/Removed status/.test(error.message)) return false; return super.hasStatus(player, name); }
  }
  addStatus(player, status) {
    let name;
    try { name = normalizePaperFuStatus(status.action); }
    catch (error) { if (/Removed status/.test(error.message)) throw error; return super.addStatus(player, status); }
    return this.applyStatus(player, name, status.amount ?? 1, { zone: status.zone });
  }
  removeStatus(player, name) {
    try { return this.removePaperFuStatus(player, normalizePaperFuStatus(name)); }
    catch (error) { if (/Removed status/.test(error.message)) return false; return super.removeStatus(player, name); }
  }

  loseHP(player, amount, source) {
    const lost = Math.min(player.hp, Math.max(0, amount)); player.hp -= lost;
    this.emit({ type: 'paper-fu-direct-hp-loss', player: player.id, amount: lost, source });
    return lost;
  }

  trainingSpeed(player) {
    return Math.max(0, player.speed + player.tempSpeed + super.statusValue(player, 'modifySpeed') +
      (this.statusStacks(player, 'Rush Order') ? 2 : 0) - (this.statusStacks(player, 'Wet Floor') ? 2 : 0) - (this.statusStacks(player, 'Laminate') ? 2 : 0));
  }
  trainingCharacterDefense(player) { return Math.max(0, player.def - (this.statusStacks(player, 'Wet Floor') ? 1 : 0)); }
  trainingAttackPower(player, card, power) { return Math.max(0, power - (this.paper().combat?.laminatePenalty ?? 0)); }
  trainingDamage(attacker, defender, card, damage) {
    const crumpled = this.statusStacks(defender, 'Crumpled'); const laminate = this.statusStacks(defender, 'Laminate');
    let beforeBarrier = damage > 0 ? damage + crumpled + (laminate ? 1 : 0) : 0;
    beforeBarrier = Math.min(beforeBarrier, this.paper().strikeDamageCap);
    const absorbed = Math.min(beforeBarrier, this.statusStacks(defender, 'Barrier'));
    if (absorbed) this.removePaperFuStatus(defender, 'Barrier', absorbed);
    const actual = beforeBarrier - absorbed;
    if (actual > 0) {
      if (crumpled) this.removePaperFuStatus(defender, 'Crumpled');
      if (laminate) this.removePaperFuStatus(defender, 'Laminate');
    }
    return actual;
  }

  enterInitiate() {
    if (this.phase !== 'Initiate' || this.winner !== null) return;
    const key = `${this.round}:${this.turnOrderPosition}:${this.activePlayer}:${this.turns}`;
    if (this.paper().startedTurn === key) return;
    this.paper().startedTurn = key;
    const player = this.players[this.activePlayer]; this.paper().ownerTurns[player.id] += 1;
    for (const card of player.equipment) this.setEquipmentReady(player, card, true);
    const rush = this.statusMap(player).get('Rush Order');
    if (rush?.drawPending) { rush.drawPending = false; this.draw(player, 1); }
    this.emit({ type: 'paper-fu-initiate-start', player: player.id });
  }

  advanceAutomaticEvents() {
    if (this.winner !== null || this.pendingChoice || this.phase !== 'Honor') return false;
    this.paper().honor += 1;
    for (const player of this.players) {
      const ink = this.statusStacks(player, 'Ink Blot');
      if (ink) { this.loseHP(player, ink, 'Ink Blot'); this.removePaperFuStatus(player, 'Ink Blot', 1); }
      const scorch = this.statusMap(player).get('Scorch');
      if (scorch) { this.loseHP(player, scorch.stacks, 'Scorch'); scorch.honorTicks -= 1; if (!scorch.honorTicks) this.removePaperFuStatus(player, 'Scorch'); }
    }
    if (this.checkWinner()) return true;
    const result = super.advanceAutomaticEvents(); this.enterInitiate(); return result;
  }
  finishTurn() { super.finishTurn(); this.enterInitiate(); }
  hide(player) {
    super.hide(player);
    for (const [name, token] of this.statusMap(player)) {
      if (!['Ink Blot', 'Scorch'].includes(name) && token.expiresHide <= this.paper().ownerTurns[player.id]) this.removePaperFuStatus(player, name);
    }
  }

  withAction(callback) {
    if (this.paper().action) return callback();
    this.paper().action = { id: `paper-fu-action-${++this.paper().actionSerial}`, used: new Map(), limits: new Set() };
    let success = false;
    try { const result = callback(); success = true; return result; }
    finally {
      const action = this.paper().action;
      if (success && !this.pendingChoice) this.settleItems(action);
      this.paper().action = null;
    }
  }

  queuePrintedFocus(player, card) {
    // The shared engine already suppresses printed Focus for off-turn combat.
    if (player.id !== this.activePlayer) return;
    const printed = Math.max(0, focus(card));
    const reduction = this.statusStacks(player, 'Denied') && printed > 0 ? 1 : 0;
    if (player.id === this.activePlayer && reduction) this.removePaperFuStatus(player, 'Denied');
    this.paper().printed.push({ player, card, reduction });
  }
  flushPrintedFocus(player) {
    const entries = this.paper().printed.filter((entry) => entry.player === player);
    this.paper().printed = this.paper().printed.filter((entry) => entry.player !== player);
    for (const entry of entries) { player.focus -= entry.reduction; this.telemetry.focusGenerated -= entry.reduction; }
  }

  playCard(player, card, options = {}) {
    if (!card || !player.hand.includes(card) || !this.canPlayCard(player, card)) return false;
    this.assertSupported(card);
    return this.withAction(() => {
      this.queuePrintedFocus(player, card);
      const result = super.playCard(player, card, options); this.flushPrintedFocus(player);
      if (result && equipment(card)) { this.itemState(player, card); this.emit({ type: 'paper-fu-equipped', player: player.id, card: card.catalogId, instanceId: card.instanceId }); }
      if (result && card.subtype === 'Consumable') { super.removeFromPlayerZones(player, card); player.supply.push(card); }
      if (result) this.checkWinner(); return result;
    });
  }

  practice(player, card) {
    if (!card || !player.hand.includes(card) || !guard(card) || player.practiceUsed) return false;
    return this.withAction(() => { this.queuePrintedFocus(player, card); const result = super.practice(player, card); this.flushPrintedFocus(player); return result; });
  }

  canPlayCard(player, card) {
    return Boolean(card && this.data.paperFu.playable.has(card.catalogId) && !this.paper().items.get(card.instanceId)?.broken && super.canPlayCard(player, card));
  }
  buy(player, card) { return this.canPlayCard(player, card) && super.buy(player, card); }

  beginAttack(playerId, card, action = {}) {
    const player = this.players[playerId];
    if (!player || !card || !player.hand.includes(card) || attackPower(card) <= 0 || !this.canPlayCard(player, card)) return false;
    const legal = parseZones(card.zone); const stapled = this.statusMap(player).get('Stapled');
    const selected = action.zone ?? (legal.length === 1 ? legal[0] : null);
    if (selected && !legal.includes(selected)) return false;
    // The discard escape is a real mandatory cost before declaration, never a
    // free status-removal flag. Its choice resumes the original attack.
    if (stapled && !action.stapledPaid) {
      const options = [...player.hand.filter((other) => other !== card).map((other) => ({ id: other.instanceId, label: `Discard ${other.name}` }))];
      if (legal.includes(stapled.zone)) options.unshift({ id: 'keep-zone', label: `Use ${stapled.zone}` });
      if (!options.length) return false;
      this.pendingChoice = { kind: 'paper-fu-stapled', playerId, cardId: card.instanceId, zone: selected, options };
      return true;
    }
    if (!selected) {
      this.pendingChoice = { kind: 'attack-zone', playerId, cardId: card.instanceId, options: legal.map((zone) => ({ id: zone, label: zone })) }; return true;
    }
    const result = super.beginAttack(playerId, card, { ...action, zone: selected });
    if (result && this.pendingChoice) this.filterDefenseOptions(this.pendingChoice);
    return result;
  }

  filterDefenseOptions(pending) {
    const player = this.players[pending.playerId];
    const legal = (option) => option.id === 'pass' || player.hand.some((card) => card.instanceId === option.id && this.canPlayCard(player, card) && parseZones(card.zone).includes(pending.zone));
    if (pending.kind === 'defense') pending.options = pending.options.filter(legal);
    if (pending.defenseOptions) pending.defenseOptions = pending.defenseOptions.filter(legal);
  }

  resolveAttack(attacker, defender, card, options = {}) {
    const legal = parseZones(card?.zone); const zone = options.zone ?? (legal.length === 1 ? legal[0] : null);
    if (!card || !attacker.hand.includes(card) || !legal.includes(zone)) return null;
    this.assertSupported(card);
    if (options.defenseCard && (!defender.hand.includes(options.defenseCard) || !parseZones(options.defenseCard.zone).includes(zone) || !this.canPlayCard(defender, options.defenseCard))) return null;
    const staple = this.statusMap(attacker).get('Stapled');
    if (staple && staple.zone !== zone) return null;
    return this.withAction(() => {
      if (staple) this.removePaperFuStatus(attacker, 'Stapled');
      const laminatePenalty = this.statusStacks(attacker, 'Laminate') ? 2 : 0;
      if (laminatePenalty) this.removePaperFuStatus(attacker, 'Laminate');
      const cuts = this.statusStacks(attacker, 'Paper Cut');
      if (cuts) { this.loseHP(attacker, cuts, 'Paper Cut'); this.removePaperFuStatus(attacker, 'Paper Cut', 1); }
      this.paper().combat = { attacker, defender, card, zone, laminatePenalty };
      this.queuePrintedFocus(attacker, card); if (options.defenseCard) this.queuePrintedFocus(defender, options.defenseCard);
      try { return super.resolveAttack(attacker, defender, card, { ...options, zone }); }
      finally { this.flushPrintedFocus(attacker); this.flushPrintedFocus(defender); this.paper().combat = null; }
    });
  }

  conditionPass(condition, player, context) {
    const subject = condition.target === 'opponent' ? context.opponent : player;
    let value;
    if (condition.kind === 'ownTurn') value = subject.id === this.activePlayer;
    if (condition.kind === 'hasStatus') value = this.statusStacks(subject, condition.status) > 0;
    if (condition.kind === 'attackZone') value = context.zone;
    if (condition.kind === 'attackTag') value = context.attackCard?.tags?.includes(condition.value) ?? false;
    if (condition.kind === 'attackHit') value = context.damage > 0;
    if (condition.kind === 'attackBlocked') value = context.damage === 0;
    if (condition.kind === 'hasTempo') value = subject.tempo;
    const expected = condition.kind === 'attackTag' ? true : condition.value ?? true;
    return ['neq', '!='].includes(condition.operator) ? value !== expected : value === expected;
  }

  programLimit(player, card, op, index) {
    if (!op.limit) return null;
    const prefix = `${player.id}:${card.catalogId}:${index}`;
    if (op.limit.scope === 'sourceAction') return `${prefix}:action:${this.paper().action?.id}`;
    if (op.limit.scope === 'round') return `${prefix}:round:${this.round}`;
    return `${prefix}:turn:${this.turns}:${this.activePlayer}`;
  }

  applyCardEffects(player, card, trigger, context = {}) {
    this.flushPrintedFocus(player);
    const program = this.data.paperFu.programs.get(card.catalogId);
    if (!program) {
      this.assertSupported(card);
      return super.applyCardEffects(player, card, trigger, context);
    }
    let result = { player, opponent: this.players[1 - player.id], sourceCard: card, ...context };
    for (const [index, op] of program.entries()) {
      const blockedAttack = op.trigger === 'onBlock' && attackPower(card) > 0;
      const event = blockedAttack ? 'afterResolve' : op.trigger === 'onPlay' && attackPower(card) > 0 ? 'onAttackDeclared' : op.trigger;
      if (blockedAttack && context.damage !== 0) continue;
      if (event !== trigger || !(op.conditions ?? []).every((condition) => this.conditionPass(condition, player, result))) continue;
      const limit = this.programLimit(player, card, op, index);
      if (limit && this.paper().usage.has(limit)) continue;
      const target = op.target === 'opponent' ? result.opponent : player;
      if (op.action === 'applyStatus') this.applyStatus(target, op.status, op.amount, op.options);
      else if (op.action === 'removeStatus') this.removePaperFuStatus(target, op.status, op.amount);
      else if (op.action === 'loseHP') this.loseHP(target, op.amount, card.catalogId);
      else if (op.action === 'choice') {
        const combat = this.paper().combat; const armor = op.options.handler === 'paperfu.armorContribution';
        if (!player.equipment.includes(card) || !combat || (armor ? combat.defender !== player || !op.options.zones.includes(combat.zone) : combat.attacker !== player)) continue;
        const field = armor ? 'defenseModifier' : 'attackPowerModifier';
        result[field] = (result[field] ?? 0) + op.options.amount;
        this.markItemUse(player, card);
      } else {
        if (op.action === 'heal' && player.hp === 0) continue;
        const native = { id: `${card.catalogId}:paper-fu:${index}`, effect: NATIVE[op.action], action: op.action,
          trigger, target: 'self', amount: op.amount, duration: op.duration, conditions: [] };
        result = super.applyCardEffects(player, card, trigger, { ...result, effectOverride: [native] });
        if (limit) this.paper().usage.add(limit);
        continue;
      }
      if (limit) this.paper().usage.add(limit);
      this.track(card, 'effectApplications', player); this.telemetry.effectApplications += 1;
    }
    return result;
  }

  applyPassiveEquipment(player, opponent, context = {}) {
    this.flushPrintedFocus(player); return super.applyPassiveEquipment(player, opponent, context);
  }

  itemState(player, card) {
    const states = this.paper().items;
    if (!states.has(card.instanceId)) {
      const model = this.data.paperFu.designById.get(card.catalogId);
      if (!model || !equipment(card)) return null;
      const quality = model.quality === 'Office Grade' ? 'OfficeGrade' : model.quality;
      states.set(card.instanceId, createDurabilityState({ instanceId: card.instanceId, quality, zone: player.equipment.includes(card) ? 'Equipped' : 'Inventory' }));
    }
    return states.get(card.instanceId);
  }
  markItemUse(player, card) {
    if (!this.paper().action) throw new Error('A qualifying use requires an action boundary');
    this.itemState(player, card); this.paper().action.used.set(card.instanceId, { player, card });
  }
  settleItems(action) {
    for (const { player, card } of action.used.values()) {
      const old = this.paper().items.get(card.instanceId);
      const settled = settleDurabilityUse(old, { actionId: action.id, qualifies: true, effectResolved: true }, this.paper().rollD100);
      this.paper().items.set(card.instanceId, settled.state);
      this.paper().diagnostics.push(settled.transition);
      if (!settled.transition?.broke) continue;
      super.removeFromPlayerZones(player, card); player.scrap.push(card);
      player.statuses = player.statuses.filter((status) => status.sourceId !== card.instanceId || status.duration !== 'whileEquipped');
      this.emit({ type: 'paper-fu-equipment-broke', player: player.id, card: card.catalogId, instanceId: card.instanceId });
    }
  }

  equipmentHasManualActivation(card) { return (this.data.paperFu.programs.get(card.catalogId) ?? []).some((op) => op.trigger === 'activate'); }
  activateEquipment(player, card) {
    if (!card || !player.equipment.includes(card) || this.equipmentIsExhausted(player, card) || !this.equipmentHasManualActivation(card)) return false;
    return this.withAction(() => { this.applyCardEffects(player, card, 'activate'); this.setEquipmentReady(player, card, false); this.markItemUse(player, card); this.checkWinner(); return true; });
  }
  setEquipmentReady(player, card, ready) {
    if (this.paper().items.get(card?.instanceId)?.broken) return false;
    const result = super.setEquipmentReady(player, card, ready);
    if (result) {
      let state = this.itemState(player, card);
      if (state) { state = moveDurabilityItem(state, 'Equipped'); this.paper().items.set(card.instanceId, setDurabilityReady(state, ready)); }
    }
    return result;
  }
  moveCard(player, card, destination) {
    if (['scrap', 'supply'].includes(destination) || player?.scrap?.includes(card) || player?.supply?.includes(card) || this.paper().items.get(card?.instanceId)?.broken) return false;
    const result = super.moveCard(player, card, destination);
    if (result && this.paper().items.has(card.instanceId)) this.paper().items.set(card.instanceId, moveDurabilityItem(this.paper().items.get(card.instanceId), destination));
    return result;
  }
  playerZones(player) { return super.playerZones(player); } // Scrap/Supply intentionally excluded from ordinary movement/retrieval.

  resolveChoice(value) {
    const pending = this.pendingChoice; const selected = typeof value === 'object' ? value?.optionId ?? value?.id : value;
    if (!pending || !pending.options.some((option) => option.id === selected)) return false;
    if (pending.kind === 'paper-fu-stapled') {
      const player = this.players[pending.playerId]; const card = player.hand.find((entry) => entry.instanceId === pending.cardId);
      if (!card) return false;
      const token = this.statusMap(player).get('Stapled');
      if (selected === 'keep-zone') {
        if (!token || !parseZones(card.zone).includes(token.zone)) return false;
        this.pendingChoice = null; return this.beginAttack(player.id, card, { zone: token.zone, stapledPaid: true });
      }
      const costCard = player.hand.find((entry) => entry.instanceId === selected && entry !== card);
      if (!costCard) return false;
      this.discardCard(player, costCard); this.removePaperFuStatus(player, 'Stapled'); this.pendingChoice = null;
      return this.beginAttack(player.id, card, { zone: pending.zone, stapledPaid: true });
    }
    // Structured windows, rather than card identity, authorize this response.
    if (pending.kind === 'reaction' && selected !== 'pass') {
      const player = this.players[pending.playerId]; const card = player.hand.find((entry) => entry.instanceId === selected);
      if (card && this.data.paperFu.programs.has(card.catalogId) && this.consumablePlayableIn(card, 'incoming-attack')) {
        this.withAction(() => { super.removeFromPlayerZones(player, card); this.track(card, 'played', player); this.applyCardEffects(player, card, 'onPlay'); player.supply.push(card); });
        this.pendingChoice = this.defenseChoiceFor({ ...pending, paperFuReactionDone: true });
        if (this.pendingChoice) this.filterDefenseOptions(this.pendingChoice);
        this.checkWinner(); return true;
      }
    }
    return super.resolveChoice(value);
  }

  consumablePlayableIn(card, window) {
    const model = this.data.paperFu.designById.get(card?.catalogId);
    if (this.data.paperFu.programs.has(card?.catalogId) && model?.type === 'Consumable') return model.playWindows.includes(window);
    return super.consumablePlayableIn(card, window);
  }

  reactionOptions(player, window) {
    const options = super.reactionOptions(player, window);
    if (window.reactionsSuppressed || window.paperFuReactionDone) return options.filter(option =>
      !this.data.paperFu.programs.has(player.hand.find(card => card.instanceId === option.id)?.catalogId));
    for (const card of player.hand) if (this.canPlayCard(player, card) && this.data.paperFu.programs.has(card.catalogId) &&
      this.consumablePlayableIn(card, 'incoming-attack') && !options.some(option => option.id === card.instanceId)) options.push({id:card.instanceId,label:card.name});
    return options;
  }

  getLegalActions(playerId = this.activePlayer) {
    if (this.pendingChoice && this.pendingChoice.playerId !== playerId) return [];
    return super.getLegalActions(playerId).filter((action) => !action.cardId || this.data.paperFu.playable.has(this.cardByInstance(playerId, action.cardId)?.catalogId ?? this.market.find((card) => card.instanceId === action.cardId)?.catalogId));
  }
  applyAction(action) {
    if (this.pendingChoice && action?.playerId !== this.pendingChoice.playerId) return false;
    if (!this.pendingChoice && action?.type === 'pass' && this.phase === 'Honor') return this.advanceAutomaticEvents();
    if (!this.pendingChoice && !this.getLegalActions(action?.playerId ?? this.activePlayer).some((legal) => legal.type === action?.type && legal.cardId === action?.cardId)) return false;
    this.enterInitiate();
    const result = super.applyAction(action);
    this.enterInitiate(); return result;
  }

  getDurabilityDebug(instanceId) { const state = this.paper().items.get(instanceId); return state ? JSON.parse(serializeDurabilityState(state)) : null; }
  getRuntimeSupport() { return clone({ version: PAPER_FU_VERSION, records: this.data.paperFu.support, limitations: this.data.paperFu.limitations }); }
  getState() {
    const state = super.getState(); state.paperFuVersion = PAPER_FU_VERSION;
    for (const player of state.players) {
      const source = this.players[player.id];
      player.speed = this.trainingSpeed(source);
      player.statuses.push(...[...this.statusMap(source)].map(([name, token]) => ({ id: `paper-fu:${name}`, action: name, amount: token.stacks, ...(token.zone ? { zone: token.zone } : {}) })));
      player.cardZones.scrap = (source.scrap ?? []).map((card) => card.instanceId);
      player.cardZones.supply = (source.supply ?? []).map((card) => card.instanceId);
    }
    return state;
  }
  checkInvariants() {
    const failures = super.checkInvariants(); const seen = new Set();
    for (const cards of [this.market, this.marketDeck, this.marketDiscard, this.comboDeck, this.comboDiscard, this.locationDeck, this.locationDiscard, ...(this.currentLocation ? [[this.currentLocation]] : []),
      ...this.players.flatMap((player) => [player.deck, player.hand, player.discard, player.destroyed, player.played])]) for (const card of cards ?? []) seen.add(card.instanceId);
    for (const player of this.players) {
      for (const [name, token] of this.statusMap(player)) if (token.stacks < 1 || token.stacks > PAPER_FU_STATUSES[name]) failures.push(`Invalid ${name} stack count`);
      for (const zone of ['scrap', 'supply']) for (const card of player[zone] ?? []) {
        if (seen.has(card.instanceId)) failures.push(`Duplicate ${zone} instance ${card.instanceId}`); seen.add(card.instanceId);
        if (zone === 'scrap' && !this.paper().items.get(card.instanceId)?.broken) failures.push('Unbroken item in Scrap');
      }
    }
    return failures;
  }
}

export const createPaperFuGame = (base, options = {}) => new PaperFuGame(createPaperFuData(base, options), options);
