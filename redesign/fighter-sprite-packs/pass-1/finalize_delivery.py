"""Synchronize the task ledger from verified exports; does not alter art or game rules."""
import json
from pathlib import Path
from datetime import datetime, timezone

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
m=read(HERE/'manifest.json');packages=read(HERE/'package-checks.json')
assert m['completed']==128 and m['complete'] and m['packagesComplete']
assert len(m['fighters'])==4 and all(f['completed']==32 for f in m['fighters'])
plan=read(HERE/'jobs.json');by_id={p['id']:p for f in m['fighters'] for p in f['poses']}
for j in plan['jobs']:
 p=by_id[j['id']];assert p['status']=='exported'
 j.update({'status':'exported','outputs':{k:p[k] for k in ('png','webp','provenance')},'sourceSha256':p['sha256']['master']})
plan.update({'completedSprites':128,'remainingSprites':0,'complete':True})
write(HERE/'jobs.json',plan)
r=read(HERE/'generation-recovery.json')
if 'missing' in r:r['unfinishedAtInterruption']=r.pop('missing')
r.update({'interruptionResolved':True,'selectedCompletedSources':128,'heldSources':1,'unfinishedRequestsRetried':35,'currentUnfinished':[],'note':'93 exact-prompt recoveries plus35 completed retries; the corrected Pete v2 supersedes one held original.'})
write(HERE/'generation-recovery.json',r)
latest=ROOT/'redesign/combat-v3/latest-priority.json';v=read(latest)
v.update({'priority':'First four fighter sprite packs complete:128 inspected/verified PNGs and128 runtime WebPs,32 per character. Finish publication, then await the next selected character batch.','nextPriority':'Publish these4 completed packs, then await the next user-selected fighter; unrelated library art/mechanics/canon remain on hold.','artGenerationPaused':True,'allWorkPausedAfterPublication':True,'latestUserRequest':{'date':'2026-12-04','request':'Resume playable character sprite packs:Honorable Trash Panda,Doodle Bopper,Punchline Pete,Sentry Bobby in the first pass.','scope':'32 existing named fighter poses each; preserve canonical identities, game mechanics and newer runtime work.'}})
v['fighterSpritePass']={'date':'2026-12-04','fighters':[f['slug'] for f in m['fighters']],'completed':128,'planned':128,'remaining':0,'poseSetVersion':32,'canvas':m['canvas'],'manifest':'redesign/fighter-sprite-packs/pass-1/manifest.json','preview':'redesign/fighter-sprite-packs/pass-1/index.html','handoff':'redesign/handoff/FIGHTER-SPRITE-PASS-1-2026-12-04.md','runtime':'Existing fighter sprite loader auto-discovers the compatible WebP folders. No engine edits by this task.','publicationStatus':'ready-to-push'}
v['activeFighterSpritePass']={**v.get('activeFighterSpritePass',{}),**v['fighterSpritePass'],'active':False,'status':'Complete; publication ready'}
write(latest,v)
write(HERE/'delivery.json',{'generatedAt':datetime.now(timezone.utc).isoformat(timespec='seconds'),'characters':4,'posesPerCharacter':32,'png':128,'webp':128,'sourceMasters':129,'heldMasters':1,'canvas':m['canvas'],'packages':[{'fighter':f['slug'],'path':f['pack']} for f in m['fighters']],'visualInspection':'128 selected masters reviewed over light/dark surfaces; Pete critical-impact v1 held and v2 selected','imageGenerator':'Included image_gen, with original fighter references, one pose per image call','publicationStatus':'ready-to-push'})
print(json.dumps({'completed':128,'packages':4,'ledger':'synchronized'}))
