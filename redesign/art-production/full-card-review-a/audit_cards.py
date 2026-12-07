"""Read-only latest-main card inputs; reviewer A reports only. Verdicts require manual notes."""
import argparse
import hashlib
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[2]
INPUT=ROOT/'redesign/art-production/review-inputs'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,d):p.write_text(json.dumps(d,indent=2,ensure_ascii=True)+'\n',encoding='utf-8')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def object_hash(x):return hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def stamp():return datetime.now(timezone.utc).isoformat()
def sources():
    manifest=read(INPUT/'manifest.json')
    for e in manifest['inputs']:assert digest(ROOT/e['file'])==e['sha256'],e['file']
    models=read(INPUT/'redesign__combat-v3__published-models.json')['models']
    cards={c['catalogId']:c for c in read(INPUT/'content__editions__second-printing__cards.json')['cards']}
    programs=read(INPUT/'content__editions__second-printing__effects.json')['programs']
    assert len(models)==len(cards)==646
    assert len({m['sourceCatalogId'] for m in models})==646
    assert set(cards)=={m['sourceCatalogId'] for m in models}
    for m in models:
        c=cards[m['sourceCatalogId']]
        for a,b in [('name','name'),('cost','fpCost'),('rules','rulesText'),('flavor','flavorText')]:assert m.get(a)==c.get(b),(m['sourceCatalogId'],a)
        assert m.get('effectProgram',[])==programs.get(m['sourceCatalogId'],[]),m['sourceCatalogId']
    return manifest,models,cards,programs

def prepare(batch):
    manifest,models,cards,programs=sources()
    assert not (OUT/f'batch-{batch}.json').exists()
    reviewed=read(OUT/'reviewed-id-ledger.json')['entries'] if (OUT/'reviewed-id-ledger.json').exists() else []
    seen={x['catalogId'] for x in reviewed}
    selected=[m for m in models if m['sourceCatalogId'] not in seen][:50]
    assert selected
    art={x['catalogId']:x for x in read(ROOT/'redesign/art-production/independent-review-current.json')['cards']}
    snap={'batch':batch,'snapshotRevision':manifest['revision'],'sourceManifestSha256':digest(INPUT/'manifest.json'),'snapshotAt':stamp(),
      'selection':'Source order, unique catalog IDs, all646 independently. No reviewer B verdicts consulted. Snapshot mechanics only; current artwork mapped by catalogId.',
      'cards':[{'catalogId':m['sourceCatalogId'],'modelSha256':object_hash(m),'model':m,'edition':cards[m['sourceCatalogId']],
                'effectProgram':programs.get(m['sourceCatalogId'],[]),'currentArtwork':art.get(m['sourceCatalogId'])} for m in selected]}
    save(OUT/f'selection-snapshot-{batch}.json',snap)
    save(OUT/'remaining-queue.json',{'revision':manifest['revision'],'reviewed':len(reviewed),'remaining':[{'catalogId':m['sourceCatalogId'],'name':m['name'],'type':m['type']} for m in models if m['sourceCatalogId'] not in seen]})
    save(OUT/'source-verification.json',{'verifiedAt':stamp(),'revision':manifest['revision'],'cardCount':646,'inputHashesVerified':manifest['inputs'],'uniqueModelAndEditionIds':True,'modelEditionNameCostRulesFlavorMatch':True,'modelAndEditionEffectProgramsMatch':True,
      'currentGameplayAuthority':'The supplied latest-main snapshots, not frozen art-branch models. Current guidelines R1-R46 amend the older generic prompt; specific authoring-contract status definitions govern the ten combat statuses.',
      'downloadsPromptCompared':'C:/Users/Thoma/Downloads/chatgpt-card-rewrite-prompt.md is text-identical to the supplied docs prompt snapshot.',
      'reads':'Complete authoring contract, both cardwriting guides, user Downloads prompt, supplied core-rule chapters/rulings/glossary/house rules read. Every card and paired program is individually assessed in batches; parsing/source parity alone is never a design verdict.',
      'sourceParityIsNot':'No runtime, balance, gameplay or visual acceptance claim.'})
    print(json.dumps({'batch':batch,'count':len(selected),'first':selected[0]['sourceCatalogId'],'last':selected[-1]['sourceCatalogId']}))

def show(batch,part):
    s=read(OUT/f'selection-snapshot-{batch}.json')
    for r in s['cards'][(part-1)*10:part*10]:
        m=r['model'];c=r['edition']
        fields=['sourceCatalogId','name','type','cost','focus','zone','power','guard','tags','archetypes','rules','flavor','abilities','effectProgram','costCheck','pricingException','decision','weakness','stats','requirement']
        print(json.dumps({**{k:m[k] for k in fields if k in m},'rarity':c.get('rarity')},ensure_ascii=True))

def finish(batch):
    manifest,models,cards,programs=sources();s=read(OUT/f'selection-snapshot-{batch}.json')
    assert not (OUT/f'batch-{batch}.json').exists()
    notes=[x for p in sorted(OUT.glob(f'notes-{batch}-part-*.json')) for x in read(p)]
    assert len(notes)==len(s['cards'])==len({x['catalogId'] for x in notes})
    byid={x['catalogId']:x for x in notes};results=[];proposals=[]
    for row in s['cards']:
        n=byid[row['catalogId']]
        assert n['verdict'] in {'retain','clarify','remake','scope-flag'}
        assert all(n.get(k) for k in ['reason','playChoicesAndCounterplay','funAssessment'])
        r={'catalogId':row['catalogId'],'name':row['model']['name'],'type':row['model']['type'],'sourceRevision':manifest['revision'],'sourceModelSha256':row['modelSha256'],
           'currentRules':row['model'].get('rules'),'currentCost':row['model'].get('cost'),'currentZone':row['model'].get('zone'),'currentArtwork':row.get('currentArtwork'),**n,
           'evidenceStatus':'Independent design judgment from supplied text/data, not a played match or balance test.'}
        if n['verdict'] in {'clarify','remake'}:
            assert n.get('proposedReplacement'),'Concrete data required for a recommended change.'
            proposals.append({'catalogId':row['catalogId'],'baseRevision':manifest['revision'],'baseModelSha256':row['modelSha256'],'preserve':['sourceCatalogId','id','name','flavor','artFile','artBrief','artCastIds'],'proposedReplacement':n['proposedReplacement'],'reason':n['reason'],'integration':'Parent only; validate through current shared compiler and engine tests. No per-card resolver.'})
        results.append(r)
    old=read(OUT/'reviewed-id-ledger.json') if (OUT/'reviewed-id-ledger.json').exists() else {'entries':[]}
    seen={x['catalogId'] for x in old['entries']};assert not seen & set(byid)
    old['entries'] += [{'catalogId':r['catalogId'],'sourceModelSha256':r['sourceModelSha256'],'batch':batch,'verdict':r['verdict'],'report':f'redesign/art-production/full-card-review-a/batch-{batch}.json'} for r in results]
    old.update({'revision':manifest['revision'],'updatedAt':stamp(),'independence':'Reviewer B reports not consulted before first pass completion.'})
    report={'reviewer':'A','batch':batch,'revision':manifest['revision'],'reviewedAt':stamp(),'methodology':'methodology.json','counts':dict(Counter(r['verdict'] for r in results)),
      'reviewed':len(results),'costCurve':dict(Counter(str(r['currentCost']) for r in results)),'newSharedVocabularyProposed':[],
      'abilityCounts':dict(Counter(str(len(r['model'].get('abilities',[]))) for r in s['cards'])),
      'effectsPerCard':dict(Counter(str(sum(len(a.get('do',[])) for a in r['model'].get('abilities',[]))) for r in s['cards'])),
      'effectCountingMethod':'Count authored do instructions; chooseOne counts as one choice instruction, not the sum of mutually exclusive options.',
      'proposedChangeIds':[r['catalogId'] for r in results if r['verdict'] in {'clarify','remake'}],
      'balanceWatchIds':[r['catalogId'] for r in results if r.get('balanceHypothesis')],
      'validation':'Source hashes, unique IDs and model/edition/program parity checked. No runtime simulation or balance trial performed; recommendations remain design hypotheses pending parent integration.',
      'results':results}
    save(OUT/f'batch-{batch}.json',report);save(OUT/f'proposed-replacements-{batch}.json',{'batch':batch,'revision':manifest['revision'],'proposals':proposals});save(OUT/'reviewed-id-ledger.json',old)
    remaining=[{'catalogId':m['sourceCatalogId'],'name':m['name'],'type':m['type']} for m in models if m['sourceCatalogId'] not in seen|set(byid)]
    save(OUT/'remaining-queue.json',{'revision':manifest['revision'],'reviewed':len(old['entries']),'remainingCount':len(remaining),'remaining':remaining})
    print(json.dumps({'batch':batch,'counts':report['counts'],'reviewedTotal':len(old['entries']),'remaining':len(remaining)}))

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('command',choices=['prepare','show','finish']);ap.add_argument('batch');ap.add_argument('--part',type=int,default=1);a=ap.parse_args()
    if a.command=='prepare':prepare(a.batch)
    elif a.command=='show':show(a.batch,a.part)
    else:finish(a.batch)
