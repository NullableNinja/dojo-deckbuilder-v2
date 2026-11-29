"""Package every card PNG in the two completed categories, preserving file pixels."""
from pathlib import Path
import hashlib
import json
import zipfile
from PIL import Image

here = Path(__file__).resolve().parent
manifest = json.loads((here / 'combined-manifest.json').read_text(encoding='utf-8'))
assert manifest['totalCards'] == 136 and manifest['pngs'] == 408
qa = json.loads((here / 'output/library-checks.json').read_text(encoding='utf-8'))
assert qa['pass']
png_files = [r[field] for r in manifest['cards'] for field in ['oldPng', 'newPng', 'comparisonPng']]
assert len(png_files) == len(set(png_files)) == 408
checks = []
for file in png_files:
    p = here / file
    with Image.open(p) as image:
        assert image.format == 'PNG'
        size = image.size
        image.verify()
    checks.append({'file': file, 'width': size[0], 'height': size[1], 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()})
for folder in ['attacks', 'defenses']:
    package = json.loads((here / folder / 'output/package-checks.json').read_text(encoding='utf-8'))
    assert package['pass']
docs = ['README.md', 'CARD-DESIGNS.md', 'STATUS-REFERENCE.md', 'status-reference.json', 'source-status-reference.json', 'manifest.json', 'art/generation-manifest.json']
download = here / 'downloads'
download.mkdir(exist_ok=True)
target = download / 'paper-fu-attacks-and-defenses-png-review-02.zip'
intro = '''Paper-Fu completed categories - review 02

136 rebuilt cards: 83 Attacks and 53 Defenses.
408 card PNGs: 136 new fronts, 121 unmodified originals converted to PNG,
15 labeled workbook-draft references without legacy art, and 136 comparisons.

Each category contains originals/, rebuilt/, worklist-drafts/ and comparisons/.
Source IDs anchor old and new versions. New fronts are 1146 x 1572 px;
comparisons are 1668 x 1288 px. Originals preserve native dimensions/pixels.

The category documentation includes exact effects, costs, timing, flavor,
counterplay, examples, statuses, and built-in image-generation prompts.
Legacy baked wording can predate v2.3; each manifest carries the canonical
v2.3 source text separately. Worklist candidates are not canonical cards.

Two Defense candidates, File in Triplicate and Carbon Copy, use unmodified
approved illustrations provisionally after a daily image-generation limit.
Their footers say REUSED ART and the manifest flags fresh illustrations pending.

This is an isolated tabletop/visual review package. Gameplay balance and
application integration remain unverified. No production deployment occurred.
The 41 existing fighters remain unchanged. Contact sheets and raw illustration
assets are supplementary project files, not counted as card PNGs here.
'''
with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=4) as bundle:
    for file in png_files:
        folder, rest = file.split('/', 1)
        bundle.write(here / file, folder + '/' + rest.removeprefix('output/'))
    for folder in ['attacks', 'defenses']:
        for doc in docs:
            if doc == 'manifest.json':
                portable_category = json.loads((here / folder / doc).read_text(encoding='utf-8'))
                portable_category['pngPathsRelativeTo'] = 'this manifest in the ZIP'
                for row in portable_category['cards']:
                    for field in ['oldPng', 'newPng', 'comparisonPng']:
                        row[field] = row[field].removeprefix('output/')
                bundle.writestr(folder + '/' + doc, json.dumps(portable_category, indent=2) + '\n')
            else:
                bundle.write(here / folder / doc, folder + '/' + doc)
    portable = json.loads(json.dumps(manifest))
    portable['pngPathsRelativeTo'] = 'archive root'
    for row in portable['cards']:
        for field in ['oldPng', 'newPng', 'comparisonPng']:
            row[field] = row[field].replace('/output/', '/')
    bundle.writestr('combined-manifest.json', json.dumps(portable, indent=2) + '\n')
    bundle.write(here / 'defenses/PLAYTEST-GUIDE.md', 'defenses/PLAYTEST-GUIDE.md')
    bundle.writestr('README.txt', intro)
with zipfile.ZipFile(target) as bundle:
    assert bundle.testzip() is None
    names = bundle.namelist()
    assert len(names) == len(set(names)) == 425
    assert sum(name.endswith('.png') for name in names) == 408
    assert all(row[field] in names for row in portable['cards'] for field in ['oldPng', 'newPng', 'comparisonPng'])
report = {'pass': True, 'archive': str(target.relative_to(here)), 'bytes': target.stat().st_size, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'cards': 136, 'attacks': 83, 'defenses': 53, 'pngs': 408, 'rebuilt': 136, 'originals': 121, 'workbookReferences': 15, 'comparisons': 136, 'archiveEntries': 425, 'images': checks}
(here / 'output/package-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps({k: v for k, v in report.items() if k != 'images'}, indent=2))
