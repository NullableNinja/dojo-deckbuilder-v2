"""Lossless format conversion of the actual legacy card faces requested as PNGs."""
from pathlib import Path
import json
from PIL import Image

here = Path(__file__).resolve().parent
root = here.parent.parent
manifest = json.loads((here / 'manifest.json').read_text(encoding='utf-8'))
results = []
for row in manifest['cards']:
    if row['origin'] != 'existing':
        continue
    source = root / row['originalImage']
    target = here / row['oldPng']
    with Image.open(source) as image:
        original = image.convert('RGBA')
        original.save(target, format='PNG', compress_level=9)
        with Image.open(target) as check:
            assert check.size == original.size
            assert check.convert('RGBA').tobytes() == original.tobytes(), row['id']
        results.append({'id': row['id'], 'source': row['originalImage'], 'output': row['oldPng'], 'width': original.width, 'height': original.height, 'pixelsPreserved': True})
assert len(results) == 71
(here / 'output/original-conversion-checks.json').write_text(json.dumps({'pass': True, 'count': 71, 'method': 'WebP decode to PNG; original dimensions and decoded pixels preserved', 'cards': results}, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'pass': True, 'originalPngs': len(results), 'pixelsPreserved': True}))
