"""Read-only source/proof integrity check for Reviewer03's own report."""
import datetime, json
from render_review import ROOT, OUT, BG, Image, digest, scan
from PIL import ImageChops
report=json.loads((OUT/'results.json').read_text(encoding='utf-8'))
excluded=set(report['excludedOwnRepairCatalogIds'])
integrity=[]
for r in report['results']+report.get('supersededResults',[]):
    assert r['catalogId'] not in excluded
    raw=ROOT/r['file']; actual=digest(raw)
    assert actual==r['rawSha256'], 'Raw changed: '+r['file']
    im=Image.open(raw).convert('RGBA')
    for theme,color in zip(('light','dark'),BG):
        expected=Image.new('RGBA',im.size,color);expected.alpha_composite(im)
        proof=Image.open(ROOT/r['proofs'][theme]).convert('RGB')
        assert proof.size==im.size
        assert ImageChops.difference(expected.convert('RGB'),proof).getbbox() is None, r['file']+' proof mismatch'
    integrity.append({'file':r['file'],'sha256':actual,'rawUnchanged':True,'nativeLightDarkProofsExact':True})
latest={i['catalogId']:i for i in scan()}
latest_snapshot_at=datetime.datetime.now(datetime.timezone.utc).isoformat()
stale=[{'catalogId':r['catalogId'],'reviewed':r['file'],'latest':latest[r['catalogId']].get('file')}
       for r in report['results'] if latest[r['catalogId']].get('sha256')!=r['rawSha256']]
reviewed={r['catalogId'] for r in report['results']}
for ref in report['references']:
    assert digest(ROOT/ref['file'])==ref['rawSha256'],'Reference changed'
out={'auditedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),
     'latestSavedVersionSnapshotAt':latest_snapshot_at,
     'currentIdsReviewed':len(reviewed),'rawVersionsVerified':len(integrity),
     'scopeCount':len(latest),'absentIds':[k for k,v in latest.items() if not v.get('file')],
     'savedUnreviewedIds':[k for k,v in latest.items() if v.get('file') and k not in reviewed],
     'staleCurrentResults':stale,'excludedOwnRepairIdsHaveNoVerdict':True,
     'referenceHashesUnchanged':True,'rawsAndProofs':integrity}
(OUT/'integrity-audit.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in out.items() if k!='rawsAndProofs'}))
