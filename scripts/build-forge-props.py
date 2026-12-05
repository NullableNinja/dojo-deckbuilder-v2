"""Card Forge props for the web: 768 x 576 lossy WebP copies of the delivered props (app/assets/forge/props/*.png,
1536 x 1152 transparent canvases), written to app/assets/forge/props-runtime/. The originals stay untouched; the
Forge composes these copies with the cast. Run after props are added or changed: python3 scripts/build-forge-props.py
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
source = root / "app/assets/forge/props"
target = root / "app/assets/forge/props-runtime"
target.mkdir(parents=True, exist_ok=True)
for png in sorted(source.glob("*.png")):
    image = Image.open(png).convert("RGBA")
    image.thumbnail((768, 576), Image.LANCZOS)
    out = target / f"{png.stem}.webp"
    image.save(out, "WEBP", quality=82, method=6)
    print(f"{out.relative_to(root)}  {out.stat().st_size // 1024} KB")
