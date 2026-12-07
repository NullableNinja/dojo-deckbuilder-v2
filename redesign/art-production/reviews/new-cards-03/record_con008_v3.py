"""Record Reviewer03's observed v3 recheck; source and sidecar remain untouched."""
import copy, datetime, hashlib, json, pathlib, sys
sys.path.insert(0,r'C:\Users\Thoma\.codex\tmp\paperfu-repairs-03-pythonlibs')
from PIL import Image, ImageChops
OUT=pathlib.Path(__file__).resolve().parent; ROOT=OUT.parents[3]
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,d):p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8')
file='redesign/full-library/art/ddb-con-ppr-008__art-v3.png'; raw='1eac7c117cc87332c31c62a75df1db97a1ca5062293a65bff4c46f83bc8107f6'
assert hashlib.sha256((ROOT/file).read_bytes()).hexdigest()==raw
report=read(OUT/'results.json');old=next(x for x in report['results'] if x['catalogId']=='DDB-CON-PPR-008');row=copy.deepcopy(old)
base='redesign/art-production/reviews/new-cards-03/proofs/ddb-con-ppr-008__art-v3--1eac7c117cc8-'
proofs={t:base+t+'.png' for t in ['light','dark','pair']}; im=Image.open(ROOT/file).convert('RGBA');verified={}
for t,bg in [('light','#f4f0e6'),('dark','#16232d')]:
 c=Image.new('RGBA',im.size,bg);c.alpha_composite(im);verified[t]=ImageChops.difference(c.convert('RGB'),Image.open(ROOT/proofs[t]).convert('RGB')).getbbox() is None
assert all(verified.values())
row.update(file=file,filename=pathlib.Path(file).name,version=3,rawSha256=raw,result='pass',current=True,inspectedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),proofs=proofs,nativeDetails=[],repairRequest=None)
row['criteria']={k:{'result':'pass','finding':v} for k,v in {
 'anatomy':'Angular remover jaws, staple legs, single card and continuous translucent laminate curl remain coherent; no actors or anatomy to distort.',
 'cast':'Paper/Material tool and restrained laminate rendering retained from held original; no unrelated props or cast introduced.',
 'alpha':'Viewed full actual light/dark composites and native dark PNG proof. Exterior backdrop is visually clear; bright laminate boundary remains tight and translucent fill stays inside its physical contour. Prior diffuse outside glow is cleared; local dark contact shadow remains localized.',
 'framing':'Whole tool, staple, curled laminate and card retain clear meaningful visible margins. Subvisual alpha bounds are not physical clipping.',
 'theme':'Navy, ivory and brass remain readable on both backgrounds with no visible checker residue or atmosphere.'}.items()}
row['technicalEvidence']={'format':'PNG','mode':'RGBA','size':list(im.size),'alphaExtrema':list(im.getchannel('A').getextrema()),'alphaBBox':list(im.getchannel('A').getbbox())}
row['proofVerification']=verified;row['method']='Native actual RGBA alpha-composited on #f4f0e6 and #16232d with Pillow, individually viewed; paired proof downsampled only for display. Exact native proof pixels checked independently. Verdict is for PNG hash; sidecar acceptance metadata changes are not edits.'
if old['rawSha256']!=raw:
 prior=copy.deepcopy(old);prior['current']=False;prior['supersededBy']=file;report.setdefault('supersededResults',[]).append(prior)
report['results']=[row if x['catalogId']==row['catalogId'] else x for x in report['results']]
report['counts']={**report.get('counts',{}),'pass':sum(x['result']=='pass' for x in report['results']),'hold':sum(x['result']=='hold' for x in report['results'])};report['updatedAt']=row['inspectedAt'];save(OUT/'results.json',report)
for name in ['consumables-10-results.json','holds.json']:
 p=OUT/name;d=read(p)
 if isinstance(d,dict):
  for k in ['results','holds']:
   if isinstance(d.get(k),list):d[k]=[row if x.get('catalogId')==row['catalogId'] else x for x in d[k]] if k=='results' else [x for x in d[k] if x.get('catalogId')!=row['catalogId']]
  if name.startswith('consumables'):
   d['counts']={**d.get('counts',{}),'pass':10,'hold':0};d['updatedAt']=row['inspectedAt']
  save(p,d)
save(OUT/'con-ppr008-v3-recheck.json',{'reviewer':'independent reviewer03','scope':'Final assigned card prerequisite before Forge-only QA','result':row,'rawUnchanged':True,'noSelectionOrAcceptanceMetadataWritten':True})
print(json.dumps({'catalogId':row['catalogId'],'result':row['result'],'rawSha256':raw,'proofsExact':verified}))
