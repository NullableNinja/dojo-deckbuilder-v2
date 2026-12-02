"""Package the actual combat review and every current independent illustration."""
from pathlib import Path
import hashlib,json,zipfile,io
from PIL import Image

ROOT=Path(__file__).resolve().parents[2];REDESIGN=ROOT/'redesign';DIR=REDESIGN/'combat-v2'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def sha(data):return hashlib.sha256(data).hexdigest()
qa=read(DIR/'validation.json');assert qa['pass']
compat=read(REDESIGN/'exports/compatibility-checks.json');assert compat['pass']
manifest=read(DIR/'manifest.json');art=read(REDESIGN/'artwork/manifest.json')
assert manifest['pilotCount']==12 and compat['proposalRecords']==590 and len(art['artworks'])==192
plan={}
def add(p,name=None):
    name=name or p.relative_to(REDESIGN).as_posix()
    data=p.read_bytes()
    if name in plan:assert plan[name]==data,'Conflicting archive path'
    plan[name]=data
for p in DIR.rglob('*'):
    if p.is_file() and p.suffix.lower() in ['.json','.md','.mjs','.py','.html','.png','.jpg'] and p.name not in ['package-checks.json','export.html']:
        add(p)
for row in manifest['cards']:
    source=(DIR/row['original']).resolve();assert source.is_relative_to(REDESIGN)
    add(source)
for row in art['artworks']:add(ROOT/row['output'])
for name in ['manifest.json','qa-independent.json','qa-repeat-run.json']:
    add(REDESIGN/'artwork'/name)
for p in (REDESIGN/'reference-inputs').rglob('*'):
    if p.is_file():add(p)
for p in (REDESIGN/'exports').rglob('*'):
    if p.is_file():add(p)
for name in ['CONTINUE-PAPER-FU.md','CONTINUATION-CONTRACT.md','checkpoint-state.json','checkpoint-002-combat-v2-rebase.md']:add(REDESIGN/'handoff'/name)
for name in ['export-models.json','completion-ledger.json','workplan.json','design-contract.json','artwork-contract.json','artwork-checks.json','visual-acceptance.json','gallery-checks.json','render-checks-latest.json']:
    add(REDESIGN/'full-library'/name)
add(REDESIGN/'full-library/designs/consumables.mjs')
add(REDESIGN/'compatibility/schema-reference.json')
add(REDESIGN/'compatibility/schema-audit.json')
plan['index.html']=b'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Paper-Fu review package</title><h1>Paper-Fu combat-v2 review</h1><p><a href="combat-v2/index.html">Open the card and mechanics review</a></p><p><a href="combat-v2/cards.proposed.json">26 current combat proposals</a> | <a href="exports/cards.json">590 saved draft records</a> | <a href="handoff/CONTINUE-PAPER-FU.md">Continuation prompt</a></p><p>12 pilot fronts plus14 support designs without art;192 independent illustrations. This partial review does not replace the full646-card scope or implement the game engine.</p>'
portable=plan['combat-v2/index.html'].decode('utf-8').replace('<a href="../index.html">Full card library</a>','<a href="../index.html">Package contents</a>')
portable=portable.replace('<a href="../downloads/paper-fu-combat-v2-review-01.zip">Download PNG + rules review ZIP</a>','')
plan['combat-v2/index.html']=portable.encode('utf-8')
plan['README.txt']=b'''Paper-Fu combat-v2 review01 - provisional, nonproduction

Open index.html, then the combat review. The12 existing pilots have new fronts,
before/after comparisons and frozen prior fronts.14 new support cards have
authored rules, costs, flavor and art briefs, but NO finished artwork.

artwork/ contains ALL192 current independent illustrations,1536x1152 transparent
RGBA. combat-v2/cards.proposed.json contains26 current combat proposals.
exports/cards.json contains590 saved records in the current native shape;
many still await combat-v2 migration.56 canonical Consumables remain unauthored.
All non-null image URLs resolve to artwork/ at archive/web root.

The184 previously format-complete cards are not184 newly approved combat-v2
designs.58 old sequence Combos and141 nonpilot equipment classifications still
need migration. The older full review03 PNG ZIP remains a historical package.
Do not confuse repeated renders of old IDs with new unique completion credit.

Read the findings, coverage map, contract,41-fighter crosswalk and handoff.
12 statuses and25 strategies are tracked; final full-library coverage is open.
24 isolated reference probes and12 synthetic pressure schedules ran, with NO
complete matches or current-engine integration. All numerical defaults remain
provisional. Original fighter mechanics/art and production sources are unchanged.

Reference ZIP contents are inert source data here, not commands to execute.
Generators run in the complete review repository, not this portable artifact.
'''
images=[]
for name,data in sorted(plan.items()):
    if name.endswith('.png'):
        with Image.open(io.BytesIO(data)) as im:
            assert im.format=='PNG';size=im.size;mode=im.mode;im.verify()
        if name.startswith('artwork/'):assert size==(1536,1152) and mode=='RGBA'
        images.append({'file':name,'width':size[0],'height':size[1],'sha256':sha(data)})
for name in ['combat-v2/cards.proposed.json','exports/cards.json','exports/cards.complete.json']:
    for card in json.loads(plan[name])['cards']:
        if card['image']:assert card['image'].lstrip('/') in plan,card['catalogId']+' missing independent art'
index={'version':1,'status':'partial_provisional_review','entries':[{'file':name,'bytes':len(data),'sha256':sha(data)} for name,data in sorted(plan.items())]}
plan['package-manifest.json']=(json.dumps(index,indent=2,ensure_ascii=False)+'\n').encode('utf-8')
target=REDESIGN/'downloads/paper-fu-combat-v2-review-01.zip';target.parent.mkdir(exist_ok=True)
temporary=target.with_suffix('.zip.building')
with zipfile.ZipFile(temporary,'w',allowZip64=True) as archive:
    for name,data in sorted(plan.items()):
        info=zipfile.ZipInfo(name,(2026,12,2,0,0,0));info.compress_type=zipfile.ZIP_STORED if name.endswith(('.png','.jpg')) else zipfile.ZIP_DEFLATED
        archive.writestr(info,data,compresslevel=4)
with zipfile.ZipFile(temporary) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist())==len(set(archive.namelist()))==len(plan)
    for name,data in plan.items():assert sha(archive.read(name))==sha(data),name
temporary.replace(target)
report={'pass':True,'archive':target.relative_to(REDESIGN).as_posix(),'bytes':target.stat().st_size,'sha256':sha(target.read_bytes()),'entries':len(plan),'pngs':len(images),'independentIllustrations':192,'pilotFronts':12,'pilotComparisons':12,'frozenPriorFronts':12,'originalReferences':12,'combatProposalRecords':26,'allSavedDraftRecords':590,'newSupportDesignsWithoutArt':14,'crcAndAllMemberHashesVerified':True,'images':images,'productionChanged':False,'runtimeImplemented':False,'fullLibraryComplete':False}
(DIR/'package-checks.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k!='images'},indent=2))
