"""Install a presentation-only update to Training Mat. No push or engine edits."""
from pathlib import Path
import hashlib, json, subprocess, urllib.request, shutil, base64

root=Path(__file__).resolve().parent.parent
lab=root/'playground'; fx=lab/'native-fx'; payload=fx/'update'; dest=fx/'original'
revision='b06fb4f9642b3f551b3084c4b4104911b3d67aed'
repo='NullableNinja/dojo-deckbuilder'
blobs={
 'app/arena-card-fx.css':'da3f558a355e9f2b92b0b425c460cbe08e264442',
 'app/arena-card-fx.tsx':'1e37049c752015ab5b5104dca817375e60e2590e',
 'app/foley-cues.ts':'42a42cd38a5065c41fd5a869f84ba393bc8426fe',
 'app/hit-feedback.css':'aa5dfcd80322be8e241a8b791484e8fb3dc1d361',
 'app/hit-feedback.tsx':'7ffa9e9cf46697dd147be524f37c35839b202ee9',
 'app/paper-foley.ts':'80b652592c4e9b77a75c46cba6f4f83a4319f5d1',
 'content/experimental/status-effects.json':'18f3d5cad20a8b62bb1820a3d555a45c55a1b737',
}
expected={'main.jsx':'795dc8f7c62eb8ac0689d0fdf798118aadf661f9cb1c1372245a97674bf6fe22','training.css':'bead2fb4e8dd391709b6c8ffdead12cbdcda2bca79b527b5e11a889ab7f58a60'}
def digest(b):return hashlib.sha256(b.replace(b'\r\n',b'\n')).hexdigest()
def git_digest(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def check(b,sha):
 if git_digest(b)!=sha:raise ValueError('Original Git blob integrity check failed')
 return b

def original(rel,sha):
 for candidate in (root.parent/'Dojo Deckbuilder',root):
  if not candidate.exists():continue
  try:
   p=subprocess.run(['git','-C',str(candidate),'cat-file','blob',sha],capture_output=True,check=True,timeout=20)
   return check(p.stdout,sha)
  except (OSError,subprocess.SubprocessError,ValueError):pass
 url=f'https://raw.githubusercontent.com/{repo}/{revision}/{rel}'
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Dojo-Training-Mat'}),timeout=35) as response: return check(response.read(),sha)
 except Exception as first:
  try:
   p=subprocess.run(['gh','api',f'repos/{repo}/git/blobs/{sha}'],capture_output=True,check=True,timeout=35)
   return check(base64.b64decode(json.loads(p.stdout)['content']),sha)
  except Exception as second:raise RuntimeError(f'Unable to retrieve verified original {rel}: {first}; GitHub CLI fallback: {second}') from second

if not (root/'engine/core.mjs').is_file() or not (lab/'engine.mjs').is_file():raise SystemExit('Run this inside the installed Training Mat project.')
changes={}
for name,sha in expected.items():
 p=lab/name; new=(payload/(name+".txt")).read_bytes()
 if not p.is_file() or digest(p.read_bytes()) not in {sha,digest(new)}:
  raise SystemExit(f'{p.name} differs from the distributed Training Mat. No files overwritten; preserve your edits and merge manually.')
 changes[p]=new
# Read and validate every upstream file before touching the working implementation.
manifest={'repository':repo,'revision':revision,'originalBlobs':blobs,'adaptations':['arena-card-fx.css: fighter selectors mapped to the Training Mat visual wrapper','hit-feedback.css: mat selector mapped to the Training Mat','paper-foley.ts: isolated settings storage key','status-effects.json: approved display names only; no rules loaded from this copy']}
for rel,sha in blobs.items():
 print('Verifying original',rel,flush=True)
 b=original(rel,sha)
 if rel=='app/arena-card-fx.css':b=b.replace(b'.fighter-panel-art',b'.fighter-cutout').replace(b'.fighter-panel',b'.fighter-visual').replace(b'.fighter-stats',b'.hud-stats')
 if rel=='app/hit-feedback.css':b=b.replace(b'.playtest-shell--live',b'.training-app')
 if rel=='app/paper-foley.ts':b=b.replace(b'paper-fu-sound-v1',b'ddb-v2-training-foley-v1')
 if rel.endswith('status-effects.json'):
  b=b.replace(b'"name": "Dog-Eared"',b'"name": "Crumpled"').replace(b'"name": "Laminated"',b'"name": "Laminate"')
 p=dest/rel
 if p.exists() and digest(p.read_bytes())!=digest(b):raise SystemExit(f'Your edited native effect {rel} already exists. No files overwritten.')
 changes[p]=b
changes[dest/'SOURCE.json']=(json.dumps(manifest,indent=2)+'\n').encode()
backup=lab/'.install-backup'/'native-fx';backup.mkdir(parents=True,exist_ok=True)
for p,b in changes.items():
 if p.exists() and digest(p.read_bytes())==digest(b):continue
 if p.exists():
  saved=backup/p.relative_to(lab);saved.parent.mkdir(parents=True,exist_ok=True)
  if not saved.exists():shutil.copy2(p,saved)
 p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
 print('Installed',p.relative_to(root))
print('Native effects installed. No engine, canonical data, production code or Git remote changed.')
