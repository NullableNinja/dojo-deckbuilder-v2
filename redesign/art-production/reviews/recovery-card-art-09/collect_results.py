
import collections
import json
import re
from datetime import datetime, timezone

from prepare_review import OUT, ROOT, relative, read, sha, write

Q = read(OUT / "queue.json")
WORK = OUT / "worker-verdicts"
PRODUCTION = OUT.parents[1]
SHA = re.compile(r"^[a-f0-9]{64}$")


def worker_rows(rows):
    results = {}
    for path in sorted(WORK.glob("*.json")):
        if path.name == "output-schema.json":
            continue
        try:
            report = read(path)
            verdicts = report["reviews"]
        except (OSError, ValueError, KeyError, TypeError):
            continue
        for verdict in verdicts:
            key = verdict["reviewKey"]
            assert key in rows, key
            assert verdict["result"] in {"pass", "hold", "needs-detail"}, verdict
            assert verdict["finding"].strip(), key
            proof_names = []
            for proof in verdict.get("nativeProofsOpened", []):
                name = proof.replace("\\", "/").rsplit("/", 1)[-1]
                target = OUT / "proofs" / name
                if name.startswith(key + "-") and target.is_file():
                    proof_names.append(relative(target))
            record = {**verdict, "nativeProofsOpened": proof_names, "reviewer": f"Independent visual reviewer for {path.stem}"}
            if key in results:
                raise ValueError(f"Duplicate worker verdict {key}")
            results[key] = record
    details = OUT / "detail-verdicts.json"
    if details.is_file():
        for verdict in read(details)["reviews"]:
            key = verdict["reviewKey"]
            assert key in rows and verdict["result"] in {"pass", "hold"}, verdict
            results[key] = {**verdict, "initialWorkerVerdict": results.get(key)}
    return results


def local_proofs(key):
    output = {}
    for theme in ("light", "dark"):
        target = OUT / "proofs" / f"{key}-{theme}.png"
        if target.is_file():
            output[theme] = {"file": relative(target), "sha256": sha(target.read_bytes())}
    return output if len(output) == 2 else {}


def leaf_paths(value):
    if isinstance(value, str) and value.lower().endswith(".png"):
        yield value
    elif isinstance(value, list):
        for nested in value:
            yield from leaf_paths(nested)
    elif isinstance(value, dict):
        for nested in value.values():
            yield from leaf_paths(nested)


def count(rows):
    return dict(sorted(collections.Counter(r["result"] for r in rows).items()))


def main():
    supplemental = read(OUT / "supplemental-proof-manifest.json")["records"]
    rows = {}
    for r in [*Q["rows"], supplemental[0]]:
        assert SHA.fullmatch(r["rawSha256"]), r
        rows[r["catalogId"] + "--" + r["rawSha256"][:12]] = r
    decisions = worker_rows(rows)
    existing_holds = {}
    for r in rows.values():
        for h in r["priorHolds"]:
            if h["definitive"]:
                existing_holds[(r["catalogId"], h["rawSha256"])] = h
    result_rows = []
    for key, r in rows.items():
        historical = next((
            h for h in r["priorExactVerdicts"]
            if any((ROOT / p).is_file() for p in leaf_paths(h["priorProofs"]))
        ), None)
        alias = existing_holds.get((r["catalogId"], r["rawSha256"]))
        decision = decisions.get(key)
        draft = r.get("draft") or {}
        result = "pending"
        entry = {k: r.get(k) for k in ("catalogId", "name", "queue", "file", "rawSha256", "version", "jobSource", "indexedFile")}
        entry["reviewKey"] = key
        if decision:
            result = decision["result"]
            entry.update(decision)
            if draft.get("result") in ("pass", "hold") and result != draft["result"] and "initialWorkerVerdict" not in decision:
                entry["draftConflict"] = draft
                result = "needs-detail"
            if not local_proofs(key):
                result = "pending"
        elif r["priorDisposition"] and historical:
            result = r["priorDisposition"]
            entry.update({"finding": historical["finding"], "historicalVerdict": historical})
        elif alias and any((ROOT / p).is_file() for p in leaf_paths(alias["priorProofs"])):
            result = "hold"
            entry.update({"finding": alias["finding"], "historicalVerdict": alias, "byteIdenticalSourceAlias": True})
        if sha((ROOT / r["file"]).read_bytes()) != r["rawSha256"]:
            result = "source-changed"
        entry["result"] = result
        if result != "pending":
            entry["proofs"] = local_proofs(key)
        result_rows.append(entry)

    active = read(PRODUCTION / "manifest.json")["remainingNonBossCardIds"]
    live_jobs = {r["catalogId"]: r["source"] for r in read(ROOT / "redesign/full-library/artwork-jobs.json")["jobs"]}
    active_rows = [r for r in result_rows if r["queue"] == "missing-candidate" and r["catalogId"] in active]
    by_cat = {r["catalogId"] for r in active_rows}
    current_pending = [r for r in result_rows if r["catalogId"] in Q["pendingAtCheckpoint"] and live_jobs.get(r["catalogId"]) == r["file"]]
    live_index = read(PRODUCTION / "independent-review-current.json")
    normalized = {r["catalogId"]: r for r in read(ROOT / "redesign/artwork/manifest.json")["artworks"]}
    indexed = {r["catalogId"]: r for r in live_index["cards"]}
    changed = []
    scope = {(r["catalogId"], r["file"]): r for r in result_rows}
    for cid, source in live_jobs.items():
        saved = indexed.get(cid)
        current = scope.get((cid, source))
        if current and current["result"] in ("pass", "hold"):
            status = current["result"]
        elif saved and saved["file"] == source and (ROOT / source).is_file() and sha((ROOT / source).read_bytes()) == saved["rawSha256"]:
            status = saved["status"]
        else:
            status = "pending"
        changed.append(status)
    fresh = [r for r in result_rows if "reviewer" in r]
    all_groups = {
        g: count([r for r in result_rows if r["queue"] == g])
        for g in sorted({r["queue"] for r in result_rows})
    }
    report = {
        "capturedAt": datetime.now(timezone.utc).isoformat(), "method": "Exact source path and SHA-256. Native RGB proofs use actual white/navy RGBA composites. Previous verdicts retain their earlier evidence and attribution. A draft disagreement remains open until inspected.",
        "activeMissingSlots": {"total": len(active), "unmapped": sorted(set(active) - by_cat), "verdicts": count(active_rows)},
        "earlierExportGap": {"total": len(Q["missingAtCheckpoint"]) - len(Q["noSource"]), "verdicts": all_groups.get("missing-candidate")},
        "liveJobSources": {"total": len(live_jobs), "exportManifestEntries": len(normalized), "verdicts": dict(sorted(collections.Counter(changed).items()))},
        "savedIndexCounts": live_index["counts"],
        "initialPendingSelectedSources": count(current_pending),
        "newIndependentVerdicts": count(fresh),
        "scopedImageVersions": {"total": len(result_rows), "byQueue": all_groups, "verdicts": count(result_rows)},
        "openConflicts": [r["reviewKey"] for r in result_rows if r["result"] in ("needs-detail", "source-changed")],
        "heldActiveMissing": [{k:r[k] for k in ("catalogId","file","rawSha256","finding","proofs")} for r in active_rows if r["result"] == "hold"],
        "results": result_rows,
    }
    temp = OUT / "results.tmp"
    write(temp, report)
    temp.replace(OUT / "results.json")
    print(json.dumps({k:v for k,v in report.items() if k not in ("results","heldActiveMissing")}, indent=2), flush=True)


if __name__ == "__main__":
    main()

