"""Noncreative alpha proofs and incremental report for CON030–049 only."""
import hashlib
import importlib.util
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
SNAP = OUT/'con030-049-snapshot.json'
FINDINGS = OUT/'con030-049-findings.json'
RESULTS = OUT/'con030-049-results.json'
PROOFS = OUT/'proofs-con030-049'
SPEC = importlib.util.spec_from_file_location('existing_review_proof',OUT/'proof.py')
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)
M.PROOFS = PROOFS

def read(path, default):
    return json.loads(path.read_text(encoding='utf-8-sig')) if path.exists() else default

def save(path, data):
    path.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')

def prepare():
    prior = read(SNAP, {'cards':[]})
    by_id = {r['catalogId']:r for r in prior['cards']}
    changed = []
    for n in range(30,50):
        cid = f'DDB-CON-CORE-{n:03}'
        rel = f'redesign/full-library/art/ddb-con-core-{n:03}__art-v2.png'
        src = ROOT/rel
        if not src.exists():
            by_id[cid] = {'catalogId':cid,'version':2,'file':rel,'status':'awaiting-file'}
            continue
        digest = hashlib.sha256(src.read_bytes()).hexdigest()
        if by_id.get(cid,{}).get('rawSha256') == digest:
            continue
        row = M.make_proof(rel,cid+'-v2')
        assert digest == row['rawSha256'] == hashlib.sha256(src.read_bytes()).hexdigest(), f'File changing: {cid}'
        sidecar = read(src.with_suffix('.json'), {})
        row.update({'catalogId':cid,'version':2,'name':sidecar.get('name'),
            'brief':sidecar.get('artBrief'), 'productionPrompt':sidecar.get('prompt'),
            'status':'awaiting-visual-review','proofCreatedAt':datetime.now(timezone.utc).isoformat()})
        by_id[cid] = row
        changed.append(cid)
    save(SNAP, {'updatedAt':datetime.now(timezone.utc).isoformat(),
        'rendererMethod':'Pillow Image.alpha_composite: untouched raw RGBA onto opaque #f4f0e6 and #16232d at native pixel dimensions. Saved RGB composites are real alpha renders; pair is a LANCZOS viewing resize. No creative pixel/alpha repair. Alpha-zero hidden RGB is not a haze criterion.',
        'cards':[by_id[f'DDB-CON-CORE-{n:03}'] for n in range(30,50)]})
    print(json.dumps({'newProofs':changed,'awaitingFile':[r['catalogId'] for r in by_id.values() if r['status']=='awaiting-file']}))

def report():
    snap = read(SNAP,{'cards':[]})
    notes = read(FINDINGS,{})
    rows, pending, blockers = [], [], []
    for src in snap['cards']:
        cid = src['catalogId']
        if cid not in notes:
            pending.append({'catalogId':cid,'version':2,'status':src['status'],'file':src['file']})
            continue
        note = notes[cid]
        assert note['result'] in ['pass','hold'] and note['rawSha256']==src['rawSha256']
        assert hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest()==src['rawSha256'], f'Raw changed after inspection: {cid}'
        proof_paths = dict(src['proofs'])
        proof_paths.update(note.get('extraProofs',{}))
        assert all((ROOT/p).exists() for p in proof_paths.values())
        row = {'catalogId':cid,'name':src.get('name'),'file':src['file'],'version':2,'rawSha256':src['rawSha256'],
            'result':note['result'],'visuallyInspected':True,'inspectedAt':note['inspectedAt'],
            'inspectionBasis':'Opened this individual actual light/dark composite pair; native detail proofs additionally opened where listed. Compared visible art to approved material/cast references; sidecar prompt only supplies intended prop/cast context, never approval.',
            'findings':note['findings'],'checks':note['checks'],'proofs':proof_paths,'technicalEvidence':src['technical']}
        rows.append(row)
        if row['result']=='hold':
            blockers.append({'catalogId':cid,'version':2,'rawSha256':src['rawSha256'],'reason':note['blocker']})
    report = {'reviewer':'independent visual reviewer02', 'batch':'CON030–049 new v2 raws',
        'updatedAt':datetime.now(timezone.utc).isoformat(),'reviewComplete':len(rows)==20,
        'scope':'Art only; new batch report. All writes confined to reviews/new-cards-02/. Prior 17 results, global ledgers, assets/sidecars/card JSON/mechanics and Git untouched.',
        'rendererMethod':snap.get('rendererMethod'),'browserValidation':'Not used; actual saved RGBA composites explicitly authorized for this batch.',
        'references':'Same six approved references actually opened in prior batch; file paths and hashes in selection-snapshot.json references. No old-library re-audit.',
        'summary':{'reviewed':len(rows),'pass':sum(r['result']=='pass' for r in rows),'hold':sum(r['result']=='hold' for r in rows),'pending':20-len(rows)},
        'results':rows,'pending':pending,'blockers':blockers,
        'correctionRechecks':'CON020v3 / CON026v3 deferred until explicitly supplied; no version inferred from file existence.'}
    save(RESULTS,report)
    print(json.dumps({'report':RESULTS.name,'summary':report['summary'],'holds':[r['catalogId'] for r in rows if r['result']=='hold']}))

if __name__ == '__main__':
    if '--report-only' not in sys.argv:
        prepare()
    report()
