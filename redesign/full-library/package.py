"""Build the cumulative, partial Paper-Fu review ZIPs from validated current files.

Run --check-only while the parent is working. Run --parent-ready only after the
parent explicitly releases its validated exports for packaging. No generators,
legacy 136-card scripts, Git commands or production writes are invoked here.
"""
from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import argparse
from collections import Counter
import hashlib
import html
from html.parser import HTMLParser
import io
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import tempfile
from urllib.parse import unquote, urlsplit
import zipfile
import zlib

from PIL import Image, __version__ as PILLOW_VERSION


HERE = Path(__file__).resolve().parent
BASE = HERE.parent
ROOT = BASE.parent
REPORT = HERE / "package-checks.json"
TARGETS = {
    "full": BASE / "downloads/paper-fu-library-review-03.zip",
    "artworkAndJson": BASE / "downloads/paper-fu-artwork-and-json-review-03.zip",
}
ZIP_DATE = (1980, 1, 1, 0, 0, 0)
FRONT_SIZE = (1146, 1572)
COMPARISON_SIZE = (1668, 1288)
ART_SIZE = (1536, 1152)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def safe_name(value):
    require(isinstance(value, str) and value and "\\" not in value, f"Invalid ZIP path: {value}")
    path = PurePosixPath(value)
    require(not path.is_absolute() and ":" not in value and ".." not in path.parts,
            f"Unsafe ZIP path: {value}")
    require(str(path) == value and not value.endswith("/"), f"Noncanonical ZIP path: {value}")
    return value


def portable(value):
    """Repository provenance keeps its original spelling; archive root is redesign."""
    safe_name(value)
    return value.removeprefix("redesign/")


def atomic_bytes(path, data):
    require(path == REPORT or path in TARGETS.values(), f"Unauthorized output: {path}")
    require(not path.is_symlink(), f"Refusing output symlink: {path}")
    if path.is_file() and path.read_bytes() == data:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix="." + path.name + ".", delete=False) as file:
            temporary = Path(file.name)
            file.write(data)
        os.replace(temporary, path)
    finally:
        if temporary and temporary.exists():
            temporary.unlink()


class Inputs:
    def __init__(self):
        self.hashes = {}

    def read(self, relative):
        safe_name(relative)
        path = (ROOT / relative).resolve()
        require(path.is_relative_to(ROOT.resolve()), f"Input escapes repository: {relative}")
        data = path.read_bytes()
        value = digest(data)
        previous = self.hashes.setdefault(relative, value)
        require(previous == value, f"Input changed during packaging: {relative}")
        return data

    def json(self, relative):
        return json.loads(self.read(relative).decode("utf-8-sig"))

    def unchanged(self):
        for name, sha in sorted(self.hashes.items()):
            require(digest((ROOT / name).read_bytes()) == sha, f"Input changed during packaging: {name}")


class Payload:
    def __init__(self, inputs):
        self.inputs = inputs
        self.data = {}
        self.sources = {}

    def put(self, name, data, source=None):
        safe_name(name)
        require(name not in self.data or self.data[name] == data, f"Conflicting ZIP member: {name}")
        self.data[name] = data
        if source:
            self.sources[name] = source

    def add(self, relative):
        self.put(portable(relative), self.inputs.read(relative), relative)


def indexed(rows, key, label):
    result = {row[key]: row for row in rows}
    require(len(result) == len(rows), f"Duplicate {key} in {label}")
    return result


def image_check(data, name, expected=None, rgba=False):
    with Image.open(io.BytesIO(data)) as image:
        require(image.format == "PNG", f"Not PNG: {name}")
        require(getattr(image, "n_frames", 1) == 1, f"Animated PNG: {name}")
        dimensions, mode = image.size, image.mode
        if expected:
            require(dimensions == expected, f"Incorrect PNG dimensions: {name}: {dimensions}, expected {expected}")
        image.verify()
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        if rgba:
            require(image.mode == "RGBA", f"Artwork is not RGBA: {name}")
            require(image.getchannel("A").getextrema()[0] == 0, f"No transparent artwork padding: {name}")
        pixels = digest(image.convert("RGBA").tobytes())
    return {"width": dimensions[0], "height": dimensions[1], "format": "PNG", "mode": mode,
            "sha256": digest(data), "rgbaPixelSha256": pixels}


def inventory(payload):
    return [{"file": name, "bytes": len(data), "sha256": digest(data),
             "crc32": f"{zlib.crc32(data) & 0xffffffff:08x}"}
            for name, data in sorted(payload.data.items())]


def build_plan(inputs):
    manifest = inputs.json("redesign/full-library/manifest.json")
    art = inputs.json("redesign/artwork/manifest.json")
    art_checks = inputs.json("redesign/full-library/artwork-checks.json")
    compatible = inputs.json("redesign/exports/compatibility-checks.json")
    cards_doc = inputs.json("redesign/exports/cards.json")
    complete_doc = inputs.json("redesign/exports/cards.complete.json")
    presentation_doc = inputs.json("redesign/exports/presentation.json")
    models_doc = inputs.json("redesign/full-library/export-models.json")
    jobs_doc = inputs.json("redesign/full-library/artwork-jobs.json")
    schema = inputs.json("redesign/compatibility/schema-reference.json")
    schema_audit = inputs.json("redesign/compatibility/schema-audit.json")
    render_state = inputs.json("redesign/full-library/render-state.json")
    render_checks = inputs.json("redesign/full-library/render-checks-latest.json")
    ledger = inputs.json("redesign/full-library/completion-ledger.json")
    visual_doc = inputs.json("redesign/full-library/visual-acceptance.json")
    checkpoint = inputs.json("redesign/handoff/checkpoint-state.json")
    gallery_checks = inputs.json("redesign/full-library/gallery-checks.json")
    require(art_checks.get("pass") is True, "Artwork validation has not passed")
    require(compatible.get("pass") is True, "Compatible JSON validation has not passed")
    require(render_checks.get("pass") is True, "Render validation has not passed")
    require(ledger.get("pass") is True and not ledger.get("failures"), "Completion ledger has not passed")
    require(schema_audit.get("pass") is True and not schema_audit.get("failures"), "Schema audit has not passed")
    require(gallery_checks.get("pass") is True, "Gallery validation has not passed")
    require(schema_audit["reference"]["revision"] == schema["revision"], "Schema audit revision mismatch")
    for item in schema_audit.get("inputs", []):
        require(digest(inputs.read(item["path"])) == item["sha256"], f"Schema audit input changed: {item['path']}")
    require(checkpoint["ledgerSha256"] == digest(inputs.read("redesign/full-library/completion-ledger.json")),
            "Checkpoint does not describe the current completion ledger")
    require(not compatible.get("failures"), "Compatible JSON validation contains failures")
    require(compatible.get("runtimeImplemented") is False, "Unexpected runtime implementation claim")
    require(compatible.get("productionChanged") is False, "Unexpected production mutation claim")
    require(compatible.get("sourceRevision") == schema["revision"] == presentation_doc["baseSchemaRevision"],
            "Export/source-schema revision mismatch")
    require(digest(inputs.read(schema["snapshot"])) == schema["sha256"], "Pinned schema snapshot hash mismatch")
    require(digest(inputs.read("redesign/artwork/manifest.json")) == art_checks["manifestSha256"],
            "Stale artwork checks: manifest hash mismatch")
    require(art["inputSha256"] == digest(inputs.read("redesign/full-library/artwork-jobs.json")),
            "Stale artwork jobs")
    require(art["contractSha256"] == digest(inputs.read("redesign/full-library/artwork-contract.json")),
            "Stale artwork contract")
    require(art.get("completeForAllJobs") is True and not art.get("missing"), "Artwork jobs are still incomplete")

    cards = indexed(cards_doc["cards"], "catalogId", "draft JSON")
    complete = indexed(complete_doc["cards"], "catalogId", "completed-only JSON")
    presentation = indexed(presentation_doc["cards"], "catalogId", "presentation")
    models = indexed(models_doc["models"], "sourceCatalogId", "export models")
    artworks = indexed(art["artworks"], "catalogId", "artwork manifest")
    jobs = indexed(jobs_doc["jobs"], "catalogId", "artwork jobs")
    ledger_rows = indexed(ledger["cards"], "catalogId", "completion ledger")
    accepted = indexed(visual_doc["cards"], "catalogId", "visual acceptance")
    rendered_all = indexed(manifest["cards"], "id", "render manifest")
    rendered = {key: row for key, row in rendered_all.items() if row.get("pngReady")}
    require(set(cards) == set(presentation) == set(models), "Draft/model/presentation ID membership mismatch")
    require(set(artworks) == set(jobs) and set(artworks) <= set(cards), "Artwork/job/draft ID membership mismatch")
    require(set(complete) <= set(rendered) <= set(cards), "Completed/rendered/draft ID membership mismatch")
    require(set(complete) == {key for key, row in presentation.items() if row.get("catchupDeliverablesReady")},
            "Completed-only JSON disagrees with presentation readiness")
    require(len(rendered) == manifest["readyPngCards"], "Manifest rendered-card count mismatch")
    require(len(cards) == cards_doc["total"] == compatible["proposalRecords"], "Draft count mismatch")
    require(len(complete) == complete_doc["total"] == compatible["catchupRecords"], "Completed-only count mismatch")
    require(len(ledger_rows) == ledger["scope"] == manifest["totalSlots"], "Completion ledger scope mismatch")
    require(set(complete) == {key for key, row in ledger_rows.items() if row.get("completeForReview")},
            "Completed-only JSON does not match the fully gated review ledger")
    require(ledger["completeForReview"] == len(complete) == checkpoint["currentCompleteForReview"],
            "Checkpoint/ledger completion count mismatch")
    require(ledger["authored"] == ledger["compatibleJson"] == len(cards)
            and ledger["independentArtwork"] == len(artworks) and ledger["renderedFronts"] == len(rendered),
            "Ledger artifact counts disagree with current manifests")
    require(len(artworks) == art["exportedCount"] == art_checks["exportedCount"], "Artwork count mismatch")
    require(art_checks["uniqueCatalogIds"] == art_checks["rgbaCanvasVerifiedCount"] == len(artworks),
            "Artwork verification count mismatch")
    require(len(rendered) > 0 and len(complete) > 0, "No validated rendered/completed exports to package")
    print(json.dumps({"stage": "validated manifests", "drafts": len(cards), "artwork": len(artworks),
                      "rendered": len(rendered), "catchupSubset": len(complete)}), flush=True)

    # Field comparison catches exports from an earlier run even if a stale report says pass.
    for key, row in cards.items():
        model = models[key]
        require(row["name"] == model["name"] and row["rulesText"] == model["rules"]
                and row["flavorText"] == model.get("flavor", ""), f"Stale exported text: {key}")
        require(row["subtype"] == model["sourceCategory"], f"Exported category mismatch: {key}")
        require(presentation[key].get("runtimeImplemented") is False, f"Unexpected runtime claim: {key}")
        expected_image = f"/artwork/{key}.png" if key in artworks else None
        require(row.get("image") == expected_image == presentation[key].get("artwork"),
                f"Exported artwork mapping mismatch: {key}")
        if key in complete:
            expected = {**row, "catalogOrder": complete[key]["catalogOrder"],
                        "details": {**row["details"], "Catalog Order": complete[key]["catalogOrder"]}}
            require(complete[key] == expected, f"Completed-only record differs from draft: {key}")

    shared = Payload(inputs)
    shared.add("redesign/artwork/manifest.json")
    for path in sorted((BASE / "exports").rglob("*")):
        if path.is_file() and path.suffix in {".json", ".md"}:
            shared.add(path.relative_to(ROOT).as_posix())
    categories = [inputs.json(path.relative_to(ROOT).as_posix())
                  for path in sorted((BASE / "exports/categories").glob("*.cards.json"))]
    category_rows = [row for document in categories for row in document["cards"]]
    require(set(indexed(category_rows, "catalogId", "category JSON")) == set(cards),
            "Category JSON does not partition all drafts")
    for document in categories:
        require(document["total"] == len(document["cards"]), "Category JSON count mismatch")
        for row in document["cards"]:
            expected = {**cards[row["catalogId"]], "catalogOrder": row["catalogOrder"],
                        "details": {**cards[row["catalogId"]]["details"], "Catalog Order": row["catalogOrder"]}}
            require(row == expected, f"Category export is stale: {row['catalogId']}")

    for name in ["full-library/artwork-checks.json", "full-library/artwork-contract.json",
                 "full-library/artwork-jobs.json", "full-library/design-contract.json",
                 "full-library/completion-ledger.json", "full-library/visual-acceptance.json",
                 "full-library/gallery-checks.json",
                 "compatibility/schema-reference.json", "handoff/CONTINUE-PAPER-FU.md",
                 "handoff/handoff-audit.json", "defenses/status-reference.json",
                 "defenses/STATUS-REFERENCE.md", "VISUAL-DIRECTION.md", "ILLUSTRATION-CAST.md"]:
        shared.add("redesign/" + name)
    for path in sorted((BASE / "compatibility").glob("*.json")):
        shared.add(path.relative_to(ROOT).as_posix())
    for path in sorted((BASE / "handoff").glob("*")):
        if path.suffix in {".md", ".json"}:
            shared.add(path.relative_to(ROOT).as_posix())
    require((BASE / "handoff" / checkpoint["latestCheckpoint"]).is_file(), "Latest handoff checkpoint is missing")
    for name in visual_doc.get("inspectionSheets", []):
        shared.add(name)
    image_evidence = {}
    for key, row in sorted(artworks.items()):
        require(row["output"] == f"redesign/artwork/{key}.png" and row["imageUrl"] == f"/artwork/{key}.png",
                f"Unstable artwork mapping: {key}")
        shared.add(row["output"])
        check = image_check(shared.data[portable(row["output"])], row["output"], ART_SIZE, rgba=True)
        require(check["sha256"] == row["outputSha256"] and check["rgbaPixelSha256"] == row["outputPixelSha256"],
                f"Artwork hash differs from validated manifest: {key}")
        require(row.get("cropped") is False and row.get("upscaled") is False and row.get("sourceUnchanged") is True,
                f"Unsupported artwork provenance: {key}")
        require(digest(inputs.read(row["source"])) == row["sourceSha256"], f"Selected raw art changed: {key}")
        image_evidence[portable(row["output"])] = check
    print(json.dumps({"stage": "verified independent artwork", "count": len(artworks)}), flush=True)

    full = Payload(inputs)
    full.data.update(shared.data)
    full.sources.update(shared.sources)
    for name in ["full-library/manifest.json", "full-library/progress.json", "full-library/export-models.json",
                 "full-library/render-state.json", "full-library/render-checks-latest.json",
                 "full-library/asset-conversion-checks.json", "full-library/workplan.json", "fighter-lock.json",
                 "coverage.json", "full-library/package.py"]:
        full.add("redesign/" + name)
    for path in sorted((BASE / "handoff").glob("*.md")):
        full.add(path.relative_to(ROOT).as_posix())

    render_pngs = set()
    baseline_counts = Counter()
    for key, row in sorted(rendered.items()):
        require(row.get("baselineReady") and row.get("artReady"), f"Incomplete rendered assets: {key}")
        require(render_state.get(key, {}).get("fingerprint") == row.get("renderFingerprint"),
                f"Render fingerprint mismatch: {key}")
        category = inputs.json(f"redesign/{row['folder']}/manifest.json")
        category_row = indexed(category["cards"], "id", row["folder"])[key]
        for field, size in [("oldPng", None), ("newPng", FRONT_SIZE), ("comparisonPng", COMPARISON_SIZE)]:
            # Full-manifest rows ALREADY include the category folder. Never prefix it again.
            name = safe_name(row[field])
            require(name == row["folder"] + "/" + category_row[field], f"Category/full path mismatch: {key} {field}")
            require(name not in render_pngs, f"Duplicate rendered PNG path: {name}")
            render_pngs.add(name)
            full.add("redesign/" + name)
            image_evidence[name] = image_check(full.data[name], name, size)
        source = row.get("originalImage")
        if row["origin"] == "existing":
            require(source and digest(inputs.read(source)) == row["originalImageSha256"], f"Original source changed: {key}")
            full.add(source)
            with Image.open(io.BytesIO(inputs.read(source))) as original:
                pixels = digest(original.convert("RGBA").tobytes())
            require(pixels == image_evidence[row["oldPng"]]["rgbaPixelSha256"], f"Original PNG pixels changed: {key}")
            baseline_counts["nativeOriginals"] += 1
        else:
            require(row["origin"] == "candidate", f"Unknown baseline origin: {key}")
            baseline_counts["workbookDraftReferences"] += 1
        if key in complete:
            for source_key, model_key in [("name", "name"), ("rulesText", "rules"), ("flavorText", "flavor")]:
                require(complete[key][source_key] == row["card"].get(model_key, ""), f"Completed rendered text stale: {key}")
            require(presentation[key]["framePng"] == row["newPng"] and
                    presentation[key]["comparisonPng"] == row["comparisonPng"], f"Double-folder/stale presentation link: {key}")
            require(presentation[key].get("renderedModelMatches") is True, f"Unmatched completed render: {key}")
            require(all(value is True for value in ledger_rows[key]["gates"].values()), f"Incomplete review gates: {key}")
            require(accepted[key].get("artAccepted") is True and accepted[key].get("frontAccepted") is True,
                    f"Missing visual acceptance: {key}")
            require(accepted[key]["frontSha256"] == image_evidence[row["newPng"]]["sha256"]
                    and accepted[key]["artSha256"] == artworks[key]["sourceSha256"], f"Stale visual acceptance: {key}")
    print(json.dumps({"stage": "verified rendered PNGs and originals", "count": len(render_pngs)}), flush=True)

    # Preserve selected raw assets and their provenance files in the large archive.
    # The slim archive has the same manifest and normalized outputs; historical
    # source references intentionally describe files in the companion full ZIP.
    provenance_sources = set()
    for row in artworks.values():
        provenance_sources.add(row["source"])
        if row.get("rawJob", {}).get("cardPng"):
            link = row["rawJob"]["cardPng"]
            require(link in render_pngs, f"Broken raw-job card link: {row['catalogId']} {link}")
    for asset in art.get("rawAssets", []):
        for name in asset.get("paths", []):
            if ":" in name or name.startswith("/"):
                continue
            data = inputs.read(name)
            require(digest(data) == asset["sha256"], f"Raw provenance hash mismatch: {name}")
            provenance_sources.add(name)
    for row in art.get("provenanceRecords", []):
        provenance_sources.add(row["path"])
    for name in sorted(provenance_sources):
        full.add(name)
        if name.lower().endswith(".png") and portable(name) not in image_evidence:
            image_evidence[portable(name)] = image_check(full.data[portable(name)], portable(name))
    for key, row in ledger_rows.items():
        for kind, item in row.get("evidence", {}).items():
            if not isinstance(item, dict) or not item.get("file"):
                continue
            data = inputs.read(item["file"])
            if "sha256" in item:
                require(digest(data) == item["sha256"] and len(data) == item["bytes"],
                        f"Stale ledger {kind} evidence: {key}")
                require(portable(item["file"]) in full.data, f"Ledger evidence missing from full ZIP: {key} {kind}")
            if kind == "json":
                record_bytes = json.dumps(cards[key], ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                require(digest(record_bytes) == item["recordSha256"], f"Stale ledger JSON record: {key}")
    for folder in sorted({row["folder"] for row in rendered.values()}):
        full.add(f"redesign/{folder}/manifest.json")
        for path in sorted((BASE / folder).glob("*.md")):
            full.add(path.relative_to(ROOT).as_posix())
        for path in sorted((BASE / folder).glob("*status-reference.json")):
            full.add(path.relative_to(ROOT).as_posix())
    for name in ["prototype/PLAYTEST-GUIDE.md", "prototype/CARD-DESIGNS.md", "output/REVIEW-READINESS.md"]:
        if (BASE / name).is_file():
            full.add("redesign/" + name)

    independent_count = sum(row.get("image") is not None for row in cards.values())
    require(independent_count == len(artworks) == compatible["withIndependentArtwork"], "Independent artwork JSON count mismatch")
    for key, row in presentation.items():
        if row.get("artworkFile"):
            require(row["artworkFile"] == f"artwork/{key}.png" and row["artworkFile"] in shared.data,
                    f"Broken independent artwork link: {key}")
        for field in ["framePng", "comparisonPng"]:
            if row.get(field):
                require(row[field] in full.data, f"Broken presentation {field}: {key} {row[field]}")
    for name, sha in [("content/cards.json", manifest["canonical"]["cardsSha256"]),
                      ("content/rules.json", manifest["canonical"]["rulesSha256"])]:
        require(digest(inputs.read(name)) == sha, f"Locked canonical source changed: {name}")

    counts = {
        "scopeSlots": manifest["totalSlots"], "draftJsonRecords": len(cards),
        "renderedCards": len(rendered), "frontPngs": len(rendered),
        "baselinePngs": len(rendered), "comparisonPngs": len(rendered),
        "cardPngs": len(render_pngs), "independentArtworkPngs": len(artworks),
        "jsonRecordsWithArtwork": independent_count, "catchupDeliverablesRecords": len(complete),
        "completeForReview": ledger["completeForReview"],
        "unillustratedDraftRecords": len(cards) - independent_count,
        "draftsOutsideCatchupDeliverables": len(cards) - len(complete),
        "slotsOutsideDraftJson": manifest["totalSlots"] - len(cards),
        "retainedFighters": sum(row.get("retained", False) for row in presentation.values()),
        **dict(baseline_counts),
    }
    facts = {"schemaVersion": 1, "kind": "partial-cumulative-review-package", "counts": counts,
             "sourceSchemaRevision": schema["revision"], "productionChanged": False, "runtimeImplemented": False,
             "fullyCompleteLibrary": False, "parentValidationReleaseRequired": True,
             "completionMeaning": ledger["definition"],
             "pathBases": {"archiveRoot": "redesign", "fullLibraryRows": "archive root; use oldPng/newPng/comparisonPng directly",
                           "categoryManifestRows": "directory containing the category manifest",
                           "repositoryPaths": "remove one leading redesign/; other relative paths keep their spelling",
                           "imageUrls": "strip leading /; /artwork/<catalogId>.png resolves to artwork/<catalogId>.png"},
             "slimScope": "Contains the exact shared normalized PNGs, artwork manifest and JSON files from full. Rendered frame/comparison links and raw provenance sources refer to the companion full ZIP; they are omitted here deliberately.",
             "historicalDocuments": "Source README/playtest/checkpoint documents may describe earlier batches; this package manifest and current validation sidecars govern packaged counts.",
             "omittedSchemaSnapshot": {"file": schema["snapshot"], "sha256": schema["sha256"],
                                       "note": "Verified read-only during packaging; snapshot is provenance, not a runtime asset. Schema reference and current compatibility report are included."},
             "reproducibility": {"ordering": "lexical ZIP member order", "zipTimestamp": list(ZIP_DATE),
                                 "compression": "PNG and other compressed media STORED; text DEFLATE level 6",
                                 "pillow": PILLOW_VERSION, "zlib": zlib.ZLIB_VERSION,
                                 "condition": "Byte-identical with identical source bytes, Python, Pillow and zlib; no run timestamps or absolute workspace output paths."}}
    for payload, slim in [(full, False), (shared, True)]:
        payload.put("README.txt", readme(counts, slim).encode("utf-8"))
        payload.put("index.html", gallery(cards, artworks, rendered, payload, slim).encode("utf-8"))
    facts["archives"] = {
        key: {"file": target.name, "entriesExcludingPackageManifest": inventory(payload),
              "packageManifestSelfExcludedFromInventory": True,
              "entryCountIncludingPackageManifest": len(payload.data) + 1,
              "pngCount": sum(name.lower().endswith(".png") for name in payload.data)}
        for (key, target), payload in zip(TARGETS.items(), [full, shared])
    }
    # Both archives carry the exact same membership/hash manifest.
    for payload in [full, shared]:
        payload.put("PACKAGE-MANIFEST.json", encoded(facts))
    verify_html_links(full)
    verify_html_links(shared)
    inputs.unchanged()
    return {"full": full, "artworkAndJson": shared}, facts, image_evidence


def readme(counts, slim):
    return f"""Paper-Fu cumulative review 03 — {'ARTWORK + JSON' if slim else 'FULL PNG LIBRARY'}

PARTIAL REVIEW PACKAGE — not all {counts['scopeSlots']} slots are complete.
{counts['draftJsonRecords']} compatible all-draft JSON records.
{counts['catchupDeliverablesRecords']} exporter catch-up-deliverable records in cards.complete.json.
{counts['completeForReview']} cards pass all current parent completion-ledger review gates.
{counts['renderedCards']} rendered cards in the full companion ZIP: {counts['baselinePngs']} baselines,
{counts['frontPngs']} fronts, {counts['comparisonPngs']} comparisons ({counts['cardPngs']} card PNGs).
{counts['independentArtworkPngs']} independent 1536 x 1152 RGBA illustration PNGs in BOTH ZIPs.
{counts['unillustratedDraftRecords']} JSON drafts have no illustration and image:null.
{counts['slotsOutsideDraftJson']} scope slots are not in this draft JSON export.

Open index.html for the files included in this ZIP. Read PACKAGE-MANIFEST.json
for exact filenames, SHA-256 and CRC32. It excludes its own hash to avoid a
self-referential digest; the external package-checks.json hashes both ZIPs.

The archive root corresponds to redesign/. Full-library manifest PNG paths
already include their category: use them directly without another prefix.
Category manifests use paths relative to their containing category directory.
Original repository provenance keeps its paths: remove one leading redesign/
to resolve included repository files. /artwork/<ID>.png maps to artwork/<ID>.png
at the ZIP root. Serve the extracted root as the web root to use those URLs.

The slim ZIP contains byte-identical independent images, artwork manifest and
shared JSON. Its presentation frame/comparison references and raw source
provenance refer to the FULL companion ZIP. Those assets are omitted from slim.
The full ZIP also includes selected raw sources and provenance metadata;
supplementary raw PNGs are not counted as rebuilt cards or normalized outputs.
Historical documents can describe prior batches. Current package counts and
the current validation sidecars take precedence over historical counts.

Existing original PNGs preserve decoded source pixels and native dimensions;
candidate baselines are labeled workbook references, not invented old artwork.
Fronts are 1146 x 1572; comparisons are 1668 x 1288.
The pinned native compatibility snapshot is omitted; its revision/hash/schema
reference and current compatibility reports are included and were verified.
Fighters retain their canonical mechanics and portraits. Artwork generation
provenance is evidence, not an approval or proof of complete match balance.

The current completion ledger additionally verifies parent review and accepted
art/front hashes for the completed subset. It does not certify runtime effects,
full match testing, or completion of the entire scope. No production integration,
commit, push, merge or deployment is performed by this packaging script.
"""


def gallery(cards, artworks, rendered, payload, slim):
    esc = html.escape
    blocks = []
    for key, row in sorted(artworks.items()):
        links = [("Independent artwork", f"artwork/{key}.png")]
        if not slim and key in rendered:
            links += [("Baseline", rendered[key]["oldPng"]), ("Front", rendered[key]["newPng"]),
                      ("Comparison", rendered[key]["comparisonPng"])]
        blocks.append(f'<article><h2>{esc(cards[key]["name"])}</h2><p>{esc(key)}</p>'
                      f'<img loading="lazy" src="artwork/{esc(key)}.png" alt="{esc(row["name"], quote=True)}">'
                      + " · ".join(f'<a href="{esc(link, quote=True)}">{label}</a>' for label, link in links)
                      + '</article>')
    docs = [name for name in sorted(payload.data) if name.endswith((".json", ".md"))]
    return ('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
            '<title>Paper-Fu partial review package</title><style>body{font:16px system-ui;background:#f7f3e9;color:#233c38;'
            'margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:18px}'
            'article{padding:16px;background:white;border-radius:12px}img{width:100%;height:220px;object-fit:contain}'
            'a{color:#285b81}h2{font-size:19px}</style><h1>Paper-Fu · Partial review package</h1>'
            '<p><a href="README.txt">Scope and limitations</a> · <a href="PACKAGE-MANIFEST.json">Exact file inventory</a></p>'
            '<p>These are nonproduction proposals. Artifact readiness does not certify full match balance or runtime effects.</p>'
            + ('<p>Raw provenance, rendered fronts and comparisons are in the companion full ZIP.</p>' if slim else '')
            + '<details><summary>JSON, status references and handoff documents</summary><ul>'
            + ''.join(f'<li><a href="{esc(name, quote=True)}">{esc(name)}</a></li>' for name in docs)
            + '</ul></details><main>' + ''.join(blocks) + '</main></html>\n')


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attributes):
        self.links.extend(value for key, value in attributes if key in {"src", "href"} and value)


def verify_html_links(payload):
    parser = Links()
    parser.feed(payload.data["index.html"].decode("utf-8"))
    for link in parser.links:
        url = urlsplit(link)
        require(not url.scheme and not url.netloc, f"Unexpected external gallery link: {link}")
        name = posixpath.normpath(unquote(url.path).lstrip("/"))
        require(name in payload.data, f"Broken gallery link: {link}")


def zip_bytes(payload, destination):
    # Write in the destination directory, but publish only after independent
    # readback verification. A failed run leaves the preceding archive intact.
    destination.parent.mkdir(parents=True, exist_ok=True)
    require(not destination.is_symlink(), f"Refusing ZIP symlink: {destination}")
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=destination.parent, prefix="." + destination.name + ".", delete=False) as file:
            temporary = Path(file.name)
        with zipfile.ZipFile(temporary, "w", allowZip64=True) as archive:
            for name, data in sorted(payload.data.items()):
                info = zipfile.ZipInfo(name, ZIP_DATE)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                info.compress_type = zipfile.ZIP_STORED if name.lower().endswith((".png", ".webp", ".jpg", ".zip")) else zipfile.ZIP_DEFLATED
                archive.writestr(info, data, compresslevel=6)
        result = verify_zip(temporary, payload)
        return temporary, result
    except BaseException:
        if temporary and temporary.exists():
            temporary.unlink()
        raise


def file_digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            sha.update(chunk)
    return sha.hexdigest()


def verify_zip(path, payload):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        require(len(names) == len(set(names)) and set(names) == set(payload.data), "ZIP exact membership mismatch")
        require(names == sorted(names), "ZIP ordering is not reproducible")
        require(archive.testzip() is None, "ZIP CRC verification failed")
        for item in archive.infolist():
            expected = payload.data[item.filename]
            actual = archive.read(item.filename)
            require(digest(actual) == digest(expected), f"ZIP member SHA-256 mismatch: {item.filename}")
            require(item.CRC == zlib.crc32(actual) & 0xffffffff, f"ZIP member CRC mismatch: {item.filename}")
            require(item.file_size == len(expected) and item.date_time == ZIP_DATE, f"ZIP member metadata mismatch: {item.filename}")
    return {"pass": True, "archiveEntries": len(payload.data), "bytes": path.stat().st_size,
            "sha256": file_digest(path), "pngs": sum(name.endswith(".png") for name in payload.data),
            "exactMembershipVerified": True, "crcVerified": True, "allMemberSha256Verified": True}


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check-only", action="store_true", help="Read-only readiness check; no ZIP or checks report writes")
    mode.add_argument("--parent-ready", action="store_true", help="Package only after parent explicitly releases its validated exports")
    args = parser.parse_args()
    inputs = Inputs()
    staged = []
    try:
        payloads, facts, images = build_plan(inputs)
        if args.check_only:
            print(json.dumps({"pass": True, "mode": "read-only readiness check", "counts": facts["counts"],
                              "archiveEntries": {key: len(payload.data) for key, payload in payloads.items()}}, indent=2))
            return
        reports = {}
        for key, payload in payloads.items():
            print(json.dumps({"stage": "writing and verifying ZIP", "archive": TARGETS[key].name,
                              "entries": len(payload.data)}), flush=True)
            temporary, result = zip_bytes(payload, TARGETS[key])
            staged.append((temporary, TARGETS[key]))
            repeated = None
            try:
                repeated, second = zip_bytes(payload, TARGETS[key])
                require(result["sha256"] == second["sha256"] and result["bytes"] == second["bytes"],
                        f"Repeated ZIP build is not byte-identical: {key}")
                result["byteReproducibilityVerified"] = True
            finally:
                if repeated and repeated.exists():
                    repeated.unlink()
            reports[key] = {"archive": TARGETS[key].relative_to(BASE).as_posix(), **result}
        shared_names = set(payloads["full"].data) & set(payloads["artworkAndJson"].data)
        varying = {"README.txt", "index.html"}
        require(all(payloads["full"].data[name] == payloads["artworkAndJson"].data[name]
                    for name in shared_names - varying), "Shared art/JSON/manifest bytes differ between ZIPs")
        inputs.unchanged()
        report = {"schemaVersion": 1, "pass": True, "parentReady": True, "counts": facts["counts"],
                  "productionChanged": False, "runtimeImplemented": False, "fullyCompleteLibrary": False,
                  "archives": reports, "images": [{"file": name, **row} for name, row in sorted(images.items())],
                  "checks": {"unchangedInputHashesVerified": len(inputs.hashes), "imageDimensionsAndFormatVerified": len(images),
                             "allIndependentImageUrlsResolveInBothArchives": True, "allPresentationFrameLinksResolveInFull": True,
                             "allGalleryLinksResolve": True, "categoryJsonPartitionExact": True, "completedJsonIsDraftSubset": True,
                             "allSharedArtworkJsonAndManifestBytesIdentical": True, "sharedFilesVerified": len(shared_names - varying)},
                  "archiveManifests": {key: facts["archives"][key] for key in TARGETS},
                  "inputs": [{"file": name, "sha256": sha} for name, sha in sorted(inputs.hashes.items())],
                  "limitations": [facts["completionMeaning"], facts["slimScope"]]}
        for temporary, target in staged:
            if target.is_file() and file_digest(target) == reports[next(key for key, value in TARGETS.items() if value == target)]["sha256"]:
                temporary.unlink()
            else:
                os.replace(temporary, target)
        atomic_bytes(REPORT, encoded(report))
        print(json.dumps({"pass": True, "counts": facts["counts"], "archives": reports}, indent=2))
    except Exception as error:
        failure = {"schemaVersion": 1, "pass": False, "errorType": type(error).__name__, "error": str(error),
                   "mode": "read-only readiness check" if args.check_only else "parent-released package build"}
        if not args.check_only:
            atomic_bytes(REPORT, encoded(failure))
        print(json.dumps(failure), file=sys.stderr, flush=True)
        sys.exit(1)
    finally:
        for temporary, _ in staged:
            if temporary.exists():
                temporary.unlink()


if __name__ == "__main__":
    run()
