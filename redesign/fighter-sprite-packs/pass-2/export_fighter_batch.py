"""Append independently reviewed fighter poses while preserving existing sprites."""

import importlib.util
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import time
import zipfile

from PIL import Image

sys.dont_write_bytecode = True
PASS = Path(__file__).resolve().parent
ROOT = PASS.parents[2]
FIGHTERS = ROOT / "app/assets/fighters"
MAX_PACKAGE_BYTES = 90_000_000
ALIASED_FOLDERS = {"coupon-carl-black-belt-in-fine-print": ("coupon-carl",)}
spec = importlib.util.spec_from_file_location("fighter_export_contract", PASS.parent / "pass-1/export_sprites.py")
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)


def repo_path(path):
    return (ROOT / path).resolve()


def relative(path):
    return path.relative_to(ROOT).as_posix()


def canonical_slots():
    manifest = renderer.read_json(FIGHTERS / "sensei-ducktape/sprites/manifest.json")
    slots = {row["number"]: row["key"] for row in manifest["poses"]}
    if set(slots) != set(range(1, 33)) or len(set(slots.values())) != 32:
        raise ValueError("The canonical fighter manifest must contain 32 unique named slots")
    return dict(sorted(slots.items()))


def roster_inventory(slots):
    characters = renderer.read_json(ROOT / "content/editions/second-printing/cards.json")["cards"]
    rows = []
    for card in characters:
        if card["cardType"] != "Character":
            continue
        slug = re.sub(r"[^a-z0-9]+", "-", card["name"].lower()).strip("-")
        folders = (slug, *ALIASED_FOLDERS.get(slug, ()))
        stems = {file.stem for folder in folders
                 for file in (FIGHTERS / folder / "sprites").glob("*")
                 if file.is_file() and file.suffix.lower() in {".png", ".webp"}}
        available = [key for number, key in slots.items() if f"{number:02d}-{key}" in stems]
        rows.append({"catalogId": card["catalogId"], "name": card["name"], "fighter": slug,
                     "available": len(available), "missing": [key for key in slots.values() if key not in available]})
    expected = len(rows) * len(slots)
    available = sum(row["available"] for row in rows)
    return {"fighterCount": len(rows), "poseSetVersion": len(slots), "expectedPoses": expected,
            "availablePoses": available, "missingPoses": expected - available,
            "completedFighters": sum(not row["missing"] for row in rows), "fighters": rows}


def selected_reviews(fighter, slots):
    reports = sorted((PASS / "reviews").glob(f"{fighter}*.json"))
    rows = [row for report in reports for row in renderer.read_json(report)["results"]]
    held = {row["rawSha256"] for row in rows if row["status"] == "hold"}
    approved = {}
    masters = (PASS / "masters" / fighter).resolve()
    for row in rows:
        if row["status"] != "pass" or row["rawSha256"] in held:
            continue
        number = row["number"]
        key = slots[number]
        raw = repo_path(row["file"])
        proof = repo_path(row["proof"])
        pattern = re.fullmatch(rf"{number:02d}-{re.escape(key)}-v(\d+)\.png", raw.name)
        if raw.parent != masters or not pattern or row["key"] != key:
            raise ValueError(f"Review does not match the versioned source for {number:02d} {key}")
        if not proof.is_relative_to(PASS / "reviews") or not proof.is_file():
            raise ValueError(f"Missing visual proof for {raw}")
        if renderer.sha(raw) != row["rawSha256"]:
            raise ValueError(f"Visual approval is stale for {raw}")
        provenance = renderer.read_json(raw.with_suffix(".json"))
        if not provenance.get("prompt"):
            raise ValueError(f"Missing generation prompt for {raw}")
        version = int(pattern[1])
        if number not in approved or version > approved[number][0]:
            approved[number] = (version, raw, proof, row["rawSha256"])
    return approved


def preserve_existing(definition, slots):
    result = {}
    for entry in definition["existing"]:
        source = repo_path(entry["file"])
        number = entry["number"]
        key = slots[number]
        if entry["key"] != key or source.name != f"{number:02d}-{key}.png":
            raise ValueError(f"Preserved source was assigned to the wrong slot: {source}")
        if renderer.sha(source) != entry["sha256"]:
            raise ValueError(f"Existing pose changed: {source}")
        result[number] = {"number": number, "key": key, "file": source.name,
                          "source": "reused", "pngSha256": entry["sha256"]}
    return result


def save_image(path, image, format="PNG", **options):
    encoded = BytesIO()
    image.save(encoded, format, **options)
    data = encoded.getvalue()
    if path.is_file() and path.read_bytes() == data:
        return
    # A reader can briefly hold an image open on Windows during a test or scan.
    for attempt in range(5):
        try:
            renderer.atomic_bytes(path, data)
            return
        except PermissionError:
            if attempt == 4:
                raise
            time.sleep(0.2)


def web_copy(png, webp, canvas):
    save_image(webp, canvas, "WEBP", lossless=False,
               quality=renderer.WEBP_QUALITY, method=4, exact=True)
    renderer.verify_images(png, webp, canvas)


def register_master(raw):
    image, details, source_sha = renderer.render_master(raw)
    alpha = image.getchannel("A")
    occupied = alpha.getbbox()
    visible = renderer.alpha_bbox(image)
    desired_x = round((image.width - visible[0] - visible[2]) / 2)
    shift_x = max(-occupied[0], min(desired_x, image.width - occupied[2]))
    shift_y = renderer.GROUND_Y - visible[3]
    top = max(0, -shift_y)
    bottom = min(image.height, image.height - shift_y)
    discarded = [alpha.crop(region).histogram() for region in (
        (0, 0, image.width, top), (0, bottom, image.width, image.height))]
    if any(sum(histogram[2:]) for histogram in discarded):
        raise ValueError(f"Ground registration would trim artwork alpha: {raw}")
    registered = Image.new("RGBA", image.size, (0, 0, 0, 0))
    registered.paste(image, (shift_x, shift_y))
    kept = (max(0, -shift_x), top, min(image.width, image.width - shift_x), bottom)
    moved = tuple(value + (shift_x if index % 2 == 0 else shift_y) for index, value in enumerate(kept))
    if not renderer.pixels_equal(image.crop(kept), registered.crop(moved)):
        raise ValueError(f"Ground registration changed sprite pixels: {raw}")
    details["visibleAlphaBounds"] = renderer.alpha_bbox(registered)
    if details["visibleAlphaBounds"][3] != renderer.GROUND_Y:
        raise ValueError(f"Sprite did not reach the ready-stance anchor: {raw}")
    placement = details["placement"]
    placement.update({"registeredShiftX": shift_x, "registeredShiftY": shift_y,
                      "actualVisibleBottomY": renderer.GROUND_Y, "anchorOffsetY": 0,
                      "discardedOneAlphaPixels": sum(histogram[1] for histogram in discarded),
                      "trimmedVisiblePixels": False})
    return registered, details, source_sha


def export_fighter(definition, slots, package_receipt):
    slug = definition["slug"]
    runtime = FIGHTERS / slug / "sprites"
    web = PASS / "webp" / slug
    existing = preserve_existing(definition, slots)
    if definition.get("ready"):
        ready = renderer.rgba(repo_path(definition["ready"]))
        renderer.CANVAS = ready.size
        renderer.GROUND_Y = renderer.alpha_bbox(ready)[3]
    else:
        renderer.CANVAS = (1147, 1372)
        renderer.GROUND_Y = 1360
    use_runtime_webp = definition.get("runtimeFormat") == "webp"
    approvals = selected_reviews(slug, slots)
    rows = dict(existing)
    for number, (_, raw, proof, reviewed_sha) in sorted(approvals.items()):
        if number in existing:
            raise ValueError(f"An approval at slot {number} would overwrite an original")
        key = slots[number]
        stem = f"{number:02d}-{key}"
        png = (PASS / "png" / slug if use_runtime_webp else runtime) / (stem + ".png")
        webp = (runtime if use_runtime_webp else web) / (stem + ".webp")
        canvas, placement, source_sha = register_master(raw)
        if source_sha != reviewed_sha:
            raise ValueError(f"Master changed during export: {raw}")
        save_image(png, canvas, compress_level=4)
        web_copy(png, webp, canvas)
        rows[number] = {"number": number, "key": key, "file": (webp if use_runtime_webp else png).name,
                        "source": "generated", "master": relative(raw), "masterSha256": source_sha,
                        "proof": relative(proof), "pngSha256": renderer.sha(png), "archiveWebp": relative(webp),
                        "webpSha256": renderer.sha(webp), "placement": placement}
        if use_runtime_webp:
            rows[number]["archivePng"] = relative(png)
    preserve_existing(definition, slots)
    manifest = {"fighter": slug, "poseSetVersion": len(slots),
                "canvas": {"width": renderer.CANVAS[0], "height": renderer.CANVAS[1]},
                "groundAnchorY": renderer.GROUND_Y, "planned": len(slots), "completed": len(rows),
                "status": "complete" if len(rows) == len(slots) else "partial",
                "remaining": [key for number, key in slots.items() if number not in rows],
                "poses": [rows[number] for number in sorted(rows)]}
    renderer.write_json(runtime / "manifest.json", manifest)
    if manifest["status"] == "complete":
        package_fighter(runtime, web, manifest, package_receipt)
    return manifest


def package_fighter(runtime, web, manifest, package_receipt):
    packs = PASS / "packs"
    packs.mkdir(exist_ok=True)
    pack = packs / (manifest["fighter"] + "-sprite-pack-v1.zip")
    building = pack.with_suffix(".tmp")
    members = {}
    try:
        with zipfile.ZipFile(building, "w", compression=zipfile.ZIP_STORED) as archive:
            for pose in manifest["poses"]:
                stem = Path(pose["file"]).stem
                png = repo_path(pose["archivePng"]) if "archivePng" in pose else runtime / (stem + ".png")
                webp = repo_path(pose["archiveWebp"]) if "archiveWebp" in pose else web / (stem + ".webp")
                if pose["source"] == "reused":
                    with Image.open(png) as opened:
                        web_copy(png, webp, opened.copy())
                for folder, path in (("png", png), ("webp", webp)):
                    member = folder + "/" + path.name
                    archive.write(path, member)
                    members[member] = renderer.sha(path)
            portable = {**manifest, "poses": [{
                "number": pose["number"], "key": pose["key"], "source": pose["source"],
                "file": "png/" + Path(pose["file"]).with_suffix(".png").name,
                "webp": "webp/" + Path(pose["file"]).with_suffix(".webp").name,
            } for pose in manifest["poses"]]}
            archive.writestr("manifest.json", renderer.json_bytes(portable))
        if building.stat().st_size >= MAX_PACKAGE_BYTES:
            raise ValueError(f"Package exceeds the repository limit: {building}")
        with zipfile.ZipFile(building) as archive:
            if archive.testzip() or len(archive.namelist()) != 65:
                raise ValueError("Fighter archive membership or CRC failed verification")
            if any(renderer.digest(archive.read(member)) != sha for member, sha in members.items()):
                raise ValueError("Fighter archive member hashes differ from the checked files")
        building.replace(pack)
        renderer.write_json(package_receipt, {
            "passed": True, "pack": relative(pack), "bytes": pack.stat().st_size,
            "sha256": renderer.sha(pack), "pngs": 32, "webps": 32, "memberSha256": members})
    finally:
        building.unlink(missing_ok=True)


def main():
    slots = canonical_slots()
    if "--inventory-only" not in sys.argv[1:]:
        plan = renderer.read_json(PASS / "production-plan.json")
        fighters = plan["fighters"]
        for fighter in fighters:
            receipt = PASS / "package-checks.json"
            if len(fighters) > 1:
                receipt = PASS / "package-checks" / (fighter["slug"] + ".json")
            manifest = export_fighter(fighter, slots, receipt)
            print(f"{fighter['name']}: {manifest['completed']}/{len(slots)} poses")
    inventory = roster_inventory(slots)
    renderer.write_json(PASS / "roster-status.json", inventory)
    print(f"{inventory['availablePoses']}/{inventory['expectedPoses']} roster poses, "
          f"{inventory['completedFighters']}/{inventory['fighterCount']} complete fighters")


if __name__ == "__main__":
    main()
