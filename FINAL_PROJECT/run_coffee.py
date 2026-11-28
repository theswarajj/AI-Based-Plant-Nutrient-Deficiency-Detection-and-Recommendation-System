"""
Run the trained coffee nutrient-deficiency 5-fold ensemble on leaf photos.

Folder layout expected:

    PROJECT_50%/
      models_coffee/convnext_small_fold1.pth ... convnext_small_fold5.pth
      models_coffee/convnext_tiny_fold1.pth  ... convnext_tiny_fold5.pth
      INPUT/coffee/            <- place input images here
      OUTPUT/coffee/           <- results, heatmaps, dashboards saved here
      run_coffee.py            <- this file

Usage:
    python run_coffee.py                               # interactive selection from INPUT/coffee
    python run_coffee.py --all                         # process all images in INPUT/coffee
    python run_coffee.py path/to/leaf.jpg              # process specific image(s)
    python run_coffee.py path/to/leaf.jpg --all-models # use all 10 models (ConvNeXt-Small + Tiny)
    python run_coffee.py --model convnext_tiny         # use ConvNeXt-Tiny 5-fold ensemble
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
MODEL_DIR = os.path.join(BASE, "models_coffee")
INPUT_DIR = os.path.join(BASE, "INPUT", "coffee")
OUTPUT_DIR = os.path.join(BASE, "OUTPUT", "coffee")

ENABLE_ATTRIBUTIONS = True
CROP_KEY = "coffee"
CROP_DISPLAY = "Coffee"

# Top-2 accuracy in training was ~87%, so the 2nd guess matters below 50%.
LOW_CONFIDENCE_THRESHOLD = 0.50

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


def load_landscape(path, w, h):
    """Same preprocessing as training: fix rotation, portrait -> landscape, resize to 4:3."""
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if img.height > img.width:
        img = img.rotate(90, expand=True)
    return img.resize((w, h), Image.LANCZOS)


def build_warning(ranked):
    """Warn when top probability is below LOW_CONFIDENCE_THRESHOLD."""
    top_class, top_prob = ranked[0]
    if top_prob < LOW_CONFIDENCE_THRESHOLD:
        second_class, second_prob = ranked[1] if len(ranked) > 1 else ("N/A", 0.0)
        return (
            f"LOW CONFIDENCE ({top_prob:.1%}). It could also be '{second_class}' "
            f"({second_prob:.1%}) — check both conditions before applying fertilizer."
        )
    return None


def extra_notes(ranked, class_names, mean_probs):
    return [
        "   Note: this coffee model predicts across 9 deficiency classes "
        "(including 'more-deficiencies') and has no 'Healthy' class."
    ]


def main():
    ap = argparse.ArgumentParser(
        description="Run Coffee nutrient-deficiency inference with Grad-CAM & dashboards."
    )
    ap.add_argument("paths", nargs="*", help="leaf image path(s) or folder(s)")
    ap.add_argument(
        "--all", "-a", action="store_true",
        help="process all images in INPUT/coffee (or use all 10 models if image path is passed)",
    )
    ap.add_argument(
        "--model", default="convnext_small",
        choices=["convnext_small", "convnext_tiny", "all"],
        help="backbone ensemble to use (default: convnext_small)",
    )
    ap.add_argument(
        "--all-models", action="store_true",
        help="use all 10 saved models (ConvNeXt-Small + ConvNeXt-Tiny)",
    )
    args = ap.parse_args()

    use_all_models = args.all_models or args.model == "all" or (args.all and bool(args.paths))
    pattern = "*.pth" if use_all_models else f"{args.model}_fold*.pth"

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
    cache_wh = tuple(entries[0]["meta"]["cache_wh"])

    run_ensemble_pipeline(
        image_paths=image_paths,
        models=models,
        class_names=class_names,
        preprocess_fn=lambda p: load_landscape(p, *cache_wh),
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
