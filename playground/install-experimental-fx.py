"""Install original Experimental Features VFX integration. Does not modify engine or production sources."""
from pathlib import Path
import hashlib, json, subprocess, urllib.request, shutil, base64, datetime

root = Path(__file__).resolve().parent.parent
lab = root / 'playground'
payload = lab / 'experimental-fx-update'
dest = lab / 'native-fx' / 'original'
revision = 'b06fb4f9642b3f551b3084c4b4104911b3d67aed'
repo = 'NullableNinja/dojo-deckbuilder'
blobs = {
 'app/arena-card-fx.css':'da3f558a355e9f2b92b0b425c460cbe08e264442',
 'app/arena-card-fx.tsx':'1e37049c752015ab5b5104dca817375e60e2590e',
 'app/foley-cues.ts':'42a42cd38a5065c41fd5a869f84ba393bc8426fe',
 'app/hit-feedback.css':'aa5dfcd80322be8e241a8b791484e8fb3dc1d361',
 'app/hit-feedback.tsx':'7ffa9e9cf46697dd147be524f37c35839b202ee9',
 'app/paper-foley.ts':'80b652592c4e9b77a75c46cba6f4f83a4319f5d1',
 'content/experimental/status-effects.json':'18f3d5cad20a8b62bb1820a3d555a45c55a1b737',
}
def digest(b): return hashlib.sha256(b.replace(b'\r\n', b'\n')).hexdigest()
def verify_blob(b, sha):
 if hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest() != sha: raise ValueError('Original Git blob integrity check failed')
 return b

def original(rel, sha):
 for candidate in (root.parent/'Dojo Deckbuilder',root):
  if not candidate.exists(): continue
  try:
   p=subprocess.run(['git','-C',str(candidate),'cat-file','blob',sha],capture_output=True,check=True,timeout=20)
   return verify_blob(p.stdout,sha)
  except (OSError,subprocess.SubprocessError,ValueError): pass
 url=f'https://raw.githubusercontent.com/{repo}/{revision}/{rel}'
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Dojo-Training-Mat'}),timeout=35) as response: return verify_blob(response.read(),sha)
 except Exception as first:
  try:
   p=subprocess.run(['gh','api',f'repos/{repo}/git/blobs/{sha}'],capture_output=True,check=True,timeout=35)
   return verify_blob(base64.b64decode(json.loads(p.stdout)['content']),sha)
  except Exception as second: raise RuntimeError(f'Unable to retrieve verified original {rel}: {first}; GitHub CLI fallback: {second}') from second

def adapt_original(rel,b):
 if rel=='app/arena-card-fx.css':
  # Preserve all original props, timings, colors and keyframes. Only the host/placement selectors differ.
  b=b.replace(b'.fighter-panel-art',b'.fighter-cutout').replace(b'.fighter-panel',b'.fighter-visual').replace(b'.fighter-stats',b'.hud-stats')
  b=b.replace(b'.fighter-visual.fx-inked',b'.training-hud.fx-inked')
  # The lab has an explicit Motion switch. Full deliberately enables native playback even if the OS defaults to reduced.
  b=b.replace(b'@media (prefers-reduced-motion: no-preference)',b'@media all')
  b=b.replace(b'.playtest-shell:not(.motion-off):not(.motion-reduced)',b'.training-app[data-fx-mode="full"]')
  b=b.replace(b'@media (prefers-reduced-motion: reduce) { .arena-card-fx *:not(.mom-num), .fighter-visual.has-arena-fx { animation: none !important; } }', b'.training-app:not([data-fx-mode="full"]) .arena-card-fx *:not(.mom-num), .training-app:not([data-fx-mode="full"]) .fighter-visual.has-arena-fx { animation: none !important; }')
  # Verify original native animation declarations survive host mapping.
  for marker in (b'animation: pot-tip 1s steps(8) forwards',b'animation: drop-fly .7s steps(6) forwards',b'animation: ink-splat .45s steps(4) .45s both',b'@keyframes pot-tip',b'@keyframes drop-fly',b'@keyframes fat-drip',b'.training-app[data-fx-mode="full"]'):
   if marker not in b: raise ValueError(f'Original CSS missing expected experimental animation/host marker: {marker!r}')
 if rel=='app/hit-feedback.css': b=b.replace(b'.playtest-shell--live',b'.training-app')
 if rel=='app/paper-foley.ts': b=b.replace(b'paper-fu-sound-v1',b'ddb-v2-training-foley-v1')
 if rel.endswith('status-effects.json'):
  b=b.replace(b'"name": "Dog-Eared"',b'"name": "Crumpled"').replace(b'"name": "Laminated"',b'"name": "Laminate"')
 if rel=='app/arena-card-fx.tsx':
  for marker in (b'function Moment(',b'function Ink(',b'mom-inkpot',b'ink-drop',b'mom-tick-ink',b'fat-drip',b'export function arenaCardDecor('):
   if marker not in b: raise ValueError(f'Original status renderer missing {marker!r}')
 return b

def install():
 if not (root/'engine/core.mjs').is_file() or not (lab/'engine.mjs').is_file() or not (lab/'main.jsx').is_file():
  raise SystemExit('Install the Training Mat Replacement first, then run this from the existing v2 project.')
 prior=json.loads((payload/'prior-hashes.json').read_text())
 baseline={'main.jsx':'795dc8f7c62eb8ac0689d0fdf798118aadf661f9cb1c1372245a97674bf6fe22','training.css':'bead2fb4e8dd391709b6c8ffdead12cbdcda2bca79b527b5e11a889ab7f58a60'}
 changes={}
 # Preflight: protect any edits made since the last distributed package.
 for file in payload.rglob('*'):
  if not file.is_file() or file.name=='prior-hashes.json': continue
  rel=file.relative_to(payload).as_posix();
  if not rel.endswith('.txt'): raise SystemExit(f'Unexpected payload file: {rel}')
  rel=rel[:-4]; p=lab/rel; new=file.read_bytes()
  if p.exists():
   allowed={digest(new),prior.get(rel),baseline.get(rel)}
   if digest(p.read_bytes()) not in allowed: raise SystemExit(f'{rel} has local edits. No files changed. Back it up and merge the update manually from {file}.')
  changes[p]=new
 old_manifest={}
 if (dest/'SOURCE.json').exists(): old_manifest=json.loads((dest/'SOURCE.json').read_text())
 if old_manifest and (old_manifest.get('revision')!=revision or old_manifest.get('originalBlobs')!=blobs):
  raise SystemExit('The existing native-FX provenance differs from this release. No files changed.')
 for rel,sha in blobs.items():
  p=dest/rel
  if p.exists() and old_manifest:
   # Preserve the user's copied visual source if they already began tuning it.
   b=p.read_bytes()
   if rel=='app/arena-card-fx.css': b=adapt_original(rel,b)
   elif rel=='app/arena-card-fx.tsx': b=adapt_original(rel,b)
   print('Reusing existing original component:',rel,flush=True)
  else:
   print('Verifying original Git blob:',rel,flush=True)
   raw=original(rel,sha); b=adapt_original(rel,raw)
   if p.exists() and digest(p.read_bytes())!=digest(b):
    raise SystemExit(f'{p} exists without verified provenance. No files changed.')
  changes[p]=b
 manifest={'repository':repo,'revision':revision,'originalBlobs':blobs,'cueSource':'app/quick-duel-table.tsx:566-596 (original event words/ranking; type annotations removed)','adaptations':['arena-card-fx.css: host, motion selector and HUD target only; original keyframes unchanged','hit-feedback.css: lab host selector','paper-foley.ts: isolated preferences','status-effects.json: display names only','experimental cues: original words and priority, adapted placement in lab'],'build':'experimental-fx-original-v1.7'}
 changes[dest/'SOURCE.json']=(json.dumps(manifest,indent=2)+'\n').encode()
 backup=lab/'.install-backup'/'experimental-fx'/datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
 for p,b in changes.items():
  if p.exists() and digest(p.read_bytes())==digest(b): continue
  if p.exists():
   saved=backup/p.relative_to(lab);saved.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,saved)
  p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
  print('Installed',p.relative_to(root))
 print('Original experimental animations installed. Engine, game data, production files and Git remotes unchanged.')
 print('In the lab: Effects > Ink Blot > Application / landing > Play original animation. Motion: Full.')

if __name__=='__main__': install()
