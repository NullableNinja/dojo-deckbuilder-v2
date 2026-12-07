import sys
sys.dont_write_bytecode=True
import io,json,hashlib
from pathlib import Path
from PIL import Image
from render_proofs import OUT,ROOT,COLORS,composite,save,write_json
BOXES={
"DDB-ATK-CORE-069":(.34,.17,.55,.50),
"DDB-ATK-CORE-070":(.10,.25,.56,.72),
"DDB-ATK-PPR-008":(.38,.13,.53,.34),
"DDB-ATK-PPR-012":(.34,.13,.47,.39),
"DDB-STA-CORE-007":(.20,.12,.88,.66),
"DDB-STA-CORE-008":(.31,.22,.97,.43)
}
m=json.loads((OUT/"proof-manifest.json").read_text())
rows={r["catalogId"]:r for r in m["records"]}
details=[]
for cid,frac in BOXES.items():
 r=rows[cid];data=(ROOT/r["file"]).read_bytes();assert hashlib.sha256(data).hexdigest()==r["rawSha256"]
 im=Image.open(io.BytesIO(data)).convert("RGBA")
 box=tuple(round(v*s) for v,s in zip(frac,(im.width,im.height,im.width,im.height)))
 crop=im.crop(box);pair=Image.new("RGB",(crop.width*4,crop.height*2))
 for n,theme in enumerate(("light","dark")):
  pair.paste(composite(crop,theme).resize((crop.width*2,crop.height*2),Image.Resampling.NEAREST),(n*crop.width*2,0))
 target=OUT/"proofs"/(cid+"--"+r["rawSha256"][:12]+"--native-detail-pair.png")
 if target.exists():
  try:
   with Image.open(target) as check: check.verify()
  except (OSError,SyntaxError):
   assert target.resolve().is_relative_to(OUT/"proofs")
   target.unlink() # Only replace own incomplete diagnostic after disk-full failure.
 evidence=save(target,pair)
 details.append({"catalogId":cid,"file":r["file"],"rawSha256":r["rawSha256"],"box":box,"display":"Native crop, 2x NEAREST; white left/navy right",**evidence})
write_json(OUT/"detail-manifest.json",{"details":details})
print(json.dumps(details),flush=True)
