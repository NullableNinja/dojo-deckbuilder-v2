from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
import json
root = Path(__file__).resolve().parents[2]
rows = json.loads((root / 'redesign/starters/manifest.json').read_text(encoding='utf-8'))['cards']
out = root / 'redesign/starters-v2/inspection'
for offset in range(0, len(rows), 6):
    group = rows[offset:offset+6]
    sheet = Image.new('RGB', (1290, 1790), '#ece9df')
    draw = ImageDraw.Draw(sheet)
    for i, row in enumerate(group):
        assert row['pngReady']
        raw = Image.open(root / 'redesign/starters' / row['newPng']).convert('RGB')
        thumb = ImageOps.contain(raw, (415, 850))
        x, y = (i%3)*430, (i//3)*895
        draw.text((x+5, y+5), row['id'], fill='#111111')
        sheet.paste(thumb, (x+(430-thumb.width)//2,y+25))
    sheet.save(out / f'fronts-{offset//6+1:02d}.jpg', quality=95)
print(json.dumps({'cards': len(rows), 'sheets': 2}))
