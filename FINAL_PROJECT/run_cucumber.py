"""
Run the trained cucumber nutrient-deficiency 5-fold ensemble on leaf photos.

Uses the 5 ConvNeXt-Tiny models in models_cucumber/ by default (71.8% OOF vs
69.0% for the full 10-model ensemble). Pass --all-models to include all 10
models (ConvNeXt-Tiny + EfficientNet-B3).

Folder layout expected:

    PROJECT_50%/
      models_cucumber/convnext_tiny_fold1.pth   ... fold5.pth
      models_cucumber/efficientnet_b3_fold1.pth ... fold5.pth
      INPUT/cucumber/          <- place input images here
      OUTPUT/cucumber/         <- results, heatmaps, dashboards saved here
      run_cucumber.py          <- this file

Usage:
    python run_cucumber.py                               # interactive selection from INPUT/cucumber
    python run_cucumber.py --all                         # process all images in INPUT/cucumber
    python run_cucumber.py path/to/leaf.jpg              # process specific image(s)
    python run_cucumber.py path/to/leaf.jpg --all-models # use all 10 models
"""

import argparse
import os
import torch
from PIL import Image, ImageOps

from utils.pipeline import (
    load_timm_ensemble,
    resolve_input_images,
    run_ensemble_pipeline,
)

# ------------------------------ config ---------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE, "models_cucumber")
DEFAULT_PATTERN = "convnext_tiny_fold*.pth"
INPUT_DIR = os.path.join(BASE, "INPUT", "cucumber")
OUTPUT_DIR = os.path.join(BASE, "OUTPUT", "cucumber")

ENABLE_ATTRIBUTIONS = True
CROP_KEY = "cucumber"
CROP_DISPLAY = "Cucumber"
LOW_CONFIDENCE_THRESHOLD = 0.45

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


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


def build_warning(ranked):
    top_class, top_prob = ranked[0]
    if top_prob < LOW_CONFIDENCE_THRESHOLD:
        return (
            f"LOW CONFIDENCE ({top_prob:.1%}). The models are unsure about this "
            f"image — consider retaking the photo or getting a second opinion."
        )
    if len(ranked) > 1 and (top_prob - ranked[1][1]) < 0.15:
        return (
            f"UNCERTAIN: '{top_class}' ({top_prob:.1%}) and '{ranked[1][0]}' "
            f"({ranked[1][1]:.1%}) have close probabilities — inspect the leaf carefully."
        )
    return None


def extra_notes(ranked, class_names, mean_probs):
    p = dict(zip(class_names, mean_probs))
    if all(c in p for c in ("N", "K", "N_K")):
        return [
            f"   -> Nitrogen deficiency likely (N + N_K):  {(p['N'] + p['N_K']) * 100:.0f}%",
            f"   -> Potassium deficiency likely (K + N_K): {(p['K'] + p['N_K']) * 100:.0f}%",
        ]
    return []


def main():
    ap = argparse.ArgumentParser(
        description="Run Cucumber nutrient-deficiency inference with Grad-CAM & dashboards."
    )
    ap.add_argument("paths", nargs="*", help="leaf image path(s) or folder(s)")
    ap.add_argument(
        "--all", "-a", action="store_true",
        help="process all images in INPUT/cucumber (or use all 10 models if image path is passed)",
    )
    ap.add_argument(
        "--all-models", action="store_true",
        help="use all 10 saved models (ConvNeXt-Tiny + EfficientNet-B3)",
    )
    args = ap.parse_args()

    use_all_models = args.all_models or (args.all and bool(args.paths))
    pattern = "*.pth" if use_all_models else DEFAULT_PATTERN

    image_paths = resolve_input_images(
        args.paths,
        use_all_flag=(args.all and not bool(args.paths)),
        input_dir=INPUT_DIR,
        crop_display=CROP_DISPLAY,
    )

    entries = load_timm_ensemble(MODEL_DIR, pattern, device)
    models = [e["model"] for e in entries]
    class_names = entries[0]["classes"]
    tf = entries[0]["transform"]

    run_ensemble_pipeline(
        image_paths=image_paths,
        models=models,
        class_names=class_names,
        preprocess_fn=lambda p: load_square(p, size=512),
        tensor_fn=tf,
        crop_key=CROP_KEY,
        crop_display=CROP_DISPLAY,
        output_dir=OUTPUT_DIR,
        device=device,
        tta_mode="4way",
        enable_attributions=ENABLE_ATTRIBUTIONS,
        warning_fn=build_warning,
        extra_notes_fn=extra_notes,
    )


if __name__ == "__main__":
    main()
