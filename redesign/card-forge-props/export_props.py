"""Export the separately generated Forge props; never crop or paint source artwork."""
import hashlib
import json
from pathlib import Path
import zipfile
from PIL import Image, ImageDraw, ImageFont, ImageChops

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CANVAS = (1536, 1152)

def read_json(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))

def write_json(p, value):
    p.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def export():
    jobs = read_json(HERE / 'jobs.json')['jobs']
    assert len(jobs) == 25 and len({j['slug'] for j in jobs}) == 25
    out = ROOT / 'app/assets/forge/props'
    out.mkdir(parents=True, exist_ok=True)
    assets, checks = [], []
    for job in jobs:
        source = HERE / 'masters' / job['file']
        meta = read_json(source.with_suffix('.json'))
        assert meta['inspection'].startswith('Passed'), f"Inspect first: {job['id']}"
        with Image.open(source) as original:
            assert original.mode == 'RGBA', (source, original.mode)
            im = original.copy()
        alpha = im.getchannel('A')
        assert alpha.getextrema() == (0, 255), source
        box = alpha.getbbox()
        visible_box = alpha.point(lambda a: 255 if a > 16 else 0).getbbox()
        # Generated cutouts can carry almost invisible alpha speckles. Preserve
        # every source pixel; use the >16 silhouette only for clipping/anchors.
        assert visible_box and visible_box[0] > 0 and visible_box[1] > 0 and visible_box[2] < im.width and visible_box[3] < im.height, (source, visible_box)
        scale = min(1, CANVAS[0] / im.width, CANVAS[1] / im.height)
        if scale < 1:
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
        offset = ((CANVAS[0] - im.width) // 2, (CANVAS[1] - im.height) // 2)
        canvas.paste(im, offset)
        png, webp = out / (job['slug'] + '.png'), out / (job['slug'] + '.webp')
        canvas.save(png, optimize=True)
        # Lossless method 1 trades encoder time for bytes, never image quality.
        canvas.save(webp, lossless=True, quality=100, method=1, exact=True)
        with Image.open(webp) as other:
            other = other.convert('RGBA')
            assert ImageChops.difference(canvas.getchannel('A'), other.getchannel('A')).getbbox() is None
            diff = ImageChops.difference(canvas.convert('RGB'), other.convert('RGB'))
            assert ImageChops.multiply(diff, canvas.getchannel('A').convert('RGB')).getbbox() is None
        bounds = canvas.getchannel('A').getbbox()
        visible_bounds = canvas.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
        anchor = {'x': round((visible_bounds[0] + visible_bounds[2]) / 2 / CANVAS[0], 6), 'y': round(visible_bounds[3] / CANVAS[1], 6)}
        assets.append({
            'id': job['id'], 'name': job['name'], 'slug': job['slug'], 'placement': job['placement'],
            'png': png.relative_to(ROOT).as_posix(), 'webp': webp.relative_to(ROOT).as_posix(),
            'master': source.relative_to(ROOT).as_posix(), 'provenance': source.with_suffix('.json').relative_to(ROOT).as_posix(),
            'width': CANVAS[0], 'height': CANVAS[1], 'alphaBounds': list(bounds), 'visibleAlphaBounds': list(visible_bounds), 'visibleAlphaThreshold': 16,
            'bottomCenterAnchor': anchor, 'gripAnchor': None,
            'sha256': {'png': digest(png), 'webp': digest(webp)},
            'preview': {'x': 68, 'y': 62 if job['placement'] == 'handheld' else 82, 'width': 43},
        })
        checks.append({'id': job['id'], 'sourceSize': list(Image.open(source).size),
            'canvas': list(CANVAS), 'mode': 'RGBA', 'alphaRange': [0, 255], 'alphaBounds': list(bounds), 'visibleAlphaBounds': list(visible_bounds),
            'sourceLowAlphaSpecklesReachEdge': box[0] == 0 or box[1] == 0 or box[2] == alpha.width or box[3] == alpha.height,
            'transparentPixelFraction': round(canvas.getchannel('A').histogram()[0] / (CANVAS[0] * CANVAS[1]), 6),
            'clipped': False, 'crop': False, 'upscale': False, 'webpLosslessVisiblePixelsAndAlphaMatch': True,
            'visualInspection': meta['inspection'], 'compositeInspection': meta.get('compositeInspection', 'Not yet recorded')})
    manifest = {'schemaVersion': 1, 'name': 'Paper-Fu Card Forge generic props', 'date': '2026-12-04',
        'assetCount': 25, 'canvas': {'width': 1536, 'height': 1152, 'colorMode': 'RGBA', 'background': 'transparent'},
        'pathBase': 'repository root', 'charactersIncluded': False, 'mechanicsCoupled': False,
        'runtimeIntegration': 'Asset delivery only; no changes to Forge runtime, card schema or supplied cast.',
        'anchorNotes': 'Normalized bottom center of the visible silhouette (alpha >16), not an authored hand/grip anchor. Very faint source alpha speckles preserved; use visibleAlphaBounds for positioning. Position, scale and mirror props independently of cast.',
        'assets': assets}
    write_json(HERE / 'manifest.json', manifest)
    write_json(HERE / 'checks.json', {'result': 'passed', 'assetCount': 25, 'checks': checks})
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 20)
    for theme, bg, fg in [('light', '#f4f0e5', '#213342'), ('dark', '#282d33', '#f4f0e5')]:
        sheet = Image.new('RGB', (1600, 1370), bg)
        draw = ImageDraw.Draw(sheet)
        draw.text((20, 12), 'CARD FORGE / 25 INDEPENDENT PROPS / ' + theme.upper(), fill=fg, font=font)
        for i, asset in enumerate(assets):
            with Image.open(ROOT / asset['png']) as src:
                thumb = src.copy()
                thumb.thumbnail((306, 225), Image.Resampling.LANCZOS)
            x, y = (i % 5) * 320, 48 + (i // 5) * 264
            sheet.paste(thumb, (x + (320 - thumb.width) // 2, y), thumb)
            draw.text((x + 12, y + 228), f"{i+1:02d}  {asset['name']}", fill=fg, font=font)
        sheet.save(HERE / ('contact-' + theme + '.png'), optimize=True)
    portable = json.loads(json.dumps(manifest))
    for a in portable['assets']:
        for fmt in ['png', 'webp']:
            a[fmt] = fmt + '/' + a['slug'] + '.' + fmt
        a.pop('master')
        a.pop('provenance')
    portable['pathBase'] = 'ZIP root'
    package = HERE / 'card-forge-props-v1.zip'
    with zipfile.ZipFile(package, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', json.dumps(portable, indent=2) + '\n')
        for a in assets:
            for fmt in ['png', 'webp']:
                z.write(ROOT / a[fmt], fmt + '/' + a['slug'] + '.' + fmt)
        for name in ['README.md', 'checks.json', 'contact-light.png', 'contact-dark.png']:
            z.write(HERE / name, name)
        if (HERE / 'preview-checks.json').exists():
            z.write(HERE / 'preview-checks.json', 'preview-checks.json')
    with zipfile.ZipFile(package) as z:
        assert z.testzip() is None
        assert sum(n.startswith('png/') for n in z.namelist()) == 25
        assert sum(n.startswith('webp/') for n in z.namelist()) == 25
    assert package.stat().st_size < 90_000_000
    print(json.dumps({'assets': 25, 'png': 25, 'webp': 25, 'zipBytes': package.stat().st_size, 'crc': 'passed'}))

if __name__ == '__main__':
    export()
