"""
Inspect an image dataset: images per class, image sizes, corrupt files, duplicates.

Usage:
    python inspect_dataset.py
    python inspect_dataset.py "C:\\path\\to\\other\\DATASET"

Install:  pip install pillow
"""
import hashlib
import sys
from collections import Counter
from pathlib import Path

from PIL import Image

DATA_DIR = Path(sys.argv[1] if len(sys.argv) > 1
                else r"C:\Users\swrjk\OneDrive\Desktop\jyothika\tomato\DATASET")
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}

seen = {}
rows = []
for cdir in sorted(d for d in DATA_DIR.iterdir() if d.is_dir()):
    files = [p for p in sorted(cdir.rglob("*")) if p.suffix.lower() in IMG_EXT]
    sizes, corrupt, dups = Counter(), 0, 0
    for p in files:
        try:
            with Image.open(p) as im:
                sizes[im.size] += 1
                im.verify()
        except Exception:
            corrupt += 1
            continue
        digest = hashlib.md5(p.read_bytes()).hexdigest()
        if digest in seen:
            dups += 1
            print(f"  duplicate: {p.name}  (same as {seen[digest]})")
        else:
            seen[digest] = f"{cdir.name}/{p.name}"
    rows.append((cdir.name, len(files), corrupt, dups, sizes.most_common(2)))

total = sum(r[1] for r in rows)
print(f"\n{'class':<20}{'images':>8}{'share':>8}{'corrupt':>9}{'dupes':>7}  most common sizes")
for name, n, bad, dup, sz in rows:
    share = f"{100 * n / total:.1f}%" if total else "-"
    print(f"{name:<20}{n:>8}{share:>8}{bad:>9}{dup:>7}  {sz}")
print(f"{'TOTAL':<20}{total:>8}")

if rows:
    counts = [r[1] for r in rows if r[1]]
    print(f"\nLargest / smallest class ratio: {max(counts) / min(counts):.1f}x")