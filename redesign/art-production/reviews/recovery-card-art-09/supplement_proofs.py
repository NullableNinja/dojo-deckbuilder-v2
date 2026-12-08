
import sys
from pathlib import Path

from prepare_review import OUT, ROOT, BACKGROUNDS, composites, proof_name, read, relative, sha, sheet, write

QUEUE = read(OUT / "queue.json")
KATA = "DDB-KAT-CORE-013"
SOURCE = "redesign/full-library/art/ddb-kat-core-013__art-v2.png"
index = read(ROOT / "redesign/art-production/independent-review-current.json")
base = next(r for r in index["cards"] if r["catalogId"] == KATA)
model = next(r for r in read(ROOT / "redesign/combat-v3/published-models.json")["models"] if r["sourceCatalogId"] == KATA)
selected = {**base, "artBrief": model.get("artBrief"), "artCastIds": model.get("artCastIds", []),
    "jobSource": base["file"], "indexedFile": base["file"], "indexedSha256": base["rawSha256"],
    "latestCandidate": SOURCE, "priorHolds": [], "priorExactVerdicts": []}
payload = (ROOT / SOURCE).read_bytes()
row = {
    **selected, "file": SOURCE, "rawSha256": sha(payload), "version": 2, "queue": "latest-repair",
    "priorExactVerdicts": [], "priorDisposition": None, "priorHolds": [], "draft": None,
    "supplementReason": "Unselected background-extraction alternative. Sidecar says its v1 remained selected after browser alpha review. A sidecar is producer context, so v2 receives its own visual verdict.",
}
comparison = {
    **selected, "supplementReason": "Comparison of current selected v1 and alternate v2. The v1 disposition follows the main queue result."
}
held = [r for r in QUEUE["rows"] if r["queue"] == "missing-candidate" and r["priorDisposition"] == "hold"]
records = []
for entry in [row, comparison, *held]:
    key = proof_name(entry)
    images = composites(entry)
    proof = {}
    for theme, image in images.items():
        path = OUT / "proofs" / f"{key}-{theme}.png"
        if not path.exists():
            image.save(path, compress_level=4)
        proof[theme] = {"file": relative(path), "sha256": sha(path.read_bytes()), "size": list(image.size)}
    pair = OUT / "review-sheets" / f"{key}-supplement.png"
    sheet([(key, images)], pair, 720, 540)
    records.append({**entry, "reviewKey": key, "proofs": proof, "pair": relative(pair)})
write(OUT / "supplemental-proof-manifest.json", {
    "backgrounds": BACKGROUNDS,
    "records": records,
})
print([{"reviewKey": r["reviewKey"], "pair": r["pair"], "brief": r["artBrief"]} for r in records], flush=True)

