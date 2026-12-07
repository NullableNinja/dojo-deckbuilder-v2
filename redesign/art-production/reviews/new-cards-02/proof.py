"""Read raw art; write only noncreative review proofs inside this directory."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
PROOFS = OUT / 'proofs'
LIGHT, DARK = '#f4f0e6', '#16232d'
FONT = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 20)

def save_json(path, data):
    path.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')

def make_proof(rel, key):
    src = ROOT / rel
    raw = src.read_bytes()
    with Image.open(src) as opened:
        im = opened.convert('RGBA')
    alpha = im.getchannel('A')
    hist = alpha.histogram()
    PROOFS.mkdir(parents=True, exist_ok=True)
    files = {}
    for theme, color in [('light', LIGHT), ('dark', DARK)]:
        bg = Image.new('RGBA', im.size, color)
        bg.alpha_composite(im)
        dest = PROOFS / f'{key}-{theme}.png'
        bg.convert('RGB').save(dest)
        files[theme] = dest.relative_to(ROOT).as_posix()
    pair = Image.new('RGB', (1800, 745), '#ddd9d0')
    draw = ImageDraw.Draw(pair)
    draw.text((14, 10), key + ' | actual alpha composites | LIGHT / DARK', font=FONT, fill='#172631')
    for i, theme in enumerate(['light', 'dark']):
        panel = Image.open(ROOT / files[theme])
        panel.thumbnail((900, 675), Image.Resampling.LANCZOS)
        pair.paste(Image.new('RGB', (900, 675), LIGHT if i == 0 else DARK), (i*900, 70))
        pair.paste(panel, (i*900+(900-panel.width)//2, 70+(675-panel.height)//2))
    dest = PROOFS / f'{key}-pair.png'
    pair.save(dest)
    files['pair'] = dest.relative_to(ROOT).as_posix()
    return {'file': rel, 'rawSha256': hashlib.sha256(raw).hexdigest(),
            'proofs': files, 'technical': {'size': list(im.size), 'alphaExtrema': list(alpha.getextrema()),
             'zeroAlphaPixels': hist[0], 'partialAlphaPixels': sum(hist[1:255]),
             'alphaBBoxes': {str(t): alpha.point(lambda a: 255 if a >= t else 0).getbbox() for t in [1,8,32,128,255]}}}

def main():
    refs = ['redesign/full-library/art/ddb-atk-core-007__art-v3.png',
            'redesign/attacks/art/001-art-v1.png', 'redesign/attacks/art/002-art-v1.png',
            'redesign/prototype/art/cast/alice-master-v1.png',
            'redesign/prototype/art/cast/bob-master-v1.png',
            'redesign/full-library/art/ddb-wpn-core-004__art-v2.png']
    reference_rows = [make_proof(rel, f'reference-{i:02}') for i,rel in enumerate(refs)]
    rows = []
    for n in range(14,30):
        cid = f'DDB-CON-CORE-{n:03}'
        rel = f'redesign/full-library/art/ddb-con-core-{n:03}__art-v2.png'
        if not (ROOT/rel).exists():
            rows.append({'catalogId':cid, 'file':rel, 'status':'awaiting-file'})
            continue
        entry = make_proof(rel, cid + '-v2')
        meta = json.loads((ROOT/rel).with_suffix('.json').read_text(encoding='utf-8-sig'))
        entry.update({'catalogId':cid, 'name': meta.get('name'), 'brief':meta.get('artBrief'),
                      'castIds':meta.get('artCastIds'), 'status':'awaiting-visual-review'})
        rows.append(entry)
    save_json(OUT/'selection-snapshot.json', {'createdAt':datetime.now(timezone.utc).isoformat(),
        'method':'Raw RGBA alpha_composite onto opaque light/dark at native resolution; pair is a viewing resize only. Raw pixels and alpha unchanged. No visual decision inferred from metadata.',
        'references':reference_rows, 'cards':rows})
    options = ''.join(f'<option value="{r["catalogId"]}">{r["catalogId"]}</option>' for r in rows)
    html = '''<!doctype html><meta charset="utf-8"><title>Reviewer02 alpha composites</title>
<style>body{margin:0;background:#ddd9d0;font:16px monospace;color:#172631}header{height:56px;display:flex;align-items:center;gap:20px;padding:0 20px}main{display:flex;height:calc(100vh - 56px)}section{width:50%;display:flex;align-items:center;justify-content:center}img{width:100%;height:100%;object-fit:contain}select{font:inherit}</style>
<header><b id="label"></b><select id="pick">OPTIONS</select><span>LIGHT #f4f0e6 / DARK #16232d · browser composites of raw PNG</span></header>
<main><section style="background:#f4f0e6"><img id="light"></section><section style="background:#16232d"><img id="dark"></section></main>
<script>const pick=document.querySelector('#pick');function show(id){pick.value=id;document.querySelector('#label').textContent=id;for(const theme of ['light','dark'])document.querySelector('#'+theme).src='../../../full-library/art/'+id.toLowerCase()+'__art-v2.png';location.hash=id}pick.onchange=()=>show(pick.value);show(location.hash.slice(1)||'DDB-CON-CORE-014');</script>'''.replace('OPTIONS',options)
    (OUT/'browser-proof.html').write_text(html,encoding='utf-8')
    print(json.dumps({'cards':len(rows),'references':len(reference_rows),'out':str(OUT)}))

if __name__ == '__main__':
    main()
