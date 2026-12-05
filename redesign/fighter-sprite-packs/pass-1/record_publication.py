"""Record publication only after the current artifact commit exists on remote main."""
import json
from pathlib import Path
import subprocess
from datetime import datetime, timezone

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT,text=True).strip()
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
commit=git('rev-parse','HEAD')
remote=git('ls-remote','origin','refs/heads/main').split()[0]
if remote!=commit:raise SystemExit('Remote main does not yet equal this artifact commit; no publication status changed')
manifest=read(HERE/'manifest.json')
assert manifest['complete'] and manifest['completed']==128 and manifest['packagesComplete']
publication={'status':'published','verifiedAt':datetime.now(timezone.utc).isoformat(timespec='seconds'),'repository':'NullableNinja/dojo-deckbuilder-v2','branch':'main','artifactCommit':commit,'remoteMainVerified':True,'poses':128,'fighters':4,'packages':[{'fighter':f['slug'],'path':f['pack'],'downloadUrl':'https://raw.githubusercontent.com/NullableNinja/dojo-deckbuilder-v2/main/'+f['pack']} for f in manifest['fighters']]}
write(HERE/'publication.json',publication)
delivery=read(HERE/'delivery.json');delivery.update({'publicationStatus':'published','publication':publication});write(HERE/'delivery.json',delivery)
latest=ROOT/'redesign/combat-v3/latest-priority.json';v=read(latest)
v.update({'priority':'First4fighter sprite packs published on main:128PNG/128WebP,4ZIPs; await next user-selected character batch.','nextPriority':'Await next selected fighter batch. Unrelated library art/mechanics/canon remain on hold.','artGenerationPaused':True,'allWorkPausedAfterPublication':True})
for key in ('fighterSpritePass','activeFighterSpritePass'):
 v[key].update({'publicationStatus':'published','artifactCommit':commit,'publicationReceipt':'redesign/fighter-sprite-packs/pass-1/publication.json','status':'Complete and published','active':False})
write(latest,v)
continuation=HERE/'CONTINUE.md';text=continuation.read_text(encoding='utf-8-sig')
text=text.replace('Read delivery.json and the final project/browser/publication receipts for the remaining publication step.','Publication is verified on main; read publication.json for the artifact commit and download URLs.')
continuation.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'published':commit,'poses':128,'packages':4}))
