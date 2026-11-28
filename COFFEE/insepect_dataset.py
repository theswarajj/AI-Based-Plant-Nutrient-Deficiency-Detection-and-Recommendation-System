"""
Inspect the coffee (CoLeaf-DB) dataset - works even if class folders are nested.

Every folder that directly contains images is treated as one class, so it copes with
layouts like DATASET/<class>/*.jpg or DATASET/Images/<class>/*.jpg.

Prints: images per class folder, share, image sizes, corrupt files, duplicate images,
and images that appear under two DIFFERENT classes (label conflicts).

Usage:
    python inspect_coffee_dataset.py
    python inspect_coffee_dataset.py "C:\\path\\to\\coffee\\DATASET"

Do not save this file as inspect.py (it would break torch/timm imports).
Install:  pip install pillow
"""
import hashlib
import sys
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image

DATA_DIR = Path(sys.argv[1] if len(sys.argv) > 1
                else r"C:\Users\swrjk\OneDrive\Desktop\jyothika\COFFEE\DATASET")
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}

if not DATA_DIR.exists():
    raise SystemExit(f"Folder not found: {DATA_DIR}")

# group images by the folder that directly contains them
groups = defaultdict(list)
for p in sorted(DATA_DIR.rglob("*")):
    if p.is_file() and p.suffix.lower() in IMG_EXT:
        groups[p.parent.relative_to(DATA_DIR)].append(p)

if not groups:
    raise SystemExit("No images found. Check the path (the folder that holds the class folders).")

seen = {}
conflicts = []
rows = []
for folder in sorted(groups, key=str):
    sizes, corrupt, dups = Counter(), 0, 0
    for p in groups[folder]:
        try:
            with Image.open(p) as im:
                sizes[im.size] += 1
                im.verify()
        except Exception:
            corrupt += 1
            continue
        digest = hashlib.md5(p.read_bytes()).hexdigest()
        if digest in seen:
            first_folder, first_name = seen[digest]
            if first_folder != folder:
                conflicts.append((first_folder, first_name, folder, p.name))
            else:
                dups += 1
        else:
            seen[digest] = (folder, p.name)
    rows.append((str(folder), len(groups[folder]), corrupt, dups, sizes.most_common(2)))

total = sum(r[1] for r in rows)
width = max(len(r[0]) for r in rows) + 2
print(f"\n{'class folder':<{width}}{'images':>8}{'share':>8}{'corrupt':>9}{'dupes':>7}  most common sizes")
for name, n, bad, dup, sz in rows:
    print(f"{name:<{width}}{n:>8}{100 * n / total:>7.1f}%{bad:>9}{dup:>7}  {sz}")
print(f"{'TOTAL':<{width}}{total:>8}   ({len(rows)} class folders)")

counts = [r[1] for r in rows]
print(f"\nLargest / smallest class ratio: {max(counts) / min(counts):.1f}x")
print(f"Classes with fewer than 30 images: {[r[0] for r in rows if r[1] < 30] or 'none'}")

if conflicts:
    print(f"\nWARNING: {len(conflicts)} identical image(s) sit in two different classes (label conflict):")
    for f1, n1, f2, n2 in conflicts:
        print(f"  {f1}/{n1}  ==  {f2}/{n2}")
else:
    print("\nNo images appear under two different classes.")