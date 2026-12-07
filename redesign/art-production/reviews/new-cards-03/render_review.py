"""Reviewer03 noncreative PNG alpha rendering; never changes source assets."""
import datetime, hashlib, json, pathlib, re, sys
sys.path.insert(0, r'C:\Users\Thoma\.codex\tmp\paperfu-repairs-03-pythonlibs')
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parents[4]
OUT = pathlib.Path(__file__).resolve().parent
ART = ROOT / 'redesign/full-library/art'
IDS = ([f'DDB-CMB-CORE-{i:03}' for i in range(2,31)] +
       [f'DDB-RIT-CORE-{i:03}' for i in range(1,13)] +
       [f'DDB-RIT-PPR-{i:03}' for i in range(1,4)] +
       [f'DDB-CON-CORE-{i:03}' for i in range(60,63)] +
       [f'DDB-CON-PPR-{i:03}' for i in (2,4,5,6,7,8,9)])
BG = ('#f4f0e6', '#16232d')
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def info(path):
    im = Image.open(path); im.load(); alpha = im.getchannel('A') if im.mode == 'RGBA' else None
    h = alpha.histogram() if alpha else []
    return {'format': im.format, 'mode': im.mode, 'size': list(im.size),
            'alphaExtrema': list(alpha.getextrema()) if alpha else None,
            'zeroAlphaPixels': h[0] if h else 0,
            'partialAlphaPixels': sum(h[1:255]) if h else 0,
            'alphaBBox': list(alpha.getbbox()) if alpha and alpha.getbbox() else None}
def scan():
    out=[]
    for cid in IDS:
        files=list(ART.glob(cid.lower()+'__art-v*.png'))
        files.sort(key=lambda p: int(re.search(r'v(\d+)\.png$',p.name)[1]))
        if not files: out.append({'catalogId':cid,'state':'absent'}); continue
        p=files[-1]; side=p.with_suffix('.json')
        try: d=json.loads(side.read_text(encoding='utf-8-sig')) if side.exists() else {}
        except json.JSONDecodeError: d={}
        out.append({'catalogId':cid,'file':p.relative_to(ROOT).as_posix(),
                    'version':int(re.search(r'v(\d+)\.png$',p.name)[1]),'sha256':digest(p),
                    'name':d.get('name'),'artBrief':d.get('artBrief'),
                    'castIds':d.get('artCastIds',d.get('castIds')),
                    'sidecar':side.relative_to(ROOT).as_posix() if side.exists() else None})
    return out
def render(rel, box=None, label=None):
    path=ROOT/rel; before=digest(path); im=Image.open(path).convert('RGBA')
    if box: im=im.crop(box)
    key=(label or path.stem)+'--'+before[:12]+('-detail' if box else '')
    directory=OUT/'proofs'; directory.mkdir(parents=True,exist_ok=True)
    proofs={}
    composites=[]
    for theme,color in zip(('light','dark'),BG):
        b=Image.new('RGBA',im.size,color); b.alpha_composite(im); b=b.convert('RGB')
        dest=directory/(key+'-'+theme+'.png');b.save(dest)
        proofs[theme]=dest.relative_to(ROOT).as_posix();composites.append(b)
    if box:
        w,h=im.size; pair=Image.new('RGB',(w*2,h));pair.paste(composites[0],(0,0));pair.paste(composites[1],(w,0))
    else:
        w,h=850,638;pair=Image.new('RGB',(w*2,h+30),'#dedbd3');draw=ImageDraw.Draw(pair)
        for i,c in enumerate(composites):
            c.thumbnail((w,h),Image.Resampling.LANCZOS);pair.paste(c,(i*w+(w-c.width)//2,30+(h-c.height)//2))
            draw.text((i*w+8,8),path.stem+' '+('LIGHT' if i==0 else 'DARK'),fill='#16232d')
    dest=directory/(key+'-pair.png');pair.save(dest);proofs['pair']=dest.relative_to(ROOT).as_posix()
    assert digest(path)==before,'Source changed during render'
    return {'file':rel,'rawSha256':before,'technical':info(path),'proofs':proofs,'crop':box,
            'renderedAt':datetime.datetime.now(datetime.timezone.utc).isoformat()}
if __name__=='__main__':
    if sys.argv[1]=='scan': print(json.dumps(scan()))
    elif sys.argv[1]=='render': print(json.dumps([render(x) for x in sys.argv[2:]]))
    elif sys.argv[1]=='detail': print(json.dumps(render(sys.argv[2],json.loads(sys.argv[3]),sys.argv[4] if len(sys.argv)>4 else None)))
