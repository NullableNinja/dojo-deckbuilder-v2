"""Review-only snapshots, noncreative composites and manual finding ledgers."""
import argparse
import hashlib
import json
import runpy
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[2]
HELPERS=runpy.run_path(str(OUT/'independent-proof.py'))

def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,data):p.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
def stamp():return datetime.now(timezone.utc).isoformat()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def identity(m):
    fields=[('catalogId','sourceCatalogId'),('name','name'),('rules','rules'),('artBrief','artBrief'),('cast','artCastIds')]
    return hashlib.sha256(json.dumps({a:m[b] for a,b in fields if b in m},ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

def prepare(batch):
    assert not (OUT/f'batch-{batch}.json').exists()
    ledger=read(OUT/'reviewed-id-ledger.json');queue=read(OUT/'remaining-queue.json')
    if not (OUT/'historical-original416-remaining-after03.json').exists():
        save(OUT/'historical-original416-remaining-after03.json',queue)
    current=read(ROOT/'redesign/art-production/independent-review-current.json')
    exported=read(ROOT/'redesign/artwork/manifest.json')
    assert exported['completeForAllJobs'] and exported['completeForAvailableJobs']
    assert sha(ROOT/'redesign/artwork/manifest.json')==current['sourceManifestSha256'],'Rerun parent queue calculator after normalization.'
    exports={e['catalogId']:e for e in exported['artworks']}
    # Pauli/reviewer03 own new candidates and repair versions already in their snapshots.
    external=set()
    def claims(value):
        if isinstance(value,dict):
            file=value.get('file') or value.get('selectedFile');digest=value.get('rawSha256') or value.get('sha256')
            if file and digest:external.add((file,digest))
            for v in value.values():claims(v)
        elif isinstance(value,list):
            for v in value:claims(v)
    for directory in OUT.glob('new-cards-*'):
        for p in directory.glob('*snapshot*.json'):claims(read(p))
    allpending=[]
    for e in current['pending']:
        raw=exports[e['catalogId']]
        prefix=e['catalogId'].split('-')[1]
        owned=prefix in {'ATK','DEF','DEQ','GEA','KAT','STA','WPN'} or e['catalogId']=='DDB-CMB-CORE-001'
        allpending.append({'catalogId':e['catalogId'],'name':e['name'],'selectedFile':e['file'],'sha256':e['rawSha256'],
            'category':raw['category'],'selectionSource':'Exact current normalized export source/hash; parent current-review calculator',
            'externalCandidateOwner':not owned or (e['file'],e['rawSha256']) in external})
    queue['remaining']=allpending;queue['snapshotAt']=stamp();queue['sourceManifestSha256']=current['sourceManifestSha256']
    queue['policy']='Current selected raw/hash pending queue only. Full existing-art scope restored across ATK/DEF/DEQ/GEA/KAT/STA/WPN and CMB001. New candidates and repair snapshots owned by Pauli/reviewer03 excluded from selection. Original416 queue archived.'
    queue['counts'].update({'currentExportTotal':len(exports),'currentPending':len(allpending),'remaining':len(allpending),'reviewed':len(ledger['entries'])})
    queue['liveRefreshNote']='Refresh via parent summarize-independent-review.mjs after completed normalization and before every batch. Exact hash identity only; superseded reviews remain historical evidence.'
    save(OUT/'remaining-queue.json',queue)
    models={m['sourceCatalogId']:m for m in read(ROOT/'redesign/combat-v3/published-models.json')['models']}
    registry=read(ROOT/'redesign/combat-v3/art-acceptance.json')['cards']
    policy=read(OUT/'review-policy.json') if (OUT/'review-policy.json').exists() else {}
    seen={x['sha256'] for x in ledger['entries']}
    ordered=sorted(enumerate(queue['remaining']),key=lambda t:(2 if t[1]['category']=='Fighter' else 0 if any(c in models[t[1]['catalogId']].get('artCastIds',[]) for c in ['ILL-ALICE','ILL-BOB']) else 1,t[0]))
    selected=[];duplicates=[]
    dest=OUT/f'proofs-batch-{batch}';dest.mkdir(exist_ok=True)
    for order,e in ordered:
        if e['externalCandidateOwner']:continue
        if policy.get('deferBob') and 'ILL-BOB' in models[e['catalogId']].get('artCastIds',[]):
            continue
        digest=sha(ROOT/e['selectedFile'])
        assert digest==e['sha256'],f'Current raw hash drift: {e["catalogId"]}'
        if digest in seen:
            duplicates.append({**e,'sha256':digest,'reason':'identical previously reviewed raw hash; requires catalog alias coverage record, never inherited current-mechanics approval'})
            continue
        m=models[e['catalogId']];accepted=registry.get(e['catalogId'])
        fm=bool(accepted and Path(e['selectedFile']).name==accepted['artFile'])
        hm=bool(accepted and digest==accepted.get('rawSha256'))
        mi=identity(m);im=bool(accepted and mi==accepted.get('modelArtIdentity'))
        ready='current-registered-selection' if fm and hm and im else 'informational-current-design-identity-mismatch' if fm and hm else 'informational-unregistered-legacy-selection'
        with Image.open(ROOT/e['selectedFile']) as opened:
            a=opened.convert('RGBA').getchannel('A');hist=a.histogram()
            technical={'size':list(opened.size),'mode':opened.mode,'alphaExtrema':list(a.getextrema()),'alphaBBox':list(a.getbbox()) if a.getbbox() else None,'zeroAlphaPixels':hist[0],'partialAlphaPixels':sum(hist[1:255])}
        n=len(selected)+1;name=f'{n:02}-{e["catalogId"]}.png'
        HELPERS['proof'](e['selectedFile'],dest/name,f'{batch}.{n:02} {e["catalogId"]} {e["name"]}')
        selected.append({**e,'sha256':digest,'technical':technical,'queueIndexAtStart':order,
            'currentCastIds':m.get('artCastIds',[]),'proof':f'redesign/art-production/reviews/proofs-batch-{batch}/{name}',
            'selectionReadiness':{'status':ready,'informationalOnly':True,'regenerationReason':False,'registryFileMatch':fm,'registryHashMatch':hm,'currentDesignIdentityMatch':im,'currentModelArtIdentity':mi,'registryModelArtIdentity':accepted.get('modelArtIdentity') if accepted else None}})
        seen.add(digest)
        if len(selected)==50:break
    assert selected
    bobnote='Bob-containing/mixed scenes deferred under user gate.' if policy.get('deferBob') else 'Existing Bob scenes individually compared directly with old approved card scenes; no new candidate approval inherited.'
    save(OUT/f'selection-snapshot-{batch}.json',{'batch':batch,'snapshotAt':stamp(),'sourceManifestSha256':current['sourceManifestSha256'],'selectionPolicy':queue['policy']+' Unique raw hashes; human scenes first. '+bobnote,'bobGateActive':policy.get('deferBob',False),'ledgerCountAtStart':len(ledger['entries']),'duplicatesSkipped':duplicates,'batchSelections':selected})
    print(json.dumps({'batch':batch,'count':len(selected),'ids':[e['catalogId'] for e in selected],'duplicates':len(duplicates)},indent=2))

def detail(batch,cid,box):
    e=next(x for x in read(OUT/f'selection-snapshot-{batch}.json')['batchSelections'] if x['catalogId']==cid)
    with Image.open(ROOT/e['selectedFile']) as im:w,h=im.size
    crop=tuple(round(x*(w if i%2==0 else h)) for i,x in enumerate(box))
    target=OUT/f'proofs-batch-{batch}'/f'{cid}-detail.png'
    HELPERS['proof'](e['selectedFile'],target,cid+' unmodified native detail',crop)
    print(str(target))

def finish(batch):
    assert not (OUT/f'batch-{batch}.json').exists(),'Never append a completed batch twice.'
    snap=read(OUT/f'selection-snapshot-{batch}.json')
    note_file=OUT/f'notes-{batch}.json'
    if not note_file.exists():
        parts=sorted(OUT.glob(f'notes-{batch}-part-*.json'))
        assert parts,'Manual visual observations required.'
        save(note_file,[e for p in parts for e in read(p)])
    notes=read(note_file)
    byid={e['catalogId']:e for e in notes}
    assert len(byid)==len(notes)==len(snap['batchSelections'])
    results=[]
    for e in snap['batchSelections']:
        cid=e['catalogId'];n=byid[cid]
        assert sha(ROOT/e['selectedFile'])==e['sha256'],f'Raw changed: {cid}'
        assert all(n.get(k) for k in ['anatomy','styleAndCast','alpha','framing'])
        issues=n.get('issues',[]);types={x['type'] for x in issues};status='hold' if issues else 'pass'
        r={**e,'status':status,'visualStatus':status,
           'anatomyStatus':'hold' if 'anatomy' in types else 'pass',
           'styleAndCastStatus':'hold' if types & {'style','cast'} else 'pass',
           'alphaStatus':'hold' if 'alpha' in types else 'pass',
           'framingStatus':'hold' if 'framing' in types else 'pass',
           'findings':{k:n[k] for k in ['anatomy','styleAndCast','alpha','framing']},
           'visualInspection':'Individually opened actual raw alpha composites on ivory and dark navy. Questionable anatomy/alpha additionally examined at native detail. Findings are manual visual observations, never metadata-derived passes.',
           'approvalEffect':'None. Visual/style pass does not approve new mechanics. Selection-readiness-only discrepancies are informational and are not regeneration requests.',
           'regenerationRequestedForReadiness':False}
        if issues:r['visualIssues']=issues
        d=OUT/f'proofs-batch-{batch}'/f'{cid}-detail.png'
        if d.exists():r['detailProof']=str(d.relative_to(ROOT)).replace('\\','/')
        assert (ROOT/r['proof']).exists()
        results.append(r)
    holds=[x for x in results if x['status']=='hold'];now=stamp()
    report={'batch':batch,'role':'Independent visual review only','reviewedAt':now,'snapshotAt':snap['snapshotAt'],
        'scope':'Exact current-selected existing raw/hash versions at batch snapshot; reports/proofs/ledger only. No pixels, sidecars, global manifests, card data, mechanics, engine, layout or Git state altered.',
        'method':{'selection':snap['selectionPolicy'],'composites':'Pillow RGBA alpha_composite over #f4f0e6 and #16232d; noncreative contain/downsample and optional native crops. Every selected composite opened for manual inspection.',
                  'alpha':'RGB beneath alpha zero is invisible, never grounds for a hold. Actual visible haze/fringe/background is distinct from localized overlap/contact shadows.',
                  'references':'Old approved Bob card scenes attacks/art/002-art-v1.png and full-library/art/ddb-atk-core-007__art-v3.png are PRIMARY; Bob master supporting only. Alice, anonymous-form and paper-dummy masters plus accepted WPN004v2 materials. Each existing Bob scene individually assessed against old scene anchors when not deferred by the recorded gate.',
                  'readiness':'Informational only; visually passing legacy art receives no request to regenerate because mechanics/acceptance identity changed.',
                  'integrity':'Every selected raw hash checked again unchanged when saving this report.'},
        'counts':{'reviewed':len(results),'visualPass':len(results)-len(holds),'visualHold':len(holds),'selectionReadiness':dict(Counter(x['selectionReadiness']['status'] for x in results))},
        'flaggedCatalogIds':[x['catalogId'] for x in holds],'results':results}
    ledger=read(OUT/'reviewed-id-ledger.json');queue=read(OUT/'remaining-queue.json')
    hashes={x['sha256'] for x in ledger['entries']}
    assert all(x['sha256'] not in hashes for x in results)
    ledger['entries'] += [{'catalogId':x['catalogId'],'selectedFile':x['selectedFile'],'sha256':x['sha256'],'batch':batch,'status':x['status'],'visualStatus':x['status'],'selectionReadiness':x['selectionReadiness']['status'],'readinessRegenerationReason':False,'report':f'redesign/art-production/reviews/batch-{batch}.json'} for x in results]
    ledger['reviewedCatalogIds']=list(dict.fromkeys(x['catalogId'] for x in ledger['entries']))
    ledger['updatedAt']=now
    ledger['statusMeaning']='Visual findings only; never publication approvals. Selection-readiness information does not request regeneration of visually passing legacy art.'
    reviewed={(x['catalogId'],x['sha256']) for x in results}
    queue['remaining']=[x for x in queue['remaining'] if (x['catalogId'],x['sha256']) not in reviewed]
    for x in holds:
        queue['recheckQueue'].append({'catalogId':x['catalogId'],'heldFile':x['selectedFile'],'heldSha256':x['sha256'],'reason':x['visualIssues'],'status':'parent owns visual repair; review new replacement hash only','report':f'redesign/art-production/reviews/batch-{batch}.json'})
    queue['counts']['reviewed']=len(ledger['entries']);queue['counts']['remaining']=len(queue['remaining']);queue['counts']['heldForProducerRecheck']=len(queue['recheckQueue'])
    queue['updatedAt']=now;queue.setdefault('batchHistory',[]).append(batch)
    queue['policyClarification']='Current selected hashes only. Historical superseded evidence preserved. Visual-only holds go to parent; selection-readiness-only discrepancies never request regeneration. Do not recheck unchanged held versions or duplicate Pauli/reviewer03 candidate ownership.'
    assert not {(x['catalogId'],x['sha256']) for x in ledger['entries']} & {(x['catalogId'],x['sha256']) for x in queue['remaining']}
    assert len({x['sha256'] for x in ledger['entries']})==len(ledger['entries'])
    save(OUT/f'batch-{batch}.json',report);save(OUT/'reviewed-id-ledger.json',ledger);save(OUT/'remaining-queue.json',queue)
    print(json.dumps({'batch':batch,'reviewed':len(results),'pass':len(results)-len(holds),'hold':len(holds),'flagged':report['flaggedCatalogIds'],'ledger':len(ledger['entries']),'remaining':len(queue['remaining'])},indent=2))

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('command',choices=['prepare','finish','detail']);ap.add_argument('batch');ap.add_argument('--id');ap.add_argument('--box',nargs=4,type=float)
    a=ap.parse_args()
    if a.command=='prepare':prepare(a.batch)
    elif a.command=='detail':detail(a.batch,a.id,a.box)
    else:finish(a.batch)
