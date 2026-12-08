
import collections
import concurrent.futures
import sys
import time

from PIL import Image

from prepare_review import BACKGROUNDS, OUT, ROOT, proof_name, read, relative, sheet, write
from run_reviewers import SCHEMA, WORK, cli_batch


def batches():
    q = read(OUT / "queue.json")
    supplemental = read(OUT / "supplemental-proof-manifest.json")
    pending = [r for r in q["rows"] if not r["priorDisposition"]]
    grouped = collections.defaultdict(list)
    for row in [*supplemental["records"][:1], *pending]:
        phase = "priority" if row["queue"] != "pending-existing" else "existing-" + row["catalogId"].split("-")[1].lower()
        key = proof_name(row)
        grouped[phase].append({
            **row, "reviewKey": key,
            "proofs": {theme: {"file": relative(OUT / "proofs" / f"{key}-{theme}.png")} for theme in BACKGROUNDS},
        })
    for phase, rows in grouped.items():
        for start in range(0, len(rows), 6):
            yield f"{phase}-{start//6+1:02}", rows[start:start+6]


def run(name, rows, executable, schema):
    worker_inputs = OUT / "worker-inputs"
    entries = []
    deadline = time.monotonic() + 600
    for row in rows:
        images = {}
        for theme, proof in row["proofs"].items():
            while True:
                try:
                    with Image.open(ROOT / proof["file"]) as image:
                        images[theme] = image.copy()
                    break
                except (FileNotFoundError, OSError):
                    if time.monotonic() > deadline:
                        return name, f"proof unavailable: {proof['file']}"
                    time.sleep(2)
        entries.append((row["reviewKey"], images))
    sheets = []
    for i in range(0, len(rows), 2):
        path = worker_inputs / f"{name}-{i//2+1}.png"
        sheet(entries[i:i+2], path)
        sheets.append(relative(path))
    for _, images in entries:
        for image in images.values():
            image.close()
    print(f"{name}: attached {len(rows)} exact light/dark pairs", flush=True)
    return cli_batch({"batch": name, "sheets": sheets, "reviewKeys": [r["reviewKey"] for r in rows]}, rows, executable, schema)


def main():
    (OUT / "worker-inputs").mkdir(exist_ok=True)
    schema = WORK / "output-schema.json"
    write(schema, SCHEMA)
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        futures = [pool.submit(run, name, rows, sys.argv[1], schema) for name, rows in batches()]
        for future in concurrent.futures.as_completed(futures):
            name, result = future.result()
            print(f"{name}: {result}", flush=True)


if __name__ == "__main__":
    main()

