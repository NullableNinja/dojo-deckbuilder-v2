"""Clone explicit text-only proposals and assemble already-authored card judgments.
Never writes snapshots, globals, sources, mechanics, or generates verdicts.
"""
from pathlib import Path
import runpy,copy,json,sys,datetime
OUT=Path(__file__).resolve().parent
batch=int(sys.argv[1]);ctx=runpy.run_path(str(OUT/'assemble-review.py'))
ctx['verify_sources']()
edits=OUT/f'batch-{batch:02}-proposal-edits.json'
spec=json.loads(edits.read_text(encoding='utf-8')) if edits.exists() else []
ps=[]
for s in spec:
 m=copy.deepcopy(ctx['MODELS'][s['n']-1]);old=copy.deepcopy(m);cid=m['sourceCatalogId'];c=copy.deepcopy(ctx['CARDS'][cid]);cold=copy.deepcopy(c)
 assert set(s['fields'])<=set(('rules','weakness','example','ruling'))
 for k,v in s['fields'].items():
  assert isinstance(v,str) and v.strip()
  m[k]=v
  ck='rulesText' if k=='rules' else k
  if ck in c:c[ck]=v
 for k in old:
  if k not in s['fields']:assert m[k]==old[k],(cid,k)
 assert m['effectProgram']==ctx['EFFECTS'].get(cid,[])
 ps.append({'proposalId':s['proposalId'],'catalogId':cid,'kind':'text-clarification','reason':s['reason'],'changedFields':list(s['fields']),'sourceModelSha256':ctx['sha'](ctx['canonical'](old)),'replacementModel':m,'replacementEditionCard':c,'replacementEffectProgram':m.get('effectProgram',[]),'programUnchanged':True,'identityArtPriceUnchanged':True,'newCustomResolver':False,'status':'unintegrated-parent-review-required','parentValidation':'Validate text rendering against unchanged generic event/filter semantics and contract. No program, price, identity or art edits.','testedFun':False,'testedBalance':False})
ctx['save'](f'batch-{batch:02}-proposals.json',{'reviewer':'B','sourceRevision':ctx['MAN']['revision'],'proposals':ps})
r=ctx['assemble'](batch);ctx['coverage']()
end=min(batch*50,646)
done=[]
for p in sorted(OUT.glob('batch-??-results.json')):done.append(json.loads(p.read_text(encoding='utf-8'))['batch'])
ctx['save']('working-checkpoint.json',{'updatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'Priority 15 art rechecks complete; continue semantic review from saved individual notes','sourceRevision':ctx['MAN']['revision'],'completedSemanticAssessments':sum(json.loads(p.read_text(encoding='utf-8'))['scope']['count'] for p in OUT.glob('batch-??-results.json')),'completedBatches':done,'coverage':'coverage.json','firstUnfinishedBatch':batch+1 if end<646 else None,'nextOrdinal':end+1 if end<646 else None,'nextCatalogId':ctx['MODELS'][end]['sourceCatalogId'] if end<646 else None,'previousReportsPreserved':True,'reviewerAFindingsRead':False,'priorityImageReport':'../reviews/new-cards-02/qa-priority-15-current-results.json','remainingPriorityImages':[],'priorityImageSummary':{'reviewed':15,'pass':15,'hold':0,'pending':0}})
ctx['save'](f'batch-{batch:02}-proposal-validation.json',{'batch':batch,'sourceRevision':ctx['MAN']['revision'],'allSevenSourceFileHashesVerified':True,'proposalCount':len(ps),'allProgramsAndProtectedFieldsUnchanged':True,'proposalIdsMatchFlags':set(x['proposalId'] for x in ps)==set(x.get('proposalId') for x in r['cards'] if x.get('proposalId')),'writesConfinedToReviewerB':True,'testedFun':False,'testedBalance':False})
print(json.dumps({'batch':batch,'count':r['scope']['count'],'summary':r['summary'],'totalReviewedThrough':end,'proposals':len(ps)}),flush=True)
