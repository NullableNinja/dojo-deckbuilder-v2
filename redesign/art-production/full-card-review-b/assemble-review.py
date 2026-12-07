"""Assemble explicit, individually authored notes with immutable source evidence.

This helper never assigns a gameplay verdict. A finished batch requires all
individual notes, written by the reviewer after reading the actual source.
"""
from pathlib import Path
import json,hashlib,datetime,collections,sys,copy
OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[2]
INPUT=ROOT/'redesign/art-production/review-inputs'
MAN=json.loads((INPUT/'manifest.json').read_text(encoding='utf-8'))
MODEL_DOC=json.loads((INPUT/'redesign__combat-v3__published-models.json').read_text(encoding='utf-8'))
MODELS=MODEL_DOC['models']
CARDS={x['catalogId']:x for x in json.loads((INPUT/'content__editions__second-printing__cards.json').read_text(encoding='utf-8'))['cards']}
EFFECTS=json.loads((INPUT/'content__editions__second-printing__effects.json').read_text(encoding='utf-8'))['programs']
def sha(x):return hashlib.sha256(x).hexdigest()
def canonical(x):return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode('utf-8')
def save(name,d): (OUT/name).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def values(value,key):
 result=[]
 if isinstance(value,dict):
  if key in value:result.append(value[key])
  for v in value.values():result+=values(v,key)
 elif isinstance(value,list):
  for v in value:result+=values(v,key)
 return result
def verify_sources():
 for x in MAN['inputs']:assert sha((ROOT/x['file']).read_bytes())==x['sha256'],x['file']
 assert len(MODELS)==len({x['sourceCatalogId'] for x in MODELS})==646
 assert set(CARDS)=={x['sourceCatalogId'] for x in MODELS}

def assemble(batch):
 verify_sources();start=(batch-1)*50;end=min(start+50,646)
 files=sorted(OUT.glob(f'batch-{batch:02}-notes*.json'))
 notes=[x for f in files for x in json.loads(f.read_text(encoding='utf-8'))]
 assert sorted(x['n'] for x in notes)==list(range(start+1,end+1)),(batch,'Missing or repeated individual notes')
 notes=sorted(notes,key=lambda x:x['n'])
 manifest_path=ROOT/'redesign/art-production/manifest.json'
 art_manifest_bytes=manifest_path.read_bytes()
 art_manifest_hash=sha(art_manifest_bytes)
 art=json.loads(art_manifest_bytes)['cards']
 rows=[]
 for n in notes:
  for k in ['verdict','theme','identity','decision','clarity','acceptability','funHypothesis','watch']: assert isinstance(n.get(k),str) and n[k].strip(),(n['n'],k)
  m=MODELS[n['n']-1];cid=m['sourceCatalogId'];c=CARDS[cid]
  assert m.get('rules')==c.get('rulesText') and m.get('effectProgram',[])==EFFECTS.get(cid,[])
  mapped=art.get(cid,{}) if isinstance(art,dict) else next((a for a in art if a.get('catalogId')==cid),{})
  raw=mapped.get('raw');rawhash=sha((ROOT/raw).read_bytes()) if raw and (ROOT/raw).is_file() else None
  row={'ordinal':n['n'],'catalogId':cid,'name':m['name'],'type':m['type'],'verdict':n['verdict'],
   'source':{'revision':MAN['revision'],'modelFile':MAN['inputs'][0]['file'],'modelPointer':f'/models/{n["n"]-1}','modelSha256':sha(canonical(m))},
   'evidence':{'cost':m.get('cost'),'costByHouseRule':m.get('costByHouseRule'),'focus':m.get('focus'),'zone':m.get('zone'),'power':m.get('power'),'guard':m.get('guard'),'rarity':c.get('rarity'),'tags':m.get('tags',[]),'rules':m.get('rules'),'abilities':m.get('abilities') or [],'effectProgram':m.get('effectProgram',[]),'flavor':m.get('flavor'),'artBrief':m.get('artBrief'),'sourceCostCheck':m.get('costCheck'),'runtimeNotes':m.get('runtimeNotes',[]),'ruling':m.get('ruling')},
   'assessment':{k:n[k] for k in ['theme','identity','decision','clarity','acceptability','funHypothesis','watch']},
   'compatibility':{'abilityTriggers':sorted(set(values(m.get('abilities',[]),'when'))),'abilityVerbs':sorted(set(values(m.get('abilities',[]),'verb'))),'compiledActions':sorted(set(values(m.get('effectProgram',[]),'action'))),'compiledConditions':sorted(set(values(m.get('effectProgram',[]),'kind'))),'modelEditionProgramsAgree':True,'runtimeTestedByReviewer':False,'newCustomResolverProposed':False},
   'artContext':{'mappingManifest':'redesign/art-production/manifest.json','mappingManifestSha256':art_manifest_hash,'raw':raw,'rawSha256':rawhash,'use':'Current catalogId mapping recorded; semantic theme judgment uses existing scene concept. This report does not independently approve unviewed image pixels.','changeRequested':False},
   'testedFun':False,'testedBalance':False,'independentOfReviewerA':True}
  if n.get('proposalId'):row['proposalId']=n['proposalId']
  if m['type']=='Learned Combo':
   row['evidence']['ultimateContext']={k:m.get(k) for k in ['activationMomentum','activationFocus','comboSlots','sequenceRequired','activationWindow','requirements','resolutionSteps','complexOperations','effectProgramCoverage']}
   row['evidence']['ultimateContext']['comboModeSha256']=sha(canonical(m.get('comboMode')))
   row['compatibility']['sourceDeclaredProgramCoverage']=m.get('effectProgramCoverage')
   row['compatibility']['implementationBlockedExplicitlyBySource']=m.get('effectProgramCoverage')=='blocked-complex'
   row['compatibility']['sharedPolicyReport']='combo-mode-source-context.json'
  if m['type']=='Fighter':row['compatibility']['scope']='Retained native Character abilities; no fighter rewrite. Ordinary-card ability limits do not silently replace them.'
  rows.append(row)
 verdicts=collections.Counter(x['verdict'] for x in rows)
 report={'reviewer':'B','batch':batch,'scope':{'firstOrdinal':start+1,'lastOrdinal':end,'count':len(rows)},'revision':MAN['revision'],'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceVerification':'source-verification.json','verdictScope':'Design recommendation only. Keep never means runtime implementation, publication readiness, tested fun or tested balance. Explicit source implementation gaps remain open.','method':'Individual design judgments with source rules/program evidence; shared primitives and simple archetype roles are expected. No matches or balance/fun tests run. Reviewer A judgments not read.','summary':dict(verdicts),'costCurve':dict(sorted(collections.Counter(x['evidence']['cost'] for x in rows if isinstance(x['evidence']['cost'],(int,float))).items())),'abilityCountCurve':dict(sorted(collections.Counter(len(x['evidence']['abilities']) for x in rows).items())),'cards':rows,'newVocabularyProposed':[],'parentIntegration':'Reports/proposals only. Parent reconciles and validates implementation. No source, mechanics or global writes.'}
 save(f'batch-{batch:02}-results.json',report)
 return report

def coverage():
 rs=[]
 for f in sorted(OUT.glob('batch-??-results.json')):
  d=json.loads(f.read_text(encoding='utf-8'));assert d['revision']==MAN['revision'];rs+=d['cards']
 assert len({x['catalogId'] for x in rs})==len(rs)
 for x in rs:assert x['source']['modelSha256']==sha(canonical(MODELS[x['ordinal']-1]))
 done={x['catalogId'] for x in rs}
 save('coverage.json',{'revision':MAN['revision'],'expected':646,'reviewed':len(rs),'remaining':646-len(rs),'verdicts':dict(collections.Counter(x['verdict'] for x in rs)),'completedBatches':[int(f.name[6:8]) for f in sorted(OUT.glob('batch-??-results.json'))],'reviewedIds':[x['catalogId'] for x in rs],'remainingIds':[x['sourceCatalogId'] for x in MODELS if x['sourceCatalogId'] not in done],'otherReviewerFindingsRead':False,'testedFun':False,'testedBalance':False})
 intake=json.loads((OUT/'review-intake.json').read_text(encoding='utf-8'))
 intake['semanticReviewsCompleted']=len(rs)
 intake['status']='review-in-progress' if len(rs)<646 else 'first-pass-individual-review-complete'
 intake['coverageReport']='coverage.json'
 save('review-intake.json',intake)
 return len(rs)

if __name__=='__main__':
 b=int(sys.argv[1]);d=assemble(b);count=coverage();print(json.dumps({'batch':b,'count':len(d['cards']),'summary':d['summary'],'totalReviewed':count}))
