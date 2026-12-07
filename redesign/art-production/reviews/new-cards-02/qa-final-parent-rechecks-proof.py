"""Read supplied exact versions; save noncreative RGBA-composite review proofs only."""
from pathlib import Path
from PIL import Image, ImageDraw
import importlib.util, json, hashlib
from datetime import datetime, timezone

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
spec=importlib.util.spec_from_file_location('proof',OUT/'proof.py')
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
p.PROOFS=OUT/'proofs-final-parent-rechecks'
TARGETS=[f'ddb-cmb-core-{n:03}__art-v3' for n in [43,45,49,51,53,54]]+[
 'ddb-atk-core-061__art-v2','ddb-con-ppr-001__art-v2','ddb-con-ppr-003__art-v2',
 'ddb-cmb-core-001__art-v2','ddb-deq-core-016__art-v3','ddb-wpn-core-002__art-v3','ddb-wpn-core-021__art-v3']
refs=[p.make_proof(rel,key) for rel,key in [
 ('redesign/attacks/art/002-art-v1.png','old002'),
 ('redesign/full-library/art/ddb-atk-core-007__art-v3.png','old007'),
 ('redesign/prototype/art/cast/alice-master-v1.png','alice-master')]]

def grid(items,key):
 im=Image.new('RGB',(1800,1450),'#ddd9d0');d=ImageDraw.Draw(im)
 for k,(label,rel) in enumerate(items):
  x=(k%2)*900;y=(k//2)*725
  d.text((x+12,y+8),label,font=p.FONT,fill='#172631')
  tile=Image.open(ROOT/rel).convert('RGB');tile.thumbnail((900,675),Image.Resampling.LANCZOS)
  im.paste(tile,(x+(900-tile.width)//2,y+45+(675-tile.height)//2))
 path=p.PROOFS/(key+'.png');im.save(path);return path.relative_to(ROOT).as_posix()

rows=[]
for name in TARGETS:
 rel='redesign/full-library/art/'+name+'.png';src=ROOT/rel
 cid=name.split('__')[0].upper()
 if not src.exists(): rows.append({'catalogId':cid,'file':rel,'status':'awaiting-file'});continue
 meta=json.loads(src.with_suffix('.json').read_text(encoding='utf-8-sig'))
 old=meta['references'][0];assert (ROOT/old).is_file()
 current=p.make_proof(rel,name);original=p.make_proof(old,name+'-old-target')
 current.update({'catalogId':cid,'oldTarget':original,'repairRequest':meta.get('prompt'),'status':'awaiting-visual-review'})
 current['comparisonProof']=grid([('OLD LIGHT',original['proofs']['light']),('OLD DARK',original['proofs']['dark']),('NEW LIGHT',current['proofs']['light']),('NEW DARK',current['proofs']['dark'])],name+'-old-new')
 if name.startswith('ddb-cmb-core-') and name not in ['ddb-cmb-core-001__art-v2']:
  current['oldBobComparisonProofs']={}
  for theme in ['light','dark']:
   current['oldBobComparisonProofs'][theme]=grid([('PRIMARY OLD002',refs[0]['proofs'][theme]),('PRIMARY OLD007',refs[1]['proofs'][theme]),('OLD TARGET',original['proofs'][theme]),('CORRECTED TARGET',current['proofs'][theme])],name+'-old-Bob-'+theme)
 assert hashlib.sha256(src.read_bytes()).hexdigest()==current['rawSha256']
 rows.append(current)
p.save_json(OUT/'qa-final-parent-rechecks-snapshot.json',{'createdAt':datetime.now(timezone.utc).isoformat(),'method':'Pillow alpha_composite of original RGBA on #f4f0e6 and #16232d at native resolution, saved RGB; paired/grid proofs use LANCZOS viewing resize only. No raw/alpha edits or decisions from sidecars.','references':refs,'cards':rows})
print(json.dumps({'ready':sum('rawSha256' in x for x in rows),'awaiting':[x['file'] for x in rows if 'rawSha256' not in x]}))
