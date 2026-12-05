"""Recover exact completed image outputs from this chat's generation events.

Only an exact full prompt match can select a requested pose. No visual guesses,
redrawing, background processing or reassignment of unmatched outputs occurs.
"""
import base64
from collections import Counter
import hashlib
import json
from pathlib import Path
import shutil

HERE=Path(__file__).resolve().parent
HISTORY=Path('C:/Users/Thoma/.codex/sessions/2026/11/28/rollout-2026-11-28T11-06-31-01a2231f-6920-7243-aadd-628abe4ade44.jsonl')
GEN=Path('C:/Users/Thoma/.codex/generated_images/01a2231f-6920-7243-aadd-628abe4ade44')
plan=json.loads((HERE/'jobs.json').read_text(encoding='utf-8-sig'))
by_prompt={j['prompt']:j for j in plan['jobs']}
found={};errors=[]
for line in HISTORY.open(encoding='utf-8'):
    if '"kind":"image_gen.generation"' not in line and '"kind": "image_gen.generation"' not in line: continue
    event=json.loads(line);item=event.get('payload',{}).get('item',{})
    prompt=item.get('revisedPrompt')
    if item.get('status')!='completed' or prompt not in by_prompt: continue
    job=by_prompt[prompt]; event_id=item['id']
    if job['id'] in found and found[job['id']]['eventId']!=event_id:
        errors.append({'job':job['id'],'reason':'Multiple completed events with exact same prompt; select manually'});continue
    source=GEN/(event_id+'.png'); target=HERE/'masters'/job['file']
    if not source.exists():
        if not isinstance(item.get('result'),str):
            errors.append({'job':job['id'],'reason':'No generator file or base64 result'});continue
        source.write_bytes(base64.b64decode(item['result']))
    source_hash=hashlib.sha256(source.read_bytes()).hexdigest()
    if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest()!=source_hash:
        errors.append({'job':job['id'],'reason':'Existing target differs; preserved without overwrite'});continue
    if not target.exists(): shutil.copy2(source,target)
    sidecar=target.with_suffix('.json')
    meta=json.loads(sidecar.read_text(encoding='utf-8-sig')) if sidecar.exists() else {**job,'generator':'Included image_gen; original fighter reference; one individual pose per call','inspection':{'status':'pending'},'publicationGate':'Not approved until inspected'}
    meta.update({'source':str(source),'recovery':{'eventId':event_id,'timestamp':event.get('timestamp'),'exactRequestedPromptMatch':True,'sourceSha256':source_hash,'method':'Completed generation event in the current chat; no inferred pose assignment'}})
    sidecar.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
    found[job['id']]={'job':job['id'],'fighter':job['fighter'],'eventId':event_id,'source':str(source),'sha256':source_hash}
report={'exactRecovered':len(found),'planned':len(plan['jobs']),'byFighter':dict(Counter(v['fighter'] for v in found.values())),'missing':[j['id'] for j in plan['jobs'] if j['id'] not in found],'errors':errors,'events':list(found.values())}
(HERE/'generation-recovery.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
print(json.dumps({k:v for k,v in report.items() if k!='events'}))
