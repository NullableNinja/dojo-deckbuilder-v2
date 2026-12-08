"""Prepare independent Forge QA proofs and publish exact-version verdicts."""

import argparse
import collections
import re

from render_qa import BG, OUT, PROD, ROOT, Image, ImageChops, ImageDraw, now, read, rel, render, save, sha


RESULTS = OUT / "results.json"
INTAKE = OUT / "intake"
PROOFS = OUT / "proofs"
BASELINE = OUT / "existing-72-baseline.json"


def source_box(image):
    alpha = image.getchannel("A")
    return alpha.point(lambda value: 255 if value > 16 else 0).getbbox()


def sprite(filepath):
    with Image.open(ROOT / filepath) as source:
        return source.convert("RGBA")


def silhouette(image):
    crop = image.crop(source_box(image)).getchannel("A")
    crop.thumbnail((128, 96), Image.Resampling.LANCZOS)
    mask = Image.new("1", (128, 96))
    mask.paste(crop.point(lambda value: 255 if value > 80 else 0, "1"),
               ((128 - crop.width) // 2, 96 - crop.height))
    return mask


def overlap(left, right):
    union = ImageChops.logical_or(left, right).histogram()[-1]
    intersection = ImageChops.logical_and(left, right).histogram()[-1]
    return intersection / union


def comparison_sheet(name, entries):
    width, height = 225, 297
    sheet = Image.new("RGB", (width * len(entries), height), BG["light"])
    draw = ImageDraw.Draw(sheet)
    for index, (label, image) in enumerate(entries):
        image = image.crop(source_box(image))
        image.thumbnail((width - 12, height - 31), Image.Resampling.LANCZOS)
        solid = Image.new("RGBA", image.size, BG["light"])
        solid.alpha_composite(image)
        left = width * index
        sheet.paste(solid.convert("RGB"), (left + (width - image.width) // 2,
                                          25 + (height - 25 - image.height) // 2))
        draw.rectangle((left, 0, left + width - 1, 23), fill="#dedbd3")
        draw.text((left + 5, 6), label, fill=BG["dark"])
    output = PROOFS / f"{name}-comparison.png"
    sheet.save(output)
    return rel(output)


def recorded_hash(meta):
    technical = meta.get("technical", {}).get("rawSha256")
    direct = meta.get("rawSha256")
    if technical and direct and technical != direct:
        raise ValueError(f"Conflicting provenance hashes for {meta.get('id')}")
    return technical or direct


def source_candidates(report, actor_filter=None):
    reviewed = {
        (entry["id"], entry["rawSha256"])
        for entry in (*report["results"], *report.get("supersededResults", []))
    }
    plans = {entry["id"]: entry for entry in read(PROD / "production.json")["entries"]}
    for sidecar in sorted((PROD / "raw").glob("*.json")):
        try:
            meta = read(sidecar)
        except (OSError, ValueError):
            continue
        if actor_filter and meta.get("actor") != actor_filter:
            continue
        plan = plans.get(meta.get("id"))
        raw = sidecar.with_suffix(".png")
        version = re.search(r"-v(\d+)$", raw.stem)
        if not plan or not version or not raw.is_file():
            continue
        expected_basename = re.sub(r"-v\d+\.png$", "", (ROOT / plan["file"]).name)
        if raw.stem[:version.start()] != expected_basename:
            continue
        digest = sha(raw)
        expected = recorded_hash(meta)
        if digest != expected or (meta["id"], digest) in reviewed:
            continue
        yield meta, raw, sidecar, int(version[1]), digest


def prepare(limit, actor_filter=None):
    report = read(RESULTS)
    verified = read(BASELINE)["files"]
    baseline = collections.defaultdict(dict)
    for entry in verified:
        baseline[entry["actorId"]][entry["poseId"]] = entry
    INTAKE.mkdir(exist_ok=True)
    planned_comparisons = {(row["actor"], row["pose"]): row["nearestExisting"].split("/")
                           for row in read(PROD / "pose-plan.json")["poses"]}
    prepared = []
    for meta, raw, sidecar, version, digest in source_candidates(report, actor_filter):
        actor = meta["actor"]
        pose = meta.get("pose") or meta["poseId"]
        file = rel(raw)
        key = f"{raw.stem}--{digest[:12]}"
        intake_file = INTAKE / f"{key}.json"
        if intake_file.is_file():
            prepared.append(read(intake_file))
            if len(prepared) >= limit:
                break
            continue
        candidate = sprite(file)
        bounds = source_box(candidate)
        if not bounds:
            raise ValueError(f"No visible alpha for {file}")
        candidate_mask = silhouette(candidate)
        legacies = baseline[f"ILL-{actor.upper()}"]
        images = {pose: sprite(info["file"]) for pose, info in legacies.items()}
        closest = sorted(images, key=lambda pose: overlap(candidate_mask, silhouette(images[pose])),
                         reverse=True)
        authored = meta.get("nearestExistingPoseIds") or planned_comparisons[actor, pose]
        poses = list(dict.fromkeys([*(name for name in authored if name in legacies), *closest[:2], "ready"]))
        comparison_inputs = [(f"Candidate: {pose}", candidate)]
        comparison_inputs.extend((pose, images[pose]) for pose in poses)
        previous = [entry for entry in report["results"]
                    if entry["actor"] == actor and entry["poseId"] != pose
                    and entry["result"] == "pass"]
        previous_sprite = None
        if previous:
            def similarity(entry):
                return overlap(candidate_mask, silhouette(sprite(entry["file"])))
            previous_sprite = max(previous, key=similarity)
            comparison_inputs.append((f"Earlier: {previous_sprite['poseId']}",
                                      sprite(previous_sprite["file"])))
        left, top, right, bottom = bounds
        left, right = max(0, left - 16), min(candidate.width, right + 16)
        top, bottom = max(0, top - 16), min(candidate.height, bottom + 16)
        midpoint = top + (bottom - top) // 2
        crops = {
            "upper": (left, top, right, min(bottom, midpoint + 110)),
            "lower": (left, max(top, midpoint - 110), right, bottom),
        }
        evidence = render(file, canvas=True)
        details = [render(file, box=box, label=f"{raw.stem}-{part}") for part, box in crops.items()]
        if digest != evidence["rawSha256"] or any(digest != row["rawSha256"] for row in details):
            raise ValueError(f"Source version changed during proof rendering for {file}")
        comp = comparison_sheet(key, comparison_inputs)
        refs = read(OUT / "comparison-evidence.json")
        ready = next(entry for entry in refs["existingReady"]["sources"] if entry["actor"] == actor)
        cast_refs = [{**ready, "proof": refs["existingReady"]["proof"]}]
        if actor == "bob":
            cast_refs.extend({"file": row["file"], "rawSha256": row["rawSha256"], "proofs": row["proofs"]}
                             for row in refs["earlierBobReferences"])
        comparable = [{"file": legacies[pose]["file"], "rawSha256": sha(ROOT / legacies[pose]["file"])}
                      for pose in poses]
        if previous_sprite:
            comparable.append({field: previous_sprite[field] for field in ("file", "rawSha256")})
        row = {
            "id": meta["id"], "actorId": f"ILL-{actor.upper()}", "actor": actor,
            "poseId": pose, "name": meta["name"], "pilot": meta.get("pilot", False),
            "file": file, "filename": raw.name, "version": version, "rawSha256": digest,
            "sidecar": rel(sidecar), "sidecarSha256": sha(sidecar),
            "proofs": evidence["proofs"],
            "detailProofs": [{"sourceCrop": d["crop"], **d["proofs"]} for d in details],
            "comparisonProof": comp, "existingComparisons": comparable,
            "identityReferences": cast_refs, "technicalEvidence": evidence["technical"],
            "registration": evidence["registration"],
        }
        save(intake_file, row)
        prepared.append(row)
        if len(prepared) >= limit:
            break
    return prepared


def update_pending(report):
    plans = read(PROD / "production.json")["entries"]
    actual = sorted((PROD / "raw").glob("*.png"))
    known = collections.defaultdict(set)
    for entry in (*report["results"], *report.get("supersededResults", [])):
        known[entry["file"]].add(entry["rawSha256"])
    available_unreviewed = [rel(file) for file in actual if sha(file) not in known[rel(file)]]
    available_ids = set()
    for file in available_unreviewed:
        sidecar = (ROOT / file).with_suffix(".json")
        try:
            available_ids.add(read(sidecar)["id"])
        except (OSError, ValueError, KeyError):
            continue
    reviewed = {entry["id"] for entry in report["results"]} - available_ids
    pending = [
        {"id": entry["id"], "actor": entry["actor"], "poseId": entry["pose"], "file": entry["file"],
         "result": "pending-independent-review" if entry["id"] in available_ids else "awaiting-source"}
        for entry in plans if entry["id"] not in reviewed
    ]
    current = [entry for entry in report["results"] if entry["id"] in reviewed]
    counts = collections.Counter(entry["result"] for entry in current)
    report["reviewComplete"] = not pending
    report["scope"] = "Independent visual review of Forge poses from the 100-asset production plan."
    report["summary"] = {
        "requested": len(plans), "reviewed": len(reviewed), "pass": counts["pass"], "hold": counts["hold"],
        "pending": len(pending), "availablePending": len(available_unreviewed),
        "plannedSourcesMissing": sum(row["result"] == "awaiting-source" for row in pending),
        "byActor": {actor: dict(collections.Counter(entry["result"] for entry in current
                                                    if entry["actor"] == actor))
                    for actor in ("alice", "bob", "form", "dummy")},
    }
    report["pending"] = pending
    report["availableUnreviewedFiles"] = available_unreviewed


def publish(entries):
    report = read(RESULTS)
    finished = []
    for key, assessment in entries.items():
        evidence = read(INTAKE / f"{key}.json")
        source = ROOT / evidence["file"]
        digest = evidence["rawSha256"]
        if digest != sha(source) or digest != recorded_hash(read(ROOT / evidence["sidecar"])):
            raise ValueError(f"Source changed after the proof was prepared for {evidence['id']}")
        if any(row["id"] == evidence["id"] and row["rawSha256"] == digest for row in report["results"]):
            continue
        version = evidence["version"]
        for name in ("anatomy", "castAndMaterial", "distinctness", "alpha", "framing", "theme"):
            if name not in assessment["criteria"]:
                raise ValueError(f"Missing {name} verdict for {evidence['id']}")
        evidence.update(assessment)
        evidence.update({
            "result": "hold" if any(row["result"] == "hold" for row in assessment["criteria"].values()) else "pass",
            "visuallyInspected": True, "inspectedAt": now(), "reviewer": report["reviewer"],
            "provenanceCheck": {"rawPNGHashVerified": True,
                                "producerRawHashMatches": True,
                                "reviewBindsTo": {"version": version, "rawSha256": digest}},
        })
        finished.append(evidence)
    if finished:
        new_ids = {entry["id"] for entry in finished}
        replaced = [entry for entry in report["results"] if entry["id"] in new_ids]
        if replaced:
            report.setdefault("supersededResults", []).extend(replaced)
        report["results"] = [entry for entry in report["results"] if entry["id"] not in new_ids]
        report["results"].extend(finished)
        counts = collections.Counter(row["result"] for row in finished)
        ids = [row["id"] for row in finished]
        report["increments"].append({
            "number": len(report["increments"]) + 1, "kind": "production",
            "publishedAt": now(), "reviewed": len(finished), "pass": counts["pass"], "hold": counts["hold"], "ids": ids,
        })
    update_pending(report)
    temporary = RESULTS.with_suffix(".json.tmp")
    save(temporary, report)
    temporary.replace(RESULTS)
    return report["summary"]


if __name__ == "__main__":
    import json
    import sys

    command = argparse.ArgumentParser(description=__doc__)
    command.add_argument("mode", choices=("prepare", "publish", "refresh"))
    command.add_argument("--limit", type=int, default=8)
    command.add_argument("--actor", choices=("alice", "bob", "dummy", "form"))
    args = command.parse_args()
    if args.mode == "prepare":
        print(json.dumps(prepare(args.limit, args.actor)))
    else:
        print(json.dumps(publish(json.load(sys.stdin) if args.mode == "publish" else {})))
