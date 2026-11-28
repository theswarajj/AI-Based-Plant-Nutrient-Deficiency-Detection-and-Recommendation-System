"""
Shared inference, Grad-CAM, attribution, and dashboard pipeline helpers
for multi-fold crop nutrient deficiency ensembles.
"""

import csv
import os
from PIL import Image, ImageOps
import torch
import timm
from torchvision import transforms as T

from .gradcam import (
    EnsembleGradCAM,
    EnsembleModel,
    create_combined_heatmap,
    compute_integrated_gradients,
    save_attribution_image,
)
from .recommendations import get_all_recommendations
from .selection import IMAGE_EXTENSIONS, list_input_images, select_image_interactive
from .visualization import create_dashboard


def load_timm_ensemble(model_dir, pattern, device):
    """Load timm checkpoints matching *pattern* inside *model_dir*.

    Returns list of dicts with keys: model, transform, classes, ckpt_meta.
    """
    from pathlib import Path

    ckpt_paths = sorted(Path(model_dir).glob(pattern))
    if not ckpt_paths:
        raise SystemExit(f"No models matching '{pattern}' found in {model_dir}.")

    entries = []
    for cp in ckpt_paths:
        ck = torch.load(cp, map_location=device, weights_only=True)
        model = timm.create_model(
            ck["model"], pretrained=False, num_classes=len(ck["classes"])
        )
        model.load_state_dict(ck["state_dict"])
        model.to(device).eval()

        if "img_hw" in ck:
            h, w = ck["img_hw"]
        else:
            sz = ck["img_size"]
            h, w = sz, sz

        tf = T.Compose([
            T.Resize((h, w)),
            T.ToTensor(),
            T.Normalize(ck["mean"], ck["std"]),
        ])
        entries.append({
            "model": model,
            "transform": tf,
            "classes": ck["classes"],
            "meta": ck,
        })

    print(f"Loaded {len(entries)} model(s) from {model_dir}")
    return entries


def resolve_input_images(raw_paths, use_all_flag, input_dir, crop_display, extensions=IMAGE_EXTENSIONS):
    """Resolve CLI arguments or interactively select images from *input_dir*."""
    if raw_paths:
        resolved = []
        for p in raw_paths:
            if os.path.isdir(p):
                dir_imgs = list_input_images(p, extensions)
                if not dir_imgs:
                    print(f"[SKIP] No images found in folder: {p}")
                resolved.extend(dir_imgs)
            else:
                resolved.append(p)
        return resolved

    if use_all_flag:
        images = list_input_images(input_dir, extensions)
        if not images:
            raise SystemExit(
                f"No images found in {input_dir}. "
                f"Place leaf images there or pass an image path."
            )
        return images

    if not os.path.isdir(input_dir):
        raise SystemExit(f"Input folder not found: {input_dir}")

    all_images = list_input_images(input_dir, extensions)
    if not all_images:
        raise SystemExit(
            f"No images found in {input_dir}. "
            f"Place leaf images in INPUT/{os.path.basename(input_dir)} or pass an image path."
        )
    return select_image_interactive(
        all_images,
        species_name=crop_display,
        folder_display=f"INPUT/{os.path.basename(input_dir)}",
    )


@torch.no_grad()
def predict_ensemble_probs(models, input_tensor, device, tta_mode="4way"):
    """Compute ensemble softmax probabilities with optional TTA.

    tta_mode:
      - '4way': original, hflip, vflip, h+v flip
      - '2way': original, hflip
      - 'none': original only
    Returns (mean_probs [C], per_model_probs [M, C]).
    """
    use_amp = device.type == "cuda"
    per_model = []
    for m in models:
        with torch.autocast(device_type=device.type, enabled=use_amp):
            p = torch.softmax(m(input_tensor), dim=1)
            if tta_mode == "4way":
                p = p + torch.softmax(m(torch.flip(input_tensor, dims=[3])), dim=1)
                p = p + torch.softmax(m(torch.flip(input_tensor, dims=[2])), dim=1)
                p = p + torch.softmax(m(torch.flip(input_tensor, dims=[2, 3])), dim=1)
                p = p / 4.0
            elif tta_mode == "2way":
                p = (p + torch.softmax(m(torch.flip(input_tensor, dims=[3])), dim=1)) / 2.0
        per_model.append(p[0].float().cpu().numpy())

    import numpy as np
    stacked = np.stack(per_model, axis=0)
    return stacked.mean(axis=0), stacked


def run_ensemble_pipeline(
    image_paths,
    models,
    class_names,
    preprocess_fn,
    tensor_fn,
    crop_key,
    crop_display,
    output_dir,
    device,
    tta_mode="4way",
    enable_attributions=True,
    warning_fn=None,
    extra_notes_fn=None,
):
    """Run prediction, Grad-CAM, Integrated Gradients, dashboard, and report saving."""
    os.makedirs(output_dir, exist_ok=True)

    gradcam_engine = EnsembleGradCAM(models)
    print(f"Grad-CAM target layer: {gradcam_engine.layer_name}")
    ig_model = EnsembleModel(models).to(device).eval() if enable_attributions else None
    recs = get_all_recommendations(crop_key)

    all_results = []
    csv_rows = []

    try:
        for image_path in image_paths:
            if not os.path.exists(image_path):
                print(f"[SKIP] Image not found: {image_path}")
                continue

            with Image.open(image_path) as raw_im:
                orig_size = ImageOps.exif_transpose(raw_im).size
            img_display = preprocess_fn(image_path)
            input_tensor = tensor_fn(img_display).unsqueeze(0).to(device)

            mean_probs, per_model_probs = predict_ensemble_probs(
                models, input_tensor, device, tta_mode=tta_mode
            )
            ranked = sorted(
                zip(class_names, mean_probs.tolist()),
                key=lambda t: t[1],
                reverse=True,
            )

            top_n = min(3, len(ranked))
            cam_maps = {}
            for cls_name, _ in ranked[:top_n]:
                cls_idx = class_names.index(cls_name)
                cam_maps[cls_name] = gradcam_engine.generate(input_tensor, cls_idx)
            combined_cam = create_combined_heatmap(cam_maps, ranked[:top_n])

            img_basename = os.path.basename(image_path)
            base_name = os.path.splitext(img_basename)[0]
            dashboard_path = os.path.join(output_dir, f"{base_name}_dashboard.png")

            try:
                dash_meta = {
                    "agreement": f"{int((per_model_probs.argmax(axis=1) == class_names.index(ranked[0][0])).sum())}/{len(models)}",
                    "warning": warning_fn(ranked) if warning_fn else None,
                    "cam_method": "Grad-CAM++",
                    "orig_size": orig_size,
                }
                create_dashboard(
                    original_img=img_display,
                    cam_maps=cam_maps,
                    combined_cam=combined_cam,
                    ranked=ranked,
                    crop_name=crop_display,
                    image_name=img_basename,
                    output_path=dashboard_path,
                    recommendations_dict=recs,
                    metadata=dash_meta,
                )
                print(f"  Dashboard -> {dashboard_path}")
            except Exception as e:
                print(f"  [WARN] Dashboard failed: {e}")

            if enable_attributions and ig_model is not None:
                try:
                    top_cls_idx = class_names.index(ranked[0][0])
                    attr_map = compute_integrated_gradients(
                        ig_model, input_tensor, top_cls_idx, n_steps=50, device=device,
                    )
                    attr_path = os.path.join(output_dir, f"{base_name}_attributions.png")
                    save_attribution_image(
                        img_display,
                        attr_map,
                        attr_path,
                        title=f"Integrated Gradients — {ranked[0][0]} ({ranked[0][1]:.1%})",
                    )
                    print(f"  Attributions -> {attr_path}")
                except Exception as e:
                    print(f"  [WARN] Attribution failed: {e}")

            top_class, top_prob = ranked[0]
            votes = int((per_model_probs.argmax(axis=1) == class_names.index(top_class)).sum())

            lines = [
                f"Image: {img_basename}",
                "Prediction ranking:",
            ]
            for cls, prob in ranked:
                lines.append(f"  {cls:22s} {prob:.1%}")
            lines.append(f"\n>> Predicted class: {top_class}  (confidence: {top_prob:.1%})")
            lines.append(f"   Model agreement: {votes} of {len(models)} models chose this class")

            if extra_notes_fn is not None:
                extra = extra_notes_fn(ranked, class_names, mean_probs)
                if extra:
                    lines.extend(extra)

            if warning_fn is not None:
                warning = warning_fn(ranked)
                if warning:
                    lines.append(f"[WARNING] {warning}")
                else:
                    lines.append("No warning - this prediction looks reliable.")

            lines.append(f"Dashboard: {dashboard_path}")
            result_text = "\n".join(lines)
            all_results.append(result_text)

            print(f"\n{'='*60}")
            print(result_text)

            out_file = os.path.join(output_dir, f"{base_name}_result.txt")
            with open(out_file, "w", encoding="utf-8") as f:
                f.write(result_text)
            print(f"Result saved to: {out_file}")

            csv_rows.append(
                [img_basename, top_class, f"{top_prob * 100:.1f}"]
                + [f"{p * 100:.1f}" for p in mean_probs]
            )
    finally:
        gradcam_engine.remove_hooks()

    summary_path = os.path.join(output_dir, f"{crop_key}_summary.txt")
    with open(summary_path, "w", encoding="utf-8") as f:
        f.write(f"{crop_display} Prediction Summary\n")
        f.write(f"{'='*60}\n")
        f.write(f"Total images processed: {len(all_results)}\n")
        f.write(f"{'='*60}\n\n")
        f.write(f"\n{'='*60}\n".join(all_results))

    if csv_rows:
        csv_path = os.path.join(output_dir, f"{crop_key}_predictions.csv")
        with open(csv_path, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(["image", "prediction", "confidence_%"] + [f"P({c})_%" for c in class_names])
            w.writerows(csv_rows)

    print(f"\n{'='*60}")
    print(f"Done! Processed {len(all_results)} image(s).")
    print(f"Summary saved to: {summary_path}")
