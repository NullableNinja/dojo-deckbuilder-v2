"""Read supplied raws; save review-only alpha composites in an exclusive new folder."""
import hashlib
import importlib.util
import json
from datetime import datetime, timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
SPEC=importlib.util.spec_from_file_location('reused_alpha_proof',OUT/'proof.py')
M=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)
M.PROOFS=OUT/'proofs-corrections-and-con050-053'
METHOD='Pillow Image.alpha_composite: untouched raw RGBA onto opaque #f4f0e6 and #16232d at native pixel dimensions; saved RGB proof files are actual alpha composites. Pair is a LANCZOS viewing resize only. No creative pixel repair or raw/alpha mutation. Hidden RGB at alpha zero is not evidence of haze.'

def main():
 groups={'correction-v3':[(20,3),(26,3)],'con050-053':[(n,2) for n in range(50,54)]}
 for group,targets in groups.items():
  rows=[]
  for n,v in targets:
   rel=f'redesign/full-library/art/ddb-con-core-{n:03}__art-v{v}.png'
   digest=hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
   r=M.make_proof(rel,f'DDB-CON-CORE-{n:03}-v{v}')
   assert digest==r['rawSha256']==hashlib.sha256((ROOT/rel).read_bytes()).hexdigest()
   d=json.loads((ROOT/rel).with_suffix('.json').read_text(encoding='utf-8-sig'))
   r.update({'catalogId':f'DDB-CON-CORE-{n:03}','version':v,'filename':Path(rel).name,'name':d.get('name'),'productionPrompt':d.get('prompt'),'status':'awaiting-independent-visual-review'})
   rows.append(r)
  M.save_json(OUT/f'{group}-snapshot.json',{'createdAt':datetime.now(timezone.utc).isoformat(),'rendererMethod':METHOD,'cards':rows})
 ref=M.make_proof('redesign/prototype/art/cast/paper-dummy-master-v1.png','reference-paper-dummy-master')
 M.save_json(OUT/'con050-053-dummy-reference.json',ref)
 print(json.dumps({'suppliedCorrectionRaws':2,'newRaws':4,'additionalReference':1,'proofFolder':str(M.PROOFS)}))

if __name__=='__main__': main()
