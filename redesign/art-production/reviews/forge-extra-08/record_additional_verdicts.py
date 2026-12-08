"""Persist the four individually observed post-pilot findings. No source/export writes."""
import datetime,hashlib,json,pathlib,re,sys
sys.path.insert(0,r'C:\Users\Thoma\.codex\tmp\paperfu-repairs-03-pythonlibs')
from PIL import Image,ImageChops
ROOT=pathlib.Path('D:/Web Development/Dojo Deckbuilder V2/.claude/worktrees/paper-fu-card-rebuild-v1.7');OUT=ROOT/'redesign/art-production/reviews/forge-extra-08'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,d):p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
at=datetime.datetime.now(datetime.timezone.utc).isoformat();pilot=read(OUT/'pilot-verdicts.json');evidence=read(OUT/'additional-evidence.json');details=read(OUT/'additional-native-details.json')
findings={
 'ILL-ALICE--hammerfist-down':{
  'anatomy':'Native hands crop shows a credible curled downward fist beside the hip and compact opposite cheek guard; thumbs, wrists, elbows and sleeves connect coherently. Planted bent legs and natural hand scale retained.',
  'meaningfulAdditionalPose':'Compared with old uppercut, punch-mid and new elbow-horizontal: striking forearm descends to hip-level hammerfist while opposite fist guards the cheek. The direction and contact silhouette differ from rising uppercut, extended body punch and folded elbow strike.'},
 'ILL-BOB--hammerfist-down':{
  'anatomy':'Viewed native paired hands crop: downward hammerfist shows curled finger/knuckle contour and thumb on plausible side; opposite cheek guard is a closed fist with normal wrist. Two connected arms and grounded bent legs; no missing open-hand digit issue.',
  'meaningfulAdditionalPose':'Compared with Bob-only old uppercut, punch-mid and new elbow-horizontal: forearm drops toward hip-level hammerfist while opposite fist guards cheek. Downward contact path is distinct from the rising uppercut and straight body punch.'},
 'ILL-FORM--hammerfist-down':{
  'anatomy':'Blank oval head, two original flat cream paper hands, connected angular forearms/elbows and rust joint inserts retained. Downward hand and raised guard remain simple paper forms; no human fingers or facial features introduced.',
  'meaningfulAdditionalPose':'Compared with old uppercut and punch-mid: one paper fist descends alongside hip while the other guards blank face. Downward arm path and asymmetrical guard differ from raised uppercut and extended straight body punch.'},
 'ILL-DUMMY--uniform-squash':{
  'anatomy':'Evenly compressed accordion layers connect through the two brass clips to unchanged stacked head and straight post/base. TWO round dark eyes and bent red strip retained. NO human arms, legs, hands or feet.',
  'meaningfulAdditionalPose':'Compared with old hit-low, crumpled and block-mid: accordion collapses uniformly into a thin horizontal stack while post remains straight and base planted. It differs from uneven crushed folds, flattened single guard panel and tilted low-hit reaction.'}}
rows=[]
for e in evidence['candidates']:
 if e['id'] not in findings:continue
 assert sha(ROOT/e['file'])==e['rawSha256']
 actor=e['actor'];base=next(x for x in pilot['rows'] if x['actor']==actor);criteria={k:dict(base['criteria'][k]) for k in ['cast','style','adultProportions','lightDarkReadability']}
 for k,v in findings[e['id']].items():criteria[k]={'result':'pass','finding':v}
 criteria['alpha']={'result':'pass','finding':'Actual saved source alpha composited separately on light ivory and dark navy and individually viewed. Clear exterior, no visible checker residue, broad haze, floor/stage or extra scene. Alpha-zero pixels confirmed; subvisual low-alpha perimeter is distinguished from physical clipping.'}
 b=e['registration']['visibleAlphaBounds'];criteria['framingCanvas']={'result':'pass','finding':f'QA contain/center canvas is 1536x1152, scale 1 and offset [44,33]; meaningful visible bounds {b}. Entire physical actor/target retained with clear margins and usable registration. No cropping, stretching, upscale or production export.'}
 im=Image.open(ROOT/e['file']).convert('RGBA');padded=Image.new('RGBA',(1536,1152));padded.alpha_composite(im,tuple(e['registration']['offset']));checks={}
 for t,bg in [('light','#f4f0e6'),('dark','#16232d')]:
  c=Image.new('RGBA',padded.size,bg);c.alpha_composite(padded);checks[t]=ImageChops.difference(c.convert('RGB'),Image.open(ROOT/e['proofs'][t]).convert('RGB')).getbbox() is None
 assert all(checks.values());assert sha(ROOT/e['file'])==e['rawSha256']
 rows.append({**e,'actorId':'ILL-'+actor.upper(),'version':int(re.search(r'-v(\d+)\.png$',e['file'])[1]),'reviewer':'independent reviewer03','reviewedAt':at,'result':'pass','visuallyInspected':True,'criteria':criteria,'nativeDetails':[x for x in details if x['file']==e['file']],'nativeProofPixelsExact':checks,'rawUnchanged':True,'eligibleForExportForThisExactRawHash':True,'selectionOrPublicationAcceptanceWritten':False,'correctionGuidance':None})
out={'reviewer':'independent reviewer03','reviewedAt':at,'scope':'Actual saved candidates beyond first twelve pilots, independently viewed individually','counts':{'reviewedVersions':len(rows),'uniquePoseIds':len({x['id'] for x in rows}),'pass':len(rows),'hold':0},'method':pilot['method'],'references':pilot['references'],'rows':rows,'byIdAndRawSha256':{x['id']:{x['rawSha256']:x['result']} for x in rows},'exportRule':pilot['exportRule'],'sidecarProvenancePolicy':pilot['sidecarProvenancePolicy'],'productionGenerationGate':'None imposed. Unreviewed or held raw hashes do not have individual export clearance.'}
save(OUT/'additional-verdicts.json',out)
eligible=read(OUT/'export-eligible-hashes.json');known={x['rawSha256'] for x in eligible['passed']}
eligible['passed'] += [{k:x[k] for k in ['id','actorId','poseId','file','version','rawSha256']} for x in rows if x['rawSha256'] not in known];eligible['updatedAt']=at;save(OUT/'export-eligible-hashes.json',eligible)
allrows=pilot['rows']+rows;reviewed={x['rawSha256'] for x in allrows};pending=[]
for p in sorted((ROOT/'redesign/art-production/forge-poses-25/raw').glob('*.png')):
 h=sha(p)
 if h not in reviewed:pending.append({'file':p.relative_to(ROOT).as_posix(),'rawSha256':h,'result':'pending visual review','eligibleForExport':False})
baseline=read(OUT/'existing-72-baseline.json');changes=[x['file'] for x in baseline['files'] if sha(ROOT/x['file'])!=x['sha256']]
summary={'updatedAt':at,'reviewedVersions':len(allrows),'uniquePoseIds':len({x['id'] for x in allrows}),'pass':sum(x['result']=='pass' for x in allrows),'hold':sum(x['result']=='hold' for x in allrows),'currentHolds':[{'id':x['id'],'file':x['file'],'rawSha256':x['rawSha256']} for x in allrows if x['result']=='hold'],'pendingSavedCandidates':pending,'existing72Count':len(baseline['files']),'existing72Changed':changes,'allReviewedRawHashesUnchanged':all(sha(ROOT/x['file'])==x['rawSha256'] for x in allrows),'pilotReport':'redesign/art-production/reviews/forge-extra-08/pilot-verdicts.json','additionalReport':'redesign/art-production/reviews/forge-extra-08/additional-verdicts.json','exportsExecuted':False,'sourceSidecarsOrGlobalMetadataModified':False}
save(OUT/'review-status.json',summary);assert not changes and summary['allReviewedRawHashesUnchanged'];print(json.dumps(summary))
