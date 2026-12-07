"""Snapshot fifty queued human scenes without approving production selections."""
import hashlib
import json
import runpy
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
PROOFS = OUT/'proofs-batch-02'
PROOFS.mkdir(exist_ok=True)
HELPERS = runpy.run_path(str(OUT/'independent-proof.py'))

def read(p):
    return json.loads((ROOT/p).read_text(encoding='utf-8-sig'))

def identity(m):
    # Same defined fields/order as modelArtIdentity in art-registry.mjs.
    fields = [('catalogId','sourceCatalogId'),('name','name'),('rules','rules'),('artBrief','artBrief'),('cast','artCastIds')]
    value = {a:m[b] for a,b in fields if b in m}
    return hashlib.sha256(json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

def main():
    queue = read('redesign/art-production/reviews/remaining-queue.json')
    ledger = read('redesign/art-production/reviews/reviewed-id-ledger.json')
    models = {m['sourceCatalogId']:m for m in read('redesign/combat-v3/published-models.json')['models']}
    registry = read('redesign/combat-v3/art-acceptance.json')['cards']
    seen = {(x['catalogId'],x['selectedFile'],x['sha256']) for x in ledger['entries']}
    seen_hashes = {x['sha256'] for x in ledger['entries']}
    ordered = sorted(enumerate(queue['remaining']),key=lambda t:(0 if any(c in models[t[1]['catalogId']].get('artCastIds',[]) for c in ['ILL-ALICE','ILL-BOB']) else 1,t[0]))
    selected=[]
    skipped=[]
    for order,e in ordered:
        cid=e['catalogId']
        if cid=='DDB-CON-CORE-008':
            continue
        raw=ROOT/e['selectedFile']
        digest=hashlib.sha256(raw.read_bytes()).hexdigest()
        key=(cid,e['selectedFile'],digest)
        if key in seen or digest in seen_hashes:
            skipped.append({'catalogId':cid,'selectedFile':e['selectedFile'],'sha256':digest,'reason':'already reviewed identical selected raw hash'})
            continue
        m=models[cid]
        accepted=registry.get(cid)
        mid=identity(m)
        reg_file_match=bool(accepted and Path(e['selectedFile']).name==accepted['artFile'])
        reg_hash_match=bool(accepted and digest==accepted.get('rawSha256'))
        identity_match=bool(accepted and mid==accepted.get('modelArtIdentity'))
        if reg_file_match and reg_hash_match and identity_match:
            readiness='current-registered-selection'
            reason='Existing registry file/hash and current design identity match. Independent visual verdict below does not create or renew acceptance.'
        elif accepted and reg_file_match and reg_hash_match:
            readiness='hold-current-design-identity-mismatch'
            reason='Queued raw matches old registry file/hash, but registry modelArtIdentity does not match current published model. Visual/style pass cannot approve this selection for current mechanics.'
        else:
            readiness='hold-unregistered-legacy-selection'
            reason='Queued existing raw has no matching current registry acceptance. It is reviewed for visual quality only; legacy/v1 art is not accepted for current mechanics by this report.'
        with Image.open(raw) as im:
            a=im.convert('RGBA').getchannel('A');hist=a.histogram()
            technical={'size':list(im.size),'mode':im.mode,'alphaExtrema':list(a.getextrema()),'alphaBBox':list(a.getbbox()) if a.getbbox() else None,'zeroAlphaPixels':hist[0],'partialAlphaPixels':sum(hist[1:255])}
        record={**e,'sha256':digest,'technical':technical,'queueIndexAtStart':order,
            'currentCastIds':m.get('artCastIds',[]),'currentArtBrief':m.get('artBrief'),
            'selectionReadiness':{'status':readiness,'reason':reason,'registryFileMatch':reg_file_match,'registryHashMatch':reg_hash_match,'currentDesignIdentityMatch':identity_match,'currentModelArtIdentity':mid,'registryModelArtIdentity':accepted.get('modelArtIdentity') if accepted else None,'currentModelArtFile':m.get('artFile'),'currentArtNeedsRevision':m.get('artNeedsRevision')}}
        selected.append(record)
        seen_hashes.add(digest)
        if len(selected)==50:
            break
    assert len(selected)==50
    for n,e in enumerate(selected,1):
        name=f'{n:02}-{e["catalogId"]}.png'
        HELPERS['proof'](e['selectedFile'],PROOFS/name,f'{n:02} {e["catalogId"]} {e["name"]}')
        e['proof']='redesign/art-production/reviews/proofs-batch-02/'+name
    snap={'snapshotAt':datetime.now(timezone.utc).isoformat(),'batch':'02','selectionPolicy':'Next fifty unique existing selected raw hashes from remaining queue, stable order with human Alice/Bob scenes prioritized. No new candidates inserted. CON008v3 excluded from recheck.',
          'sourceQueueCounts':queue['counts'],'sourceLedgerEntries':len(ledger['entries']),'skippedReviewedHashDuplicates':skipped,'batchSelections':selected}
    (OUT/'selection-snapshot-02.json').write_text(json.dumps(snap,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'selected':len(selected),'skippedDuplicates':skipped,'ids':[e['catalogId'] for e in selected],'readinessCounts':{s:sum(e['selectionReadiness']['status']==s for e in selected) for s in sorted({e['selectionReadiness']['status'] for e in selected})}},indent=2))

if __name__=='__main__':
    main()
