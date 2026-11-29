"""Verify and package the actual PNG deliverables; no image alteration."""
from pathlib import Path
import hashlib
import json
import zipfile
from PIL import Image

here = Path(__file__).resolve().parent
manifest = json.loads((here / 'manifest.json').read_text(encoding='utf-8'))
render = json.loads((here / 'output/render-checks.json').read_text(encoding='utf-8'))
assert render['pass'] and len(manifest['cards']) == 53
files = []
for row in manifest['cards']:
    files.extend([row['oldPng'], row['newPng'], row['comparisonPng']])
assert len(files) == len(set(files)) == 159
assert len(files) == 159
checks = []
for file in files:
    path = here / file
    with Image.open(path) as image:
        assert image.format == 'PNG'
        width, height = image.size
        image.verify()
    checks.append({'file': file, 'width': width, 'height': height, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
assert sum(file.startswith('output/originals/') for file in files) == 50
assert sum(file.startswith('output/worklist-drafts/') for file in files) == 3
assert sum(file.startswith('output/rebuilt/') for file in files) == 53
assert sum(file.startswith('output/comparisons/') for file in files) == 53
status = json.loads((here / 'status-reference.json').read_text(encoding='utf-8'))
status_text = '# Defense-category status reference\n\nTabletop proposals for the rebuilt cards; production runtime is unchanged.\n\n' + status['generalTiming'] + '\n\n' + status['damageOrder'] + '\n\n'
for item in status['definitions']:
    status_text += f"## {item['name']}\n\nMaximum {item['maxStacks']}. {item['duration']}.\n\n{item['rules']}\n\nResponse: {item['answer']}\n\n"
(here / 'STATUS-REFERENCE.md').write_text(status_text.rstrip() + '\n', encoding='utf-8')
target = here / 'downloads/paper-fu-defenses-png-review-01.zip'
portable = json.loads(json.dumps(manifest))
portable['pngPathsRelativeTo'] = 'this manifest in the ZIP'
for row in portable['cards']:
    for field in ['oldPng', 'newPng', 'comparisonPng']:
        row[field] = row[field].removeprefix('output/')
with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=4) as bundle:
    for file in files:
        bundle.write(here / file, file.removeprefix('output/'))
    for file in ['README.md', 'CARD-DESIGNS.md', 'STATUS-REFERENCE.md', 'status-reference.json', 'source-status-reference.json', 'manifest.json', 'art/generation-manifest.json', 'PLAYTEST-GUIDE.md']:
        if file == 'manifest.json':
            bundle.writestr(file, json.dumps(portable, indent=2) + '\n')
        else:
            bundle.write(here / file, file)
with zipfile.ZipFile(target) as bundle:
    assert bundle.testzip() is None
    assert len(bundle.namelist()) == len(set(bundle.namelist())) == 167
    assert all(row[field] in bundle.namelist() for row in portable['cards'] for field in ['oldPng', 'newPng', 'comparisonPng'])
report = {'pass': True, 'archive': str(target.relative_to(here)), 'bytes': target.stat().st_size, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'pngs': len(files), 'newCards': 53, 'originalCards': 50, 'workbookReferences': 3, 'comparisons': 53, 'archiveEntries': 167, 'images': checks}
(here / 'output/package-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: value for key, value in report.items() if key != 'images'}, indent=2))
