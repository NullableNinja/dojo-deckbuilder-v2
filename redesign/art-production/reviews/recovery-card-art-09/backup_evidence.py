
import json
import os
import subprocess
import tempfile
from pathlib import Path

from prepare_review import OUT, ROOT, relative, read, write

BRANCH = "paper-fu-card-art-review-recovery-09"
REF = f"refs/heads/{BRANCH}"


def git(*args, payload=None, env=None):
    call = subprocess.run(["git", *args], cwd=ROOT, input=payload, env=env, capture_output=True, check=False)
    if call.returncode:
        raise RuntimeError(call.stderr.decode("utf-8", errors="replace").strip() or call.stdout.decode("utf-8", errors="replace").strip())
    return call.stdout.decode("utf-8", errors="replace").strip()


def remote_head():
    output = git("ls-remote", "--heads", "origin", REF)
    return output.split()[0] if output else None


def main():
    report_path = OUT / "results.json"
    frozen_report = report_path.read_bytes()
    report = json.loads(frozen_report)
    files = {
        relative(OUT / n) for n in (
            "results.json", "queue.json", "reference-scenes.png", "supplemental-proof-manifest.json",
            "prepare_review.py", "run_reviewers.py", "stream_review.py", "supplement_proofs.py",
            "collect_results.py", "backup_evidence.py",
        ) if (OUT / n).is_file()
    }
    for name in ("README.md", "proof-manifest.json", "detail-verdicts.json", "verification.json"):
        if (OUT / name).is_file():
            files.add(relative(OUT / name))
    for r in report["results"]:
        if r["result"] in ("pass", "hold", "needs-detail"):
            files.update(p["file"] for p in r.get("proofs", {}).values())
            files.update(p["file"] for p in r.get("reviewDetails", []) if "file" in p)
    for name in ("DDB-KAT-CORE-013--adb2f2ce8ae1-light.png", "DDB-KAT-CORE-013--adb2f2ce8ae1-dark.png"):
        files.add(relative(OUT / "proofs" / name))
    assert all((ROOT / file).resolve().is_relative_to(OUT) for file in files)
    assert all((ROOT / file).is_file() for file in files)
    old = remote_head()
    if old:
        try:
            git("cat-file", "-e", f"{old}^{{commit}}")
        except RuntimeError:
            git("fetch", "--no-tags", "origin", REF)
        base = old
    else:
        base = git("rev-parse", "HEAD")
    with tempfile.TemporaryDirectory(prefix="paper-fu-recovery-review-") as temp:
        env = {**os.environ, "GIT_INDEX_FILE": str(Path(temp) / "index")}
        git("read-tree", base, env=env)
        payload = b"".join(file.encode("utf-8") + b"\0" for file in sorted(files))
        git("add", "-f", "--pathspec-from-file=-", "--pathspec-file-nul", payload=payload, env=env)
        assert report_path.read_bytes() == frozen_report, "Results changed while staging the checkpoint"
        changed = git("diff", "--cached", "--name-only", base, "--", env=env).splitlines()
        assert all(file.startswith(relative(OUT) + "/") for file in changed), changed
        if not changed:
            print(json.dumps({"commit": base, "ref": REF, "verified": bool(old), "changedFiles": 0}), flush=True)
            return
        tree = git("write-tree", env=env)
        message = "Back up independent Paper-Fu card art review evidence"
        commit = git("commit-tree", tree, "-p", base, "-m", message, env=env)
    print(json.dumps({"commit": commit, "ref": REF, "changedFiles": len(changed), "localCommitCreated": True}), flush=True)
    git("push", "origin", f"{commit}:{REF}")
    verified = remote_head()
    assert verified == commit, {"remoteHead": verified, "expected": commit}
    receipt = {
        "commit": commit, "ref": REF, "verified": True, "changedFiles": len(changed),
        "capturedAt": report["capturedAt"], "activeMissingSlots": report["activeMissingSlots"],
        "initialPendingSelectedSources": report["initialPendingSelectedSources"],
        "newIndependentVerdicts": report["newIndependentVerdicts"],
    }
    write(OUT / "github-backup-receipt.json", receipt)
    print(json.dumps(receipt), flush=True)


if __name__ == "__main__":
    main()

