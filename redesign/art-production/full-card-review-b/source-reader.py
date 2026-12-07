"""Read-only JSONL source reader; caches the verified immutable snapshot.

Requests select source fields or search current text. No verdicts, source
mutations, network access or execution of card text.
"""
from pathlib import Path
import json,sys,hashlib,re
OUT=Path(__file__).resolve().parent;ROOT=OUT.parents[2]
INPUT=ROOT/'redesign/art-production/review-inputs'
MAN=json.loads((INPUT/'manifest.json').read_text(encoding='utf-8'))
blob=(INPUT/'redesign__combat-v3__published-models.json').read_bytes()
assert hashlib.sha256(blob).hexdigest()==MAN['inputs'][0]['sha256']
MODELS=json.loads(blob)['models'];assert len(MODELS)==646
def emit(x):print(json.dumps(x,ensure_ascii=True),flush=True)
def selected(m,n,fields,trim=False):
 row={'n':n,'catalogId':m['sourceCatalogId']}
 for k in fields:
  v=m.get(k)
  if trim and k=='resolutionSteps' and isinstance(v,list):v=[s for s in v if not s.startswith(('Preflight ','Choose and bind all','Complete every selected'))]
  row[k]=v
 return row
emit({'ready':True,'revision':MAN['revision'],'models':646,'readOnly':True})
for line in sys.stdin:
 try:
  req=json.loads(line)
  if req.get('op')=='exit':emit({'closed':True});break
  fields=req.get('fields',['name','type','cost','zone','power','guard','focus','rules','abilities','effectProgram','flavor'])
  if req.get('op','slice')=='search':
   pattern=re.compile(req['pattern'],re.I);types=req.get('types');hits=[]
   for n,m in enumerate(MODELS,1):
    if types and m['type'] not in types:continue
    text=' '.join(json.dumps(m.get(k),ensure_ascii=True) for k in req.get('searchFields',['rules']))
    if pattern.search(text):hits.append(selected(m,n,fields,req.get('trim',False)))
   emit({'matches':len(hits),'cards':hits})
  else:
   for n in range(req['start'],min(req['end'],646)+1):emit(selected(MODELS[n-1],n,fields,req.get('trim',False)))
  emit({'requestComplete':True})
 except Exception as e:emit({'error':str(e)})
