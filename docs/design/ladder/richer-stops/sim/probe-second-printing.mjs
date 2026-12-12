const REPO='/home/user/dojo-v2-check3';
const { EngineSession } = await import(`${REPO}/app/engine-session.ts`);
const { difficultyPolicy } = await import(`${REPO}/engine/difficulty.mjs`);
const { withEdition } = await import(`${REPO}/app/editions.ts`);
const { FIGHTERS, equipmentFor } = await import(`${REPO}/app/run-kit.ts`);
const eq = equipmentFor('second-printing')[0].catalogId;
for (const hr of [[], ['market-scramble'], ['fast-belts'], ['care-package']]) {
  const table = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: hr }, 'second-printing');
  try {
    const s = new EngineSession({ mode: 'quick-duel', seed: 5, fighters: [FIGHTERS[0], FIGHTERS[3]], humanSeats: [], rulesVersion: 'field-test', table, difficulty: 'student', position: { seats: [{ hp: 20, maxHp: 25, focus: 1, xp: 2, equipment: [eq] }, { hp: 16, maxHp: 16, focus: 1, xp: 2 }] }, event: { kind: 'field-test', id: 'x' } }, difficultyPolicy('master'));
    for (let g=0; g<3000 && s.game.winner===null; g++) s.stepBots(200);
    console.log('SP', hr.join(',')||'none', 'winner', s.game.winner, 'round', s.game.round, 'houseRules now', JSON.stringify(s.setup?.table?.houseRules ?? s.table?.houseRules ?? '?'));
  } catch (e) { console.log('SP', hr, 'ERR', e.message.slice(0,140)); }
}
