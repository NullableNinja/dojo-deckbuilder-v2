"""Hold recent Bob approvals and prepare scene-based visual comparisons only."""
import hashlib
import importlib.util
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
SPEC=importlib.util.spec_from_file_location('bob_audit_rgba',OUT/'proof.py')
M=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)
M.PROOFS=OUT/'proofs-bob-style-audit'
METHOD='Pillow Image.alpha_composite: untouched raw RGBA onto opaque #f4f0e6/#16232d at native size; saved RGB proof is actual alpha rendering. Pair is a LANCZOS viewing resize only. No raw image/alpha repair.'

def main():
 candidates=[]
 for category,n in [('cmb',32),('cmb',33),('cmb',34),('cmb',36),('rit',1)]:
  rel=f'redesign/full-library/art/ddb-{category}-core-{n:03}__art-v2.png'
  src=ROOT/rel
  digest=hashlib.sha256(src.read_bytes()).hexdigest()
  meta=json.loads(src.with_suffix('.json').read_text(encoding='utf-8-sig'))
  candidates.append({'catalogId':meta['catalogId'],'name':meta['name'],'file':rel,'filename':src.name,'version':2,'rawSha256':digest,
   'artCastIds':meta.get('artCastIds'),'approvalStatus':'hold-user-Bob-style-freeze','visualStatus':'pending-individual-comparison'})
 M.save_json(OUT/'bob-approval-freeze.json',{'recordedAt':datetime.now(timezone.utc).isoformat(),
  'userInstruction':'Hold Bob candidate approvals pending parent correction using earlier approved CARD SCENE Bob, not just master. Continue non-Bob reviews. No globals.',
  'scope':'All recent/future Bob candidate approvals remain on hold until parent supplies corrections grounded in approved card scenes. Earlier approved card scenes are comparison references; no historical/global acceptance record changed.',
  'candidates':candidates})
 for row in candidates:
  proof=M.make_proof(row['file'],row['catalogId']+'-v2')
  assert proof['rawSha256']==row['rawSha256']==hashlib.sha256((ROOT/row['file']).read_bytes()).hexdigest()
  row.update({'proofs':proof['proofs'],'technical':proof['technical']})
 refs=[]
 for rel,key in [('redesign/full-library/art/ddb-atk-core-007__art-v3.png','reference-approved-ATK007-v3-scene'),('redesign/attacks/art/002-art-v1.png','reference-approved-attack002-v1-scene')]:
  refs.append(M.make_proof(rel,key))
 M.save_json(OUT/'bob-style-audit-snapshot.json',{'createdAt':datetime.now(timezone.utc).isoformat(),
  'rendererMethod':METHOD,'selection':'Five Bob-cast candidate sidecars updated 2026-12-07, latest active new-scene production; candidate selection is not visual approval. Earlier historical library remains reviewer01 scope.',
  'primaryReferences':refs,'candidates':candidates})
 print(json.dumps({'heldCandidates':len(candidates),'approvedCardSceneReferences':len(refs),'folder':str(M.PROOFS)}))

if __name__=='__main__':main()
