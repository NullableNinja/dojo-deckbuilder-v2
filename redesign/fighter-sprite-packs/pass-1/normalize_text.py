"""Keep owned source/provenance text byte-stable across Windows and Git exports."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
paths=[p for p in HERE.rglob('*') if p.is_file() and p.suffix in {'.json','.md','.py','.mjs','.html'} and 'review-raw' not in p.parts]
paths += [ROOT/'redesign/combat-v3/latest-priority.json',ROOT/'redesign/handoff/PUBLISHED-FOR-CODEX.md',ROOT/'redesign/handoff/FIGHTER-SPRITE-PASS-1-2026-12-04.md']
changed=0
for p in paths:
 old=p.read_bytes();new=old.replace(b'\r\n',b'\n')
 if new!=old:p.write_bytes(new);changed+=1
print({'normalized':changed})
