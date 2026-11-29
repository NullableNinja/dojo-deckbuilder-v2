"""Verify and package the actual PNG deliverables; no image alteration."""
from pathlib import Path
import hashlib
import json
import zipfile
from PIL import Image

here = Path(__file__).resolve().parent
manifest = json.loads((here / 'manifest.json').read_text(encoding='utf-8'))
render = json.loads((here / 'output/render-checks.json').read_text(encoding='utf-8'))
assert render['pass'] and len(manifest['cards']) == 83
files = []
for row in manifest['cards']:
    files.extend([row['oldPng'], row['newPng'], row['comparisonPng']])
assert len(files) == len(set(files)) == 249
assert len(files) == 249
checks = []
for file in files:
    path = here / file
    with Image.open(path) as image:
        assert image.format == 'PNG'
        width, height = image.size
        image.verify()
    checks.append({'file': file, 'width': width, 'height': height, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
assert sum(file.startswith('output/originals/') for file in files) == 71
assert sum(file.startswith('output/worklist-drafts/') for file in files) == 12
assert sum(file.startswith('output/rebuilt/') for file in files) == 83
assert sum(file.startswith('output/comparisons/') for file in files) == 83
status = json.loads((here / 'status-reference.json').read_text(encoding='utf-8'))
status_text = '# Attack-category status reference\n\nTabletop proposals for the rebuilt cards; production runtime is unchanged.\n\n' + status['generalTiming'] + '\n\n' + status['damageOrder'] + '\n\n'
for item in status['definitions']:
    status_text += f"## {item['name']}\n\nMaximum {item['maxStacks']}. {item['duration']}.\n\n{item['rules']}\n\nResponse: {item['answer']}\n\n"
(here / 'STATUS-REFERENCE.md').write_text(status_text.rstrip() + '\n', encoding='utf-8')
target = here / 'downloads/paper-fu-attacks-png-review-01.zip'
with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=4) as bundle:
    for file in files:
        bundle.write(here / file, file.removeprefix('output/'))
    for file in ['README.md', 'CARD-DESIGNS.md', 'STATUS-REFERENCE.md', 'status-reference.json', 'source-status-reference.json', 'manifest.json', 'art/generation-manifest.json']:
        bundle.write(here / file, file)
with zipfile.ZipFile(target) as bundle:
    assert bundle.testzip() is None
    assert len(bundle.namelist()) == len(set(bundle.namelist())) == 256
report = {'pass': True, 'archive': str(target.relative_to(here)), 'bytes': target.stat().st_size, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'pngs': len(files), 'newCards': 83, 'originalCards': 71, 'workbookReferences': 12, 'comparisons': 83, 'archiveEntries': 256, 'images': checks}
(here / 'output/package-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: value for key, value in report.items() if key != 'images'}, indent=2))
