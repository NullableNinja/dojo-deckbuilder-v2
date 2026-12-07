"""Prepare exact manifest repairs and the remaining parent queue, read-only raws."""
import hashlib
import importlib.util
import json
import re
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
SPEC=importlib.util.spec_from_file_location('expanded_qa_rgba',OUT/'proof.py')
M=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(M)
METHOD='Pillow alpha_composite of unmodified native raw RGBA on opaque #f4f0e6/#16232d; saved RGB proofs, pair/old-new grids are LANCZOS viewing resizes only. No raw pixels or alpha edited.'
FONT=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',18)

def proof(rel,key):
 digest=hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
 r=M.make_proof(rel,key)
 assert digest==r['rawSha256']==hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
 return r

def main():
 M.PROOFS=OUT/'proofs-qa-production-repairs-03'
 path=OUT/'qa-production-repairs-03-snapshot.json'
 previous=json.loads(path.read_text()) if path.exists() else {'cards':[]}
 old={r['catalogId']:r for r in previous['cards']}
 manifest=json.loads((ROOT/'redesign/art-production/production-repairs-03.json').read_text(encoding='utf-8-sig'))
 rows=[]
 for target in manifest['results']:
  cid=target['catalogId'];rel=target['outputFile'];v=int(re.search(r'art-v(\d+)\.png$',rel).group(1))
  digest=hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
  if old.get(cid,{}).get('rawSha256')==digest and old[cid]['file']==rel:rows.append(old[cid]);continue
  src=proof(rel,f'{cid}-v{v}')
  original=proof(target['selectedFile'],f'{cid}-old-target')
  src.update({'catalogId':cid,'name':target['name'],'filename':Path(rel).name,'version':v,'oldTarget':original,'repairRequest':target['repairRequest'],'status':'awaiting-independent-visual-review'})
  grid=Image.new('RGB',(1800,1440),'#ddd9d0');draw=ImageDraw.Draw(grid)
  for j,theme in enumerate(['light','dark']):
   for i,(label,row) in enumerate([('OLD EXACT TARGET',original),('CORRECTED CANDIDATE',src)]):
    im=Image.open(ROOT/row['proofs'][theme]);im.thumbnail((900,675),Image.Resampling.LANCZOS)
    x,y=i*900,j*720
    draw.text((x+10,y+10),cid+' '+label+' '+theme.upper(),font=FONT,fill='#172631')
    grid.paste(im,(x,y+45))
  dest=M.PROOFS/f'{cid}-exact-old-vs-candidate.png';grid.save(dest)
  src['comparisonProof']=dest.relative_to(ROOT).as_posix()
  rows.append(src)
 M.save_json(path,{'updatedAt':datetime.now(timezone.utc).isoformat(),'rendererMethod':METHOD,'selectionSource':'Exact outputFile and selectedFile pairs from production-repairs-03.json. Producer pending/held labels never determine verdict.','cards':rows})
 print(json.dumps({'batch':'qa-production-repairs-03','prepared':len(rows),'versions':{r['catalogId']:r['version'] for r in rows}}),flush=True)

 M.PROOFS=OUT/'proofs-qa-parent-completion'
 path=OUT/'qa-parent-completion-snapshot.json'
 previous=json.loads(path.read_text()) if path.exists() else {'cards':[]}
 old={r['catalogId']:r for r in previous['cards']}
 targets=[('cmb','core',n) for n in [42,43,45,49,51,52,53,54,55]]+[('cmb','ppr',n) for n in range(1,5)]+[('con','core',n) for n in [60,61,62]]
 rows=[]
 for cat,series,n in targets:
  cid=f'DDB-{cat.upper()}-{series.upper()}-{n:03}';rel=f'redesign/full-library/art/ddb-{cat}-{series}-{n:03}__art-v2.png'
  if not (ROOT/rel).exists():rows.append({'catalogId':cid,'file':rel,'filename':Path(rel).name,'version':2,'status':'awaiting-file'});continue
  digest=hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
  if old.get(cid,{}).get('rawSha256')==digest:rows.append(old[cid]);continue
  src=proof(rel,cid+'-v2')
  meta=(ROOT/rel).with_suffix('.json');d=json.loads(meta.read_text(encoding='utf-8-sig')) if meta.exists() else {}
  src.update({'catalogId':cid,'name':d.get('name'),'filename':Path(rel).name,'version':2,'castIds':d.get('artCastIds'),'brief':d.get('artBrief'),'productionPrompt':d.get('prompt'),'status':'awaiting-independent-visual-review'})
  rows.append(src)
 M.save_json(path,{'updatedAt':datetime.now(timezone.utc).isoformat(),'rendererMethod':METHOD,'cards':rows})
 print(json.dumps({'batch':'qa-parent-completion','available':[r['catalogId'] for r in rows if 'rawSha256' in r],'absent':[r['catalogId'] for r in rows if r['status']=='awaiting-file']}),flush=True)

if __name__=='__main__':main()
