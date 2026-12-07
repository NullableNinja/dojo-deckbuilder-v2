"""Finalize manually assessed batch five; no gameplay/source mutations."""
from pathlib import Path
import runpy,copy,json,datetime,collections
OUT=Path(__file__).resolve().parent
ctx=runpy.run_path(str(OUT/'assemble-review.py'))
ctx['verify_sources']()
m=copy.deepcopy(ctx['MODELS'][228]);cid=m['sourceCatalogId']
c=copy.deepcopy(ctx['CARDS'][cid]);old=copy.deepcopy(m)
assert cid=='DDB-CON-CORE-001'
m['rules']='When you use this: if you have 1 or fewer cards in hand, draw 2 cards and gain 1 Focus.'
m['weakness']='Both effects require the shared declaration-time hand-size check to pass. One use, then back to the box.'
c['rulesText']=m['rules']
if 'weakness' in c:c['weakness']=m['weakness']
for k in old:
 if k not in ('rules','weakness'):assert old[k]==m[k],k
assert m['effectProgram']==ctx['EFFECTS'][cid]
ctx['save']('batch-05-proposals.json',{'reviewer':'B','sourceRevision':ctx['MAN']['revision'],'proposals':[{'proposalId':'B-CON001-TEXT','catalogId':cid,'kind':'text-clarification','reason':'Group draw and Focus under the existing shared hand-size predicate and remove the inaccurate once-per-turn weakness; R34 Consumable use already returns the card to the box.','changedFields':['rules','weakness'],'replacementModel':m,'replacementEditionCard':c,'replacementEffectProgram':m['effectProgram'],'programUnchanged':True,'identityArtPriceUnchanged':True,'status':'unintegrated-parent-review-required','parentValidation':'Confirm the shared renderer displays the same declaration-time hand count as the unchanged predicate. No added limit or resolver.','testedFun':False,'testedBalance':False}]})
r=ctx['assemble'](5);cv=ctx['coverage']()
ctx['save']('working-checkpoint.json',{'updatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'Priority 15 art rechecks complete; semantic batches 1-5 saved; continue batch 6','sourceRevision':ctx['MAN']['revision'],'completedSemanticAssessments':250,'completedBatches':[1,2,3,4,5],'coverage':'coverage.json','firstUnfinishedBatch':6,'nextOrdinal':251,'nextCatalogId':ctx['MODELS'][250]['sourceCatalogId'],'previousReportsPreserved':True,'reviewerAFindingsRead':False,'priorityImageReport':'../reviews/new-cards-02/qa-priority-15-current-results.json','remainingPriorityImages':[],'priorityImageSummary':{'reviewed':15,'pass':15,'hold':0,'pending':0}})
print(json.dumps({'batch':5,'summary':r['summary'],'reviewed':250,'proposals':1,'sourceHashesVerified':True}),flush=True)
