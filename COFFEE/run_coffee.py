"""
Run the trained coffee nutrient-deficiency models on new leaf photos.

Usage:
    python coffee_predict.py "C:\\path\\to\\leaf.jpg"                       # ConvNeXt-Small models (best in training)
    python coffee_predict.py "C:\\path\\to\\folder_of_leaves"                # whole folder -> predictions.csv
    python coffee_predict.py "C:\\path\\to\\leaf.jpg" --all                 # all 10 models (slower, best top-2)
    python coffee_predict.py "C:\\path\\to\\leaf.jpg" --model convnext_tiny  # the other backbone only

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
MODEL_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\COFFEE\models")
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
# ------------------------------------------


def load_landscape(path, w, h):
    """Same preprocessing as training: fix rotation, portrait -> landscape, resize to 4:3."""
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if img.height > img.width:
        img = img.rotate(90, expand=True)
    return img.resize((w, h), Image.LANCZOS)


def load_models(name_filter, device):
    pattern = f"{name_filter}_fold*.pth" if name_filter else "*.pth"
    ckpt_paths = sorted(MODEL_DIR.glob(pattern))
    if not ckpt_paths:
        raise SystemExit(f"No models matching '{pattern}' in {MODEL_DIR}. Run coffee_cv_train.py first.")
    models = []
    for cp in ckpt_paths:
        ck = torch.load(cp, map_location=device, weights_only=True)
        model = timm.create_model(ck["model"], pretrained=False, num_classes=len(ck["classes"]))
        model.load_state_dict(ck["state_dict"])
        model.to(device).eval()
        h, w = ck["img_hw"]
        tf = T.Compose([T.Resize((h, w)), T.ToTensor(), T.Normalize(ck["mean"], ck["std"])])
        models.append((model, tf, ck["classes"], tuple(ck["cache_wh"])))
    print(f"Loaded {len(models)} models")
    return models


@torch.no_grad()
def predict(models, image_path, device):
    cache_wh = models[0][3]
    img = load_landscape(image_path, *cache_wh)
    total = None
    for model, tf, _, _ in models:
        x = tf(img).unsqueeze(0).to(device)
        p = model(x).softmax(1)
        p += model(torch.flip(x, dims=[3])).softmax(1)
        p += model(torch.flip(x, dims=[2])).softmax(1)
        p += model(torch.flip(x, dims=[2, 3])).softmax(1)
        p = (p / 4).cpu()[0]
        total = p if total is None else total + p
    return (total / len(models)).numpy()


def describe(classes, probs, top=3):
    order = probs.argsort()[::-1]
    lines = [f"Prediction: {classes[order[0]]} ({probs[order[0]] * 100:.1f}%)"]
    lines += [f"  {classes[i]:<18} {probs[i] * 100:5.1f}%" for i in order[:top]]
    if probs[order[0]] < 0.5:  # top-2 accuracy in training was ~87%, so the 2nd guess matters
        lines.append(f"  Low confidence: it could also be {classes[order[1]]} - check both.")
    return "\n".join(lines), classes[order[0]], probs[order[0]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path", help="a leaf image, or a folder of leaf images")
    ap.add_argument("--model", default="convnext_small",
                    help="convnext_small (default) or convnext_tiny")
    ap.add_argument("--all", action="store_true", help="use all saved models (10)")
    args = ap.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    models = load_models("" if args.all else args.model, device)
    classes = models[0][2]

    target = Path(args.path)
    if target.is_dir():
        files = sorted(p for p in target.iterdir() if p.suffix.lower() in IMG_EXT)
        if not files:
            raise SystemExit(f"No images found in {target}")
        rows = []
        for f in files:
            probs = predict(models, f, device)
            _, best, conf = describe(classes, probs)
            print(f"{f.name}: {best} ({conf * 100:.1f}%)")
            rows.append([f.name, best, f"{conf * 100:.1f}"] + [f"{p * 100:.1f}" for p in probs])
        with open("predictions.csv", "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(["image", "prediction", "confidence_%"] + [f"P({c})_%" for c in classes])
            w.writerows(rows)
        print(f"\nSaved predictions.csv ({len(rows)} images)")
    else:
        print()
        print(describe(classes, predict(models, target, device))[0])


if __name__ == "__main__":
    main()