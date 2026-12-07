"""Read-only raw audit; writes noncreative alpha composites in this review directory only."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
PROOFS = OUT / 'proofs-batch-01'
PROOFS.mkdir(parents=True, exist_ok=True)
FONT = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 19)
LIGHT = '#f4f0e6'
DARK = '#16232d'

def read(rel):
    return json.loads((ROOT / rel).read_text(encoding='utf-8-sig'))

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def savejson(name, data):
    (OUT / name).write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')

def proof(src, target, title, crop=None, size=(850, 638)):
    with Image.open(ROOT / src) as opened:
        im = opened.convert('RGBA')
    if crop:
        im = im.crop(crop)
    im.thumbnail(size, Image.Resampling.LANCZOS)
    sheet = Image.new('RGB', (size[0] * 2, size[1] + 64), '#ddd9d0')
    draw = ImageDraw.Draw(sheet)
    draw.text((14, 8), title, font=FONT, fill='#172631')
    for i, bg in enumerate([LIGHT, DARK]):
        base = Image.new('RGBA', size, bg)
        base.alpha_composite(im, ((size[0]-im.width)//2, (size[1]-im.height)//2))
        sheet.paste(base.convert('RGB'), (i*size[0], 64))
        draw.text((i*size[0]+14, 35), 'LIGHT' if i == 0 else 'DARK', font=FONT, fill='#172631')
    sheet.save(target)

def snapshot():
    manifest = read('redesign/art-production/manifest.json')
    accepted = read('redesign/combat-v3/art-acceptance.json')['cards']
    full = read('redesign/full-library/manifest.json')['cards']
    selected = {}
    unresolved = []
    priority = ['DDB-DEQ-CORE-030'] + [f'DDB-CON-CORE-{n:03}' for n in [8,10,11,12,13]]
    ids = priority + [f'DDB-DEQ-CORE-{n:03}' for n in range(25,47) if n != 30]
    ids += [f'DDB-DEQ-PPR-{n:03}' for n in range(1,4)]
    ids += [f'DDB-GEA-CORE-{n:03}' for n in range(1,14)]
    ids += ['DDB-CON-CORE-'+f'{n:03}' for n in [2,3,4,5,6,7,9]]
    candidates = {f'DDB-CON-CORE-{n:03}': f'redesign/full-library/art/ddb-con-core-{n:03}__art-v{3 if n==8 else 2}.png' for n in [8,10,11,12,13]}
    for row in full:
        cid = row['id']
        art = row.get('card', {}).get('artFile')
        source = 'full-library manifest current card'
        if cid in accepted:
            art = 'redesign/full-library/art/' + accepted[cid]['artFile']
            source = 'accepted art registry'
        elif art:
            choices = [ROOT/'redesign/full-library/art'/art, ROOT/'redesign'/row['folder']/'art'/art]
            art = next((str(x.relative_to(ROOT)).replace('\\','/') for x in choices if x.exists()), None)
        production = manifest['cards'].get(cid)
        if production:
            if cid in accepted and Path(art).name != Path(production['raw']).name:
                unresolved.append({'catalogId': cid, 'manifest': production['raw'], 'registry': art})
            art = production['raw']
            source = 'production manifest; cross-checked accepted art registry'
        if cid in candidates:
            art = candidates[cid]
            source = 'user-prioritized recovered raw candidate; not accepted at request time'
        if not art or not (ROOT/art).exists():
            continue
        p = ROOT/art
        metrics = None
        digest = None
        if cid in ids:
            with Image.open(p) as im:
                alpha = im.convert('RGBA').getchannel('A')
                hist = alpha.histogram()
                metrics = {'size': list(im.size), 'mode': im.mode, 'alphaExtrema': list(alpha.getextrema()),
                           'alphaBBox': list(alpha.getbbox()) if alpha.getbbox() else None,
                           'zeroAlphaPixels': hist[0], 'partialAlphaPixels': sum(hist[1:255])}
            digest = sha(p)
        selected[cid] = {'catalogId': cid, 'name': (production or row['card'])['name'], 'selectedFile': art,
                         'sha256': digest, 'selectionSource': source, 'category': row['category'],
                         'acceptedRegistrySha256': accepted.get(cid, {}).get('rawSha256'), 'technical': metrics}
    assert len(ids) == 50 and all(x in selected for x in ids)
    batch = [selected[x] for x in ids]
    for i,e in enumerate(batch,1):
        name = f'{i:02}-{e["catalogId"]}.png'
        proof(e['selectedFile'], PROOFS/name, f'{i:02} {e["catalogId"]} {e["name"]}')
        e['proof'] = 'redesign/art-production/reviews/proofs-batch-01/'+name
    stamp = datetime.now(timezone.utc).isoformat()
    savejson('selection-snapshot-01.json', {'snapshotAt': stamp, 'selectionConflicts': unresolved,
        'selectionPolicy': 'Production manifest first, accepted registry second, existing selected full-library card third. No selection is a visual pass.',
        'batch': batch, 'currentIllustrations': list(selected.values())})
    refs = ['redesign/full-library/art/ddb-atk-core-007__art-v3.png',
            'redesign/attacks/art/001-art-v1.png', 'redesign/attacks/art/002-art-v1.png',
            'redesign/prototype/art/cast/alice-master-v1.png', 'redesign/prototype/art/cast/bob-master-v1.png',
            'redesign/prototype/art/cast/anonymous-form-master-v1.png', 'redesign/prototype/art/cast/paper-dummy-master-v1.png',
            'redesign/full-library/art/ddb-wpn-core-004__art-v2.png',
            'redesign/full-library/art/ddb-wpn-core-019__art-v2.png',
            'redesign/full-library/art/ddb-con-core-003__art-v2.png',
            'redesign/full-library/art/ddb-deq-core-030__art-v2.png']
    for i,f in enumerate(refs):
        proof(f, PROOFS/f'reference-{i:02}.png', ('REJECTED NEGATIVE ONLY ' if i==10 else 'APPROVED REFERENCE ') + Path(f).name)
    savejson('references-01.json', [{'role': 'rejected negative only' if i==10 else 'approved reference',
                                  'file': f, 'sha256': sha(ROOT/f),
                                  'proof': f'redesign/art-production/reviews/proofs-batch-01/reference-{i:02}.png'} for i,f in enumerate(refs)])
    print(json.dumps({'batch':len(batch), 'universe':len(selected), 'conflicts':unresolved, 'proofs':str(PROOFS)}))

if __name__ == '__main__':
    snapshot()
