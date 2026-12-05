import json
from pathlib import Path

HERE=Path(__file__).resolve().parent
plan=json.loads((HERE/'jobs.json').read_text(encoding='utf-8-sig'))
j=next(j for j in plan['jobs'] if j['id']=='punchline-pete--critical-impact')
if j['file'].endswith('-v1.png'):
    old=(HERE/'masters'/j['file']).with_suffix('.json')
    meta=json.loads(old.read_text(encoding='utf-8-sig'))
    meta['inspection']={'status':'held','notes':'Full source inspected. Smile/wink contradicts a heavy-hit reaction. Preserve anatomy, pose and costume; correct face only in v2.'}
    meta['publicationGate']='Superseded by corrected v2; do not export v1'
    old.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    j['references']=['redesign/fighter-sprite-packs/pass-1/masters/'+j['file'],'redesign/fighter-sprite-packs/pass-1/references/punchline-pete-original.png']
    j['file']=j['file'].replace('-v1.png','-v2.png')
    j['prompt']='Use case: precise-object-edit / identity-preserve. Image 1 is the EDIT TARGET: Punchline Pete in his complete backward-stagger critical-impact pose. Image 2 is his original identity reference. Produce ONE transparent full-body sprite. Make ONE targeted correction to image1: replace the cheerful grin and wink with an unmistakable non-graphic heavy-hit reaction: BOTH eyes squeezed shut into the original simple black curved shapes, inner eyebrows raised and tense, mouth small open downward-curving stunned grimace. Keep his exact full-body backward stagger, one raised knee, the position and shape of both red BOXING GLOVES, red cape, boots, blue suit, blank yellow red-bordered chest shield, golden quiff, face proportions and paper-layer material unchanged. Preserve every limb and all costume colors. No extra person, impact lines, text, blood, objects, aura or background. Keep the entire figure with generous transparent margins. Match original illustrated cut-paper style without thick extrusion, white outlines or style makeover. Preserve GENUINE TRANSPARENT ALPHA. Do not crop. This is pose19 critical-impact, not an attack or victory; the only requested visual change is the pained facial expression.'
    j['status']='pending-correction'
    (HERE/'jobs.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(j))
