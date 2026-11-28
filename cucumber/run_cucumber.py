"""
Run the trained cucumber nutrient-deficiency models on new leaf photos.

Uses the 5 ConvNeXt-Tiny models from cv_train.py by default (they scored best:
71.8% out-of-fold vs 69.0% for the full ensemble). Add --all to use all 10 models.

Usage:
    python predict.py "C:\\path\\to\\leaf.jpg"          # one image
    python predict.py "C:\\path\\to\\folder_of_leaves"   # every image in a folder -> predictions.csv
    python predict.py "C:\\path\\to\\leaf.jpg" --all    # use all 10 models

Install:  pip install torch torchvision timm pillow
"""
import argparse
import csv
from pathlib import Path

import torch
import timm
from PIL import Image, ImageOps
from torchvision import transforms as T

# ---------------- settings ----------------
MODEL_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\cucumber\models")
DEFAULT_PATTERN = "convnext_tiny_fold*.pth"
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
# ------------------------------------------


def load_square(path, size=512):
    """Same preprocessing as training: fix rotation, pad to square, resize."""
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    w, h = img.size
    if w != h:
        side = max(w, h)
        canvas = Image.new("RGB", (side, side), (0, 0, 0))
        canvas.paste(img, ((side - w) // 2, (side - h) // 2))
        img = canvas
    return img.resize((size, size), Image.LANCZOS)


def load_models(pattern, device):
    ckpt_paths = sorted(MODEL_DIR.glob(pattern))
    if not ckpt_paths:
        raise SystemExit(f"No models matching '{pattern}' in {MODEL_DIR}. Run cv_train.py first.")
    models = []
    for cp in ckpt_paths:
        ck = torch.load(cp, map_location=device, weights_only=True)
        model = timm.create_model(ck["model"], pretrained=False, num_classes=len(ck["classes"]))
        model.load_state_dict(ck["state_dict"])
        model.to(device).eval()
        tf = T.Compose([T.Resize((ck["img_size"], ck["img_size"])), T.ToTensor(),
                        T.Normalize(ck["mean"], ck["std"])])
        models.append((model, tf, ck["classes"]))
    print(f"Loaded {len(models)} models")
    return models


@torch.no_grad()
def predict(models, image_path, device):
    img = load_square(image_path)
    total = None
    for model, tf, _ in models:
        x = tf(img).unsqueeze(0).to(device)
        p = model(x).softmax(1)
        p += model(torch.flip(x, dims=[3])).softmax(1)          # horizontal flip
        p += model(torch.flip(x, dims=[2])).softmax(1)          # vertical flip
        p += model(torch.flip(x, dims=[2, 3])).softmax(1)       # both
        p = (p / 4).cpu()[0]
        total = p if total is None else total + p
    return (total / len(models)).numpy()


def describe(classes, probs):
    order = probs.argsort()[::-1]
    best = classes[order[0]]
    lines = [f"Prediction: {best} ({probs[order[0]] * 100:.1f}%)"]
    lines += [f"  {classes[i]:<8} {probs[i] * 100:5.1f}%" for i in order]
    p = dict(zip(classes, probs))
    # Nitrogen-deficient = N or N_K; potassium-deficient = K or N_K
    if all(c in p for c in ("N", "K", "N_K")):
        lines.append(f"  -> nitrogen deficiency likely: {(p['N'] + p['N_K']) * 100:.0f}%")
        lines.append(f"  -> potassium deficiency likely: {(p['K'] + p['N_K']) * 100:.0f}%")
    return "\n".join(lines), best, probs[order[0]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path", help="a leaf image, or a folder of leaf images")
    ap.add_argument("--all", action="store_true", help="use all saved models (ConvNeXt + EfficientNet)")
    args = ap.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    models = load_models("*.pth" if args.all else DEFAULT_PATTERN, device)
    classes = models[0][2]

    target = Path(args.path)
    if target.is_dir():
        files = sorted(p for p in target.iterdir() if p.suffix.lower() in IMG_EXT)
        if not files:
            raise SystemExit(f"No images found in {target}")
        rows = []
        for f in files:
            probs = predict(models, f, device)
            text, best, conf = describe(classes, probs)
            print(f"{f.name}: {best} ({conf * 100:.1f}%)")
            rows.append([f.name, best, f"{conf * 100:.1f}"] + [f"{p * 100:.1f}" for p in probs])
        with open("predictions.csv", "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(["image", "prediction", "confidence_%"] + [f"P({c})_%" for c in classes])
            w.writerows(rows)
        print(f"\nSaved predictions.csv ({len(rows)} images)")
    else:
        probs = predict(models, target, device)
        print()
        print(describe(classes, probs)[0])


if __name__ == "__main__":
    main()