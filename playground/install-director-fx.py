"""Install Director's Cut presentation only, preserving native animation baseline."""
from pathlib import Path
from datetime import datetime
import hashlib, json, shutil
lab=Path(__file__).resolve().parent
source=lab/'director-fx'
main=lab/'main.jsx'
manifest=json.loads((source/'patch.json').read_text(encoding='utf-8'))
def digest(b):return hashlib.sha256(b.replace(b'\r\n',b'\n')).hexdigest()
required=['native-fx/original/app/arena-card-fx.tsx','native-fx/original/app/arena-card-fx.css','native-fx/experimental-cues.mjs','native-fx/bridge.mjs','engine.mjs']
missing=[p for p in required if not (lab/p).is_file()]
if missing:raise SystemExit('Install the Original Experimental FX update first. Missing: '+', '.join(missing))
if not main.is_file():raise SystemExit('Training Mat not found. No changes made.')
current=main.read_bytes(); new=(source/'main.jsx.txt').read_bytes()
if digest(new)!=manifest['after']:raise SystemExit('Director FX payload integrity check failed.')
if digest(current)==manifest['after']:print('Director’s Cut already installed.')
elif digest(current)!=manifest['before']:raise SystemExit('playground/main.jsx differs from the last distributed Experimental FX version. No existing file changed. Merge the changes from playground/director-fx/main.jsx.txt manually.')
else:
 backup=lab/'.install-backup'/'director-fx'/datetime.now().strftime('%Y%m%d-%H%M%S-%f');backup.mkdir(parents=True);shutil.copy2(main,backup/'main.jsx');main.write_bytes(new);print('Installed Director’s Cut. Original renderer, Laminate, audio, game rules, and production source unchanged.')
print('Open Effects > Animation version > Director’s Cut or Original. Same status, stacks and event in both.')
