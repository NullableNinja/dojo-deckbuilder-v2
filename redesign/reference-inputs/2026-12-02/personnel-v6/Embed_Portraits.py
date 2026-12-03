"""Create the fully offline archive from the original repository WebP images.
Usage: python Embed_Portraits.py --repo-root C:\\path\\to\\dojo-deckbuilder
Or:    python Embed_Portraits.py --art-folder C:\\path\\to\\fighters
Or:    python Embed_Portraits.py (download from pinned GitHub revision)
No dependencies beyond Python 3.9+. Files are validated before embedding.
"""
import argparse, base64, hashlib, json, pathlib, re, urllib.request
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--repo-root',type=pathlib.Path);p.add_argument('--art-folder',type=pathlib.Path);p.add_argument('--output',type=pathlib.Path);args=p.parse_args();here=pathlib.Path(__file__).resolve().parent
manifest=json.loads((here/'portrait-manifest.json').read_text(encoding='utf-8')); html=(here/'index.html').read_text(encoding='utf-8'); images={};errors=[]
for a in manifest:
 try:
  if args.art_folder: raw=(args.art_folder/a['filename']).read_bytes()
  elif args.repo_root: raw=(args.repo_root/a['repositoryPath']).read_bytes()
  else:
   with urllib.request.urlopen(a['url'],timeout=15) as response:raw=response.read()
  sha=hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()
  if raw[:4]!=b'RIFF' or raw[8:12]!=b'WEBP' or len(raw)!=a['byteLength'] or sha!=a['gitBlobSha']:raise ValueError('File differs from the pinned original')
  images[a['fighterId']]='data:image/webp;base64,'+base64.b64encode(raw).decode('ascii');print(f"OK {a['filename']}")
 except Exception as ex:errors.append(f"{a['filename']}: {ex}")
if errors:raise SystemExit('Could not embed all originals:\n'+'\n'.join(errors))
assert len(images)==41
html,n=re.subn(r'(<script id="portrait-data" type="application/json">).*?(</script>)',lambda m:m[1]+json.dumps(images,separators=(',',':'))+m[2],html,count=1,flags=re.S);assert n==1
out=args.output or here/'Dojo_Personnel_Archive_v5_OFFLINE.html';out.write_text(html,encoding='utf-8');print(f'Created {out} with 41 verified original portraits.')
