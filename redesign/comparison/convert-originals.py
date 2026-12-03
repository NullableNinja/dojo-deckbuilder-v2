from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[2]
manifest=json.loads((root/'redesign/comparison/current-main/manifest.json').read_text(encoding='utf-8'))
for job in manifest['conversionJobs']:
    source=root/job['source']; target=root/job['output'];target.parent.mkdir(parents=True,exist_ok=True)
    with Image.open(source) as original:
        image=original.convert('RGBA');image.save(target,format='PNG')
        with Image.open(target) as saved:
            assert saved.size==image.size and saved.convert('RGBA').tobytes()==image.tobytes(),job['catalogId']
print(json.dumps({'pass':True,'converted':len(manifest['conversionJobs']),'sourceCount':manifest['count']}))
