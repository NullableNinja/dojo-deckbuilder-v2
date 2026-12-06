"""Make light/dark inspection views without changing any illustration master."""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
import json

root = Path(__file__).resolve().parents[2]
out = root / 'redesign/starters-v2/inspection'
out.mkdir(parents=True, exist_ok=True)
report = []
tiles = []
for n in range(1, 12):
    stem = f'ddb-sta-core-{n:03d}__art-'
    files = sorted((root / 'redesign/full-library/art').glob(stem + 'v*.png'))
    if not files:
        continue
    file = files[-1]
    raw = Image.open(file).convert('RGBA')
    alpha = raw.getchannel('A')
    report.append({'file': file.name, 'size': list(raw.size), 'alphaExtrema': list(alpha.getextrema()), 'contentBounds': alpha.getbbox()})
    tile = Image.new('RGB', (1320, 530), '#ffffff')
    draw = ImageDraw.Draw(tile)
    for col, bg in enumerate(('#f7f2e4', '#282d34')):
        panel = Image.new('RGBA', (660, 500), bg)
        thumb = ImageOps.contain(raw, (640, 480))
        panel.alpha_composite(thumb, ((660-thumb.width)//2, (500-thumb.height)//2))
        tile.paste(panel.convert('RGB'), (660*col, 30))
    draw.text((10, 8), file.name + ' | LIGHT / DARK', fill='#111111')
    tiles.append(tile)
for i in range(0, len(tiles), 2):
    sheet = Image.new('RGB', (1320, 530*len(tiles[i:i+2])), '#ffffff')
    for j, tile in enumerate(tiles[i:i+2]):
        sheet.paste(tile, (0, j*530))
    sheet.save(out / f'raw-{i//2+1:02d}.jpg', quality=94)
(out / 'raw-checks.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
print(json.dumps({'cards': len(report), 'sheets': (len(tiles)+1)//2, 'output': str(out)}))
