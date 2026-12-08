
import concurrent.futures
import json
import os
from pathlib import Path
import subprocess
import sys
import time

from prepare_review import OUT, ROOT, relative, read, write

WORK = OUT / "worker-verdicts"
SCHEMA = {
    "type": "object",
    "properties": {"reviews": {"type": "array", "items": {
        "type": "object",
        "properties": {
            "reviewKey": {"type": "string"},
            "result": {"type": "string", "enum": ["pass", "hold", "needs-detail"]},
            "finding": {"type": "string"},
            "repairCheck": {"type": "string"},
            "nativeProofsOpened": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["reviewKey", "result", "finding", "repairCheck", "nativeProofsOpened"],
        "additionalProperties": False,
    }}},
    "required": ["reviews"],
    "additionalProperties": False,
}
RUBRIC = """
You are an independent visual QA reviewer for Paper-Fu card illustration. You did not produce these assets.
Work exclusively from actual attached white/navy composites and open listed native proofs with view_image
whenever small/crossed hands, clipping or faint exterior marks cannot be resolved on the sheets.
All attached sheets contain exact source RGBA composites, reduced only for viewing. Rows carry a unique key.
The last attachment is approved reference art, which is for comparison only and excluded from your results.
Prior hold context targets the old version; judge the new image visually for yourself.

For each row assess silhouette/framing, exterior alpha on both backgrounds, legible construction and brief
fit, and paper/felt style. Require matte folded paper or paper/felt, paper-layer edges and local shadows.
Hold clearly visible outer smoke, checker residue, arbitrary borders, clipped focal objects or cast, anatomically
impossible limbs or grip connectivity, cast drift, or a material missing authored cue. Check for deliberate paper
motion marks, object shadows and correct occlusion. A partly hidden digit is ordinary. A normal series of
after-poses is valid when authored; each visible pose needs coherent limbs. Small crisp motion accents are valid.
Compare Bob directly to old002/old007: swept angular brown paper hair, broad adult proportions and angular
cheek, restrained expression, white/iris eyes, layered folds. Alice has curly dark bun and ivory/teal/rust paper
costume. Dummy is a nonhuman punching target, punched round eyes, red strip mouth, no human limbs.
Formless is anonymous layered paper without realistic face. Bounded intrinsic room floors/walls are valid for
locations, whereas extra display slabs and broad atmospheric backgrounds are holds.
Do not infer a pass from a version number or the existence of a proof. Judge visibly. Use pass/hold only if
defensible from the imagery. For needs-detail, pinpoint the affected area and what remains ambiguous.
Return each reviewKey exactly once and write concrete findings that identify what you saw and where. For a
pass name the subject(s), readable pose/prop construction, and anything meaningful about the exterior or frame.
For a hold include the visibly failing area. For repairCheck say what the exact target does about the earlier
issue, or use an empty string if no relevant prior issue. List proof paths actually opened at native size or
an empty array if the attached sheets sufficed. Do not edit any files or generate any art.
""".strip()


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def prompt_for(rows):
    context = []
    for r in rows:
        holds = [
            {"version": h["file"], "finding": compact(h["finding"])[:950]}
            for h in r["priorHolds"][:2]
        ]
        context.append({
            "reviewKey": r["reviewKey"], "card": r["name"], "artBrief": r["artBrief"],
            "cast": r["artCastIds"], "source": r["file"], "priorHolds": holds,
            "native": {theme: str(ROOT / p["file"]) for theme, p in r["proofs"].items()},
        })
    return RUBRIC + "\n\n" + json.dumps(context, ensure_ascii=False, indent=2)


def cli_batch(batch, rows, executable, schema):
    name = batch["batch"]
    answer = WORK / f"{name}.json"
    log = WORK / f"{name}.log"
    expected = set(batch["reviewKeys"])

    def valid():
        try:
            result = read(answer)["reviews"]
            return len(result) == len(expected) and {r["reviewKey"] for r in result} == expected and all(
                r["result"] in ("pass", "hold", "needs-detail") and len(r["finding"].strip()) >= 20 for r in result
            )
        except (OSError, ValueError, KeyError, TypeError):
            return False

    if valid():
        return name, "complete (existing)"
    arguments = [
        executable, "exec", "--ephemeral", "--sandbox", "read-only", "-c", 'approval_policy="never"',
        "-c", 'model_reasoning_effort="medium"', "--output-schema", str(schema), "--output-last-message",
        str(answer), "--color", "never",
    ]
    for path in [*batch["sheets"], relative(OUT / "reference-scenes.png")]:
        arguments.extend(["-i", str(ROOT / path)])
    arguments.extend(["--", "-"])
    for attempt in range(2):
        try:
            with log.open("ab") as stream:
                stream.write(f"\nAttempt {attempt + 1}\n".encode())
                stream.flush()
                process = subprocess.run(
                    arguments, input=prompt_for(rows).encode("utf-8"), cwd=ROOT,
                    stdout=stream, stderr=subprocess.STDOUT, timeout=480, check=False,
                )
            if valid():
                return name, "complete"
            print(f"{name} attempt {attempt + 1}: exit {process.returncode}, invalid or missing verdicts", flush=True)
        except subprocess.TimeoutExpired:
            print(f"{name} attempt {attempt + 1}: timed out", flush=True)
    return name, "failed"


def main():
    executable = sys.argv[1]
    for _ in range(120):
        try:
            manifest = read(OUT / "proof-manifest.json")
            break
        except (FileNotFoundError, ValueError):
            time.sleep(2)
    else:
        raise RuntimeError("Proof manifest did not become available")
    schema = WORK / "output-schema.json"
    write(schema, SCHEMA)
    batches = manifest["batches"]
    if len(sys.argv) > 2:
        batches = [batch for batch in batches if any(batch["batch"].startswith(p) for p in sys.argv[2:])]
    index = {r["reviewKey"]: r for r in manifest["records"]}
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        futures = {
            pool.submit(cli_batch, batch, [index[k] for k in batch["reviewKeys"]], executable, schema): batch["batch"]
            for batch in batches
        }
        for future in concurrent.futures.as_completed(futures):
            name, result = future.result()
            print(f"{name}: {result}", flush=True)


if __name__ == "__main__":
    main()

