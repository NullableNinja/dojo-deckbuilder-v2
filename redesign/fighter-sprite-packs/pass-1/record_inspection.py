"""Record the agent's completed visual review of a specific contact-sheet snapshot.

Run only AFTER inspecting both light/dark source contacts for this snapshot.
Unseen or newly changed files are never approved by this operation.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
p=argparse.ArgumentParser();p.add_argument('--round',required=True);args=p.parse_args()
report=json.loads((HERE/'review-raw/manifest.json').read_text(encoding='utf-8-sig'))
plan=json.loads((HERE/'jobs.json').read_text(encoding='utf-8-sig'))
selected={j['id']:j['file'] for j in plan['jobs']}
notes={
'honorable-trash-panda':'Raccoon mask, cream gi, black belt, single ringed tail and paw anatomy preserved; pose silhouettes recognizable.',
'doodle-bopper':'Ruled paper skin, crayon hair/blue gi, red sash/paperclip and tape patches preserved; no generic material makeover.',
'punchline-pete':'Golden quiff, red padded boxing gloves/cape/boots, blue suit, blank shield preserved. Critical-impact v1 is excluded and held for a pained-face correction.',
'sentry-bobby':'Limbless torso/post/round-base anatomy preserved in all reviewed poses; motion is expressed by bust/post tilt, spring bend and base angle. No invented limbs.'}
approved=[];skipped=[]
for fighter in report['fighters']:
 for pose in fighter['poses']:
  if not pose.get('composites'):continue
  master=ROOT/pose['master'];sidecar=master.with_suffix('.json')
  meta=json.loads(sidecar.read_text(encoding='utf-8-sig'))
  current_hash=hashlib.sha256(master.read_bytes()).hexdigest()
  if selected.get(meta['id'])!=master.name or current_hash!=pose['sha256']:
   skipped.append(meta['id']);continue
  previous=meta.get('inspection',{})
  if isinstance(previous,dict) and previous.get('status')=='held':
   skipped.append(meta['id']);continue
  if isinstance(previous,dict) and previous.get('status')=='passed' and previous.get('sourceSha256')==current_hash:
   approved.append({'id':meta['id'],'master':pose['master'],'sha256':current_hash,'priorInspectionRetained':True})
   continue
  meta['inspection']={'status':'passed','reviewer':'Codex visual review','round':args.round,'reviewedAt':datetime.now(timezone.utc).isoformat(timespec='seconds'),'sourceSha256':current_hash,'themes':['light','dark'],'method':'Inspected actual source contact sheets over both surfaces; full source examined when needed','notes':notes[fighter['slug']]}
  meta['status']='inspected-source'
  meta['publicationGate']='Agent visual inspection passed; technical export and package checks still required'
  sidecar.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
  approved.append({'id':meta['id'],'master':pose['master'],'sha256':current_hash})
receipt={'round':args.round,'approved':len(approved),'skipped':skipped,'sourceReviewGeneratedAt':report['generatedAt'],'poses':approved}
(HERE/f'inspection-round-{args.round}.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n')
print(json.dumps({'approved':len(approved),'skipped':skipped}))
