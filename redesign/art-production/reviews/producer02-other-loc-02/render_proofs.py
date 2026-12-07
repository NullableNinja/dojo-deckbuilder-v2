"""Reproduce saved QA proofs from exact, previously reviewed raw PNG bytes.

This is after-review evidence reproduction, not creative art or a new visual
inspection. All original findings and verdicts are copied without alteration.
"""
from __future__ import annotations
import sys
sys.dont_write_bytecode = True
import hashlib
import io
import json
import re
import zlib
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, __version__ as PILLOW_VERSION

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
SNAPSHOT = OUT / "review-snapshot.json"
COLORS = {"light": (255, 255, 255, 255), "dark": (14, 30, 47, 255)}
TILE = (820, 615)
HEADER = 38
DETAIL_BOXES = {
    "DDB-LOC-CORE-015": (590, 430, 1020, 820),
    "DDB-LOC-CORE-016": (550, 300, 930, 610),
}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def relative(path):
    return path.resolve().relative_to(ROOT).as_posix()

def destination(path):
    resolved = path.resolve()
    if not resolved.is_relative_to(OUT):
        raise ValueError("Write escapes authorized proof folder")
    return resolved

def write_png(path, image):
    path = destination(path)
    stream = io.BytesIO()
    image.save(stream, format="PNG", compress_level=6, optimize=False)
    data = stream.getvalue()
    if path.exists():
        if path.read_bytes() != data:
            raise ValueError("Existing proof differs; preserve it: " + str(path))
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return {"file": relative(path), "sha256": sha(data),
            "pixelSha256": sha(image.tobytes()), "size": list(image.size)}

def write_json(path, data):
    destination(path).write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

def composite(source, color):
    return Image.alpha_composite(
        Image.new("RGBA", source.size, color), source
    ).convert("RGB")

def pair_image(composites, filename):
    pair = Image.new("RGB", (TILE[0] * 2, TILE[1] + HEADER), (214, 214, 214))
    draw = ImageDraw.Draw(pair)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    for col, theme in enumerate(("light", "dark")):
        thumb = composites[theme].copy()
        thumb.thumbnail(TILE, Image.Resampling.LANCZOS)
        x = col * TILE[0] + (TILE[0] - thumb.width) // 2
        y = HEADER + (TILE[1] - thumb.height) // 2
        pair.paste(thumb, (x, y))
        title = filename + " | " + theme.upper() + " actual RGBA"
        draw.text((col * TILE[0] + 12, 8), title, fill=(0, 0, 0), font=font)
    return pair

def main():
    started = datetime.now(timezone.utc).isoformat()
    snapshot_data = SNAPSHOT.read_bytes()
    snapshot = json.loads(snapshot_data.decode("utf-8-sig"))
    rows = snapshot["reviewRecords"]
    expected = {f"DDB-LOC-CORE-{i:03d}" for i in range(11, 31)}
    if {r["catalogId"] for r in rows} != expected or len(rows) != 20:
        raise ValueError("Only Gibbs LOC011-030 may be reproduced")

    # Preflight every exact reviewed PNG before creating any proof.
    inputs = {}
    for row in rows:
        cid = row["catalogId"]
        raw = (ROOT / row["raw"]).resolve()
        if not raw.is_relative_to(ROOT / "redesign/full-library/art"):
            raise ValueError("Unexpected raw path: " + cid)
        if not re.fullmatch(r"ddb-loc-core-\d{3}__art-v2\.png", raw.name):
            raise ValueError("This report binds reviewed v2 PNGs only: " + cid)
        data = raw.read_bytes()
        if sha(data) != row["rawSha256"]:
            raise ValueError("Reviewed PNG hash changed: " + cid)
        sidecar = (ROOT / row["sidecar"]).resolve()
        sidecar_before = sha(sidecar.read_bytes()) if sidecar.exists() else None
        inputs[cid] = (raw, data, sidecar, sidecar_before)

    proof_dir = destination(OUT / "proofs")
    proof_dir.mkdir(parents=True, exist_ok=True)
    results = []
    artifact_hashes = []
    for index, row in enumerate(sorted(rows, key=lambda r: r["catalogId"]), 1):
        cid = row["catalogId"]
        raw, raw_data, sidecar, sidecar_before = inputs[cid]
        with Image.open(io.BytesIO(raw_data)) as source:
            if source.format != "PNG" or source.mode != "RGBA":
                raise ValueError("Reviewed source is no longer native RGBA PNG: " + cid)
            rgba = source.convert("RGBA")
        composites = {name: composite(rgba, color)
                      for name, color in COLORS.items()}
        stem = f"{cid}-v2-{row['rawSha256'][:12]}"
        proofs = {}
        for theme, image in composites.items():
            evidence = write_png(proof_dir / f"{stem}-{theme}.png", image)
            proofs[theme] = evidence["file"]
            artifact_hashes.append(evidence)
        evidence = write_png(
            proof_dir / f"{stem}-pair.png",
            pair_image(composites, raw.name),
        )
        proofs["pair"] = evidence["file"]
        artifact_hashes.append(evidence)

        if cid in DETAIL_BOXES:
            # Reproduce the same native detail crops actually viewed in review.
            crop = rgba.crop(DETAIL_BOXES[cid])
            width, height = crop.size
            detail = Image.new("RGB", (width * 4, height * 2))
            for col, theme in enumerate(("light", "dark")):
                view = composite(crop, COLORS[theme]).resize(
                    (width * 2, height * 2), Image.Resampling.NEAREST
                )
                detail.paste(view, (col * width * 2, 0))
            evidence = write_png(proof_dir / f"{stem}-native-detail-pair.png", detail)
            proofs["nativeDetailPair"] = evidence["file"]
            artifact_hashes.append(evidence)

        sidecar_after = sha(sidecar.read_bytes()) if sidecar.exists() else None
        results.append({
            "catalogId": cid,
            "name": row.get("currentName"),
            "file": row["raw"],
            "filename": raw.name,
            "version": 2,
            "rawSha256": row["rawSha256"],
            "result": row["result"],
            "visuallyInspected": True,
            "inspectedAt": row["reviewedAtUtc"],
            "findings": [row["inspection"]],
            "proofs": proofs,
            "reviewer": "production-worker-02, independently reviewing Gibbs",
            "proofReproducedAfterReview": True,
            "proofReproducedAt": started,
            "inspectionBasis": (
                "Original in-memory actual light/dark composites and any recorded "
                "native details were manually inspected at inspectedAt. These saved "
                "proofs were reproduced AFTER that review from the identical raw PNG "
                "hash. Reproduction does not claim a new visual inspection."
            ),
            "originalReviewEvidence": {
                "file": snapshot["sourceReviewFile"],
                "pointer": "independentReviewOtherProducer.records." + cid,
                "snapshot": relative(SNAPSHOT),
                "snapshotSha256": sha(snapshot_data),
                "originalProofEvidence": row.get("proofEvidence"),
                "additionalOriginalProof": row.get("additionalProof"),
            },
            "framingAdvisory": row.get("framingAdvisory"),
            "nativeAlphaMetadata": row.get("nativeAlphaMetadata"),
            "sidecarProvenance": {
                "file": row["sidecar"],
                "sha256AtOriginalReview": row.get("sidecarSha256"),
                "sha256BeforeProofReproduction": sidecar_before,
                "sha256AfterProofReproduction": sidecar_after,
                "differsSinceOriginalReview": sidecar_after != row.get("sidecarSha256"),
                "changedDuringProofReproduction": sidecar_before != sidecar_after,
                "interpretation": (
                    "Sidecar inspection/publicationGate acceptance metadata may "
                    "legitimately change after review. It is not an image edit or "
                    "visual failure. Visual verdict binds the PNG hash/version."
                ),
            },
        })
        if index % 5 == 0:
            print(json.dumps({"reproduced": index, "of": 20}), flush=True)

    # Recheck every PNG after rendering; no verdict migrates to a changed image.
    for row in rows:
        if sha(inputs[row["catalogId"]][0].read_bytes()) != row["rawSha256"]:
            raise ValueError("PNG changed during proof reproduction: " + row["catalogId"])

    for result in results:
        for proof in result["proofs"].values():
            if not (ROOT / proof).is_file():
                raise ValueError("Missing proof required by acceptance gate")

    summary = {
        "reviewed": len(results),
        "pass": sum(r["result"] == "pass" for r in results),
        "hold": sum(r["result"] == "hold" for r in results),
    }
    report = {
        "schemaVersion": 1,
        "reviewer": "production-worker-02 independent QA of Gibbs / production-worker-01",
        "scope": "LOC-CORE011-030 reviewed v2 PNGs only; own CON/LOC excluded.",
        "reviewComplete": True,
        "status": "Original verdicts preserved; after-review proof reproduction complete.",
        "summary": summary,
        "counts": summary,
        "method": {
            "original": snapshot["originalMethod"],
            "colors": {"light": "#ffffff", "dark": "#0e1e2f"},
            "nativeProofs": "Pillow Image.alpha_composite at original native RGBA size; RGB PNG save.",
            "pairProofs": (
                "Same review display recipe: 820x615 LANCZOS contain panels, "
                "38-pixel gray header, Arial 22 or Pillow default fallback."
            ),
            "detailProofs": {
                "cropBoxes": {k: list(v) for k, v in DETAIL_BOXES.items()},
                "display": "Same native crop boxes viewed during review; 2x NEAREST display on both colors.",
            },
            "rawProcessing": "No crop, alpha threshold, rescale, repaint or byte modification of source PNGs.",
            "hiddenRgb": "RGB beneath alpha-zero is not visible haze.",
        },
        "proofProvenance": {
            "afterReviewReproduction": True,
            "generatedAt": started,
            "completedAt": datetime.now(timezone.utc).isoformat(),
            "renderer": relative(Path(__file__)),
            "rendererSha256": sha(Path(__file__).read_bytes()),
            "snapshot": relative(SNAPSHOT),
            "snapshotSha256": sha(snapshot_data),
            "toolchain": {"python": sys.version, "pillow": PILLOW_VERSION, "zlib": zlib.ZLIB_VERSION},
            "reproduceCommand": "python " + relative(Path(__file__)),
            "newCreativeArt": False,
            "newVisualInspectionClaimed": False,
            "originalManualObservationsPreserved": True,
        },
        "sourceIntegrity": {
            "all20RawPngHashesMatchOriginalReview": True,
            "rawWrites": 0,
            "sidecarWrites": 0,
            "verdictBoundTo": "Exact PNG filename, version and SHA-256.",
            "sidecarAcceptanceMetadataIsNotImageContent": True,
        },
        "writeScope": relative(OUT) + "/ only; no global metadata, Git, source PNG or source sidecar writes.",
        "results": results,
    }
    write_json(OUT / "proof-manifest.json", {
        "afterReviewReproduction": True,
        "createdAt": started,
        "colors": {"light": "#ffffff", "dark": "#0e1e2f"},
        "sourceSnapshotSha256": sha(snapshot_data),
        "proofCount": len(artifact_hashes),
        "artifacts": artifact_hashes,
    })
    write_json(OUT / "results.json", report)
    print(json.dumps({
        "pass": True, "summary": summary, "pairProofs": 20,
        "nativeThemeProofs": 40, "nativeDetailPairs": 2,
        "rawHashesPreserved": 20, "sourceWrites": 0,
        "results": relative(OUT / "results.json"),
    }), flush=True)

if __name__ == "__main__":
    main()
