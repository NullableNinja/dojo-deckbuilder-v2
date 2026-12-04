"""Export selected independent illustrations without changing their raw sources.

Run with a Python environment containing Pillow. No network, model invocation,
card renderer, production write, image extraction or background removal is used.
Only the artwork destination, its manifest and artwork-checks.json are written.
"""
from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import hashlib
import io
import json
import os
from collections import Counter
from fractions import Fraction
from pathlib import Path, PurePosixPath
import re
import tempfile
import zlib

from PIL import Image, __version__ as PILLOW_VERSION


HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ARTWORK = ROOT / "redesign/artwork"
JOBS = HERE / "artwork-jobs.json"
CONTRACT = HERE / "artwork-contract.json"
MANIFEST = ARTWORK / "manifest.json"
CHECKS = HERE / "artwork-checks.json"
ID_PATTERN = re.compile(r"DDB-[A-Z]+-(?:CORE|PPR)-[0-9]{3,}\Z")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def display_path(path):
    path = path.resolve()
    return path.relative_to(ROOT).as_posix() if path.is_relative_to(ROOT) else path.as_posix()


def repository_path(value):
    require(isinstance(value, str) and value, "Expected a nonempty relative path")
    rel = PurePosixPath(value.replace("\\", "/"))
    require(not rel.is_absolute() and ":" not in value and ".." not in rel.parts,
            f"Unsafe repository path: {value}")
    path = (ROOT / str(rel)).resolve()
    require(path.is_relative_to(ROOT), f"Path escapes repository: {value}")
    return path


def writable(path):
    require(not path.is_symlink(), f"Refusing symlink output: {path}")
    require(path.resolve().is_relative_to(ARTWORK.resolve()) or path == CHECKS,
            f"Output outside authorized scope: {path}")
    require(ARTWORK.resolve().is_relative_to(ROOT), "Artwork directory escapes repository")


def write_if_changed(path, data):
    writable(path)
    if path.is_file() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    temp_name = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix="." + path.name + ".",
                                         suffix=".tmp", delete=False) as handle:
            temp_name = handle.name
            handle.write(data)
        os.replace(temp_name, path)
    finally:
        if temp_name and Path(temp_name).exists():
            Path(temp_name).unlink()
    return True


def image_data(data):
    with Image.open(io.BytesIO(data)) as original:
        require(getattr(original, "n_frames", 1) == 1, "Animated source is not a standalone illustration")
        original.load()
        mode, encoding = original.mode, original.format
        rgba = original.convert("RGBA")
    return rgba, mode, encoding


def geometry(size, canvas_size):
    width, height = size
    cw, ch = canvas_size
    require(width > 0 and height > 0 and cw > 0 and ch > 0, "Invalid raster dimensions")
    scale = min(Fraction(1), Fraction(cw, width), Fraction(ch, height))
    placed = (max(1, width * scale.numerator // scale.denominator),
              max(1, height * scale.numerator // scale.denominator))
    offsets = ((cw - placed[0]) // 2, (ch - placed[1]) // 2)
    require(placed[0] <= width and placed[1] <= height, "Upscaling is prohibited")
    require(placed[0] <= cw and placed[1] <= ch, "Placed raster exceeds canvas")
    return scale, placed, offsets


def normalize(rgba, canvas_size):
    scale, placed_size, offsets = geometry(rgba.size, canvas_size)
    placed = rgba if placed_size == rgba.size else rgba.resize(placed_size, Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
    # No mask: passing rgba again as a mask would incorrectly square its alpha.
    canvas.paste(placed, offsets)
    return canvas, placed, scale, offsets


def dimensions(size):
    return {"width": size[0], "height": size[1]}


def bounds(image):
    value = image.getchannel("A").getbbox()
    return list(value) if value else None


def png_bytes(image):
    stream = io.BytesIO()
    image.save(stream, format="PNG", compress_level=6, optimize=False)
    return stream.getvalue()


def verify_output(path, source, placed, canvas_size, offsets):
    data = path.read_bytes()
    with Image.open(io.BytesIO(data)) as result:
        require(result.format == "PNG", f"Not a PNG: {path.name}")
        require(result.mode == "RGBA" and result.size == canvas_size,
                f"Wrong canvas or mode: {path.name}")
        result.load()
        x, y = offsets
        pasted = result.crop((x, y, x + placed.width, y + placed.height))
        require(pasted.tobytes() == placed.tobytes(), f"Placed RGBA differs: {path.name}")
        require(pasted.getchannel("A").tobytes() == placed.getchannel("A").tobytes(),
                f"Alpha differs: {path.name}")
        # Independent expectation, including RGB bytes under transparent pixels.
        expected = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
        expected.paste(placed, offsets)
        require(result.tobytes() == expected.tobytes(), f"Padding/content differs: {path.name}")
        pb = bounds(placed)
        expected_bounds = [pb[0] + x, pb[1] + y, pb[2] + x, pb[3] + y] if pb else None
        require(bounds(result) == expected_bounds, f"Content bounds differ: {path.name}")
        exact_native = None
        if placed.size == source.size:
            exact_native = pasted.tobytes() == source.tobytes()
            require(exact_native, f"Unresized native pixels differ: {path.name}")
        return {
            "outputSha256": sha256(data),
            "outputPixelSha256": sha256(result.tobytes()),
            "contentBounds": bounds(result),
            "alpha": {"sourceExtrema": list(source.getchannel("A").getextrema()),
                      "outputExtrema": list(result.getchannel("A").getextrema()),
                      "placedChannelPreserved": True,
                      "transparentPaddingVerified": True},
            "exactNativePixels": exact_native,
        }


class Evidence:
    """Content-addressed native references, not additional exported images."""

    def __init__(self):
        self.snapshots = {}
        self.assets = {}
        self.records = {}
        self.index = {}

    def read(self, path):
        data = path.read_bytes()
        digest = sha256(data)
        previous = self.snapshots.setdefault(path.resolve(), digest)
        require(previous == digest, f"Input changed during export: {display_path(path)}")
        return data

    def json(self, path):
        return json.loads(self.read(path).decode("utf-8-sig"))

    def native(self, path, catalog_id, role, rgba=None, mode=None, encoding=None):
        data = self.read(path)
        digest = sha256(data)
        asset_id = "sha256:" + digest
        if asset_id not in self.assets:
            if rgba is None:
                rgba, mode, encoding = image_data(data)
            self.assets[asset_id] = {
                "id": asset_id, "sha256": digest, "bytes": len(data),
                "dimensions": dimensions(rgba.size), "mode": mode, "format": encoding,
                "pixelSha256": sha256(rgba.tobytes()), "contentBounds": bounds(rgba),
                "paths": [], "roles": [], "catalogIds": [], "unchanged": True,
            }
        entry = self.assets[asset_id]
        for field, value in [("paths", display_path(path)), ("roles", role), ("catalogIds", catalog_id)]:
            if value not in entry[field]:
                entry[field].append(value)
        return asset_id

    def add_record(self, path, pointer, record, selected_path):
        record_id = display_path(path) + "#" + pointer
        self.records[record_id] = {"id": record_id, "path": display_path(path),
                                   "pointer": pointer, "record": record}
        key = selected_path.resolve()
        if record_id not in self.index.setdefault(key, []):
            self.index[key].append(record_id)

    def discover(self, jobs):
        # Discover only metadata beside selected native art, plus established
        # prototype provenance and retained-portrait conversion references.
        documents = set((ROOT / "redesign/prototype/art").glob("*manifest.json"))
        for job in jobs:
            source = repository_path(job["source"])
            documents.update(source.parent.glob("*manifest.json"))
            if source.with_suffix(".json").is_file():
                documents.add(source.with_suffix(".json"))
        for path in sorted(documents):
            document = self.json(path)
            if not isinstance(document, dict):
                continue
            if isinstance(document.get("file"), str):
                self.add_record(path, "", document, path.parent / document["file"])
            for key, values in document.items():
                if not isinstance(values, list):
                    continue
                for index, value in enumerate(values):
                    if isinstance(value, dict) and isinstance(value.get("file"), str):
                        self.add_record(path, f"/{key}/{index}", value, path.parent / value["file"])
        conversions = HERE / "asset-jobs.json"
        if conversions.is_file():
            for index, record in enumerate(self.json(conversions).get("portraits", [])):
                self.add_record(conversions, f"/portraits/{index}", record,
                                repository_path(record["target"]))

    def provenance(self, job, selected_id):
        selected = repository_path(job["source"])
        record_ids = set(self.index.get(selected, []))
        # Prototypes were copied into category art folders under either their
        # original basename or a category number. Exact basename or file hash
        # provides evidence; a catalog-ID guess alone never selects provenance.
        for candidate, ids in self.index.items():
            # Only aliases with a matching basename or prototype origin can
            # contribute provenance; avoid statting unrelated artwork per card.
            if candidate == selected:
                continue
            same_basename = candidate.name == selected.name
            if not (same_basename or "prototype" in candidate.parts):
                continue
            if not candidate.is_file():
                continue
            digest = self.snapshots.get(candidate.resolve())
            if digest is None:
                digest = sha256(self.read(candidate))
            if digest == selected_id.removeprefix("sha256:"):
                record_ids.update(ids)
                self.native(candidate, job["catalogId"], "upstream-native-alias")
        upstream = []
        for record_id in sorted(record_ids):
            evidence = self.records[record_id]
            record = evidence["record"]
            raw = record.get("source")
            if not isinstance(raw, str):
                continue
            path = Path(raw)
            if not path.is_absolute():
                parent = repository_path(evidence["path"]).parent
                possible = [(parent / path).resolve(), (parent.parent / path).resolve(), (ROOT / path).resolve()]
                path = next((candidate for candidate in possible if candidate.is_file()), possible[0])
                # Conversion source paths are relative to the repository.
                if record_id.startswith("redesign/full-library/asset-jobs.json#"):
                    path = repository_path(raw)
            item = {"path": display_path(path), "recordId": record_id, "available": path.is_file()}
            if path.is_file():
                try:
                    native_id = self.native(path, job["catalogId"], "upstream-native")
                except (OSError, ValueError):
                    item["imageReadable"] = False
                else:
                    item.update({"rawAssetId": native_id, "imageReadable": True,
                                 "sameFileBytesAsSelected": native_id == selected_id,
                                 "sameDecodedPixelsAsSelected":
                                     self.assets[native_id]["dimensions"] == self.assets[selected_id]["dimensions"]
                                     and self.assets[native_id]["pixelSha256"] == self.assets[selected_id]["pixelSha256"]})
            upstream.append(item)
        return {"selectedSourceAssetId": selected_id, "recordIds": sorted(record_ids),
                "upstream": upstream, "rawFilesCopied": False,
                "sourceClass": "retained-fighter-portrait" if job["retained"] else "selected-independent-illustration"}

    def verify_unchanged(self):
        for path, digest in sorted(self.snapshots.items()):
            require(path.is_file() and sha256(path.read_bytes()) == digest,
                    f"Original input changed: {display_path(path)}")


def validate_jobs(document, path_bases):
    require(isinstance(document, dict) and isinstance(document.get("jobs"), list), "Missing jobs array")
    require(document.get("pathBases", path_bases) == path_bases,
            "Input path bases do not match the artwork contract")
    expected_canvas = {"width": 1536, "height": 1152, "mode": "RGBA", "background": "transparent"}
    for key, value in expected_canvas.items():
        require(document.get("canvas", {}).get(key) == value, f"Unsupported input canvas {key}")
    ids, paths = set(), set()
    validated = []
    for job in document["jobs"]:
        require(isinstance(job, dict), "Invalid artwork job")
        cid = job.get("catalogId")
        require(isinstance(cid, str) and ID_PATTERN.fullmatch(cid), f"Invalid catalog ID: {cid}")
        require(cid not in ids, f"Duplicate catalog ID: {cid}")
        ids.add(cid)
        require(isinstance(job.get("retained"), bool), f"Missing retained flag: {cid}")
        require(isinstance(job.get("name"), str) and isinstance(job.get("category"), str), f"Missing identity: {cid}")
        expected_output = f"redesign/artwork/{cid}.png"
        require(job.get("output") == expected_output, f"Invalid output mapping: {cid}")
        require(job.get("imageUrl") == f"/artwork/{cid}.png", f"Invalid imageUrl mapping: {cid}")
        output = repository_path(job["output"])
        writable(output)
        require(output not in paths, f"Duplicate output: {cid}")
        paths.add(output)
        source = repository_path(job["source"])
        parts = [part.lower() for part in source.relative_to(ROOT).parts]
        require(not any(part in {"output", "outputs", "rebuilt", "originals", "comparisons", "cards", "artwork"}
                        for part in parts), f"Full-card or output path cannot be art input: {cid}")
        require("art" in parts or parts[:3] == ["app", "assets", "fighters"], f"Not a selected native-art path: {cid}")
        require(not re.search(r"__(?:new|original|comparison)\.", source.name, re.IGNORECASE), f"Full-card filename: {cid}")
        require(source != output, f"In-place export forbidden: {cid}")
        validated.append(job)
    return sorted(validated, key=lambda job: job["catalogId"])


def export():
    evidence = Evidence()
    document = evidence.json(JOBS)
    contract = evidence.json(CONTRACT)
    require(contract["canvas"]["width"] == 1536 and contract["canvas"]["height"] == 1152
            and contract["canvas"]["mode"] == "RGBA", "Invalid artwork contract")
    path_bases = contract["inputPolicy"]["pathBases"]
    jobs = validate_jobs(document, path_bases)
    available = [j for j in jobs if repository_path(j["source"]).is_file()]
    missing = [j for j in jobs if j not in available]
    # Snapshot every selected original before any output writes.
    for job in available:
        evidence.read(repository_path(job["source"]))
    evidence.discover(available)
    previous = json.loads(MANIFEST.read_text(encoding="utf-8-sig")) if MANIFEST.is_file() else {}
    owned = {row["output"] for row in previous.get("artworks", [])}
    expected_paths = {job["output"] for job in available}
    rows, checks = [], []
    written = 0
    canvas_size = (1536, 1152)
    used_record_ids = set()
    for index, job in enumerate(available):
        source, output = repository_path(job["source"]), repository_path(job["output"])
        source_data = evidence.read(source)
        rgba, mode, encoding = image_data(source_data)
        canvas, placed, scale, offsets = normalize(rgba, canvas_size)
        encoded = png_bytes(canvas)
        written += write_if_changed(output, encoded)
        output_mtime = output.stat().st_mtime_ns
        require(not write_if_changed(output, encoded), f"Identical write was not a no-op: {job['catalogId']}")
        require(output.stat().st_mtime_ns == output_mtime, f"Identical write changed mtime: {job['catalogId']}")
        verification = verify_output(output, rgba, placed, canvas_size, offsets)
        require(verification["outputSha256"] == sha256(encoded), f"Output bytes differ: {job['catalogId']}")
        source_id = evidence.native(source, job["catalogId"], "selected-native", rgba, mode, encoding)
        provenance = evidence.provenance(job, source_id)
        used_record_ids.update(provenance["recordIds"])
        row = {key: job[key] for key in ["catalogId", "name", "category", "source", "output", "imageUrl", "retained"]}
        row.update({"sourceDimensions": dimensions(rgba.size), "sourceMode": mode, "sourceFormat": encoding,
                    "outputDimensions": dimensions(canvas_size), "outputMode": "RGBA",
                    "placedDimensions": dimensions(placed.size), "offsets": {"x": offsets[0], "y": offsets[1]},
                    "scale": float(scale), "scaleRatio": {"numerator": scale.numerator, "denominator": scale.denominator},
                    "actualScale": {"x": placed.width / rgba.width, "y": placed.height / rgba.height},
                    "sourceContentBounds": bounds(rgba), "sourceSha256": sha256(source_data),
                    "sourcePixelSha256": sha256(rgba.tobytes()), "resized": placed.size != rgba.size,
                    "cropped": False, "upscaled": False, "sourceUnchanged": True,
                    "rawProvenance": provenance, "rawJob": job, **verification})
        rows.append(row)
        checks.append({"catalogId": job["catalogId"], "output": job["output"], "pass": True,
                       "dimensionsVerified": True, "rgbaVerified": True, "alphaVerified": True,
                       "mappingVerified": True, "transparentPaddingVerified": True, "contentBoundsVerified": True,
                       "sourceUnchanged": True, "exactNativePixels": verification["exactNativePixels"],
                       "resized": row["resized"], "idempotentWriteVerified": True,
                       "sourceSha256": row["sourceSha256"], "outputSha256": row["outputSha256"]})
        if (index + 1) % 16 == 0 or index + 1 == len(available):
            print(json.dumps({"verified": index + 1, "available": len(available)}), flush=True)
    # Only our prior manifest grants ownership for removing stale generated art.
    removed = []
    for rel in sorted(owned - expected_paths):
        path = repository_path(rel)
        require(path.parent == ARTWORK and ID_PATTERN.fullmatch(path.stem) and path.suffix == ".png",
                f"Unsafe stale output: {rel}")
        writable(path)
        if path.is_file():
            path.unlink()
            removed.append(rel)
    found = {display_path(path) for path in ARTWORK.glob("*.png")}
    require(found == expected_paths, f"PNG membership mismatch: extra={sorted(found - expected_paths)}, missing={sorted(expected_paths - found)}")
    require([row["catalogId"] for row in rows] == [job["catalogId"] for job in available], "Manifest membership mismatch")
    evidence.verify_unchanged()
    assets = []
    for asset in sorted(evidence.assets.values(), key=lambda value: value["id"]):
        for key in ["paths", "roles", "catalogIds"]:
            asset[key].sort()
        assets.append(asset)
    summary = {"totalJobs": len(jobs), "availableCount": len(available), "exportedCount": len(rows),
               "retainedCount": sum(row["retained"] for row in rows),
               "unresizedCount": sum(not row["resized"] for row in rows),
               "downsampledCount": sum(row["resized"] for row in rows), "missingCount": len(missing)}
    manifest = {"schemaVersion": 1, "kind": contract["kind"], "scope": contract["scope"],
                "input": display_path(JOBS), "inputSha256": evidence.snapshots[JOBS.resolve()],
                "contract": display_path(CONTRACT), "contractSha256": evidence.snapshots[CONTRACT.resolve()],
                "pathBases": path_bases,
                "canvas": contract["canvas"], "toolchain": {"pillow": PILLOW_VERSION, "zlib": zlib.ZLIB_VERSION},
                **summary, "completeForAvailableJobs": True, "completeForAllJobs": not missing,
                "missing": missing, "artworks": rows, "rawAssets": assets,
                "provenanceRecords": [evidence.records[key] for key in sorted(used_record_ids)]}
    report = {"schemaVersion": 1, "pass": True, "scope": contract["scope"], **summary,
              "completeForAvailableJobs": True, "completeForAllJobs": not missing,
              "exactAvailableMembership": True, "uniqueCatalogIds": len(rows), "uniqueOutputFiles": len(rows),
              "rgbaCanvasVerifiedCount": len(checks), "alphaVerifiedCount": len(checks),
              "exactUnresizedPixelEqualityCount": sum(c["exactNativePixels"] is True for c in checks),
              "resizedPixelEqualityNotApplicableCount": sum(c["exactNativePixels"] is None for c in checks),
              "unchangedInputFilesVerified": len(evidence.snapshots), "rawAssetCount": len(assets),
              "rawFilesCopied": 0, "fullCardImagesUsed": 0, "croppedCount": 0, "upscaledCount": 0,
              "idempotentWriteVerifiedCount": len(checks), "manifestSha256": sha256(json_bytes(manifest)),
              "byCategory": dict(sorted(Counter(row["category"] for row in rows).items())),
              "missing": missing, "checks": checks}
    metadata_written = 0
    for path, value in [(MANIFEST, manifest), (CHECKS, report)]:
        data = json_bytes(value)
        metadata_written += write_if_changed(path, data)
        require(not write_if_changed(path, data), "Identical JSON write was not a no-op")
    print(json.dumps({"pass": True, **summary, "pngsWrittenThisRun": written,
                      "metadataFilesWrittenThisRun": metadata_written, "staleOwnedPngsRemoved": removed,
                      "manifest": display_path(MANIFEST), "checks": display_path(CHECKS)}), flush=True)
    return report


if __name__ == "__main__":
    try:
        export()
    except Exception as error:
        # Never leave a stale successful checks report after a failed run.
        failure = {"schemaVersion": 1, "pass": False, "scope": "Selected artwork jobs only",
                   "errorType": type(error).__name__, "error": str(error)}
        write_if_changed(CHECKS, json_bytes(failure))
        print(json.dumps(failure), file=sys.stderr, flush=True)
        sys.exit(1)
