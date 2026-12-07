"""Prepare disjoint proof batches for the explicitly supplied QA queue only."""
import hashlib
import importlib.util
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
SPEC=importlib.util.spec_from_file_location('qa_queue_rgba',OUT/'proof.py')
M=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)
M.PROOFS=OUT/'proofs-qa-cmb037-050-and-corrections'
METHOD='Pillow Image.alpha_composite: unmodified native raw RGBA over opaque #f4f0e6 and #16232d, saved as RGB proofs. Pairs use a LANCZOS viewing resize only. No creative pixel or alpha repair; hidden RGB at alpha zero is not haze.'
GROUPS={
 'qa-cmb037-050-v2':[('cmb',n,2) for n in [40,37,38,39,41,44,46,47,48,50]],
 'qa-con054-058-v3':[('con',n,3) for n in [54,58]],
 'qa-bob033-034-036-v3':[('cmb',n,3) for n in [33,34,36]]}

def prepare_one(cat,n,v,old):
 cid=f'DDB-{cat.upper()}-CORE-{n:03}'
 rel=f'redesign/full-library/art/ddb-{cat}-core-{n:03}__art-v{v}.png'
 src=ROOT/rel
 if not src.exists():return {'catalogId':cid,'file':rel,'version':v,'status':'awaiting-file'}
 digest=hashlib.sha256(src.read_bytes()).hexdigest()
 if old.get(cid,{}).get('rawSha256')==digest:return old[cid]
 r=M.make_proof(rel,f'{cid}-v{v}')
 assert digest==r['rawSha256']==hashlib.sha256(src.read_bytes()).hexdigest()
 meta=src.with_suffix('.json')
 d=json.loads(meta.read_text(encoding='utf-8-sig')) if meta.exists() else {}
 r.update({'catalogId':cid,'name':d.get('name'),'filename':src.name,'version':v,'castIds':d.get('artCastIds'),'brief':d.get('artBrief'),'productionPrompt':d.get('prompt'),'status':'awaiting-independent-visual-review'})
 return r

def main():
 for group,targets in GROUPS.items():
  path=OUT/f'{group}-snapshot.json'
  previous=json.loads(path.read_text()) if path.exists() else {'cards':[]}
  old={r['catalogId']:r for r in previous['cards']}
  rows=[prepare_one(cat,n,v,old) for cat,n,v in targets]
  M.save_json(path,{'updatedAt':datetime.now(timezone.utc).isoformat(),'rendererMethod':METHOD,'cards':rows})
  print(json.dumps({'batch':group,'available':[r['catalogId'] for r in rows if 'rawSha256' in r],'absent':[r['catalogId'] for r in rows if r['status']=='awaiting-file']}),flush=True)
 ref=OUT/'qa-cmb037-050-form-reference.json'
 if not ref.exists():M.save_json(ref,M.make_proof('redesign/prototype/art/cast/anonymous-form-master-v1.png','reference-anonymous-form-master'))

if __name__=='__main__':main()
