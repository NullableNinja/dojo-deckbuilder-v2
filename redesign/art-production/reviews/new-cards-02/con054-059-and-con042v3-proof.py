"""Prepare only this later queue's review composites; preserve prior reports."""
import hashlib
import importlib.util
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
SPEC=importlib.util.spec_from_file_location('reused_rgba_proof',OUT/'proof.py')
M=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)
M.PROOFS=OUT/'proofs-con054-059-and-con042v3'
METHOD='Pillow Image.alpha_composite: untouched native-resolution raw RGBA onto opaque #f4f0e6 / #16232d, saved as RGB proofs. Pair is a LANCZOS viewing resize. No raw pixel/alpha repair. Hidden alpha-zero RGB is not haze.'

def main():
 for group,targets in [('con042-v3-recheck',[(42,3)]),('con054-059',[(n,2) for n in range(54,60)])]:
  target=OUT/f'{group}-snapshot.json'
  prior=json.loads(target.read_text()) if target.exists() else {'cards':[]}
  old={r['catalogId']:r for r in prior['cards']}
  rows=[]
  for n,v in targets:
   cid=f'DDB-CON-CORE-{n:03}'
   rel=f'redesign/full-library/art/ddb-con-core-{n:03}__art-v{v}.png'
   if not (ROOT/rel).exists():
    rows.append({'catalogId':cid,'file':rel,'version':v,'status':'awaiting-file'})
    continue
   digest=hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
   if old.get(cid,{}).get('rawSha256')==digest:
    rows.append(old[cid]);continue
   r=M.make_proof(rel,f'{cid}-v{v}')
   assert r['rawSha256']==digest==hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
   meta=(ROOT/rel).with_suffix('.json')
   d=json.loads(meta.read_text(encoding='utf-8-sig')) if meta.exists() else {}
   r.update({'catalogId':cid,'filename':Path(rel).name,'version':v,'name':d.get('name'),'brief':d.get('artBrief'),'productionPrompt':d.get('prompt'),'status':'awaiting-independent-visual-review'})
   rows.append(r)
  M.save_json(target,{'createdAt':datetime.now(timezone.utc).isoformat(),'rendererMethod':METHOD,'cards':rows})
  print(json.dumps({'snapshot':target.name,'available':[r['catalogId'] for r in rows if 'rawSha256' in r],'awaitingFile':[r['catalogId'] for r in rows if r['status']=='awaiting-file']}),flush=True)

if __name__=='__main__':main()
