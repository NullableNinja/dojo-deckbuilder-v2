"""Package inspected, independent actor key poses. Never paint or crop artwork."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import zipfile
from PIL import Image, ImageChops, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CANVAS = (1536, 1152)
FONT = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 19)

def read(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))

def write(p, value):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def rgba(p):
    with Image.open(p) as im:
        assert im.mode == 'RGBA', (p, im.mode)
        return im.copy()

def contact(actor, items, directory, normalized=False):
    directory.mkdir(parents=True, exist_ok=True)
    cols, cell_w, cell_h = 5, 320, 266
    rows = math.ceil(len(items) / cols)
    for theme, bg, fg in [('light', '#f4f0e5', '#213342'), ('dark', '#282d33', '#f4f0e5')]:
        sheet = Image.new('RGB', (cols * cell_w, rows * cell_h + 50), bg)
        draw = ImageDraw.Draw(sheet)
        draw.text((14, 12), f"{actor['name'].upper()} / {len(items)} POSES / {theme.upper()}", font=FONT, fill=fg)
        for i, item in enumerate(items):
            p = ROOT / item['png'] if normalized else HERE / 'masters' / item['file']
            im = rgba(p)
            im.thumbnail((308, 220), Image.Resampling.LANCZOS)
            x, y = (i % cols) * cell_w, (i // cols) * cell_h + 48
            sheet.paste(im, (x + (cell_w - im.width) // 2, y), im)
            draw.text((x + 10, y + 224), item['name'], font=FONT, fill=fg)
        sheet.save(directory / f"{actor['slug']}-{theme}.png", optimize=True)

def review_sources(plan):
    for actor in plan['actors']:
        items = [j for j in plan['jobs'] if j['actor'] == actor['slug'] and (HERE / 'masters' / j['file']).exists()]
        if items:
            contact(actor, items, HERE / 'review-raw')
    print('Generated actual light/dark source composites; no assets marked complete.')

def package_actor(actor):
    packs = HERE / 'packs'
    packs.mkdir(exist_ok=True)
    package = packs / f"{actor['slug']}-sprite-pack-v1.zip"
    portable = json.loads(json.dumps(actor))
    portable['pathBase'] = 'ZIP root'
    for pose in portable['poses']:
        for fmt in ['png', 'webp']:
            pose[fmt] = fmt + '/' + pose['id'] + '.' + fmt
        pose.pop('master', None)
        pose.pop('provenance', None)
    for fmt in ['png', 'json']:
        portable['atlas'][fmt] = 'atlas.' + fmt
    portable.pop('download', None)
    with zipfile.ZipFile(package, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', json.dumps(portable, indent=2) + '\n')
        z.write(HERE / 'README.md', 'README.md')
        for pose in actor['poses']:
            for fmt in ['png', 'webp']:
                z.write(ROOT / pose[fmt], fmt + '/' + pose['id'] + '.' + fmt)
        for fmt in ['png', 'json']:
            z.write(ROOT / actor['atlas'][fmt], 'atlas.' + fmt)
        for theme in ['light', 'dark']:
            z.write(HERE / 'contacts' / f"{actor['slug']}-{theme}.png", 'contact-' + theme + '.png')
        for receipt in ['checks.json', 'preview-checks.json']:
            if (HERE / receipt).exists():
                z.write(HERE / receipt, receipt)
    with zipfile.ZipFile(package) as z:
        assert z.testzip() is None
        assert sum(n.startswith('png/') for n in z.namelist()) == len(actor['poses'])
    assert package.stat().st_size < 90_000_000, (package, package.stat().st_size)
    return {'actor': actor['slug'], 'sprites': len(actor['poses']), 'bytes': package.stat().st_size, 'crc': 'passed'}

def export(plan):
    actors, checks = [], []
    for definition in plan['actors']:
        actor = {k: definition[k] for k in ['id', 'slug', 'name', 'kind', 'identity']}
        actor.update({'canvas': {'width': 1536, 'height': 1152}, 'poses': [], 'defaultFacing': 'right',
            'download': f"redesign/card-forge-actors/packs/{actor['slug']}-sprite-pack-v1.zip"})
        dest = ROOT / 'app/assets/forge/actors' / actor['slug']
        dest.mkdir(parents=True, exist_ok=True)
        selected = [j for j in plan['jobs'] if j['actor'] == actor['slug']]
        for job in selected:
            source = HERE / 'masters' / job['file']
            meta = read(source.with_suffix('.json'))
            assert meta['inspection'].startswith('Passed'), f"Inspect first: {job['id']}"
            im = rgba(source)
            source_size = im.size
            alpha = im.getchannel('A')
            alpha_range = alpha.getextrema()
            assert alpha_range[0] == 0 and alpha_range[1] >= 240, (source, alpha_range)
            silhouette = alpha.point(lambda a: 255 if a > 16 else 0).getbbox()
            assert silhouette, source
            # Full source is contained, never cropped or upscaled. A portrait
            # original ready pose is reduced; generated landscape poses padded.
            scale = min(1, CANVAS[0] / im.width, CANVAS[1] / im.height)
            if scale < 1:
                im = im.resize((round(im.width * scale), round(im.height * scale)), Image.Resampling.LANCZOS)
            canvas = Image.new('RGBA', CANVAS)
            offset = ((CANVAS[0] - im.width) // 2, (CANVAS[1] - im.height) // 2)
            canvas.paste(im, offset)
            visible = canvas.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
            png, webp = dest / (job['pose'] + '.png'), dest / (job['pose'] + '.webp')
            canvas.save(png, optimize=True)
            canvas.save(webp, lossless=True, quality=100, method=1, exact=True)
            with Image.open(webp) as decoded:
                other = decoded.convert('RGBA')
                assert ImageChops.difference(canvas.getchannel('A'), other.getchannel('A')).getbbox() is None
                difference = ImageChops.difference(canvas.convert('RGB'), other.convert('RGB'))
                assert ImageChops.multiply(difference, canvas.getchannel('A').convert('RGB')).getbbox() is None
            pose = {'id': job['pose'], 'name': job['name'], 'png': png.relative_to(ROOT).as_posix(),
                'webp': webp.relative_to(ROOT).as_posix(), 'width': 1536, 'height': 1152,
                'visibleAlphaBounds': list(visible), 'visibleAlphaThreshold': 16,
                'bottomCenterAnchor': {'x': round((visible[0] + visible[2]) / 2 / 1536, 6), 'y': round(visible[3] / 1152, 6)},
                'master': source.relative_to(ROOT).as_posix(), 'provenance': source.with_suffix('.json').relative_to(ROOT).as_posix(),
                'sha256': {'png': sha(png), 'webp': sha(webp)}}
            actor['poses'].append(pose)
            checks.append({'actor': actor['slug'], 'pose': job['pose'], 'sourceSize': list(source_size),
                'exportSize': list(CANVAS), 'mode': 'RGBA', 'sourceAlphaRange': list(alpha_range), 'exportAlphaRange': list(canvas.getchannel('A').getextrema()),
                'visibleAlphaBounds': list(visible), 'fullSourcePreserved': True, 'upscaled': False,
                'losslessWebpAlphaAndVisiblePixelsMatch': True, 'visualInspection': meta['inspection']})
        cols, tile = 5, (768, 576)
        rows = math.ceil(len(actor['poses']) / cols)
        atlas = Image.new('RGBA', (cols * tile[0], rows * tile[1]))
        frames = {}
        for i, pose in enumerate(actor['poses']):
            x, y = (i % cols) * tile[0], (i // cols) * tile[1]
            im = rgba(ROOT / pose['png']).resize(tile, Image.Resampling.LANCZOS)
            atlas.paste(im, (x, y))
            frames[pose['id']] = {'frame': {'x': x, 'y': y, 'w': tile[0], 'h': tile[1]}, 'rotated': False,
                'trimmed': False, 'sourceSize': {'w': tile[0], 'h': tile[1]}, 'pivot': pose['bottomCenterAnchor']}
        atlas_path = dest / 'atlas.png'
        atlas.save(atlas_path, optimize=True)
        write(dest / 'atlas.json', {'frames': frames, 'meta': {'image': 'atlas.png', 'format': 'RGBA8888',
            'size': {'w': atlas.width, 'h': atlas.height}, 'scale': '0.5',
            'notes': 'Static pose atlas at half the individual sprite resolution. Frames untrimmed; use separate full-resolution files for large cards.'}})
        actor['atlas'] = {'png': atlas_path.relative_to(ROOT).as_posix(), 'json': (dest / 'atlas.json').relative_to(ROOT).as_posix(),
            'tileWidth': 768, 'tileHeight': 576, 'columns': 5, 'rows': rows, 'scale': 0.5}
        contact(actor, actor['poses'], HERE / 'contacts', normalized=True)
        actors.append(actor)
        print(json.dumps({'exported': actor['slug'], 'poses': len(actor['poses'])}), flush=True)
    total = sum(len(a['poses']) for a in actors)
    assert total == 72
    manifest = {'schemaVersion': 1, 'name': 'Paper-Fu Card Forge actor pose packs', 'date': '2026-12-04',
        'canvas': {'width': 1536, 'height': 1152, 'background': 'transparent', 'colorMode': 'RGBA'},
        'actorCount': 4, 'spriteCount': total, 'pathBase': 'repository root',
        'scope': 'Static illustration key poses, not a frame-by-frame animation. Props remain separate. Dummy remains an inanimate target without limbs.',
        'readiness': 'Art asset delivery. Forge runtime/schema wiring belongs to the game project.', 'actors': actors}
    write(HERE / 'manifest.json', manifest)
    write(HERE / 'checks.json', {'result': 'passed', 'spriteCount': total, 'checks': checks})
    receipts = [package_actor(a) for a in actors]
    write(HERE / 'package-checks.json', receipts)
    print(json.dumps({'result': 'passed', 'sprites': total, 'packs': receipts}))

if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--review-only', action='store_true')
    args.add_argument('--package-only', action='store_true')
    options = args.parse_args()
    plan = read(HERE / 'jobs.json')
    if options.review_only:
        review_sources(plan)
    elif options.package_only:
        receipts = [package_actor(a) for a in read(HERE / 'manifest.json')['actors']]
        write(HERE / 'package-checks.json', receipts)
        print(json.dumps(receipts))
    else:
        export(plan)
