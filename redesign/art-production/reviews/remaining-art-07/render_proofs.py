"""Save diagnostic proofs from unchanged current selected PNGs before manual review.
Only this review directory is writable. No source/global/sidecar writes.
Re-run reproduces exact native composites and pair panels; manual findings separate.
"""
import sys
sys.dont_write_bytecode = True
import hashlib, io, json
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, __version__ as PILLOW_VERSION
OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
COLORS={"light":(255,255,255,255),"dark":(14,30,47,255)}
TILE=(820,615)
HEADER=38
def sha(b): return hashlib.sha256(b).hexdigest()
def rel(p): return p.resolve().relative_to(ROOT).as_posix()
def write_json(p,d):
    assert p.resolve().is_relative_to(OUT)
    p.write_text(json.dumps(d,ensure_ascii=True,indent=2)+"\n",encoding="utf8")
def save(p,im):
    assert p.resolve().is_relative_to(OUT)
    b=io.BytesIO()
    im.save(b,format="PNG",compress_level=6,optimize=False)
    data=b.getvalue()
    p.parent.mkdir(parents=True,exist_ok=True)
    if p.exists(): assert p.read_bytes()==data, "Proof changed: "+str(p)
    else: p.write_bytes(data)
    return {"file":rel(p),"sha256":sha(data),"size":list(im.size),"pixelSha256":sha(im.tobytes())}
def composite(im,theme):
    return Image.alpha_composite(Image.new("RGBA",im.size,COLORS[theme]),im).convert("RGB")
def pair(comps,title):
    out=Image.new("RGB",(1640,653),(214,214,214))
    draw=ImageDraw.Draw(out)
    try: font=ImageFont.truetype("C:/Windows/Fonts/arial.ttf",22)
    except OSError: font=ImageFont.load_default()
    for n,theme in enumerate(("light","dark")):
        thumb=comps[theme].copy()
        thumb.thumbnail(TILE,Image.Resampling.LANCZOS)
        out.paste(thumb,(n*820+(820-thumb.width)//2,HEADER+(615-thumb.height)//2))
        draw.text((n*820+12,8),title+" | "+theme.upper()+" actual RGBA",font=font,fill=(0,0,0))
    return out
def main():
    snapshot=json.loads((OUT/"selection-snapshot.json").read_text(encoding="utf8"))
    jobs_data=(ROOT/"redesign/full-library/artwork-jobs.json").read_bytes()
    jd=json.loads(jobs_data.decode("utf-8-sig"))
    job_rows=jd if isinstance(jd,list) else jd.get("jobs",[])
    jobs={r["catalogId"]:r for r in job_rows}
    rows=snapshot["rows"]
    assert all(r["catalogId"].startswith(("DDB-ATK-","DDB-STA-","DDB-WPN-")) for r in rows)
    artifacts=[];records=[];refs=[]
    for n,row in enumerate(rows+snapshot["references"],1):
        cid=row["catalogId"];raw=ROOT/row["file"];data=raw.read_bytes();digest=sha(data)
        if "rawSha256" in row:
            assert digest==row["rawSha256"],cid+" source changed"
            assert jobs[cid]["source"]==row["file"],cid+" selected source changed"
        with Image.open(io.BytesIO(data)) as image:
            mode=image.mode;rgba=image.convert("RGBA")
        alpha=rgba.getchannel("A");hist=alpha.histogram();box=alpha.getbbox()
        proof={};stem=cid+"--"+raw.stem+"--"+digest[:12]
        comps={t:composite(rgba,t) for t in COLORS}
        for theme,im in comps.items():
            e=save(OUT/"proofs"/(stem+"-"+theme+".png"),im);artifacts.append(e);proof[theme]=e["file"]
        e=save(OUT/"proofs"/(stem+"-pair.png"),pair(comps,raw.name));artifacts.append(e);proof["pair"]=e["file"]
        rec={**row,"rawSha256":digest,"nativeMode":mode,"size":list(rgba.size),"alpha":{"bbox":box,"zeroPixels":hist[0],"partialPixels":sum(hist[1:255]),"opaquePixels":hist[255],"margins":None if not box else [box[0],box[1],rgba.width-box[2],rgba.height-box[3]]},"proofs":proof}
        (records if "rawSha256" in row else refs).append(rec)
        assert sha(raw.read_bytes())==digest
        if n%5==0: print(json.dumps({"rendered":n,"total":len(rows)+len(snapshot["references"])}),flush=True)
    context={}
    for name,path in {"reviewIndex":"redesign/art-production/independent-review-current.json","jobs":"redesign/full-library/artwork-jobs.json","normalizer":"redesign/artwork/manifest.json","styleLock":"redesign/combat-v3/art-style-lock.json"}.items():
        b=(ROOT/path).read_bytes();context[name]={"file":path,"sha256":sha(b)}
    write_json(OUT/"proof-manifest.json",{"createdAt":datetime.now(timezone.utc).isoformat(),"method":{"colors":{"light":"#ffffff","dark":"#0e1e2f"},"native":"Pillow Image.alpha_composite at native RGBA dimensions, RGB PNG.","pair":"820x615 LANCZOS contain per theme; 38px gray header; Arial22 or default.","rawEdits":False,"hiddenRgb":"RGB beneath alpha zero is invisible and not haze."},"pillow":PILLOW_VERSION,"context":context,"records":records,"references":refs,"artifacts":artifacts})
    print(json.dumps({"complete":True,"cards":len(records),"references":len(refs),"proofs":len(artifacts)}),flush=True)
if __name__=="__main__": main()
