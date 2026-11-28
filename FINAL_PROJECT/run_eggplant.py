"""
Eggplant nutrient prediction with the 5-model cross-validation ensemble.

Uses the five fold models in trained_model_cv_lr5e-05_eggplant/ by default
(oof accuracy 68.4%, test accuracy 66.1%; pass --lr 1e-05 to use
trained_model_cv_lr1e-05_eggplant/).

Folder layout expected:

    PROJECT_50%/
      trained_model_cv_lr5e-05_eggplant/fold1.pt ... fold5.pt
      trained_model_cv_lr5e-05_eggplant/labels.json
      INPUT/eggplant/          <- place input images here
      OUTPUT/eggplant/         <- results, heatmaps, dashboards saved here
      run_eggplant.py          <- this file

Usage:
    python run_eggplant.py                  # interactive selection from INPUT/eggplant
    python run_eggplant.py --all            # process all images in INPUT/eggplant
    python run_eggplant.py path/to/leaf.jpg # process specific image(s)
    python run_eggplant.py --check [folder] # evaluate warnings on <folder>/<ClassName>/*.jpg
"""

import argparse
import glob
import json
import os
import numpy as np
import torch
import torch.nn as nn
import timm
from PIL import Image, ImageOps
from torchvision import transforms

from utils.pipeline import (
    resolve_input_images,
    run_ensemble_pipeline,
)
from utils.selection import IMAGE_EXTENSIONS

# ------------------------------ config ---------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR_DEFAULT = os.path.join(BASE, "trained_model_cv_lr5e-05_eggplant")
MODEL_DIR_ALT = os.path.join(BASE, "trained_model_cv_lr1e-05_eggplant")
INPUT_DIR = os.path.join(BASE, "INPUT", "eggplant")
OUTPUT_DIR = os.path.join(BASE, "OUTPUT", "eggplant")
DEFAULT_CHECK_FOLDER = os.path.join(BASE, "processed", "test")

ENABLE_ATTRIBUTIONS = True
CROP_KEY = "eggplant"
CROP_DISPLAY = "Eggplant"

IMG_SIZE = 384
TTA = True

# Cross-validation confusion matrix (5e-5 run, rows = true, cols = predicted):
#   ['Healthy', 'Nitrogen', 'Nitrogen_Potassium', 'Potassium']
#   [[57 11  2  7]
#    [ 5 46  6  0]
#    [10 12 42 26]
#    [ 5  1 14 69]]
CONFUSABLE_PAIRS = [
    ("Nitrogen_Potassium", "Potassium"),
    ("Nitrogen_Potassium", "Nitrogen"),
    ("Healthy", "Nitrogen"),
]
CONFUSION_MARGIN = 0.20
LOW_CONFIDENCE_THRESHOLD = 0.45

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
use_amp = device.type == "cuda"


# ------------------------------ model ------------------------------------
class NutrientModel(nn.Module):
    def __init__(self, backbone, n_classes, feat_dim):
        super().__init__()
        self.backbone = backbone
        self.dropout = nn.Dropout(0.3)
        self.head = nn.Linear(feat_dim, n_classes)

    def forward(self, x):
        return self.head(self.dropout(self.backbone(x)))


def load_eggplant_models(model_dir):
    """Load the 5 fold models and class names from *model_dir*."""
    labels_path = os.path.join(model_dir, "labels.json")
    paths = sorted(glob.glob(os.path.join(model_dir, "fold*.pt")))
    if not paths:
        raise SystemExit(f"No fold*.pt files found in {model_dir}")
    if not os.path.exists(labels_path):
        raise SystemExit(f"labels.json not found in {model_dir}")

    with open(labels_path, encoding="utf-8") as f:
        names = json.load(f)

    models = []
    for p in paths:
        backbone = timm.create_model(
            "tf_efficientnetv2_s.in21k_ft_in1k", pretrained=False, num_classes=0
        )
        m = NutrientModel(backbone, len(names), backbone.num_features).to(device)
        m.load_state_dict(torch.load(p, map_location=device, weights_only=True))
        m.eval()
        models.append(m)

    print(f"Loaded {len(models)} model(s) from {model_dir}")
    return models, names


# --------------------------- image preparation -----------------------------
to_tensor = transforms.Compose([
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])


def load_leaf(path):
    """EXIF fix, RGB, fit inside 384x384 keeping aspect ratio, centered on black square canvas."""
    img = Image.open(path)
    img = ImageOps.exif_transpose(img).convert("RGB")
    img = ImageOps.contain(img, (IMG_SIZE, IMG_SIZE), Image.LANCZOS)
    canvas = Image.new("RGB", (IMG_SIZE, IMG_SIZE), (0, 0, 0))
    canvas.paste(img, ((IMG_SIZE - img.width) // 2, (IMG_SIZE - img.height) // 2))
    return canvas


def build_warning(ranked):
    """ranked: list of (class_name, probability), best first. Returns warning string or None."""
    top_class, top_prob = ranked[0]

    if top_prob < LOW_CONFIDENCE_THRESHOLD:
        return (
            f"LOW CONFIDENCE ({top_prob:.1%}). The models are not sure about "
            f"this image. Retake the photo (better light, leaf filling the "
            f"frame) or get a second opinion."
        )

    prob_by_class = dict(ranked)
    best_warning, smallest_margin = None, None
    for a, b in CONFUSABLE_PAIRS:
        if top_class not in (a, b):
            continue
        other = b if top_class == a else a
        other_prob = prob_by_class.get(other, 0.0)
        margin = top_prob - other_prob
        if margin < CONFUSION_MARGIN and (smallest_margin is None or margin < smallest_margin):
            smallest_margin = margin
            best_warning = (
                f"UNCERTAIN: '{top_class}' and '{other}' are often confused by "
                f"this model ({top_prob:.1%} vs {other_prob:.1%}). Treat the "
                f"result as inconclusive: inspect the leaf closely or take a "
                f"follow-up photo before applying any fertilizer."
            )
    return best_warning


@torch.no_grad()
def predict_single_for_check(models, names, path):
    x = to_tensor(load_leaf(path)).unsqueeze(0).to(device)
    per_model = []
    for m in models:
        with torch.amp.autocast("cuda", enabled=use_amp):
            p = torch.softmax(m(x), dim=1)
            if TTA:
                p = (p + torch.softmax(m(torch.flip(x, dims=[3])), dim=1)) / 2
        per_model.append(p[0].float().cpu().numpy())
    probs = np.stack(per_model).mean(axis=0)
    ranked = sorted(zip(names, probs.tolist()), key=lambda t: t[1], reverse=True)
    return ranked[0][0], build_warning(ranked) is not None


def check_folder(models, names, folder):
    """Run on <folder>/<ClassName>/*.jpg and report how the warnings behave."""
    if not os.path.isdir(folder):
        raise SystemExit(f"Folder not found: {folder}")
    rows = []
    for cls in sorted(os.listdir(folder)):
        d = os.path.join(folder, cls)
        if not os.path.isdir(d):
            continue
        for fn in sorted(os.listdir(d)):
            if os.path.splitext(fn)[1].lower() in IMAGE_EXTENSIONS:
                pred, warned = predict_single_for_check(models, names, os.path.join(d, fn))
                rows.append((cls, pred, warned))
    if not rows:
        raise SystemExit("No images found.")

    def acc(subset):
        return sum(t == p for t, p, _ in subset) / len(subset) if subset else float("nan")

    flagged = [r for r in rows if r[2]]
    clear = [r for r in rows if not r[2]]
    print(f"\nChecked {len(rows)} images from {folder}")
    print(f"Overall accuracy:            {acc(rows):.1%}  ({len(rows)} images)")
    print(f"Warned predictions:          {len(flagged)}  accuracy among them: {acc(flagged):.1%}")
    print(f"Predictions without warning: {len(clear)}  accuracy among them: {acc(clear):.1%}")


def main():
    ap = argparse.ArgumentParser(
        description="Run Eggplant nutrient-deficiency inference with Grad-CAM & dashboards."
    )
    ap.add_argument("paths", nargs="*", help="leaf image path(s) or folder(s)")
    ap.add_argument(
        "--all", "-a", action="store_true",
        help="process all images in INPUT/eggplant without prompting",
    )
    ap.add_argument(
        "--lr", default="5e-05", choices=["5e-05", "1e-05"],
        help="select saved CV model variant (default: 5e-05)",
    )
    ap.add_argument(
        "--check", nargs="?", const=DEFAULT_CHECK_FOLDER, default=None,
        help="evaluate warnings on <folder>/<ClassName>/*.jpg",
    )
    args = ap.parse_args()

    model_dir = MODEL_DIR_DEFAULT if args.lr == "5e-05" else MODEL_DIR_ALT
    models, class_names = load_eggplant_models(model_dir)

    if args.check is not None:
        check_folder(models, class_names, args.check)
        return

    image_paths = resolve_input_images(
        args.paths,
        use_all_flag=args.all,
        input_dir=INPUT_DIR,
        crop_display=CROP_DISPLAY,
    )

    run_ensemble_pipeline(
        image_paths=image_paths,
        models=models,
        class_names=class_names,
        preprocess_fn=load_leaf,
        tensor_fn=to_tensor,
        crop_key=CROP_KEY,
        crop_display=CROP_DISPLAY,
        output_dir=OUTPUT_DIR,
        device=device,
        tta_mode="2way" if TTA else "none",
        enable_attributions=ENABLE_ATTRIBUTIONS,
        warning_fn=build_warning,
    )


if __name__ == "__main__":
    main()
