"""Export inspected fighter masters without repainting, cropping, or upscaling.

Run with the bundled Python/Pillow runtime. --review-only is safe during
generation: it writes only review-raw/. Default export publishes only masters
whose adjacent .json has inspection.status == 'passed'. A partial run is valid;
only 32 verified exports make a fighter complete. --package-only verifies the
existing exports against the current masters and approval records first.
"""

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
from io import BytesIO
import json
import math
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
import zipfile

from PIL import Image, ImageChops, ImageDraw, ImageFont


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CANVAS = (1147, 1372)
GROUND_Y = 1360
ALPHA_THRESHOLD = 16
POSE_COUNT = 32
MAX_ZIP_BYTES = 90_000_000
WEBP_QUALITY = 85
# The logical baseline leaves 12 pixels below it. Whole-source padding can
# prevent exact alignment; record the actual alpha bottom rather than crop it.
MARGINS = {"left": 16, "right": 16, "top": 16, "bottom": 12}
STATUSES = ("exported", "pending-generation", "pending-inspection", "pending-export", "held", "failed")
THEMES = {"light": ("#f4f0e5", "#213342"), "dark": ("#282d33", "#f4f0e5")}


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def json_bytes(value):
    return (json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode("utf-8")


def atomic_bytes(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(prefix=path.stem + "-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(handle, "wb") as stream:
            stream.write(data)
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def write_json(path, value):
    atomic_bytes(path, json_bytes(value))


def save_image(path, image, image_format="PNG", **options):
    buffer = BytesIO()
    image.save(buffer, format=image_format, **options)
    atomic_bytes(path, buffer.getvalue())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def repo_path(path):
    return path.resolve().relative_to(ROOT).as_posix()


def inside(base, relative):
    path = (base / relative).resolve()
    if Path(relative).is_absolute() or not path.is_relative_to(base.resolve()):
        raise ValueError(f"Path must stay within {base}: {relative}")
    return path


def master_path(job):
    return inside(HERE / "masters", job["file"])


def output_paths(fighter, job):
    stem = f"{job['number']:02d}-{job['key']}"
    return (HERE / "png" / fighter["slug"] / (stem + ".png"),
            ROOT / "app/assets/fighters" / fighter["slug"] / "sprites" / (stem + ".webp"))


def validate_slots(poses, label):
    numbers = [pose["number"] for pose in poses]
    keys = [pose["key"] for pose in poses]
    if (len(poses) != POSE_COUNT or any(type(n) is not int for n in numbers)
            or set(numbers) != set(range(1, POSE_COUNT + 1)) or len(set(keys)) != POSE_COUNT):
        raise ValueError(f"{label}: expected exactly 32 unique numbered/keyed slots")
    if any(not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", key) for key in keys):
        raise ValueError(f"{label}: invalid pose key")


def load_plan():
    plan = read_json(HERE / "jobs.json")
    if (plan.get("canvas") != {"width": CANVAS[0], "height": CANVAS[1]}
            or plan.get("groundAnchorY") != GROUND_Y or plan.get("poseSetVersion") != POSE_COUNT):
        raise ValueError("jobs.json does not match the 1147x1372 / Y1360 / 32-pose contract")
    fighters = plan["fighters"]
    slugs = [fighter["slug"] for fighter in fighters]
    if len(slugs) != len(set(slugs)) or any(not re.fullmatch(r"[a-z0-9-]+", s) for s in slugs):
        raise ValueError("Duplicate or invalid fighter slug")
    canonical = read_json(ROOT / "app/assets/fighters/sensei-ducktape/sprites/manifest.json")
    expected = {p["number"]: p["key"] for p in canonical["poses"]}
    jobs = plan["jobs"]
    if any(job["fighter"] not in slugs for job in jobs):
        raise ValueError("jobs.json contains an unknown fighter")
    selected_files = []
    for fighter in fighters:
        selected = [job for job in jobs if job["fighter"] == fighter["slug"]]
        validate_slots(fighter["poses"], fighter["slug"] + " definitions")
        validate_slots(selected, fighter["slug"] + " jobs")
        if ({p["number"]: p["key"] for p in selected} != expected
                or {p["number"]: p["key"] for p in fighter["poses"]} != expected):
            raise ValueError(f"{fighter['slug']}: keys differ from the existing 32-pose manifest")
        inside(ROOT, fighter["reference"])
        for job in selected:
            source = master_path(job)
            if source.suffix.lower() != ".png":
                raise ValueError(f"Master is not PNG: {source}")
            selected_files.append(source)
            for reference in job.get("references", []):
                inside(ROOT, reference)
    if len(set(selected_files)) != len(jobs) or len({job["id"] for job in jobs}) != len(jobs):
        raise ValueError("Multiple jobs select the same master or job ID")
    if plan.get("plannedSprites") != len(jobs):
        raise ValueError("plannedSprites disagrees with actual job slots")
    return plan


def fighter_jobs(plan, fighter):
    return sorted((j for j in plan["jobs"] if j["fighter"] == fighter["slug"]), key=lambda j: j["number"])


def font(size):
    try:
        return ImageFont.truetype("C:/Windows/Fonts/arial.ttf", size)
    except OSError:
        return ImageFont.load_default()


def rgba(path):
    with Image.open(path) as image:
        return image.convert("RGBA")


def alpha_bbox(image):
    bounds = image.getchannel("A").point(lambda a: 255 if a > ALPHA_THRESHOLD else 0).getbbox()
    return list(bounds) if bounds else None


def contacts(fighter, poses, directory, review=False):
    """Always show all 32 slots; only actual images occupy completed cells."""
    columns, cell_w, cell_h, header = 4, 286, 352, 74
    paths = {}
    for theme, (background, foreground) in THEMES.items():
        sheet = Image.new("RGB", (columns * cell_w, math.ceil(len(poses) / columns) * cell_h + header), background)
        draw = ImageDraw.Draw(sheet)
        count = sum(bool(p.get("composites") if review else p.get("png")) for p in poses)
        title = f"{fighter['name']} / {'SOURCE REVIEW' if review else 'EXPORTED'} / {count}/32 / {theme.upper()}"
        draw.text((12, 12), title, font=font(19), fill=foreground)
        draw.text((12, 41), "Actual available images; missing/held slots stay labelled. Visual approval is separate.", font=font(14), fill=foreground)
        for index, pose in enumerate(poses):
            x, y = (index % columns) * cell_w, header + (index // columns) * cell_h
            path = pose.get("composites", {}).get(theme) if review else pose.get("png")
            if path:
                image = rgba(inside(ROOT, path))
                image.thumbnail((cell_w - 24, cell_h - 64), Image.Resampling.LANCZOS)
                sheet.paste(image, (x + (cell_w - image.width) // 2, y + (cell_h - 64 - image.height) // 2), image)
            else:
                draw.rectangle((x + 12, y + 12, x + cell_w - 12, y + cell_h - 65), outline=foreground)
            draw.text((x + 10, y + cell_h - 53), f"{pose['number']:02d} {pose['key']}", font=font(16), fill=foreground)
            draw.text((x + 10, y + cell_h - 29), pose["status"], font=font(14), fill=foreground)
        path = directory / f"{fighter['slug']}-{theme}.png"
        save_image(path, sheet, compress_level=6)
        paths[theme] = repo_path(path)
    return paths


def review_sources(plan):
    """Snapshot selected masters only; never publish or change an inspection."""
    old_review_path = HERE / "review-raw/manifest.json"
    old_review = read_json(old_review_path) if old_review_path.exists() else {}
    previous = {p["master"]: p for f in old_review.get("fighters", []) for p in f.get("poses", [])}
    try:
        previous = read_json(HERE / "review-raw/manifest.json")
        cached = {p["master"]: p for f in previous["fighters"] for p in f["poses"]}
    except (OSError, ValueError, KeyError, TypeError):
        cached = {}
    report = {"schemaVersion": 1, "mode": "review-only", "generatedAt": timestamp(),
              "pathBase": "repository root", "visualInspection": "not performed by exporter", "fighters": []}
    for fighter in plan["fighters"]:
        poses = []
        for job in fighter_jobs(plan, fighter):
            source = master_path(job)
            pose = {k: job[k] for k in ("number", "key", "name")}
            pose.update({"master": repo_path(source), "status": "pending-generation", "composites": {}})
            if source.exists():
                try:
                    data = source.read_bytes()
                    with Image.open(BytesIO(data)) as original:
                        image = original.convert("RGBA")
                        pose["sourceMode"] = original.mode
                    pose.update({"sourceSize": list(image.size), "sha256": digest(data),
                                 "visibleAlphaBounds": alpha_bbox(image), "status": "pending-inspection"})
                    sidecar = source.with_suffix(".json")
                    if sidecar.exists():
                        try:
                            metadata = read_json(sidecar)
                            if not isinstance(metadata, dict):
                                raise ValueError("Adjacent metadata must be a JSON object")
                            pose["inspection"] = metadata.get("inspection")
                        except (OSError, ValueError) as error:
                            pose["metadataError"] = str(error)
                    cached = previous.get(pose["master"], {})
                    for theme, (background, _) in THEMES.items():
                        cached_path = cached.get("composites", {}).get(theme)
                        if cached.get("sha256") == pose["sha256"] and cached_path and inside(ROOT, cached_path).is_file():
                            pose["composites"][theme] = cached_path
                            continue
                        path = HERE / "review-raw" / fighter["slug"] / f"{source.stem}-{theme}.png"
                        old = cached.get(pose["master"], {})
                        unchanged = (old.get("sha256") == pose["sha256"] and path.is_file()
                                     and old.get("composites", {}).get(theme) == repo_path(path)
                                     and old.get("compositeSha256", {}).get(theme) == sha(path))
                        if not unchanged:
                            composite = Image.new("RGBA", image.size, background)
                            composite.alpha_composite(image)
                            save_image(path, composite.convert("RGB"), compress_level=3)
                        pose["composites"][theme] = repo_path(path)
                        pose.setdefault("compositeSha256", {})[theme] = sha(path)
                except (OSError, ValueError, KeyError) as error:
                    pose.update({"status": "failed", "error": str(error)})
            poses.append(pose)
        paths = contacts(fighter, poses, HERE / "review-raw", review=True)
        available = sum(bool(p["composites"]) for p in poses)
        report["fighters"].append({"slug": fighter["slug"], "name": fighter["name"],
                                   "reference": fighter["reference"], "available": available,
                                   "completed": 0, "planned": POSE_COUNT, "poses": poses, "contacts": paths})
        # Publish the review receipt incrementally so source reviewers need not
        # wait for the other fighters or any still-running generator calls.
        write_json(HERE / "review-raw/manifest.json", report)
        print(json.dumps({"reviewed": fighter["slug"], "available": available, "contacts": paths}), flush=True)
    write_json(HERE / "review-raw/manifest.json", report)
    return 0


def inspection_gate(metadata, job, source_hash):
    """Only an explicit object approval authorizes publication; never infer one."""
    for key in ("id", "fighter", "number", "key", "file"):
        if key in metadata and metadata[key] != job[key]:
            raise ValueError(f"Adjacent metadata {key} does not match selected job")
    inspection = metadata.get("inspection")
    if not isinstance(inspection, dict) or inspection.get("status") != "passed":
        state = inspection.get("status") if isinstance(inspection, dict) else None
        return ("held" if state in {"failed", "rejected", "held", "blocked"} else "pending-inspection",
                "Requires adjacent JSON inspection.status == 'passed'")
    for field in ("masterSha256", "sourceSha256", "sha256"):
        expected = inspection.get(field)
        if isinstance(expected, str) and expected.lower() != source_hash:
            raise ValueError(f"Inspection {field} is stale for this master")
    for state in (job.get("status"), metadata.get("status")):
        if state in {"superseded", "held", "rejected", "failed", "blocked"}:
            return "held", f"Selected master/job status is {state}"
    gate = metadata.get("publicationGate")
    if isinstance(gate, dict) and gate.get("status") not in {None, "passed", "approved", "open"}:
        return "held", f"publicationGate.status is {gate.get('status')}"
    return "pending-export", "Approved master; not exported yet"


def source_slot(job):
    source = master_path(job)
    metadata_path = source.with_suffix(".json")
    pose = {key: job[key] for key in ("number", "key", "name")}
    pose.update({"id": job["id"], "master": repo_path(source), "provenance": repo_path(metadata_path),
                 "png": None, "webp": None, "available": source.is_file(), "inspection": None,
                 "publicationGate": None, "sha256": {}, "status": "pending-generation",
                 "plannedStatus": job.get("status"), "references": job.get("references", [])})
    if not pose["available"]:
        pose["reason"] = "Selected master is not present on disk"
        return pose
    pose["sha256"]["master"] = sha(source)
    if not metadata_path.is_file():
        pose.update({"status": "pending-inspection", "reason": "Adjacent inspection JSON is missing"})
        return pose
    data = metadata_path.read_bytes()
    metadata = json.loads(data.decode("utf-8-sig"))
    if not isinstance(metadata, dict):
        raise ValueError("Adjacent metadata must be a JSON object")
    pose["sha256"]["provenance"] = digest(data)
    pose["inspection"] = metadata.get("inspection")
    pose["publicationGate"] = metadata.get("publicationGate")
    pose["originalSource"] = metadata.get("source")
    pose["status"], pose["reason"] = inspection_gate(metadata, job, pose["sha256"]["master"])
    return pose


def render_master(path):
    """Contain the entire source rectangle; alpha bounds govern alignment only."""
    data = path.read_bytes()
    with Image.open(BytesIO(data)) as original:
        if original.format != "PNG" or ("A" not in original.getbands() and "transparency" not in original.info):
            raise ValueError("Master must be a PNG with native alpha transparency")
        source_mode = original.mode
        image = original.convert("RGBA")
    source_size = image.size
    source_bounds = alpha_bbox(image)
    alpha_range = list(image.getchannel("A").getextrema())
    if not source_bounds or alpha_range[0] != 0:
        raise ValueError("Master needs visible alpha >16 and genuinely transparent pixels")
    usable_w = CANVAS[0] - MARGINS["left"] - MARGINS["right"]
    usable_h = CANVAS[1] - MARGINS["top"] - MARGINS["bottom"]
    scale = min(1.0, usable_w / image.width, usable_h / image.height)
    resized = (max(1, math.floor(image.width * scale)), max(1, math.floor(image.height * scale)))
    if resized != image.size:
        image = image.resize(resized, Image.Resampling.LANCZOS)
    bounds = alpha_bbox(image)
    if not bounds:
        raise ValueError("Master has no visible alpha after downsampling")
    desired_x = round((CANVAS[0] - bounds[0] - bounds[2]) / 2)
    desired_y = GROUND_Y - bounds[3]
    x = max(MARGINS["left"], min(desired_x, CANVAS[0] - MARGINS["right"] - image.width))
    y = max(MARGINS["top"], min(desired_y, CANVAS[1] - MARGINS["bottom"] - image.height))
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    # No alpha mask: masked paste would apply alpha twice and damage edges.
    canvas.paste(image, (x, y))
    visible = alpha_bbox(canvas)
    details = {"sourceSize": list(source_size), "sourceMode": source_mode,
               "sourceAlphaRange": alpha_range, "sourceVisibleAlphaBounds": source_bounds,
               "visibleAlphaThreshold": ALPHA_THRESHOLD, "visibleAlphaBounds": visible,
               "sourceAlphaTouchesEdge": bool(source_bounds[0] == 0 or source_bounds[1] == 0
                                               or source_bounds[2] == source_size[0] or source_bounds[3] == source_size[1]),
               "placement": {"x": x, "y": y, "width": image.width, "height": image.height,
                             "sourceRectangle": [0, 0, source_size[0], source_size[1]],
                             "destinationRectangle": [x, y, x + image.width, y + image.height],
                             "scale": scale, "scaleX": image.width / source_size[0],
                             "scaleY": image.height / source_size[1], "resampler": "LANCZOS" if resized != source_size else "none",
                             "logicalGroundAnchorY": GROUND_Y, "actualVisibleBottomY": visible[3],
                             "anchorOffsetY": visible[3] - GROUND_Y, "margin": dict(MARGINS)},
               "fullSourcePreserved": True, "cropped": False, "upscaled": False}
    return canvas, details, digest(data)


def pixels_equal(left, right):
    return left.mode == right.mode and left.size == right.size and all(
        channel.getbbox() is None for channel in ImageChops.difference(left, right).split())


def verify_images(png, webp, expected):
    result = {"dimensions": list(CANVAS), "pngMode": "RGBA", "webpQuality": WEBP_QUALITY,
              "fullSourcePreserved": True, "cropped": False, "upscaled": False}
    for path, image_format in ((png, "PNG"), (webp, "WEBP")):
        with Image.open(path) as opened:
            if opened.format != image_format or opened.size != CANVAS or opened.mode != "RGBA":
                raise ValueError(f"Wrong format, dimensions or alpha mode: {path}")
            image = opened.copy()
        if image.getchannel("A").getextrema()[0] != 0 or not alpha_bbox(image):
            raise ValueError(f"Invalid transparent alpha: {path}")
        if not pixels_equal(image.getchannel("A"), expected.getchannel("A")):
            raise ValueError(f"Alpha changed during encoding: {path}")
        if image_format == "PNG" and not pixels_equal(image, expected):
            raise ValueError(f"PNG does not contain the whole expected source placement: {path}")
    result.update({"pngMatchesContainedSource": True, "webpAlphaMatchesPng": True,
                   "visibleAlphaBounds": alpha_bbox(expected), "result": "passed"})
    return result


def verify_pose(fighter, job, pose):
    """Recheck approvals and bytes, not just the presence of previous receipts."""
    current = source_slot(job)
    if current["status"] != "pending-export":
        raise ValueError(f"Current master is not approved: {current.get('reason')}")
    for key in ("master", "provenance"):
        if current[key] != pose[key] or current["sha256"].get(key) != pose["sha256"].get(key):
            raise ValueError(f"Current {key} differs from exported provenance")
    expected_paths = output_paths(fighter, job)
    for key, path in zip(("png", "webp"), expected_paths):
        if pose.get(key) != repo_path(path) or pose["sha256"].get(key) != sha(path):
            raise ValueError(f"Exported {key} path/hash differs from manifest")
    canvas, details, source_hash = render_master(master_path(job))
    if source_hash != current["sha256"]["master"]:
        raise ValueError("Master changed while verifying it")
    for key, value in details.items():
        if pose.get(key) != value:
            raise ValueError(f"Recorded {key} differs from actual source placement")
    if pose.get("inspection") != current["inspection"]:
        raise ValueError("Recorded inspection differs from current adjacent JSON")
    check = verify_images(*expected_paths, canvas)
    check.update({"fighter": fighter["slug"], "number": job["number"], "key": job["key"],
                  "sourceComplete": "Whole source rectangle contained; anatomy is covered only by the external visual inspection",
                  "sha256": dict(pose["sha256"]), "inspection": current["inspection"], **details})
    return check


def export_pose(fighter, job, pose):
    canvas, details, source_hash = render_master(master_path(job))
    if source_hash != pose["sha256"]["master"]:
        raise ValueError("Master changed while preparing export")
    png, webp = output_paths(fighter, job)
    # Compression effort changes file size, never PNG pixels or WebP alpha.
    # Keep batch exports responsive on the shared Windows review workstation.
    save_image(png, canvas, compress_level=4)
    save_image(webp, canvas, "WEBP", lossless=False, quality=WEBP_QUALITY, method=4, exact=True)
    pose.update(details)
    pose.update({"png": repo_path(png), "webp": repo_path(webp), "file": webp.name,
                 "source": "generated", "width": CANVAS[0], "height": CANVAS[1], "status": "exported"})
    pose["sha256"].update({"png": sha(png), "webp": sha(webp)})
    pose.pop("reason", None)
    return verify_pose(fighter, job, pose)


def retain_outputs(paths):
    """Withdraw stale derived files from runtime discovery, retaining their bytes."""
    for path in paths:
        if not path.is_file():
            continue
        # Paths come only from output_paths()/pack_path(), never from a manifest.
        relative = path.resolve().relative_to(ROOT)
        destination = HERE / "retained-exports" / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ") / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(path), str(destination))


def compatible_manifest(fighter, portable=False):
    return {"fighter": fighter["slug"], "poseSetVersion": POSE_COUNT,
            "canvas": {"width": CANVAS[0], "height": CANVAS[1]}, "groundAnchorY": GROUND_Y,
            "completed": fighter["completed"], "planned": POSE_COUNT, "status": fighter["status"],
            "poses": [{"number": p["number"], "key": p["key"],
                       "file": ("webp/" if portable else "") + Path(p["webp"]).name,
                       "source": "generated"} for p in fighter["poses"] if p["status"] == "exported"]}


def update_counts(fighter):
    counter = Counter(p["status"] for p in fighter["poses"])
    fighter["statusCounts"] = {key: counter[key] for key in STATUSES}
    fighter["completed"] = counter["exported"]
    fighter["planned"] = POSE_COUNT
    fighter["available"] = sum(p["available"] for p in fighter["poses"])
    fighter["pending"] = sum(counter[key] for key in STATUSES if key.startswith("pending-"))
    fighter["complete"] = fighter["completed"] == POSE_COUNT
    fighter["status"] = ("complete" if fighter["complete"] else "partial" if fighter["completed"] else
                         "blocked" if counter["failed"] or counter["held"] else "pending")


def new_fighter(definition, jobs):
    references = sorted({definition["reference"], *(r for job in jobs for r in job.get("references", []))})
    return {"slug": definition["slug"], "name": definition["name"], "catalogId": definition.get("catalogId"),
            "reference": definition["reference"], "references": references,
            "referenceSha256": {path: sha(inside(ROOT, path)) if inside(ROOT, path).is_file() else None for path in references},
            "canvas": {"width": CANVAS[0], "height": CANVAS[1]}, "groundAnchorY": GROUND_Y,
            "poseSetVersion": POSE_COUNT, "poses": [], "pack": None, "download": None}


def global_manifest(plan, fighters):
    statuses = Counter(p["status"] for fighter in fighters for p in fighter["poses"])
    completed = statuses["exported"]
    planned = len(plan["jobs"])
    return {"schemaVersion": 1, "name": "Paper-Fu fighter sprite packs / pass 1", "generatedAt": timestamp(),
            "pathBase": "repository root", "poseSetVersion": POSE_COUNT,
            "canvas": {"width": CANVAS[0], "height": CANVAS[1], "background": "transparent", "colorMode": "RGBA"},
            "groundAnchorY": GROUND_Y, "webpQuality": WEBP_QUALITY,
            "jobs": repo_path(HERE / "jobs.json"), "jobsSha256": sha(HERE / "jobs.json"),
            "fighterCount": len(fighters), "completedFighters": sum(f["complete"] for f in fighters),
            "completed": completed, "spriteCount": completed, "planned": planned, "plannedSprites": planned,
            "complete": completed == planned, "status": "complete" if completed == planned else "partial" if completed else "pending",
            "statusCounts": {key: statuses[key] for key in STATUSES},
            "scope": "Static named poses; whole masters retained. Technical checks never confer visual or browser approval.",
            "fighters": fighters}


def checks_receipt(manifest, checks, errors):
    return {"schemaVersion": 1, "generatedAt": timestamp(), "result": "failed" if errors else "passed",
            "scope": "Technical verification of exported subset; pending slots and visual/browser approval are separate",
            "completed": manifest["completed"], "planned": manifest["planned"], "complete": manifest["complete"],
            "statusCounts": manifest["statusCounts"], "unique32SlotsPerFighter": True,
            "checks": checks, "errors": errors}


def pack_path(fighter):
    return HERE / "packs" / f"{fighter['slug']}-sprite-pack-v1.zip"


def package_fighter(fighter, checks):
    exported = [p for p in fighter["poses"] if p["status"] == "exported"]
    if len(exported) != fighter["completed"] or len({p["number"] for p in exported}) != len(exported):
        raise ValueError("Duplicate or inconsistent exported package slots")
    validate_slots(fighter["poses"], fighter["slug"] + " package ledger")
    checked = {(c["number"], c["key"]): c for c in checks}
    if (len(checked) != len(exported) or len(checks) != len(exported)
            or any((p["number"], p["key"]) not in checked for p in exported)):
        raise ValueError("Package checks do not cover exactly the exported subset")
    files = {}
    for pose in exported:
        check = checked[(pose["number"], pose["key"])]
        if check.get("result") != "passed" or check.get("sha256") != pose["sha256"]:
            raise ValueError("Package verification receipt is stale")
        for kind in ("png", "webp"):
            path = inside(ROOT, pose[kind])
            if sha(path) != pose["sha256"][kind]:
                raise ValueError(f"{kind} changed after export verification")
            files[f"{kind}/{path.name}"] = path
    for theme in THEMES:
        files[f"contact-{theme}.png"] = inside(ROOT, fighter["contacts"][theme])
    # A parent-created browser receipt may be included, but never manufactured.
    if (HERE / "preview-checks.json").is_file():
        files["preview-checks.json"] = HERE / "preview-checks.json"
    count = fighter["completed"]
    readme = (f"# {fighter['name']} sprite pack\n\nStatus: {fighter['status']}. {count}/32 approved poses exported.\n"
              "Missing/held slots are not supplied as placeholder art. Only a pack with all 32 verified poses is complete.\n\n"
              "png/: lossless 1147 x 1372 transparent source exports.\n"
              "webp/: quality-85 runtime exports with matching lossless alpha.\n"
              "manifest.json: existing fighter/poseSetVersion/canvas/groundAnchorY/poses contract, with ZIP-relative WebP files.\n"
              "contact-light.png and contact-dark.png: all 32 slots, with the actual exported subset.\n"
              "provenance.json: repository-relative master, original reference and approval paths/hashes; masters remain in the repository.\n"
              "Ground anchor Y=1360 is logical. Actual full-source placement and visible alpha bounds are recorded per pose.\n"
              "No artwork is redrawn, cropped or upscaled. Alpha bounds use alpha >16.\n"
              "checks.json covers technical exports, not a new visual or browser inspection.\n\n"
              + (HERE / "README.md").read_text(encoding="utf-8-sig"))
    provenance = {key: value for key, value in fighter.items() if key not in {"pack", "download", "package"}}
    blobs = {"manifest.json": json_bytes(compatible_manifest(fighter, portable=True)),
             "README.md": readme.encode("utf-8"),
             "provenance.json": json_bytes({"pathBase": "repository root", "fighter": provenance}),
             "checks.json": json_bytes({"result": "passed", "completed": count, "planned": POSE_COUNT,
                                         "complete": count == POSE_COUNT, "checks": checks,
                                         "scope": "Technical verification of this exported subset only"})}
    target = pack_path(fighter)
    target.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary_name = tempfile.mkstemp(prefix=fighter["slug"] + "-", suffix=".tmp", dir=target.parent)
    os.close(handle)
    temporary = Path(temporary_name)
    expected_hashes = {name: sha(path) for name, path in files.items()}
    expected_hashes.update({name: digest(data) for name, data in blobs.items()})
    try:
        with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for name, data in blobs.items():
                archive.writestr(name, data)
            for name, path in files.items():
                archive.write(path, name)
        if temporary.stat().st_size >= MAX_ZIP_BYTES:
            raise ValueError(f"ZIP exceeds strict <90 MB limit: {temporary.stat().st_size} bytes")
        with zipfile.ZipFile(temporary) as archive:
            names = archive.namelist()
            if len(names) != len(set(names)) or set(names) != set(expected_hashes) or archive.testzip() is not None:
                raise ValueError("ZIP member list or CRC verification failed")
            if (sum(n.startswith("png/") and n.endswith(".png") for n in names) != count
                    or sum(n.startswith("webp/") and n.endswith(".webp") for n in names) != count):
                raise ValueError("ZIP PNG/WebP counts disagree with actual exported subset")
            for name, expected_hash in expected_hashes.items():
                if digest(archive.read(name)) != expected_hash:
                    raise ValueError(f"ZIP content hash mismatch: {name}")
            if json.loads(archive.read("manifest.json")) != compatible_manifest(fighter, portable=True):
                raise ValueError("ZIP compatible manifest mismatch")
        os.replace(temporary, target)
        return {"fighter": fighter["slug"], "result": "passed", "status": fighter["status"],
                "completed": count, "planned": POSE_COUNT, "complete": count == POSE_COUNT,
                "path": repo_path(target), "bytes": target.stat().st_size, "maxBytesExclusive": MAX_ZIP_BYTES,
                "pngCount": count, "webpCount": count, "memberCount": len(expected_hashes),
                "crc": "passed", "memberHashes": "passed", "sha256": sha(target)}
    finally:
        temporary.unlink(missing_ok=True)


def make_packages(manifest, checks):
    receipts = []
    for fighter in manifest["fighters"]:
        try:
            receipt = package_fighter(fighter, [c for c in checks if c["fighter"] == fighter["slug"]])
            fighter["pack"] = receipt["path"]
            fighter["download"] = receipt["path"]
        except (OSError, ValueError, KeyError, zipfile.BadZipFile) as error:
            retain_outputs([pack_path(fighter)])
            fighter["pack"] = fighter["download"] = None
            receipt = {"fighter": fighter["slug"], "result": "failed", "error": str(error),
                       "completed": fighter["completed"], "planned": POSE_COUNT, "complete": False}
        fighter["package"] = receipt
        receipts.append(receipt)
    write_json(HERE / "package-checks.json", {"schemaVersion": 1, "generatedAt": timestamp(),
                "result": "passed" if all(r["result"] == "passed" for r in receipts) else "failed",
                "packages": receipts})
    manifest["packagesComplete"] = manifest["complete"] and all(r["result"] == "passed" for r in receipts)
    write_json(HERE / "manifest.json", manifest)
    return receipts


def export(plan):
    fighters, checks, errors = [], [], []
    old_path = HERE / "manifest.json"
    old_manifest = read_json(old_path) if old_path.exists() else {}
    prior = {(f["slug"], p["key"]): p for f in old_manifest.get("fighters", [])
             for p in f.get("poses", []) if p.get("status") == "exported"}
    for definition in plan["fighters"]:
        jobs = fighter_jobs(plan, definition)
        fighter = new_fighter(definition, jobs)
        for job in jobs:
            pose = None
            try:
                pose = source_slot(job)
                if pose["status"] == "pending-export":
                    if any(value is None for value in fighter["referenceSha256"].values()):
                        raise ValueError("Original reference or job reference is missing")
                    cached = prior.get((fighter["slug"], job["key"]))
                    check = None
                    if (cached and cached.get("sha256", {}).get("master") == pose["sha256"].get("master")
                            and cached.get("inspection") == pose.get("inspection")):
                        try:
                            # Metadata serialization can be normalized to LF without
                            # re-encoding unchanged pixels. Rebind and verify every
                            # current source/output byte hash and inspection below.
                            cached = {**cached, "sha256": {**cached["sha256"], "provenance": pose["sha256"]["provenance"]},
                                      "plannedStatus": job.get("status"), "publicationGate": pose.get("publicationGate")}
                            check = verify_pose(fighter, job, cached)
                            pose = dict(cached)
                            check["encodingReusedAfterVerification"] = True
                        except (OSError, ValueError, KeyError, TypeError):
                            check = None
                    checks.append(check if check is not None else export_pose(fighter, job, pose))
            except (OSError, ValueError, KeyError, TypeError) as error:
                if pose is None:
                    pose = {key: job[key] for key in ("number", "key", "name")}
                    pose.update({"master": repo_path(master_path(job)), "available": master_path(job).is_file(),
                                 "inspection": None, "sha256": {}})
                pose.update({"status": "failed", "error": str(error), "png": None, "webp": None})
                errors.append({"fighter": fighter["slug"], "number": job["number"], "key": job["key"], "error": str(error)})
            if pose["status"] != "exported":
                retain_outputs(output_paths(fighter, job))
                pose["png"] = pose["webp"] = None
                pose.pop("file", None)
            fighter["poses"].append(pose)
        update_counts(fighter)
        fighter["contacts"] = contacts(fighter, fighter["poses"], HERE / "contacts")
        runtime = ROOT / "app/assets/fighters" / fighter["slug"] / "sprites/manifest.json"
        fighter["manifest"] = repo_path(runtime)
        write_json(runtime, compatible_manifest(fighter))
        fighters.append(fighter)
        print(json.dumps({"fighter": fighter["slug"], "completed": fighter["completed"],
                          "planned": POSE_COUNT, "statusCounts": fighter["statusCounts"]}), flush=True)
    manifest = global_manifest(plan, fighters)
    write_json(HERE / "checks.json", checks_receipt(manifest, checks, errors))
    write_json(HERE / "manifest.json", manifest)
    receipts = make_packages(manifest, checks)
    failed = bool(errors) or any(receipt["result"] != "passed" for receipt in receipts)
    print(json.dumps({"result": "failed" if failed else "passed", "completed": manifest["completed"],
                      "planned": manifest["planned"], "complete": manifest["complete"], "packages": receipts}), flush=True)
    return 1 if failed else 0


def package_existing(plan):
    """No artwork re-encoding; changed sources/approvals require default export."""
    manifest = read_json(HERE / "manifest.json")
    definitions = {f["slug"]: f for f in plan["fighters"]}
    fighters = manifest["fighters"]
    if len(fighters) != len(definitions) or {f["slug"] for f in fighters} != set(definitions):
        raise ValueError("Existing global manifest fighter set differs from jobs.json")
    checks, errors = [], []
    for fighter in fighters:
        definition = definitions[fighter["slug"]]
        jobs = fighter_jobs(plan, definition)
        validate_slots(fighter["poses"], fighter["slug"] + " existing manifest")
        current_references = new_fighter(definition, jobs)
        if (fighter.get("reference") != current_references["reference"]
                or fighter.get("referenceSha256") != current_references["referenceSha256"]):
            raise ValueError(f"{fighter['slug']}: original references changed; run default export")
        by_number = {pose["number"]: pose for pose in fighter["poses"]}
        for job in jobs:
            pose = by_number[job["number"]]
            if pose["key"] != job["key"] or pose["master"] != repo_path(master_path(job)):
                raise ValueError("Existing selected master/slot differs from jobs.json; run default export")
            try:
                if pose["status"] == "exported":
                    checks.append(verify_pose(fighter, job, pose))
                else:
                    # Refresh only the pending ledger; a newly approved source
                    # remains pending-export until a real default export.
                    by_number[job["number"]] = source_slot(job)
            except (OSError, ValueError, KeyError, TypeError) as error:
                errors.append({"fighter": fighter["slug"], "number": job["number"], "key": job["key"], "error": str(error)})
                pose["retainedOutputs"] = {key: pose.get(key) for key in ("png", "webp")}
                pose.update({"status": "failed", "error": str(error), "png": None, "webp": None})
                pose.pop("file", None)
        fighter["poses"] = [by_number[job["number"]] for job in jobs]
        update_counts(fighter)
    refreshed = global_manifest(plan, fighters)
    write_json(HERE / "checks.json", checks_receipt(refreshed, checks, errors))
    if errors:
        receipts = []
        for fighter in fighters:
            retain_outputs([pack_path(fighter)])
            fighter["pack"] = fighter["download"] = None
            receipt = {"fighter": fighter["slug"], "result": "failed", "reason": "Package refresh aborted: export verification failed"}
            fighter["package"] = receipt
            receipts.append(receipt)
        write_json(HERE / "package-checks.json", {"schemaVersion": 1, "generatedAt": timestamp(),
                   "result": "failed", "errors": errors, "packages": receipts})
        # Keep derived image bytes for diagnosis, but withdraw broken entries
        # and stale downloads from the gallery's current manifest. No re-encode.
        refreshed["packagesComplete"] = False
        refreshed["validation"] = {"result": "failed", "errors": errors}
        write_json(HERE / "manifest.json", refreshed)
        print(json.dumps({"result": "failed", "errors": errors, "action": "Run default export after fixing sources/approvals"}), flush=True)
        return 1
    for fighter in fighters:
        fighter["contacts"] = contacts(fighter, fighter["poses"], HERE / "contacts")
    receipts = make_packages(refreshed, checks)
    return 0 if all(r["result"] == "passed" for r in receipts) else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
                                     epilog="Exit 0: technical operation succeeded (may be partial). Exit 1: validation or packaging failed. No mode grants visual approval.")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--review-only", action="store_true", help="Write actual light/dark master composites and 32-slot subset contacts only to review-raw/.")
    modes.add_argument("--package-only", action="store_true", help="Verify current approvals, source/output hashes and existing exports, then refresh ZIPs and receipts without re-exporting art.")
    options = parser.parse_args()
    try:
        plan = load_plan()
        if options.review_only:
            return review_sources(plan)
        if options.package_only:
            return package_existing(plan)
        return export(plan)
    except (OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile) as error:
        if options.package_only:
            write_json(HERE / "package-checks.json", {"schemaVersion": 1, "generatedAt": timestamp(),
                       "result": "failed", "error": str(error), "packages": []})
        print(json.dumps({"result": "failed", "error": str(error)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
