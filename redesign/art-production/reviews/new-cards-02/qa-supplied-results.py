"""Serialize only independently viewed findings; keep supplied batches disjoint."""
import hashlib
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
NOTES=OUT/'qa-supplied-findings.json'
GROUPS=['qa-cmb037-050-v2','qa-con054-058-v3','qa-bob033-034-036-v3','qa-production-repairs-03','qa-parent-completion']

def read(path,default):
 return json.loads(path.read_text(encoding='utf-8-sig')) if path.exists() else default

def record(group,filename,result,findings,checks=None,extraProofs=None,**fields):
 snap=read(OUT/f'{group}-snapshot.json',{})
 src=next(r for r in snap['cards'] if r.get('filename')==filename)
 assert result in ['pass','hold']
 assert hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest()==src['rawSha256']
 notes=read(NOTES,{})
 notes[filename]={'rawSha256':src['rawSha256'],'result':result,'findings':findings,'checks':checks or {'materialAndCast':'pass','anatomy':'pass or not applicable as described','transparentIsolation':'pass','fullFraming':'pass','significantUnintendedProps':'pass'},'extraProofs':extraProofs or {},'inspectedAt':datetime.now(timezone.utc).isoformat(),**fields}
 NOTES.write_text(json.dumps(notes,indent=2)+'\n')

def main():
 notes=read(NOTES,{})
 for group in GROUPS:
  path=OUT/f'{group}-snapshot.json'
  if not path.exists():continue
  snap=read(path,{})
  rows=[];pending=[]
  for src in snap['cards']:
   note=notes.get(src.get('filename',''))
   if not note:
    pending.append({'catalogId':src['catalogId'],'file':src['file'],'version':src['version'],'status':'awaiting-file' if 'rawSha256' not in src else 'awaiting-individual-visual-review'});continue
   assert note['rawSha256']==src['rawSha256']==hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest(),f'Raw changed after inspection: {src["file"]}'
   proofs={**src['proofs'],**note['extraProofs']}
   assert all((ROOT/p).exists() for p in proofs.values())
   row={k:src.get(k) for k in ['catalogId','name','file','filename','version','rawSha256']}
   row.update({'result':note['result'],'visuallyInspected':True,'inspectedAt':note['inspectedAt'],'findings':note['findings'],'checks':note['checks'],'proofs':proofs,'technicalEvidence':src.get('technical'),'inspectionBasis':note.get('inspectionBasis','Individually opened actual saved light/dark alpha composites; native details/comparisons also opened where listed. No visual pass inferred from sidecar or existence.')})
   for key in ['oldTarget','repairRequest']:
    if key in src:row[key]=src[key]
   if 'comparisonFindings' in note:row['comparisonFindings']=note['comparisonFindings']
   rows.append(row)
  report={'reviewer':'independent visual reviewer02','batch':group,'updatedAt':datetime.now(timezone.utc).isoformat(),'reviewComplete':not pending,'rendererMethod':snap['rendererMethod'],'summary':{'reviewed':len(rows),'pass':sum(r['result']=='pass' for r in rows),'hold':sum(r['result']=='hold' for r in rows),'pending':len(pending)},'results':rows,'pending':pending,'blockers':[{'catalogId':r['catalogId'],'filename':r['filename'],'rawSha256':r['rawSha256'],'reason':r['findings'][-1]} for r in rows if r['result']=='hold'],'scope':'Independent art review only. Writes confined to reviewer02 reports/helpers/proofs. No globals, raw/sidecar/card/mechanics or Git changes. Earlier batch reports preserved.'}
  (OUT/f'{group}-results.json').write_text(json.dumps(report,indent=2)+'\n')
  print(json.dumps({'batch':group,**report['summary']}))
  if group=='qa-cmb037-050-v2':
   gate=next((r for r in rows if r['catalogId']=='DDB-CMB-CORE-040'),None)
   if gate:
    refs=read(OUT/'bob-style-audit-snapshot.json',{})['primaryReferences']
    for ref in refs:assert hashlib.sha256((ROOT/ref['file']).read_bytes()).hexdigest()==ref['rawSha256']
    (OUT/'qa-cmb040-v2-style-gate.json').write_text(json.dumps({'reviewer':'independent visual reviewer02','result':gate['result'],'candidate':gate,'primaryReferences':refs,'rendererMethod':snap['rendererMethod'],'masterRole':'Not primary approval evidence; actual old002 and old007 scenes directly compared.','scope':'This exact CMB040 raw only; every other Bob scene still requires its own independent visual review.'},indent=2)+'\n')

if __name__=='__main__':main()
