"""Independent Reviewer03 noncreative QA. Never writes source art or export assets."""
import datetime, hashlib, json, pathlib, sys
sys.path.insert(0, r'C:\Users\Thoma\.codex\tmp\paperfu-repairs-03-pythonlibs')
from PIL import Image, ImageChops, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parents[4]
OUT = pathlib.Path(__file__).resolve().parent
PROD = ROOT/'redesign/art-production/forge-poses-25'
BG = {'light':'#f4f0e6','dark':'#16232d'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def rel(p):return p.relative_to(ROOT).as_posix()
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,v):p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
def render(file, canvas=False, box=None, label=None):
 p=ROOT/file; h=sha(p); im=Image.open(p).convert('RGBA'); a=im.getchannel('A'); hist=a.histogram()
 visible=a.point(lambda x:255 if x>16 else 0).getbbox()
 technical={'size':list(im.size),'mode':im.mode,'alphaExtrema':list(a.getextrema()),'alphaBounds':list(a.getbbox()) if a.getbbox() else None,'visibleAlphaBounds':list(visible) if visible else None,'zeroAlphaPixels':hist[0],'partialAlphaPixels':sum(hist[1:255]),'edgeMaxAlpha':{'top':a.crop((0,0,im.width,1)).getextrema()[1],'bottom':a.crop((0,im.height-1,im.width,im.height)).getextrema()[1],'left':a.crop((0,0,1,im.height)).getextrema()[1],'right':a.crop((im.width-1,0,im.width,im.height)).getextrema()[1]}}
 registration=None
 if canvas:
  scale=min(1536/im.width,1152/im.height,1); s=(round(im.width*scale),round(im.height*scale)); offset=((1536-s[0])//2,(1152-s[1])//2)
  padded=Image.new('RGBA',(1536,1152));padded.alpha_composite(im.resize(s,Image.Resampling.LANCZOS) if s!=im.size else im,offset);im=padded
  vb=im.getchannel('A').point(lambda x:255 if x>16 else 0).getbbox()
  registration={'canvas':[1536,1152],'scale':scale,'offset':list(offset),'visibleAlphaBounds':list(vb),'bottomCenterAnchor':{'x':round((vb[0]+vb[2])/2/1536,6),'y':round(vb[3]/1152,6)},'productionExport':False}
 if box:im=im.crop(box)
 folder=OUT/'proofs';folder.mkdir(exist_ok=True)
 stem=(label or p.stem)+'--'+h[:12]+('-canvas' if canvas else '')+('-detail' if box else '')
 proofs={};comps=[]
 for theme,bg in BG.items():
  c=Image.new('RGBA',im.size,bg);c.alpha_composite(im);c=c.convert('RGB');q=folder/(stem+'-'+theme+'.png');c.save(q);proofs[theme]=rel(q);comps.append(c)
 if box: w,ht=im.size
 else:w,ht=768,576
 pair=Image.new('RGB',(2*w,ht+24),'#dedbd3');draw=ImageDraw.Draw(pair)
 for i,c in enumerate(comps):
  c=c.copy();c.thumbnail((w,ht),Image.Resampling.LANCZOS);pair.paste(c,(i*w+(w-c.width)//2,24+(ht-c.height)//2));draw.text((i*w+6,6),p.stem+' '+list(BG)[i].upper(),fill='#16232d')
 q=folder/(stem+'-pair.png');pair.save(q);proofs['pair']=rel(q)
 assert sha(p)==h,'Source changed during proof rendering'
 return {'file':file,'rawSha256':h,'technical':technical,'proofs':proofs,'registration':registration,'crop':box,'renderedAt':now()}
def baseline():
 inv=read(PROD/'source-inventory.json'); rows=[]
 for s in inv['existingSprites']:
  rows.append({'actorId':'ILL-'+s['actor'].upper(),'poseId':s['pose'],'file':s['png'],'sha256':sha(ROOT/s['png']),'expectedSha256':s['pngSha256'],'matchesProducerPreexistingHash':sha(ROOT/s['png'])==s['pngSha256']})
 d={'capturedAt':now(),'count':len(rows),'changed': [x for x in rows if not x['matchesProducerPreexistingHash']],'files':rows};save(OUT/'existing-72-baseline.json',d);print(json.dumps({'count':len(rows),'changed':d['changed']}))
def pilots():
 idx=read(PROD/'pilot-review-index.json');out=[]
 for p in idx['pilots']:
  d=read(ROOT/p['provenance']);e=render(p['file'],canvas=True);e.update({'id':p['id'],'actorId':'ILL-'+p['actor'].upper(),'actor':p['actor'],'poseId':p['pose'],'version':1,'sidecar':p['provenance'],'nearestExistingPoseIds':d['nearestExistingPoseIds'],'producerNoveltyClaim':d['dedupDifference'],'producerRawHashMatches':e['rawSha256']==p['rawSha256']});out.append(e)
 save(OUT/'pilot-evidence.json',{'createdAt':now(),'method':'Pillow source RGBA alpha-composited on #f4f0e6 and #16232d. Full-source contain/center simulation on 1536x1152 without cropping or upscaling. Native RGB composites saved losslessly; labeled pair downsampled only for inspection. No source edits or production export.','pilots':out});print(json.dumps([{'id':e['id'],'rawSha256':e['rawSha256'],'proofs':e['proofs'],'registration':e['registration'],'technical':e['technical']} for e in out]))
def verify():
 ev=read(OUT/'pilot-evidence.json');checks=[]
 for e in ev['pilots']:
  im=Image.open(ROOT/e['file']).convert('RGBA');padded=Image.new('RGBA',(1536,1152));padded.alpha_composite(im,tuple(e['registration']['offset']));themes={}
  for t,bg in BG.items():
   expected=Image.new('RGBA',padded.size,bg);expected.alpha_composite(padded);actual=Image.open(ROOT/e['proofs'][t]).convert('RGB');themes[t]=ImageChops.difference(expected.convert('RGB'),actual).getbbox() is None
  checks.append({'id':e['id'],'rawHashUnchanged':sha(ROOT/e['file'])==e['rawSha256'],'proofsExact':themes})
 b=read(OUT/'existing-72-baseline.json');changes=[e['file'] for e in b['files'] if sha(ROOT/e['file'])!=e['sha256']]
 d={'verifiedAt':now(),'pilotChecks':checks,'existing72Count':len(b['files']),'existing72Changed':changes,'sidecarPolicy':'Post-review acceptance metadata is not a PNG edit; no sidecar hash freeze.','passed':not changes and all(e['rawHashUnchanged'] and all(e['proofsExact'].values()) for e in checks)};save(OUT/'integrity-audit.json',d);print(json.dumps(d))
if __name__=='__main__':
 cmd=sys.argv[1]
 if cmd=='baseline':baseline()
 elif cmd=='pilots':pilots()
 elif cmd=='verify':verify()
 elif cmd=='render':print(json.dumps([render(x) for x in sys.argv[2:]]))
 elif cmd=='detail':print(json.dumps(render(sys.argv[2],box=json.loads(sys.argv[3]),label=sys.argv[4])))
