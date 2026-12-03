"""Package the current review images and matching data; historical ZIPs stay separate."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED

ROOT=Path(__file__).resolve().parents[2]
REDESIGN=ROOT/'redesign'
review=json.loads((REDESIGN/'exports/review-data.json').read_text(encoding='utf-8'))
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
for rel in ['combat-v3/authoring-contract.json','combat-v3/review-checks.json','combat-v3/status-coverage.json','combat-v3/publish-state.json','handoff/CONTINUE-PAPER-FU-V3-2026-12-03.md']:
    files[rel]=REDESIGN/rel
out=REDESIGN/'downloads/paper-fu-v3-current-review-2026-12-03.zip'
with ZipFile(out,'w',compression=ZIP_STORED,allowZip64=True) as z:
    for name,p in sorted(files.items()):
        z.write(p,name)
    z.writestr('READ-ME.txt','Current Paper-Fu review snapshot. Native JSON includes 646 slots, including explicitly pending replacements and earlier drafts. Only matching current card/comparison PNGs are included. All separate normalized illustrations are preserved; consult review-data.json art revision flags before using an illustration. Rules and programs are proposals, not verified game implementation or match balance. Common card-back artwork remains pending; no type-revealing back is assigned.\n')
    z.writestr('card-back-data.json',json.dumps({'commonBack':None,'status':'pending artwork','policy':'Shared hidden draw piles must use the same back regardless of card type, cost, quality or identity.'},indent=2)+'\n')
with ZipFile(out) as z:
    bad=z.testzip()
    if bad:
        raise ValueError(f'Archive CRC failed: {bad}')
    pngs=sum(n.lower().endswith('.png') for n in z.namelist())
report={'pass':True,'archive':out.relative_to(ROOT).as_posix(),'pngFiles':pngs,'bytes':out.stat().st_size,'files':len(files)+2,'scope':'Current matching card fronts/comparisons plus all normalized standalone illustrations; see art revision metadata.','all646FullyComplete':False}
(REDESIGN/'combat-v3/package-checks.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report))
