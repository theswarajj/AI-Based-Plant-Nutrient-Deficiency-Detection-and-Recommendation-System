"""
Preprocess the cucumber nutrient-deficiency dataset.

What it does:
  1. Reads every class folder in DATASET (cucumber__healthy, cucumber__K, cucumber__N, cucumber__N_K)
  2. Skips corrupt images and removes exact duplicate files
  3. Fixes phone-camera rotation (EXIF), pads to square, resizes to IMG_SIZE x IMG_SIZE
  4. Splits each class 70/15/15 into train / val / test (stratified, fixed seed)
  5. Saves the result to PROCESSED/{train,val,test}/<class>/

Do NOT augment here. Augment only the training set while training,
otherwise copies of the same leaf can end up in both train and test.

Install:  pip install pillow scikit-learn
Run:      python preprocess.py
"""
import hashlib
import shutil
from collections import Counter
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError
from sklearn.model_selection import train_test_split

# ---------------- settings ----------------
SRC_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\cucumber\DATASET")
OUT_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\cucumber\PROCESSED")
IMG_SIZE = 384          # use 384 for EfficientNet-B3
TRAIN, VAL = 0.70, 0.15  # test = the remaining 0.15
SEED = 42
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
# ------------------------------------------


def clean_name(folder_name):
    """cucumber__K -> K, cucumber__N_K -> N_K"""
    return folder_name.replace("cucumber__", "").replace("cucumber_", "")


def file_hash(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_square(path, size):
    img = Image.open(path)
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    if w != h:  # pad (do not stretch) so leaf shape is preserved
        side = max(w, h)
        canvas = Image.new("RGB", (side, side), (0, 0, 0))
        canvas.paste(img, ((side - w) // 2, (side - h) // 2))
        img = canvas
    return img.resize((size, size), Image.LANCZOS)


def main():
    class_dirs = sorted(d for d in SRC_DIR.iterdir() if d.is_dir())
    if not class_dirs:
        raise SystemExit(f"No class folders found in {SRC_DIR}")

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)

    seen_hashes = set()
    stats = Counter()
    summary = {}

    for cdir in class_dirs:
        cls = clean_name(cdir.name)
        good = []
        for p in sorted(cdir.rglob("*")):
            if p.suffix.lower() not in IMG_EXT:
                continue
            try:
                with Image.open(p) as im:
                    im.verify()  # detects corrupt files
            except (UnidentifiedImageError, OSError):
                print(f"  [skip corrupt] {p}")
                stats["corrupt"] += 1
                continue
            h = file_hash(p)
            if h in seen_hashes:
                print(f"  [skip duplicate] {p}")
                stats["duplicate"] += 1
                continue
            seen_hashes.add(h)
            good.append(p)

        if len(good) < 3:
            print(f"Class {cls} has only {len(good)} images - skipped")
            continue

        train_f, tmp = train_test_split(good, train_size=TRAIN, random_state=SEED)
        rel_val = VAL / (1 - TRAIN)
        val_f, test_f = train_test_split(tmp, train_size=rel_val, random_state=SEED)

        for split, files in (("train", train_f), ("val", val_f), ("test", test_f)):
            out_cls = OUT_DIR / split / cls
            out_cls.mkdir(parents=True, exist_ok=True)
            for i, p in enumerate(files):
                img = load_square(p, IMG_SIZE)
                img.save(out_cls / f"{cls}_{split}_{i:04d}.jpg", quality=95)
        summary[cls] = (len(train_f), len(val_f), len(test_f))
        print(f"{cls}: train {len(train_f)} | val {len(val_f)} | test {len(test_f)}")

    print("\n=== Summary ===")
    print(f"{'class':<12}{'train':>7}{'val':>7}{'test':>7}")
    for cls, (a, b, c) in summary.items():
        print(f"{cls:<12}{a:>7}{b:>7}{c:>7}")
    print(f"Removed: {stats['corrupt']} corrupt, {stats['duplicate']} duplicates")
    print(f"Saved to: {OUT_DIR}")


if __name__ == "__main__":
    main()