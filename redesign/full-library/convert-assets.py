"""Requested PNG format conversions only: preserve every decoded source pixel."""
from pathlib import Path
import json
from PIL import Image

here = Path(__file__).resolve().parent
root = here.parent.parent
jobs = json.loads((here / 'asset-jobs.json').read_text(encoding='utf-8'))
assert jobs['canonical']['count'] == 597 and len(jobs['originals']) == 597
checks = []
for kind in ['originals', 'portraits']:
    for job in jobs[kind]:
        source, target = root / job['source'], root / job['target']
        target.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(source) as image:
            rgba = image.convert('RGBA')
            if not target.exists():
                rgba.save(target, format='PNG', compress_level=6)
            with Image.open(target) as result:
                assert result.size == rgba.size and result.convert('RGBA').tobytes() == rgba.tobytes(), job['id']
            checks.append({**job, 'kind': kind, 'width': rgba.width, 'height': rgba.height, 'pixelsPreserved': True})
    print(json.dumps({'completed': kind, 'count': len(jobs[kind])}), flush=True)
report = {'pass': True, 'canonicalOriginals': 597, 'retainedPortraits': len(jobs['portraits']), 'checks': checks}
(here / 'asset-conversion-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
