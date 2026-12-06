"""Package the accepted starter fronts, separate art and compatible data."""
from pathlib import Path
import hashlib, json, zipfile

root = Path(__file__).resolve().parents[2]
out = root / 'redesign/starters-v2'
read = lambda p: json.loads((root / p).read_text(encoding='utf-8'))
def write(name, value):
    (out / name).write_text(json.dumps(value, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
manifest = read('redesign/starters/manifest.json')
cards = manifest['cards']
assert len(cards) == 11 and all(c['artReady'] and c['pngReady'] for c in cards)
compatible = read('redesign/exports/categories/starter.cards.json')
abilities = read('redesign/shared-effects/cards.json')
abilities = [c for c in abilities if c.get('starterCopies')]
models = {c['sourceCatalogId']: c for c in read('redesign/combat-v3/published-models.json')['models']}
selection = {c['catalogId']: c for c in read('redesign/starters-v2/art-selection.json')['cards']}
assert len(abilities) == 11
deck = {'edition': 'second-printing', 'starterOnly': True, 'size': 15, 'cards': [{'catalogId': c['catalogId'], 'copies': c['starterCopies']} for c in abilities]}
assert sum(c['copies'] for c in deck['cards']) == 15
write('cards.json', compatible)
write('abilities.json', abilities)
write('effects.json', {'programs': {c['id']: models[c['id']]['effectProgram'] for c in cards}})
write('deck.json', deck)
files = []
payload = []
for c in cards:
    cid = c['id']
    for role, source, destination in [
        ('cardFront', 'redesign/starters/'+c['newPng'], 'cards/'+cid+'.png'),
        ('comparison', 'redesign/starters/'+c['comparisonPng'], 'comparisons/'+cid+'.png'),
        ('illustration', 'redesign/artwork/'+cid+'.png', 'artwork/'+cid+'.png'),
        ('provenance', selection[cid]['provenance'], 'provenance/'+cid+'.json')]:
        p = root / source
        raw = p.read_bytes()
        files.append({'catalogId': cid, 'role': role, 'repositoryPath': source, 'archivePath': destination, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
        payload.append((p, destination))
write('files-manifest.json', {'cards': 11, 'deckCopies': 15, 'separateIllustrationCanvas': [1536, 1152], 'frontCanvas': [1146, 1572], 'files': files, 'sharedCardBack': 'Existing project back is outside this starter set; no new back is claimed.'})
for name in ['cards.json','abilities.json','effects.json','deck.json','files-manifest.json','art-selection.json','art-jobs.json','trial-checks.json','completion-checks.json','README.md']:
    payload.append((out / name, name))
for source, name in [('redesign/shared-effects/build-project-check.json','qa/project-build.json'),('redesign/shared-effects/test-project-check.json','qa/project-tests.json'),('redesign/review-v3/browser-checks.json','qa/review-page.json')]:
    payload.append((root / source, name))
archive = out / 'Dojo-Second-Printing-Starters.zip'
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for p, name in payload:
        z.write(p, name)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    for f in files:
        assert hashlib.sha256(z.read(f['archivePath'])).hexdigest() == f['sha256']
print(json.dumps({'pass': True, 'cards': 11, 'deckCopies': 15, 'archive': str(archive), 'bytes': archive.stat().st_size}))
