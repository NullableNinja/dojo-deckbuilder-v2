const REPO='/home/user/dojo-v2-check3';
const kit = await import(`${REPO}/app/run-kit.ts`);
console.log('FP market', kit.marketFor('first-printing').length, 'FP equipment', kit.equipmentFor('first-printing').length, 'SP market', kit.marketFor('second-printing').length, 'SP equipment', kit.equipmentFor('second-printing').length, 'fighters', kit.FIGHTERS.length, 'starter deck', kit.STARTER_DECK.length);
