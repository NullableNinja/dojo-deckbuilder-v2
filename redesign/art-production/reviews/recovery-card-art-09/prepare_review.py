
import collections
import hashlib
import io
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
REVIEWS = OUT.parent
PRODUCTION = REVIEWS.parent
STYLE = ROOT / "redesign/combat-v3/art-style-lock.json"
BACKGROUNDS = {"light": "#ffffff", "dark": "#0e1e2f"}
ID = re.compile(r"(DDB-[A-Z]+-[A-Z]+-\d{3})", re.I)
VERSION = re.compile(r"-v(\d+)\.png$", re.I)
REFERENCES = [
    ("Bob old002 (also shows Alice)", "redesign/attacks/art/002-art-v1.png"),
    ("Bob old007", "redesign/full-library/art/ddb-atk-core-007__art-v3.png"),
    ("Paper Dummy", "redesign/prototype/art/cast/paper-dummy-master-v1.png"),
    ("Alice", "redesign/prototype/art/cast/alice-master-v1.png"),
    ("Formless", "redesign/prototype/art/cast/formless-master-v1.png"),
]


def relative(path):
    return path.relative_to(ROOT).as_posix()


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def version(path):
    match = VERSION.search(path or "")
    return int(match[1]) if match else 0


def walk(data):
    if isinstance(data, dict):
        yield data
        for value in data.values():
            yield from walk(value)
    elif isinstance(data, list):
        for value in data:
            yield from walk(value)


def finding(row):
    for key in ("findings", "criteria", "failedCriteria", "visualIssues", "finding", "reason", "issue"):
        if row.get(key):
            return row[key]
    return None


def review_history():
    records = collections.defaultdict(list)
    drafts = {}
    reports = sorted(p for p in REVIEWS.rglob("*.json") if OUT not in p.parents)
    for report in reports:
        data = read(report)
        for row in walk(data):
            cid = row.get("catalogId")
            if not isinstance(cid, str) or not ID.fullmatch(cid):
                continue
            if report.name == "observations-draft.json":
                drafts[cid] = {**row, "report": relative(report)}
                continue
            source = row.get("file") or row.get("selectedFile") or row.get("heldFile")
            digest = row.get("rawSha256") or row.get("sha256") or row.get("heldSha256")
            if not isinstance(source, str) or not source.lower().endswith(".png"):
                continue
            status = row.get("result") or row.get("visualStatus") or row.get("status")
            if (row.get("heldFile") or report.name == "holds.json") and status not in ("pass", "hold"):
                status = "hold"
            if status not in ("pass", "hold") or not isinstance(digest, str) or len(digest) != 64:
                continue
            evidence = row.get("proofs") or row.get("proof") or row.get("detailProof")
            notes = finding(row)
            if not notes:
                continue
            records[cid].append({
                "file": source.replace("\\", "/"), "rawSha256": digest, "result": status,
                "report": relative(report), "finding": notes, "priorProofs": evidence,
                "definitive": bool(evidence and row.get("visuallyInspected") is not False),
            })
    return records, drafts, [relative(p) for p in reports]


def inventory():
    index = read(PRODUCTION / "independent-review-current.json")
    production = read(PRODUCTION / "manifest.json")
    jobs = {x["catalogId"]: x for x in read(ROOT / "redesign/full-library/artwork-jobs.json")["jobs"]}
    models = {x["sourceCatalogId"]: x for x in read(ROOT / "redesign/combat-v3/published-models.json")["models"]}
    indexed = {x["catalogId"]: x for x in index["cards"]}
    history, drafts, reports = review_history()
    candidates = collections.defaultdict(list)
    for directory in (ROOT / "redesign").iterdir():
        for path in (directory / "art").glob("*.png"):
            match = ID.match(path.name)
            if match and version(path.name):
                candidates[match[1].upper()].append(relative(path))
    candidates = {
        cid: sorted(paths, key=lambda p: (version(p), p.startswith("redesign/full-library/"), p), reverse=True)
        for cid, paths in candidates.items()
    }
    missing = set(production["remainingFromInitialQueue"]) | set(production["remainingNonBossCardIds"]) | (set(jobs) - set(indexed))
    pending = {r["catalogId"] for r in index["pending"]}
    held_index = {r["catalogId"] for r in index["selectedVisualHolds"]}
    stale = {cid for cid, row in indexed.items() if cid in jobs and jobs[cid].get("source") != row["file"]}
    prior_holds = {cid for cid, rows in history.items() if any(x["result"] == "hold" for x in rows)}
    held_img_repairs = {
        cid for cid in prior_holds & candidates.keys() & jobs.keys()
        if candidates[cid][0] != jobs[cid].get("source")
        and version(candidates[cid][0]) > version(jobs[cid].get("source"))
    }
    scope = missing | pending | held_index | stale | held_img_repairs
    rows, no_source = [], []
    for cid in sorted(scope):
        job_source = jobs.get(cid, {}).get("source")
        latest = candidates.get(cid, [None])[0]
        sources = {}
        if latest and (cid in missing or cid in held_img_repairs):
            sources[latest] = "missing-candidate" if cid in missing else "latest-repair"
        if job_source and (cid in pending or cid in held_index or cid in missing or cid in stale):
            sources.setdefault(job_source, "pending-existing" if cid in pending else "selected-source")
        if not sources or not any((ROOT / p).is_file() for p in sources):
            no_source.append({"catalogId": cid, "name": models.get(cid, {}).get("name"), "candidate": latest, "jobSource": job_source})
        for source, queue in sources.items():
            path = ROOT / source
            if not path.is_file():
                continue
            digest = sha(path.read_bytes())
            exact = [
                h for h in history[cid] if h["file"].casefold() == source.casefold()
                and h["rawSha256"] == digest and h["definitive"]
            ]
            dispositions = {h["result"] for h in exact}
            exact.sort(key=lambda h: (h["priorProofs"] is not None, len(str(h["finding"])), h["report"]), reverse=True)
            holds = {}
            for h in history[cid]:
                if h["result"] == "hold":
                    key = (h["file"], h["rawSha256"])
                    if key not in holds or (h["definitive"], len(str(h["finding"]))) > (holds[key]["definitive"], len(str(holds[key]["finding"]))):
                        holds[key] = h
            model = models.get(cid, {})
            rows.append({
                "catalogId": cid, "file": source, "rawSha256": digest, "version": version(source),
                "name": model.get("name") or indexed.get(cid, {}).get("name"), "queue": queue,
                "artBrief": model.get("artBrief"), "artCastIds": model.get("artCastIds", []),
                "jobSource": job_source, "indexedFile": indexed.get(cid, {}).get("file"),
                "indexedSha256": indexed.get(cid, {}).get("rawSha256"), "latestCandidate": latest,
                "priorHolds": sorted(holds.values(), key=lambda h: version(h["file"]), reverse=True),
                "priorExactVerdicts": exact,
                "priorDisposition": next(iter(dispositions)) if len(dispositions) == 1 else None,
                "priorConflict": len(dispositions) > 1,
                "draft": drafts.get(cid) if source == indexed.get(cid, {}).get("file") else None,
            })
    priority = {"missing-candidate": 0, "latest-repair": 1, "selected-source": 2, "pending-existing": 3}
    rows.sort(key=lambda r: (priority[r["queue"]], r["catalogId"], r["file"]))
    return {
        "capturedAt": datetime.now(timezone.utc).isoformat(), "recordedIndexCounts": index["counts"],
        "missingAtCheckpoint": sorted(missing), "indexSourceMismatches": sorted(stale),
        "pendingAtCheckpoint": sorted(pending), "reportsScanned": reports, "noSource": no_source, "rows": rows,
        "inputHashes": {relative(p): sha(p.read_bytes()) for p in (
            PRODUCTION / "independent-review-current.json", PRODUCTION / "manifest.json",
            ROOT / "redesign/full-library/artwork-jobs.json", ROOT / "redesign/artwork/manifest.json", STYLE,
        )},
    }


def composites(row):
    data = (ROOT / row["file"]).read_bytes()
    assert sha(data) == row["rawSha256"], row["file"]
    with Image.open(io.BytesIO(data)) as source:
        rgba = source.convert("RGBA")
    return {
        theme: Image.alpha_composite(Image.new("RGBA", rgba.size, background), rgba).convert("RGB")
        for theme, background in BACKGROUNDS.items()
    }


def proof_name(row):
    return row["catalogId"] + "--" + row["rawSha256"][:12]


def sheet(rows, path, width=540, height=405):
    header = 26
    canvas = Image.new("RGB", (width * 2, (height + header) * len(rows)), "#c6cbd2")
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 16)
    for i, (label, images) in enumerate(rows):
        for j, (theme, image) in enumerate(images.items()):
            x, y = j * width, i * (height + header)
            draw.text((x + 8, y + 3), f"{label} | {theme}", font=font, fill="#101820")
            draw.rectangle((x, y + header, x + width - 1, y + header + height - 1), fill=BACKGROUNDS[theme])
            image.thumbnail((width, height), Image.Resampling.LANCZOS)
            canvas.paste(image, (x + (width-image.width)//2, y + header + (height-image.height)//2))
    canvas.save(path, compress_level=4)


def save_reference():
    found = []
    for label, source in REFERENCES:
        path = ROOT / source
        if path.exists():
            found.append((label, source))
    snap = read(REVIEWS / "remaining-art-07/selection-snapshot.json")
    for r in snap["references"]:
        source = r["file"]
        if source not in {p for _, p in found} and (ROOT / source).is_file() and not "bob" in source.lower():
            found.append((r["catalogId"], source))
    refs = [{"catalogId": label, "file": source, "rawSha256": sha((ROOT / source).read_bytes())} for label, source in found]
    sheet([(r["catalogId"], composites(r)) for r in refs], OUT / "reference-scenes.png", 330, 248)
    return refs


def main():
    snapshot = inventory()
    write(OUT / "queue.json", snapshot)
    report = [(r["catalogId"], r["queue"], r["version"], "conflict" if r["priorConflict"] else r["priorDisposition"]) for r in snapshot["rows"]]
    print("Counts", collections.Counter((r[1], r[3]) for r in report), flush=True)
    print("Priority unresolved", [r for r in report if r[1] != "pending-existing" and not r[3]], flush=True)
    print("No source", snapshot["noSource"], flush=True)
    for folder in ("proofs", "review-sheets", "worker-verdicts"):
        (OUT / folder).mkdir(exist_ok=True)
    references = save_reference()
    unreviewed = [r for r in snapshot["rows"] if not r["priorDisposition"]]
    proof_rows = []
    for i, row in enumerate(unreviewed):
        images = composites(row)
        proofs = {}
        for theme, image in images.items():
            target = OUT / "proofs" / f"{proof_name(row)}-{theme}.png"
            image.save(target, compress_level=4)
            proofs[theme] = {"file": relative(target), "sha256": sha(target.read_bytes()), "size": list(image.size)}
        proof_rows.append({**row, "proofs": proofs, "reviewKey": proof_name(row)})
        if (i + 1) % 15 == 0:
            print(f"Rendered {i + 1}/{len(unreviewed)} native pairs", flush=True)
    groups = collections.defaultdict(list)
    for row in proof_rows:
        phase = "priority" if row["queue"] != "pending-existing" else "existing-" + row["catalogId"].split("-")[1].lower()
        groups[phase].append(row)
    batches = []
    for phase, group in groups.items():
        for start in range(0, len(group), 6):
            rows = group[start:start+6]
            batch = f"{phase}-{start//6+1:02}"
            sheets = []
            for i in range(0, len(rows), 2):
                target = OUT / "review-sheets" / f"{batch}-{i//2+1}.png"
                items = [(r["reviewKey"], {theme: Image.open(ROOT / proof["file"]) for theme, proof in r["proofs"].items()}) for r in rows[i:i+2]]
                sheet(items, target)
                for _, images in items:
                    for image in images.values():
                        image.close()
                sheets.append(relative(target))
            batches.append({"batch": batch, "reviewKeys": [r["reviewKey"] for r in rows], "sheets": sheets})
    write(OUT / "proof-manifest.json", {"backgrounds": BACKGROUNDS, "method": "Pillow native-resolution RGBA alpha compositing, saved RGB PNGs. Viewing sheets are Lanczos previews.", "references": references, "records": proof_rows, "batches": batches})
    print(f"Rendered {len(proof_rows)} native pairs and {len(batches)} review assignments", flush=True)


if __name__ == "__main__":
    main()

