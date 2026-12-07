from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import datetime,hashlib,io,json,re,sys

ROOT=Path(__file__).resolve().parents[4]
OUT=Path(__file__).resolve().parent
PROOFS=OUT/"proofs"
LEDGER=ROOT/"redesign/art-production/independent-review-current.json"
JOBS=ROOT/"redesign/full-library/artwork-jobs.json"
MODELS=ROOT/"redesign/combat-v3/published-models.json"
def read(p):return json.loads(p.read_text(encoding="utf-8-sig"))
def write(p,d):p.write_text(json.dumps(d,indent=2)+"\n",encoding="utf-8")
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def sha(b):return hashlib.sha256(b).hexdigest()
def maps():
    l=read(LEDGER);b=JOBS.read_bytes();j=json.loads(b.decode("utf-8-sig"))["jobs"]
    return {x["catalogId"]:x for x in l["pending"]},{x["catalogId"]:x for x in j},sha(b)
def init():
    PROOFS.mkdir(parents=True,exist_ok=True)
    if (OUT/"scope.json").exists():return
    pending,_,_=maps()
    rows=sorted([x for x in pending.values() if x["catalogId"].startswith(("DDB-DEF-","DDB-KAT-"))],key=lambda x:x["catalogId"])
    write(OUT/"scope.json",{"capturedAt":now(),"rows":rows})
    write(OUT/"results.json",{
        "reviewer":"Independent artwork reviewer06 / producer01",
        "scope":"Pending DEF and KAT only. Own RIT/LOC and other agents' ATK/STA/WPN/CON scopes excluded.",
        "rendererMethod":"Untouched native RGBA alpha_composited onto #f4f0e6/#16232d. Native RGB proofs; LANCZOS viewing-only pairs. No creative repair or normalization.",
        "verdictBinding":"Exact current artwork-jobs source path and PNG hash/version. Sidecar acceptance metadata is not an image edit.",
        "primaryBobReferences":["redesign/attacks/art/002-art-v1.png","redesign/full-library/art/ddb-atk-core-007__art-v3.png"],
        "reviewComplete":False,"results":[],"deferred":[],"resolvedExternally":[],
        "summary":{"scoped":len(rows),"reviewed":0,"pass":0,"hold":0,"remaining":len(rows)}})
def render(row,model,manifest):
    data=(ROOT/row["file"]).read_bytes()
    assert sha(data)==row["rawSha256"],"PNG changed before rendering"
    row={k:v for k,v in row.items() if k!="status"}
    stem=row["catalogId"]+"--"+row["rawSha256"][:12];proofs={}
    try:font=ImageFont.truetype("C:/Windows/Fonts/arial.ttf",16)
    except OSError:font=ImageFont.load_default()
    with Image.open(io.BytesIO(data)) as native:
        native.load();rgba=native.convert("RGBA");a=rgba.getchannel("A");h=a.histogram()
        tech={"format":native.format,"mode":native.mode,"size":list(native.size),"alphaExtrema":list(a.getextrema()),"zeroAlphaPixels":h[0],"partialAlphaPixels":sum(h[1:255]),"alphaBounds128":list(a.point(lambda x:255 if x>=128 else 0).getbbox())}
        pair=Image.new("RGB",(1440,584),"#59616a");draw=ImageDraw.Draw(pair)
        for col,(theme,bg) in enumerate([("light","#f4f0e6"),("dark","#16232d")]):
            comp=Image.new("RGBA",rgba.size,bg);comp.alpha_composite(rgba);comp=comp.convert("RGB")
            p=PROOFS/(stem+"-"+theme+".png");comp.save(p);proofs[theme]=p.relative_to(ROOT).as_posix()
            comp.thumbnail((696,522),Image.Resampling.LANCZOS);x=8+col*716
            draw.rectangle((x,8,x+707,575),fill=bg)
            draw.text((x+8,14),row["catalogId"]+" / "+theme,font=font,fill="#16232d" if theme=="light" else "#f4f0e6")
            pair.paste(comp,(x+(708-comp.width)//2,47+(522-comp.height)//2))
    p=PROOFS/(stem+"-pair.png");pair.save(p);proofs["pair"]=p.relative_to(ROOT).as_posix()
    version=re.search(r"-v(\d+)\.png$",row["file"])
    return {**row,"version":int(version.group(1)) if version else None,"name":model["name"],"artBrief":model.get("artBrief"),"artCastIds":model.get("artCastIds",[]),"proofs":proofs,"technicalEvidence":tech,"verifiedBeforeInspection":now(),"artworkJobsSha256AtCapture":manifest,"currentJobSource":row["file"]}
def verify(row):
    _,jobs,_=maps();j=jobs.get(row["catalogId"])
    return bool(j and j["source"]==row["file"] and sha((ROOT/j["source"]).read_bytes())==row["rawSha256"])
def prepare(batch):
    init();scope=read(OUT/"scope.json")["rows"];pending,jobs,mhash=maps()
    models={m["sourceCatalogId"]:m for m in read(MODELS)["models"]}
    rows=[];deferred=[];resolved=[]
    for old in scope[(batch-1)*10:batch*10]:
        cid=old["catalogId"];r=pending.get(cid);j=jobs.get(cid)
        if r is None:
            resolved.append({"catalogId":cid,"reason":"No longer pending; no duplicate review."});continue
        if not j or j["source"]!=r["file"]:
            deferred.append({"catalogId":cid,"reason":"Current job/ledger path mismatch","ledger":r,"job":j});continue
        p=ROOT/j["source"];actual=sha(p.read_bytes()) if p.is_file() else None
        if actual!=r["rawSha256"]:
            deferred.append({"catalogId":cid,"reason":"PNG/ledger hash mismatch","actualSha256":actual,"ledger":r});continue
        rows.append(render(r,models[cid],mhash))
    d={"batch":batch,"preparedAt":now(),"rows":rows,"deferred":deferred,"resolvedExternally":resolved}
    write(OUT/f"batch-{batch:02d}-input.json",d);print(json.dumps(d,indent=2))
def detail(batch,cid,coords):
    d=read(OUT/f"batch-{batch:02d}-input.json");r=next(x for x in d["rows"] if x["catalogId"]==cid)
    assert verify(r),"Job/source changed before native detail inspection"
    crop=[int(x) for x in coords.split(",")];paths={}
    for theme in ["light","dark"]:
        with Image.open(ROOT/r["proofs"][theme]) as im:part=im.crop(crop)
        p=PROOFS/f'{cid}--{r["rawSha256"][:12]}-detail-{crop[0]}-{crop[1]}-{theme}.png'
        part.save(p);paths[theme]=p.relative_to(ROOT).as_posix()
    with Image.open(ROOT/paths["light"]) as a,Image.open(ROOT/paths["dark"]) as b:
        pair=Image.new("RGB",(a.width+b.width,a.height));pair.paste(a,(0,0));pair.paste(b,(a.width,0))
        p=PROOFS/f'{cid}--{r["rawSha256"][:12]}-detail-{crop[0]}-{crop[1]}-pair.png'
        pair.save(p);paths["pair"]=p.relative_to(ROOT).as_posix()
    item={"crop":crop,"proofs":paths,"rawSha256":r["rawSha256"]}
    r.setdefault("nativeDetails",[]).append(item);write(OUT/f"batch-{batch:02d}-input.json",d);print(json.dumps(item,indent=2))
def commit(batch):
    d=read(OUT/f"batch-{batch:02d}-input.json");findings=read(OUT/f"batch-{batch:02d}-findings.json");rows=[]
    for r in d["rows"]:
        f=findings[r["catalogId"]];assert f["result"] in ["pass","hold"] and f["visuallyInspected"] is True
        current=verify(r);assert sha((ROOT/r["file"]).read_bytes())==r["rawSha256"],"Reviewed PNG bytes changed"
        rows.append({**r,**f,"current":current,"inspectedAt":now(),"currentJobAndPngVerifiedAtRecord":current,"approvalEffect":"Exact PNG hash/version visual verdict only; parent controls acceptance/selection/publication."})
    b={"reviewer":"Independent artwork reviewer06","batch":batch,"results":rows,"deferred":d["deferred"],"resolvedExternally":d["resolvedExternally"],"summary":{"reviewed":len(rows),"pass":sum(r["result"]=="pass" for r in rows),"hold":sum(r["result"]=="hold" for r in rows)}}
    write(OUT/f"batch-{batch:02d}.json",b)
    a=read(OUT/"results.json");allb=[read(p) for p in sorted(OUT.glob("batch-[0-9][0-9].json"))]
    for key in ["results","deferred","resolvedExternally"]:a[key]=[r for b in allb for r in b[key]]
    total=len(read(OUT/"scope.json")["rows"]);a["summary"]={"scoped":total,"reviewed":len(a["results"]),"pass":sum(r["result"]=="pass" for r in a["results"]),"hold":sum(r["result"]=="hold" for r in a["results"]),"resolvedExternally":len(a["resolvedExternally"]),"remaining":total-len(a["results"])-len(a["resolvedExternally"])}
    a["reviewComplete"]=a["summary"]["remaining"]==0 and not a["deferred"];a["updatedAt"]=now()
    write(OUT/"results.json",a);print(json.dumps({"batch":b["summary"],"aggregate":a["summary"]},indent=2))
if __name__=="__main__":
    cmd=sys.argv[1]
    if cmd=="prepare":prepare(int(sys.argv[2]))
    elif cmd=="detail":detail(int(sys.argv[2]),sys.argv[3],sys.argv[4])
    elif cmd=="commit":commit(int(sys.argv[2]))
    elif cmd=="verify":
        rows=read(OUT/f"batch-{int(sys.argv[2]):02d}-input.json")["rows"];print(json.dumps({"verified":all(verify(r) for r in rows),"count":len(rows)}))
    else:raise ValueError(cmd)
