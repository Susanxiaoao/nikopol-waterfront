"""Generate small inspection previews; full-resolution historical originals stay untouched.
Run: .venv310/bin/python scripts/generate-photo-thumbnails.py
"""
import json
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
for photo in json.loads((root / 'src/data/photos.json').read_text()):
    source = root / 'public' / photo['image'].lstrip('/')
    target = source.parent / 'thumbnails' / source.name
    target.parent.mkdir(exist_ok=True)
    with Image.open(source) as image:
        preview = ImageOps.exif_transpose(image).convert('RGB')
        preview.thumbnail((240, 160), Image.Resampling.LANCZOS)
        preview.save(target, quality=78, optimize=True)
    print(f'{target.name}: {target.stat().st_size} bytes')
