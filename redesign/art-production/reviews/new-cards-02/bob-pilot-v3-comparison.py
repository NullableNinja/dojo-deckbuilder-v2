"""Noncreative side-by-side review proofs from already rendered composites."""
import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
DEST=OUT/'proofs-bob-pilot-v3'
FONT=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',18)

def main():
 audit=json.loads((OUT/'bob-style-audit-snapshot.json').read_text())
 pilot=json.loads((OUT/'bob-pilot-v3-snapshot.json').read_text())
 ref7=audit['primaryReferences'][0]
 ref2=audit['primaryReferences'][1]
 v2=next(r for r in audit['candidates'] if r['catalogId']=='DDB-CMB-CORE-032')
 rows=[('OLD 002 v1 approved card scene',ref2,(800,360,1110,670)),
       ('OLD 007 v3 approved card scene',ref7,(170,0,510,300)),
       ('CMB032 v2 held target',v2,(180,0,600,340)),
       ('CMB032 v3 pilot correction',pilot['candidate'],(180,0,600,340))]
 proof_rows=[]
 for theme,bg in [('light','#f4f0e6'),('dark','#16232d')]:
  scene=Image.new('RGB',(2400,520),'#ddd9d0')
  heads=Image.new('RGB',(1600,480),'#ddd9d0')
  sd,hd=ImageDraw.Draw(scene),ImageDraw.Draw(heads)
  sd.text((12,8),'DIRECT CARD-SCENE COMPARISON | same original full framing | '+theme.upper(),font=FONT,fill='#172631')
  hd.text((12,8),'FEATURE DETAILS normalized to fit: face/hair/material only; head/body scale judged on full scenes',font=FONT,fill='#172631')
  for i,(label,row,box) in enumerate(rows):
   im=Image.open(ROOT/row['proofs'][theme])
   scaled=im.copy();scaled.thumbnail((600,450),Image.Resampling.LANCZOS)
   scene.paste(scaled,(i*600,70))
   sd.text((i*600+12,40),label,font=FONT,fill='#172631')
   crop=im.crop(box);crop.thumbnail((390,400),Image.Resampling.LANCZOS)
   heads.paste(Image.new('RGB',(400,410),bg),(i*400,70))
   heads.paste(crop,(i*400+(400-crop.width)//2,70+(410-crop.height)//2))
   hd.text((i*400+8,40),label,font=FONT,fill='#172631')
   if theme=='light':proof_rows.append({'label':label,'file':row['file'],'rawSha256':row['rawSha256'],'headDetailCrop':list(box)})
  scene.save(DEST/f'old002-old007-v2-v3-full-scenes-{theme}.png')
  heads.save(DEST/f'old002-old007-v2-v3-face-details-{theme}.png')
 (OUT/'bob-pilot-v3-comparison-layout.json').write_text(json.dumps({'method':'Crop/resize/layout of actual saved light/dark alpha composites only; raw art untouched. Head details normalized for features, not measurements. Full scenes retain native 4:3 framing.','items':proof_rows},indent=2)+'\n')
 print('Saved full scene and face-detail comparisons on light/dark backgrounds.')

if __name__=='__main__':main()
