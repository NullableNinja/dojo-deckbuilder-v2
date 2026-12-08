"""Package inspected, independent actor key poses. Never paint or crop artwork."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
from tempfile import TemporaryDirectory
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

def export_pose(job, source, slug, inspection):
    dest = ROOT / 'app/assets/forge/actors' / slug
    dest.mkdir(parents=True, exist_ok=True)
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
    check = {'actor': slug, 'pose': job['pose'], 'sourceSize': list(source_size),
        'exportSize': list(CANVAS), 'mode': 'RGBA', 'sourceAlphaRange': list(alpha_range), 'exportAlphaRange': list(canvas.getchannel('A').getextrema()),
        'visibleAlphaBounds': list(visible), 'fullSourcePreserved': True, 'upscaled': False,
        'losslessWebpAlphaAndVisiblePixelsMatch': True, 'visualInspection': inspection}
    return pose, check


def export_atlas(actor, dest):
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
    return {'png': atlas_path.as_posix(), 'json': (dest / 'atlas.json').as_posix(),
        'tileWidth': 768, 'tileHeight': 576, 'columns': 5, 'rows': rows, 'scale': 0.5}


def relative_atlas(actor):
    atlas = export_atlas(actor, ROOT / 'app/assets/forge/actors' / actor['slug'])
    for fmt in ('png', 'json'):
        atlas[fmt] = Path(atlas[fmt]).relative_to(ROOT).as_posix()
    return atlas


def export(plan):
    assert not plan.get('extensionJobs'), "Use --add-reviewed or --package-only for an extended pack."
    actors, checks = [], []
    for definition in plan['actors']:
        actor = {k: definition[k] for k in ['id', 'slug', 'name', 'kind', 'identity']}
        actor.update({'canvas': {'width': 1536, 'height': 1152}, 'poses': [], 'defaultFacing': 'right',
            'download': f"redesign/card-forge-actors/packs/{actor['slug']}-sprite-pack-v1.zip"})
        selected = [j for j in plan['jobs'] if j['actor'] == actor['slug']]
        for job in selected:
            source = HERE / 'masters' / job['file']
            meta = read(source.with_suffix('.json'))
            assert meta['inspection'].startswith('Passed'), f"Inspect first: {job['id']}"
            pose, check = export_pose(job, source, actor['slug'], meta['inspection'])
            actor['poses'].append(pose)
            checks.append(check)
        actor['atlas'] = relative_atlas(actor)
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

def package_extension(actor, pose_ids):
    poses = [pose for pose in actor['poses'] if pose['id'] in pose_ids]
    downloads = []
    with TemporaryDirectory(dir=HERE / 'packs') as temp:
        temporary = Path(temp)
        # Cap the size of each part from its already-encoded members.
        part, byte_count, part_number = [], 0, 1
        for pose in poses:
            size = sum((ROOT / pose[fmt]).stat().st_size for fmt in ('png', 'webp'))
            if part and byte_count + size > 45_000_000:
                downloads.append(write_extension_part(actor, part, part_number, temporary))
                part, byte_count, part_number = [], 0, part_number + 1
            part.append(pose)
            byte_count += size
        if part:
            downloads.append(write_extension_part(actor, part, part_number, temporary))
    return downloads


def write_extension_part(actor, poses, number, temp):
    portable = {key: actor[key] for key in ('id', 'slug', 'name', 'kind', 'canvas')}
    portable['pathBase'] = 'ZIP root'
    portable['poses'] = [{**pose, 'png': f"png/{pose['id']}.png", 'webp': f"webp/{pose['id']}.webp"} for pose in poses]
    for pose in portable['poses']:
        pose.pop('master')
        pose.pop('provenance')
    binary_atlas = export_atlas({**actor, 'poses': poses}, temp)
    portable['atlas'] = {**binary_atlas, 'png': 'atlas.png', 'json': 'atlas.json'}
    basename = f"{actor['slug']}-sprite-extension-{number:02}.zip"
    archive = temp / basename
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', json.dumps(portable, indent=2) + '\n')
        for pose in poses:
            for fmt in ('png', 'webp'):
                z.write(ROOT / pose[fmt], f"{fmt}/{pose['id']}.{fmt}")
        for fmt in ('png', 'json'):
            z.write(binary_atlas[fmt], 'atlas.' + fmt)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
    size = archive.stat().st_size
    assert size < 90_000_000, (basename, size)
    target = HERE / 'packs' / basename
    archive.replace(target)
    return {'file': target.relative_to(ROOT).as_posix(), 'sprites': len(poses), 'bytes': size, 'crc': 'passed'}


def add_reviewed(plan, reports):
    expansion = ROOT / 'redesign/art-production/forge-poses-25'
    proposal = read(expansion / 'jobs-proposal.json')
    names = {(actor['id'], pose['id']): pose['name'] for actor in proposal['actors'] for pose in actor['poses']}
    manifest = read(HERE / 'manifest.json')
    checks = read(HERE / 'checks.json')
    receipts = read(HERE / 'package-checks.json')
    actors = {actor['id']: actor for actor in manifest['actors']}
    existing = {}
    for actor in actors.values():
        for pose in actor['poses']:
            existing[actor['id'], pose['id']] = pose
            for fmt in ('png', 'webp'):
                assert sha(ROOT / pose[fmt]) == pose['sha256'][fmt], f"Existing sprite changed: {pose[fmt]}"
    picked = {}
    for report in reports:
        for entry in read(report)['passed']:
            actor_id, pose_id = key = (entry['actorId'], entry['poseId'])
            assert key in names, f'Unexpected extension pose: {key}'
            if key in existing:
                continue
            source = (ROOT / entry['file']).resolve()
            slug = actors[actor_id]['slug']
            version = re.fullmatch(re.escape(f'{slug}--{pose_id}-v') + r'([1-9][0-9]*)\.png', source.name)
            assert source.parent == expansion / 'raw' and version, f'Unexpected source: {source}'
            assert sha(source) == entry['rawSha256'], f'Reviewed source changed: {source}'
            provenance = read(source.with_suffix('.json'))
            assert provenance['prompt'], f'Missing generation prompt: {source}'
            if key not in picked or int(version[1]) > picked[key]['version']:
                picked[key] = {**entry, 'source': source, 'version': int(version[1]),
                               'review': report.resolve().relative_to(ROOT).as_posix()}
    if not picked:
        print(json.dumps({'result': 'passed', 'newSprites': 0, 'sprites': manifest['spriteCount']}))
        return
    jobs = plan.setdefault('extensionJobs', [])
    updated = set()
    for key in names:
        if key not in picked:
            continue
        actor_id, pose_id = key
        actor, entry = actors[actor_id], picked[key]
        job = {'id': entry['id'], 'actor': actor['slug'], 'pose': pose_id, 'name': names[key],
               'file': entry['file'], 'rawSha256': entry['rawSha256'], 'independentReview': entry['review']}
        pose, check = export_pose(job, entry['source'], actor['slug'], 'Passed independent visual review of the exact source SHA-256.')
        pose['sourceSha256'] = entry['rawSha256']
        pose['independentReview'] = entry['review']
        actor['poses'].append(pose)
        checks['checks'].append(check)
        jobs.append(job)
        updated.add(actor_id)
    for actor_id in sorted(updated):
        actor = actors[actor_id]
        actor['atlas'] = relative_atlas(actor)
        contact(actor, actor['poses'], HERE / 'contacts', normalized=True)
        extension_ids = {job['pose'] for job in jobs if job['actor'] == actor['slug']}
        actor['extensionDownloads'] = package_extension(actor, extension_ids)
        receipt = next(row for row in receipts if row['actor'] == actor['slug'])
        receipt['extensions'] = actor['extensionDownloads']
    total = sum(len(actor['poses']) for actor in actors.values())
    assert total == 72 + len(jobs) <= 172
    for (actor_id, pose_id), pose in existing.items():
        for fmt in ('png', 'webp'):
            assert sha(ROOT / pose[fmt]) == pose['sha256'][fmt], f'Sprite changed on export: {actor_id}/{pose_id}'
    checks.update(spriteCount=total, baselineSpritesPreserved=72, reviewedExtensionSprites=len(jobs))
    manifest.update(spriteCount=total)
    write(HERE / 'jobs.json', plan)
    write(HERE / 'checks.json', checks)
    write(HERE / 'package-checks.json', receipts)
    write(HERE / 'manifest.json', manifest)
    print(json.dumps({'result': 'passed', 'newSprites': len(picked), 'sprites': total,
                      'actors': {actor['slug']: len(actor['poses']) for actor in actors.values()}}))


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--review-only', action='store_true')
    args.add_argument('--package-only', action='store_true')
    args.add_argument('--add-reviewed', type=Path, nargs='+', metavar='HASH_REPORT')
    options = args.parse_args()
    plan = read(HERE / 'jobs.json')
    if options.review_only:
        review_sources(plan)
    elif options.add_reviewed:
        add_reviewed(plan, options.add_reviewed)
    elif options.package_only:
        manifest = read(HERE / 'manifest.json')
        if plan.get('extensionJobs'):
            receipts = read(HERE / 'package-checks.json')
            for actor in manifest['actors']:
                ids = {job['pose'] for job in plan['extensionJobs'] if job['actor'] == actor['slug']}
                if ids:
                    actor['extensionDownloads'] = package_extension(actor, ids)
                    next(row for row in receipts if row['actor'] == actor['slug'])['extensions'] = actor['extensionDownloads']
            write(HERE / 'manifest.json', manifest)
        else:
            receipts = [package_actor(a) for a in manifest['actors']]
        write(HERE / 'package-checks.json', receipts)
        print(json.dumps(receipts))
    else:
        export(plan)
