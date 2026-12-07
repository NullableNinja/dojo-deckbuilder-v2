"""Noncreative light/dark RGBA comparison proofs for two supplied Location repairs."""
from pathlib import Path
import importlib.util,json,hashlib
from PIL import Image,ImageDraw
from datetime import datetime,timezone
OUT=Path(__file__).resolve().parent;ROOT=OUT.parents[3]
spec=importlib.util.spec_from_file_location('proof',OUT/'proof.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
p.PROOFS=OUT/'proofs-priority-loc049-051-v3'
rows=[]
for n in [49,51]:
 rel=f'redesign/full-library/art/ddb-loc-core-{n:03}__art-v3.png';src=ROOT/rel;assert src.exists()
 meta=json.loads(src.with_suffix('.json').read_text(encoding='utf-8-sig'));old=meta['references'][0]
 x=p.make_proof(rel,f'LOC{n:03}-v3');original=p.make_proof(old,f'LOC{n:03}-old-v2')
 grid=Image.new('RGB',(1800,1450),'#ddd9d0');d=ImageDraw.Draw(grid)
 for k,(label,r) in enumerate([('OLD LIGHT',original['proofs']['light']),('OLD DARK',original['proofs']['dark']),('NEW LIGHT',x['proofs']['light']),('NEW DARK',x['proofs']['dark'])]):
  xx=(k%2)*900;yy=(k//2)*725;d.text((xx+12,yy+8),label,font=p.FONT,fill='#172631');tile=Image.open(ROOT/r).convert('RGB');tile.thumbnail((900,675),Image.Resampling.LANCZOS);grid.paste(tile,(xx+(900-tile.width)//2,yy+45+(675-tile.height)//2))
 dest=p.PROOFS/f'LOC{n:03}-v2-v3-comparison.png';grid.save(dest)
 x.update({'catalogId':f'DDB-LOC-CORE-{n:03}','version':3,'oldTarget':original,'repairRequest':meta['prompt'],'comparisonProof':dest.relative_to(ROOT).as_posix(),'status':'awaiting-visual-review'})
 assert hashlib.sha256(src.read_bytes()).hexdigest()==x['rawSha256'];rows.append(x)
p.save_json(OUT/'qa-priority-loc049-051-v3-snapshot.json',{'createdAt':datetime.now(timezone.utc).isoformat(),'method':'Pillow alpha_composite of unchanged raw RGBA on #f4f0e6 and #16232d at native resolution, saved RGB; pair/grid use LANCZOS viewing resize only. No raw/alpha changes.','cards':rows})
print(json.dumps({'ready':len(rows),'files':[x['file'] for x in rows]}))
