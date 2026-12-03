"""Generate small inspection contact sheets; never alter deliverable images."""
from pathlib import Path
import json
from PIL import Image, ImageOps, ImageDraw

root=Path(__file__).resolve().parents[2]
manifest=json.loads((root/'redesign/full-library/manifest.json').read_text(encoding='utf-8'))
destination=root/'redesign/full-library/inspection'
destination.mkdir(exist_ok=True)
rows=[r for r in manifest['cards'] if r['category'] not in ['Attack','Defense'] or r['id'] in ['DDB-DEF-PPR-002','DDB-DEF-PPR-003']]
for start in range(0,len(rows),12):
    subset=rows[start:start+12]
    page=Image.new('RGB',(1280,3*470),'#e3e0d5')
    draw=ImageDraw.Draw(page)
    for index,row in enumerate(subset):
        with Image.open(root/'redesign'/row['newPng']) as im:
            thumb=ImageOps.contain(im.convert('RGB'),(304,430))
        x=(index%4)*320+(320-thumb.width)//2
        y=(index//4)*470
        page.paste(thumb,(x,y))
        draw.text(((index%4)*320+8,y+434),row['id'],fill='#172d3a')
    file=destination/f'catchup-{start//12+1:02d}.jpg'
    page.save(file,quality=94)
    print(file)

art=sorted((root/'redesign/full-library/art').glob('ddb-kat-core-0*__art-v1.png'))
page=Image.new('RGB',(1200,4*470),'#e3e0d5');draw=ImageDraw.Draw(page)
for index,file in enumerate(art):
    with Image.open(file) as im:
        thumb=ImageOps.contain(im.convert('RGBA'),(580,435))
    x=(index%2)*600+(600-thumb.width)//2;y=(index//2)*470
    page.paste(thumb,(x,y),thumb)
    draw.text(((index%2)*600+10,y+439),file.stem,fill='#172d3a')
file=destination/'existing-kata-art.jpg';page.save(file,quality=95);print(file)
