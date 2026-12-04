"""Package the current review images and matching data; historical ZIPs stay separate."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED

ROOT=Path(__file__).resolve().parents[2]
REDESIGN=ROOT/'redesign'
review=json.loads((REDESIGN/'exports/review-data.json').read_text(encoding='utf-8'))
priority=json.loads((REDESIGN/'combat-v3/latest-priority.json').read_text(encoding='utf-8'))
snapshot_date=priority['checkpoint']['date']
files={}
for row in review['cards']:
    for field in ['png','comparison']:
        value=row.get(field)
        if value:
            p=ROOT/value.lstrip('/')
            if not p.is_file():
                raise ValueError(f'Missing current artifact {p}')
            files[p.relative_to(REDESIGN).as_posix()]=p
for p in (REDESIGN/'artwork').glob('*.png'):
    files[p.relative_to(REDESIGN).as_posix()]=p
for p in (REDESIGN/'exports').glob('*.json'):
    files[p.relative_to(REDESIGN).as_posix()]=p
for p in (REDESIGN/'exports/categories').glob('*.json'):
    files[p.relative_to(REDESIGN).as_posix()]=p
for p in (REDESIGN/'handoff').glob('CONTINUE-PAPER-FU-ARTWORK-*.md'):
    files[p.relative_to(REDESIGN).as_posix()]=p
for p in (REDESIGN/'combat-v3').glob('artwork-*-card-milestone-*.json'):
    files[p.relative_to(REDESIGN).as_posix()]=p
for rel in ['exports/README.md','combat-v3/art-only-checks.json']:
    files[rel]=REDESIGN/rel
for name in ['coverage.json','manifest.json','statuses.json']:
    source=ROOT/'content/editions/second-printing'/name
    if source.is_file():
        files['runtime/second-printing/'+name]=source
originals=json.loads((REDESIGN/'comparison/current-main/manifest.json').read_text(encoding='utf-8'))
assert len(originals['cards'])==597
for row in originals['cards']:
    p=ROOT/row['imageUrl'].lstrip('/')
    if not p.is_file():
        raise ValueError(f'Missing current original {p}')
    files[p.relative_to(REDESIGN).as_posix()]=p
for rel in ['combat-v3/authoring-contract.json','combat-v3/review-checks.json','combat-v3/status-coverage.json','combat-v3/publish-state.json','combat-v3/published-models.json','combat-v3/runtime-support.json','combat-v3/runtime-tests.json','combat-v3/repository-verification.json','combat-v3/art-style-lock.json','combat-v3/latest-priority.json','review-v3/browser-checks.json','artwork/manifest.json','comparison/current-main/manifest.json','comparison/current-main/cards.json','comparison/current-main/rules.json','handoff/CONTINUE-PAPER-FU-V3-2026-12-03.md']:
    files[rel]=REDESIGN/rel
out=REDESIGN/'downloads/paper-fu-v3-current-review-2026-12-03.zip'
pending=out.with_name(out.name+'.partial')
with ZipFile(pending,'w',compression=ZIP_STORED,allowZip64=True) as z:
    for name,p in sorted(files.items()):
        z.write(p,name)
    z.writestr('READ-ME.txt',f'Current Paper-Fu review snapshot, {snapshot_date}. All 646 cards have complete written designs: 605 redesigned nonfighters and 41 retained fighters, with no pending wording. Includes all 597 verified current original PNGs and the currently matching proposed card/comparison PNGs. All separate normalized illustrations are preserved; consult review-data.json art revision flags before reusing them. Runtime implementation is developed separately by Claude; runtime/second-printing/coverage.json reports the current engine capabilities. combat-v3/runtime-support.json describes an older experimental adapter. Full-library match balance is unverified. Common card-back artwork remains pending.\n')
    z.writestr('card-back-data.json',json.dumps({'commonBack':None,'status':'pending artwork','policy':'Shared hidden draw piles must use the same back regardless of card type, cost, quality or identity.'},indent=2)+'\n')
with ZipFile(pending) as z:
    bad=z.testzip()
    if bad:
        raise ValueError(f'Archive CRC failed: {bad}')
    pngs=sum(n.lower().endswith('.png') for n in z.namelist())
pending.replace(out)
report={'pass':True,'archive':out.relative_to(ROOT).as_posix(),'pngFiles':pngs,'bytes':out.stat().st_size,'files':len(files)+2,'scope':'Current matching card fronts/comparisons plus all normalized standalone illustrations; see art revision metadata.','all646FullyComplete':False}
(REDESIGN/'combat-v3/package-checks.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report))
