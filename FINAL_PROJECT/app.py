"""
Unified Crop Nutrient Deficiency & Fertilizer Recommendation Application (app.py).

Standalone single-process application integrating all 8 crop pipelines directly
without spawning external scripts:
  1. Rice         (EffNetV2-S, 3 classes: Nitrogen, Phosphorus, Potassium)
  2. Banana       (EffNetV2-S, 8 classes: B, Ca, Fe, Mg, K, S, Zn, Healthy)
  3. Ash Gourd    (EffNetV2-S, 7 classes: Healthy, N, N+Mg, N+K, K, K+Mg, Powdery_Mildew)
  4. Bitter Gourd (EffNetV2-S, 6 classes: Healthy, N, N+Mg, N+K, K, K+Mg)
  5. Coffee       (ConvNeXt-Small/Tiny 5-fold CV, 9 classes)
  6. Cucumber     (ConvNeXt-Tiny / EffNet-B3 5-fold CV, 4 classes)
  7. Eggplant     (EffNetV2-S 5-fold CV, 4 classes)
  8. Tomato       (ConvNeXt-Tiny 5-fold CV, 4 classes)

Usage examples:
  python app.py                                  # Interactive crop & image selection
  python app.py --status                         # Check models, inputs, and GPU status
  python app.py rice                             # Interactive image menu for Rice
  python app.py coffee --all                     # Run Coffee on all INPUT/coffee images
  python app.py --crop all --all                 # Batch run all 8 crops across INPUT/*
  python app.py tomato path/to/leaf.jpg          # Analyze specific leaf image(s)
  python app.py cucumber leaf.jpg --all-models   # Use full 10-model Cucumber ensemble
  python app.py eggplant --check path/to/folder  # Evaluate accuracy & warning calibration
"""

import argparse
import csv
import gc
import glob
import json
import os
import time
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import timm
import torch
import torch.nn as nn
from PIL import Image, ImageOps
from torchvision import transforms as T

from utils.gradcam import (
    EnsembleGradCAM,
    EnsembleModel,
    analyze_cam_focus,
    compute_integrated_gradients,
    create_combined_heatmap,
    save_attribution_image,
)
from utils.recommendations import (
    get_all_recommendations,
    get_recommendations,
    pretty_class_name,
)
from utils.selection import IMAGE_EXTENSIONS, list_input_images, select_image_interactive
from utils.visualization import _severity, create_dashboard


BASE = os.path.dirname(os.path.abspath(__file__))
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


# ------------------------------------------------------------------ #
#  Model definitions & Crop Registry                                   #
# ------------------------------------------------------------------ #

class NutrientModel(nn.Module):
    """EffNetV2-S wrapper matching single-model and Eggplant CV checkpoints."""

    def __init__(self, backbone: nn.Module, n_classes: int, feat_dim: int):
        super().__init__()
        self.backbone = backbone
        self.dropout = nn.Dropout(0.3)
        self.head = nn.Linear(feat_dim, n_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.head(self.dropout(self.backbone(x)))


@dataclass(frozen=True)
class CropSpec:
    key: str
    display_name: str
    folder_name: str
    model_dir: str
    loader_kind: str              # "effnetv2_single" | "effnetv2_cv" | "timm_ckpt"
    preprocess_mode: str          # "resize" | "contain_square" | "pad_square" | "landscape"
    img_hw: Tuple[int, int]
    tta_mode: str                 # "2way" | "4way" | "none"
    has_healthy: bool
    description: str
    model_file: Optional[str] = None
    labels_file: Optional[str] = None
    default_pattern: str = "*.pth"
    all_pattern: str = "*.pth"
    alt_model_dir: Optional[str] = None
    confusable_pairs: Tuple[Tuple[str, str], ...] = ()
    confusion_margin: float = 0.20
    low_conf_threshold: float = 0.45
    model_note: Optional[str] = None
    check_close_margin: bool = False

    @property
    def input_dir(self) -> str:
        return os.path.join(BASE, "INPUT", self.folder_name)

    @property
    def output_dir(self) -> str:
        return os.path.join(BASE, "OUTPUT", self.folder_name)


CROP_SPECS: Dict[str, CropSpec] = {
    "rice": CropSpec(
        key="rice",
        display_name="Rice",
        folder_name="rice",
        model_dir=os.path.join(BASE, "trained_model_rice"),
        loader_kind="effnetv2_single",
        model_file="rice_npk_effnetv2s.pt",
        labels_file="labels.json",
        preprocess_mode="resize",
        img_hw=(384, 384),
        tta_mode="2way",
        has_healthy=False,
        description="EffNetV2-S (3 classes: Nitrogen, Phosphorus, Potassium)",
        confusable_pairs=(("Nitrogen", "Potassium"), ("Phosphorus", "Potassium")),
        model_note="No 'Healthy' class in dataset — always predicts a deficiency.",
    ),
    "banana": CropSpec(
        key="banana",
        display_name="Banana",
        folder_name="banana",
        model_dir=os.path.join(BASE, "trained_model_banana"),
        loader_kind="effnetv2_single",
        model_file="banana_npk_effnetv2s_best.pt",
        labels_file="labels.json",
        preprocess_mode="resize",
        img_hw=(384, 384),
        tta_mode="2way",
        has_healthy=True,
        description="EffNetV2-S (8 classes: B, Ca, Fe, Mg, K, S, Zn, Healthy)",
        confusable_pairs=(
            ("Healthy", "Sulphur"),
            ("Calcium", "Sulphur"),
            ("Calcium", "Zinc"),
            ("Healthy", "Calcium"),
        ),
        model_note="Manganese deficiency excluded from training (16 images only).",
    ),
    "ashgourd": CropSpec(
        key="ashgourd",
        display_name="Ash Gourd",
        folder_name="ashgourd",
        model_dir=os.path.join(BASE, "trained_model_ashgourd"),
        loader_kind="effnetv2_single",
        model_file="ashgourd_npk_effnetv2s_best.pt",
        labels_file="labels.json",
        preprocess_mode="resize",
        img_hw=(384, 384),
        tta_mode="2way",
        has_healthy=True,
        description="EffNetV2-S (7 classes: Healthy, N, N+Mg, N+K, K, K+Mg, Powdery_Mildew)",
        confusable_pairs=(("Healthy", "Potassium"),),
    ),
    "bitter_gourd": CropSpec(
        key="bitter_gourd",
        display_name="Bitter Gourd",
        folder_name="bitter_gourd",
        model_dir=os.path.join(BASE, "trained_model_bitter_gourd"),
        loader_kind="effnetv2_single",
        model_file="bittergourd_npk_effnetv2s_best.pt",
        labels_file="labels.json",
        preprocess_mode="resize",
        img_hw=(384, 384),
        tta_mode="2way",
        has_healthy=True,
        description="EffNetV2-S (6 classes: Healthy, N, N+Mg, N+K, K, K+Mg)",
        confusable_pairs=(("Nitrogen", "Healthy"), ("Nitrogen", "Nitrogen_Potassium")),
    ),
    "coffee": CropSpec(
        key="coffee",
        display_name="Coffee",
        folder_name="coffee",
        model_dir=os.path.join(BASE, "models_coffee"),
        loader_kind="timm_ckpt",
        default_pattern="convnext_small_fold*.pth",
        all_pattern="*.pth",
        preprocess_mode="landscape",
        img_hw=(384, 512),
        tta_mode="4way",
        has_healthy=False,
        low_conf_threshold=0.50,
        description="ConvNeXt-Small 5-fold CV (9 classes: B, Ca, Fe, Mg, Mn, Multi, N, P, K)",
        model_note="Predicts across 9 deficiency classes (including 'more-deficiencies'); no 'Healthy' class.",
    ),
    "cucumber": CropSpec(
        key="cucumber",
        display_name="Cucumber",
        folder_name="cucumber",
        model_dir=os.path.join(BASE, "models_cucumber"),
        loader_kind="timm_ckpt",
        default_pattern="convnext_tiny_fold*.pth",
        all_pattern="*.pth",
        preprocess_mode="pad_square",
        img_hw=(448, 448),
        tta_mode="4way",
        has_healthy=True,
        confusion_margin=0.15,
        check_close_margin=True,
        description="ConvNeXt-Tiny 5-fold CV (4 classes: healthy, K, N, N_K)",
    ),
    "eggplant": CropSpec(
        key="eggplant",
        display_name="Eggplant",
        folder_name="eggplant",
        model_dir=os.path.join(BASE, "trained_model_cv_lr5e-05_eggplant"),
        alt_model_dir=os.path.join(BASE, "trained_model_cv_lr1e-05_eggplant"),
        loader_kind="effnetv2_cv",
        default_pattern="fold*.pt",
        labels_file="labels.json",
        preprocess_mode="contain_square",
        img_hw=(384, 384),
        tta_mode="2way",
        has_healthy=True,
        confusable_pairs=(
            ("Nitrogen_Potassium", "Potassium"),
            ("Nitrogen_Potassium", "Nitrogen"),
            ("Healthy", "Nitrogen"),
        ),
        description="EffNetV2-S 5-fold CV (4 classes: Healthy, N, N_K, K)",
    ),
    "tomato": CropSpec(
        key="tomato",
        display_name="Tomato",
        folder_name="tomato",
        model_dir=os.path.join(BASE, "model_tomato"),
        loader_kind="timm_ckpt",
        default_pattern="convnext_tiny_fold*.pth",
        all_pattern="*.pth",
        preprocess_mode="pad_square",
        img_hw=(448, 448),
        tta_mode="4way",
        has_healthy=True,
        confusion_margin=0.15,
        check_close_margin=True,
        description="ConvNeXt-Tiny 5-fold CV (4 classes: healthy, K, N, N_K)",
    ),
}


# ------------------------------------------------------------------ #
#  In-Memory Model Cache & Unified Loader                              #
# ------------------------------------------------------------------ #

@dataclass
class LoadedBundle:
    models: List[nn.Module]
    class_names: List[str]
    transform: T.Compose
    model_info: str
    cache_wh: Tuple[int, int] = (640, 480)


class ModelManager:
    """Loads and caches crop models in memory across repeated inferences."""

    def __init__(self, device: torch.device):
        self.device = device
        self._cache: Dict[Tuple[str, str, str], LoadedBundle] = {}

    def get(
        self,
        spec: CropSpec,
        model_variant: Optional[str] = None,
        all_models: bool = False,
        eggplant_lr: str = "5e-05",
    ) -> LoadedBundle:
        model_dir = spec.model_dir
        if spec.key == "eggplant" and eggplant_lr == "1e-05" and spec.alt_model_dir:
            model_dir = spec.alt_model_dir

        if spec.loader_kind == "timm_ckpt":
            if all_models or model_variant == "all":
                pattern = spec.all_pattern
            elif model_variant:
                pattern = f"{model_variant}_fold*.pth"
            else:
                pattern = spec.default_pattern
        elif spec.loader_kind == "effnetv2_cv":
            pattern = spec.default_pattern
        else:
            pattern = spec.model_file or "*.pt"

        cache_key = (spec.key, model_dir, pattern)
        if cache_key in self._cache:
            return self._cache[cache_key]

        # Evict previously cached crops so GPU VRAM stays small across batch runs
        if self._cache:
            self._cache.clear()
            gc.collect()
            if self.device.type == "cuda":
                torch.cuda.empty_cache()

        bundle = self._load_bundle(spec, model_dir, pattern)
        self._cache[cache_key] = bundle
        return bundle

    def _load_bundle(self, spec: CropSpec, model_dir: str, pattern: str) -> LoadedBundle:
        if spec.loader_kind == "effnetv2_single":
            labels_path = os.path.join(model_dir, spec.labels_file or "labels.json")
            model_path = os.path.join(model_dir, spec.model_file or "best.pt")
            if not os.path.isfile(model_path):
                raise SystemExit(f"Model file not found: {model_path}")
            with open(labels_path, encoding="utf-8") as f:
                class_names = json.load(f)

            backbone = timm.create_model(
                "tf_efficientnetv2_s.in21k_ft_in1k", pretrained=False, num_classes=0
            )
            model = NutrientModel(backbone, len(class_names), backbone.num_features).to(self.device)
            model.load_state_dict(torch.load(model_path, map_location=self.device, weights_only=True))
            model.eval()
            tf = T.Compose([
                T.Resize(spec.img_hw),
                T.ToTensor(),
                T.Normalize(IMAGENET_MEAN, IMAGENET_STD),
            ])
            info = f"EffNetV2-S (Single Model) • {spec.img_hw[0]}×{spec.img_hw[1]}"
            bundle = LoadedBundle([model], class_names, tf, info)

        elif spec.loader_kind == "effnetv2_cv":
            labels_path = os.path.join(model_dir, spec.labels_file or "labels.json")
            paths = sorted(glob.glob(os.path.join(model_dir, pattern)))
            if not paths:
                raise SystemExit(f"No '{pattern}' files found in {model_dir}")
            with open(labels_path, encoding="utf-8") as f:
                class_names = json.load(f)

            models = []
            for p in paths:
                backbone = timm.create_model(
                    "tf_efficientnetv2_s.in21k_ft_in1k", pretrained=False, num_classes=0
                )
                m = NutrientModel(backbone, len(class_names), backbone.num_features).to(self.device)
                m.load_state_dict(torch.load(p, map_location=self.device, weights_only=True))
                m.eval()
                models.append(m)

            tf = T.Compose([
                T.ToTensor(),
                T.Normalize(IMAGENET_MEAN, IMAGENET_STD),
            ])
            info = f"EffNetV2-S ({len(models)}-Fold CV) • {spec.img_hw[0]}×{spec.img_hw[1]}"
            bundle = LoadedBundle(models, class_names, tf, info)

        elif spec.loader_kind == "timm_ckpt":
            ckpt_paths = sorted(Path(model_dir).glob(pattern))
            if not ckpt_paths:
                raise SystemExit(f"No checkpoints matching '{pattern}' in {model_dir}")

            models = []
            arch_names = []
            first_meta = None
            for cp in ckpt_paths:
                ck = torch.load(cp, map_location=self.device, weights_only=True)
                if first_meta is None:
                    first_meta = ck
                m = timm.create_model(ck["model"], pretrained=False, num_classes=len(ck["classes"]))
                m.load_state_dict(ck["state_dict"])
                m.to(self.device).eval()
                models.append(m)
                short_arch = ck["model"].split(".")[0]
                if short_arch not in arch_names:
                    arch_names.append(short_arch)

            if "img_hw" in first_meta:
                h, w = first_meta["img_hw"]
            else:
                sz = first_meta["img_size"]
                h, w = sz, sz

            tf = T.Compose([
                T.Resize((h, w)),
                T.ToTensor(),
                T.Normalize(first_meta["mean"], first_meta["std"]),
            ])
            cache_wh = tuple(first_meta.get("cache_wh", (640, 480)))
            arch_str = "+".join(arch_names)
            info = f"{arch_str} ({len(models)}-Fold CV) • {h}×{w}"
            bundle = LoadedBundle(models, first_meta["classes"], tf, info, cache_wh=cache_wh)

        else:
            raise ValueError(f"Unsupported loader_kind: {spec.loader_kind}")

        print(f"Loaded {len(bundle.models)} model(s) for {spec.display_name} [{bundle.model_info}]")
        return bundle


# ------------------------------------------------------------------ #
#  Preprocessing, Diagnostics, and Inference                           #
# ------------------------------------------------------------------ #

def preprocess_image(image_path: str, spec: CropSpec, cache_wh: Tuple[int, int]) -> Image.Image:
    """Apply exact crop-specific EXIF-safe preprocessing returning display/model PIL Image."""
    with Image.open(image_path) as raw_im:
        img = ImageOps.exif_transpose(raw_im).convert("RGB")

    if spec.preprocess_mode == "resize":
        return img

    if spec.preprocess_mode == "contain_square":
        h, w = spec.img_hw
        contained = ImageOps.contain(img, (w, h), Image.LANCZOS)
        canvas = Image.new("RGB", (w, h), (0, 0, 0))
        canvas.paste(contained, ((w - contained.width) // 2, (h - contained.height) // 2))
        return canvas

    if spec.preprocess_mode == "pad_square":
        w, h = img.size
        if w != h:
            side = max(w, h)
            canvas = Image.new("RGB", (side, side), (0, 0, 0))
            canvas.paste(img, ((side - w) // 2, (side - h) // 2))
            img = canvas
        return img.resize((512, 512), Image.LANCZOS)

    if spec.preprocess_mode == "landscape":
        if img.height > img.width:
            img = img.rotate(90, expand=True)
        return img.resize(cache_wh, Image.LANCZOS)

    raise ValueError(f"Unknown preprocess_mode: {spec.preprocess_mode}")


def build_warning(ranked: List[Tuple[str, float]], spec: CropSpec) -> Optional[str]:
    """Generate reliability/confusion warnings matching crop validation metrics."""
    top_class, top_prob = ranked[0]
    second_class, second_prob = ranked[1] if len(ranked) > 1 else ("N/A", 0.0)

    if top_prob < spec.low_conf_threshold:
        return (
            f"LOW CONFIDENCE ({top_prob:.1%}). Runner-up is '{second_class}' "
            f"({second_prob:.1%}) — retake photo with clearer lighting or verify manually."
        )

    prob_by_class = dict(ranked)
    best_warning = None
    smallest_margin = None
    for a, b in spec.confusable_pairs:
        if top_class not in (a, b):
            continue
        other = b if top_class == a else a
        other_prob = prob_by_class.get(other, 0.0)
        margin = top_prob - other_prob
        if margin < spec.confusion_margin and (smallest_margin is None or margin < smallest_margin):
            smallest_margin = margin
            best_warning = (
                f"UNCERTAIN: '{top_class}' and '{other}' are visually similar and "
                f"often confused ({top_prob:.1%} vs {other_prob:.1%}). Inspect closely before fertilizing."
            )
    if best_warning:
        return best_warning

    if spec.check_close_margin and len(ranked) > 1 and (top_prob - second_prob) < spec.confusion_margin:
        return (
            f"CLOSE MARGIN: '{top_class}' ({top_prob:.1%}) and '{second_class}' "
            f"({second_prob:.1%}) are close — inspect the leaf carefully."
        )
    return None


def compute_nutrient_risks(class_names: List[str], probs: np.ndarray) -> Dict[str, float]:
    """Aggregate combined single + multi-nutrient deficiency likelihoods."""
    p = dict(zip(class_names, probs.tolist()))
    risks: Dict[str, float] = {}

    if all(c in p for c in ("N", "K", "N_K")):
        risks["Nitrogen Risk (N+N_K)"] = (p["N"] + p["N_K"]) * 100.0
        risks["Potassium Risk (K+N_K)"] = (p["K"] + p["N_K"]) * 100.0
    elif "Nitrogen" in p and ("Nitrogen_Potassium" in p or "Nitrogen_Magnesium" in p):
        n_risk = p["Nitrogen"] + p.get("Nitrogen_Potassium", 0.0) + p.get("Nitrogen_Magnesium", 0.0)
        k_risk = p.get("Potassium", 0.0) + p.get("Nitrogen_Potassium", 0.0) + p.get("Potassium_Magnesium", 0.0)
        risks["Nitrogen Risk"] = n_risk * 100.0
        if "Potassium" in p:
            risks["Potassium Risk"] = k_risk * 100.0
    return risks


@torch.no_grad()
def predict_probs(
    models: List[nn.Module],
    input_tensor: torch.Tensor,
    device: torch.device,
    tta_mode: str,
) -> Tuple[np.ndarray, np.ndarray]:
    """Run TTA inference across all models in *models*."""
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

    stacked = np.stack(per_model, axis=0)
    return stacked.mean(axis=0), stacked


# ------------------------------------------------------------------ #
#  Main Inference + Explainability Pipeline                            #
# ------------------------------------------------------------------ #

def run_crop(
    spec: CropSpec,
    image_paths: List[str],
    manager: ModelManager,
    device: torch.device,
    model_variant: Optional[str] = None,
    all_models: bool = False,
    eggplant_lr: str = "5e-05",
    cam_method: str = "gradcam++",
    enable_ig: bool = True,
    ig_steps: Optional[int] = None,
    enable_dashboard: bool = True,
) -> List[dict]:
    """Execute full inference, explainability, and report generation for one crop."""
    os.makedirs(spec.output_dir, exist_ok=True)
    bundle = manager.get(
        spec, model_variant=model_variant, all_models=all_models, eggplant_lr=eggplant_lr
    )
    models = bundle.models
    class_names = bundle.class_names
    recs = get_all_recommendations(spec.key)

    gradcam_engine = EnsembleGradCAM(models, method=cam_method, smooth_flip=True)
    ig_model = EnsembleModel(models).to(device).eval() if enable_ig else None
    cam_label = "Grad-CAM++" if cam_method == "gradcam++" else "Grad-CAM"
    print(f"Explainability: {cam_label} (layer: {gradcam_engine.layer_name})" + (" + Integrated Gradients" if enable_ig else ""))

    records: List[dict] = []
    text_blocks: List[str] = []
    csv_rows: List[List[str]] = []

    try:
        for image_path in image_paths:
            if not os.path.exists(image_path):
                print(f"[SKIP] Image not found: {image_path}")
                continue

            t0 = time.perf_counter()
            with Image.open(image_path) as raw_im:
                orig_size = ImageOps.exif_transpose(raw_im).size
            img_display = preprocess_image(image_path, spec, bundle.cache_wh)
            input_tensor = bundle.transform(img_display).unsqueeze(0).to(device)

            mean_probs, per_model_probs = predict_probs(
                models, input_tensor, device, tta_mode=spec.tta_mode
            )
            ranked = sorted(
                zip(class_names, mean_probs.tolist()), key=lambda t: t[1], reverse=True
            )
            top_class, top_prob = ranked[0]
            votes = int((per_model_probs.argmax(axis=1) == class_names.index(top_class)).sum())
            agreement_str = f"{votes}/{len(models)}"

            top_n = min(3, len(ranked))
            cam_maps = {}
            for cls_name, _ in ranked[:top_n]:
                cam_maps[cls_name] = gradcam_engine.generate(
                    input_tensor, class_names.index(cls_name)
                )
            combined_cam = create_combined_heatmap(cam_maps, ranked[:top_n])
            focus_stats = analyze_cam_focus(cam_maps[top_class])

            warning = build_warning(ranked, spec)
            nutrient_risks = compute_nutrient_risks(class_names, mean_probs)
            sev_label, _, sev_desc = _severity(ranked, spec.has_healthy)

            img_basename = os.path.basename(image_path)
            base_name = os.path.splitext(img_basename)[0]
            dashboard_path = os.path.join(spec.output_dir, f"{base_name}_dashboard.png")
            attr_path = os.path.join(spec.output_dir, f"{base_name}_attributions.png")
            result_txt_path = os.path.join(spec.output_dir, f"{base_name}_result.txt")

            if enable_dashboard:
                dash_meta = {
                    "model_info": bundle.model_info,
                    "agreement": agreement_str,
                    "warning": warning,
                    "nutrient_risks": nutrient_risks,
                    "model_note": spec.model_note,
                    "cam_method": cam_label,
                    "orig_size": orig_size,
                }
                create_dashboard(
                    original_img=img_display,
                    cam_maps=cam_maps,
                    combined_cam=combined_cam,
                    ranked=ranked,
                    crop_name=spec.display_name,
                    image_name=img_basename,
                    output_path=dashboard_path,
                    recommendations_dict=recs,
                    metadata=dash_meta,
                )
                print(f"  Dashboard    -> {dashboard_path}")

            if enable_ig and ig_model is not None:
                steps = ig_steps if ig_steps is not None else (24 if len(models) > 1 else 40)
                attr_map = compute_integrated_gradients(
                    ig_model, input_tensor, class_names.index(top_class),
                    n_steps=steps, device=device, batch_size=4,
                )
                save_attribution_image(
                    img_display,
                    attr_map,
                    attr_path,
                    title=f"{spec.display_name} Integrated Gradients — {pretty_class_name(top_class)} ({top_prob:.1%})",
                )
                print(f"  Attributions -> {attr_path}")

            elapsed = time.perf_counter() - t0
            top_rec = get_recommendations(spec.key, top_class)

            lines = [
                f"Crop:  {spec.display_name} ({bundle.model_info})",
                f"Image: {img_basename}",
                "Prediction ranking:",
            ]
            for cls, prob in ranked:
                lines.append(f"  {pretty_class_name(cls):24s} {prob:.1%}")
            lines.append(f"\n>> Predicted class: {pretty_class_name(top_class)}  (confidence: {top_prob:.1%})")
            lines.append(f"   Model agreement: {votes} of {len(models)} model(s) | Focus: {focus_stats['focus_type']} ({focus_stats['zone']}, {focus_stats['coverage_pct']:.1f}% area)")

            if nutrient_risks:
                for rk, rv in nutrient_risks.items():
                    lines.append(f"   -> {rk}: {rv:.0f}%")
            if spec.model_note:
                lines.append(f"   Note: {spec.model_note}")
            if warning:
                lines.append(f"[WARNING] {warning}")
            else:
                lines.append("No warning — this prediction looks reliable.")

            lines.append(f"\nRecommendation ({pretty_class_name(top_class)}):")
            lines.append(f"  Region: {top_rec.get('region', 'N/A')}")
            lines.append(f"  Action: {top_rec.get('action', 'N/A')}")
            if enable_dashboard:
                lines.append(f"Dashboard: {dashboard_path}")
            lines.append(f"Processed in {elapsed:.2f}s")

            result_text = "\n".join(lines)
            text_blocks.append(result_text)

            print(f"\n{'='*64}")
            print(result_text)

            with open(result_txt_path, "w", encoding="utf-8") as f:
                f.write(result_text)

            csv_rows.append(
                [img_basename, top_class, f"{top_prob * 100:.1f}", sev_label, agreement_str]
                + [f"{p * 100:.1f}" for p in mean_probs]
            )
            records.append({
                "crop": spec.key,
                "display_name": spec.display_name,
                "image": img_basename,
                "image_path": os.path.abspath(image_path),
                "model_info": bundle.model_info,
                "predicted_class": top_class,
                "predicted_label": pretty_class_name(top_class),
                "confidence": round(float(top_prob), 4),
                "confidence_label": sev_label,
                "confidence_description": sev_desc,
                "agreement": agreement_str,
                "probabilities": {c: round(float(p), 4) for c, p in ranked},
                "nutrient_risks": {k: round(float(v), 2) for k, v in nutrient_risks.items()},
                "gradcam_focus": focus_stats,
                "warning": warning,
                "recommendation": top_rec,
                "outputs": {
                    "dashboard": dashboard_path if enable_dashboard else None,
                    "attributions": attr_path if enable_ig else None,
                    "result_txt": result_txt_path,
                },
            })
    finally:
        gradcam_engine.remove_hooks()

    if text_blocks:
        summary_path = os.path.join(spec.output_dir, f"{spec.key}_summary.txt")
        with open(summary_path, "w", encoding="utf-8") as f:
            f.write(f"{spec.display_name} Prediction Summary ({bundle.model_info})\n")
            f.write(f"{'='*64}\n")
            f.write(f"Total images processed: {len(text_blocks)}\n")
            f.write(f"{'='*64}\n\n")
            f.write(f"\n{'='*64}\n".join(text_blocks))

        csv_path = os.path.join(spec.output_dir, f"{spec.key}_predictions.csv")
        with open(csv_path, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(
                ["image", "prediction", "confidence_%", "confidence_label", "agreement"]
                + [f"P({c})_%" for c in class_names]
            )
            w.writerows(csv_rows)

        json_path = os.path.join(spec.output_dir, f"{spec.key}_report.json")
        with open(json_path, "w", encoding="utf-8") as jf:
            json.dump(
                {
                    "generated_at": datetime.now().isoformat(timespec="seconds"),
                    "crop": spec.key,
                    "model_info": bundle.model_info,
                    "results": records,
                },
                jf,
                indent=2,
            )

        print(f"\n{'='*64}")
        print(f"Done [{spec.display_name}]! Processed {len(records)} image(s).")
        print(f"Summary : {summary_path}")
        print(f"CSV     : {csv_path}")
        print(f"JSON    : {json_path}")

    return records


# ------------------------------------------------------------------ #
#  Status Check & Eggplant Evaluation Mode                             #
# ------------------------------------------------------------------ #

def print_project_status(device: torch.device) -> None:
    """Print complete diagnostics of all 8 crop models, inputs, and outputs."""
    print(f"\n{'='*76}")
    print(f"Unified Crop Nutrient Diagnosis — Project Status (Device: {device})")
    print(f"{'='*76}")
    print(f"{'Crop':<14} {'Model Folder':<33} {'Weights':<8} {'Inputs':<7} {'Status'}")
    print(f"{'-'*76}")

    for key, spec in CROP_SPECS.items():
        mdir = spec.model_dir
        if spec.loader_kind == "effnetv2_single":
            ok = os.path.isfile(os.path.join(mdir, spec.model_file or ""))
            w_cnt = 1 if ok else 0
        else:
            w_cnt = len(glob.glob(os.path.join(mdir, spec.default_pattern)))
        n_in = len(list_input_images(spec.input_dir))
        status = "READY" if (w_cnt > 0 and os.path.isdir(spec.input_dir)) else "CHECK"
        print(f"{spec.display_name:<14} {os.path.basename(mdir):<33} {w_cnt:<8} {n_in:<7} {status}")
    print(f"{'='*76}\n")


def run_eggplant_check(
    spec: CropSpec,
    folder: str,
    manager: ModelManager,
    device: torch.device,
    eggplant_lr: str,
) -> None:
    """Evaluate Eggplant ensemble accuracy and warning calibration on <folder>/<Class>/*."""
    if not os.path.isdir(folder):
        raise SystemExit(f"Evaluation folder not found: {folder}")
    bundle = manager.get(spec, eggplant_lr=eggplant_lr)
    rows = []
    for cls in sorted(os.listdir(folder)):
        d = os.path.join(folder, cls)
        if not os.path.isdir(d):
            continue
        for fn in sorted(os.listdir(d)):
            if os.path.splitext(fn)[1].lower() in IMAGE_EXTENSIONS:
                img_disp = preprocess_image(os.path.join(d, fn), spec, bundle.cache_wh)
                x = bundle.transform(img_disp).unsqueeze(0).to(device)
                probs, _ = predict_probs(bundle.models, x, device, spec.tta_mode)
                ranked = sorted(zip(bundle.class_names, probs.tolist()), key=lambda t: t[1], reverse=True)
                rows.append((cls, ranked[0][0], build_warning(ranked, spec) is not None))
    if not rows:
        raise SystemExit(f"No images found in {folder}")

    def acc(sub):
        return sum(t == p for t, p, _ in sub) / len(sub) if sub else float("nan")

    flagged = [r for r in rows if r[2]]
    clear = [r for r in rows if not r[2]]
    print(f"\nChecked {len(rows)} images from {folder}")
    print(f"Overall accuracy:            {acc(rows):.1%} ({len(rows)} images)")
    print(f"Warned predictions:          {len(flagged)} (accuracy: {acc(flagged):.1%})")
    print(f"Predictions without warning: {len(clear)} (accuracy: {acc(clear):.1%})")


# ------------------------------------------------------------------ #
#  Interactive & CLI Entry Point                                       #
# ------------------------------------------------------------------ #

def select_crop_interactive() -> Tuple[str, Optional[CropSpec]]:
    """Interactive menu returning ('single', CropSpec) or ('all', None)."""
    specs = list(CROP_SPECS.values())
    total = len(specs)

    print(f"\n{'='*72}")
    print("Crop Nutrient Deficiency & Fertilizer Advisor (Unified Standalone App)")
    print(f"{'='*72}")
    for idx, sp in enumerate(specs, 1):
        n_imgs = len(list_input_images(sp.input_dir))
        print(f"  [{idx}] {sp.display_name:<14} INPUT/{sp.folder_name:<14} ({n_imgs} img) | {sp.description}")
    print(f"  [0] All Crops      Run ALL crops across INPUT/*")
    print(f"{'-'*72}")

    while True:
        try:
            choice = input(f"Select crop [0-{total}] (default: 1): ").strip()
        except (EOFError, KeyboardInterrupt):
            print(f"\n[Non-interactive] Defaulting to [1]: {specs[0].display_name}")
            return "single", specs[0]

        if choice == "":
            return "single", specs[0]
        if choice == "0" or choice.lower() == "all":
            return "all", None
        if choice.isdigit():
            val = int(choice)
            if 1 <= val <= total:
                return "single", specs[val - 1]
        for sp in specs:
            if choice.lower() in (sp.key.lower(), sp.folder_name.lower(), sp.display_name.lower()):
                return "single", sp
        print(f"  [Error] Invalid choice '{choice}'. Enter 0-{total} or a crop name.")


def resolve_paths_for_crop(spec: CropSpec, raw_paths: List[str], use_all: bool) -> List[str]:
    if raw_paths:
        out: List[str] = []
        for p in raw_paths:
            if os.path.isdir(p):
                out.extend(list_input_images(p, IMAGE_EXTENSIONS))
            else:
                out.append(p)
        return out

    imgs = list_input_images(spec.input_dir, IMAGE_EXTENSIONS)
    if not imgs:
        raise SystemExit(f"No images found in {spec.input_dir}")
    if use_all:
        return imgs
    return select_image_interactive(
        imgs,
        species_name=spec.display_name,
        folder_display=f"INPUT/{spec.folder_name}",
    )


def match_crop_token(token: str) -> Optional[CropSpec]:
    t = token.lower().strip()
    for sp in CROP_SPECS.values():
        if t in (sp.key.lower(), sp.folder_name.lower(), sp.display_name.lower()):
            return sp
    return None


def main() -> None:
    ap = argparse.ArgumentParser(
        description="Unified Standalone App for all 8 Crop Nutrient Deficiency Models."
    )
    ap.add_argument(
        "target", nargs="*",
        help="Optional [CROP_NAME or 'all'] followed by optional [IMAGE_PATH ...]",
    )
    ap.add_argument("--crop", "-c", help="Crop name (rice, banana, ashgourd, bitter_gourd, coffee, cucumber, eggplant, tomato, or 'all')")
    ap.add_argument("--all", "-a", action="store_true", help="Process all images in INPUT/<crop> without prompting")
    ap.add_argument("--model", choices=["convnext_small", "convnext_tiny", "all"], help="Coffee backbone variant")
    ap.add_argument("--all-models", action="store_true", help="Use all checkpoints in model folder (Coffee/Cucumber/Tomato)")
    ap.add_argument("--lr", default="5e-05", choices=["5e-05", "1e-05"], help="Eggplant CV model learning rate variant")
    ap.add_argument("--check", nargs="?", const=os.path.join(BASE, "processed", "test"), default=None, help="Run Eggplant warning check on <folder>/<ClassName>/*")
    ap.add_argument("--cam-method", default="gradcam++", choices=["gradcam++", "gradcam"], help="Attention visualization method (default: gradcam++)")
    ap.add_argument("--ig-steps", type=int, default=None, help="Integrated Gradients interpolation steps (default: 24 for ensembles, 40 for single models)")
    ap.add_argument("--no-ig", action="store_true", help="Skip Integrated Gradients attribution maps for faster processing")
    ap.add_argument("--no-dashboard", action="store_true", help="Skip dashboard PNG rendering")
    ap.add_argument("--status", action="store_true", help="Show model/input status across all 8 crops and exit")
    ap.add_argument("--serve", action="store_true", help="Start the local HTTP JSON API server for FRONTEND/")
    ap.add_argument("--port", type=int, default=8000, help="Port for --serve API server (default: 8000)")
    args = ap.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    if args.status:
        print_project_status(device)
        return

    manager = ModelManager(device)

    if args.serve:
        from web_api import serve_api
        serve_api(
            crop_specs=CROP_SPECS,
            manager=manager,
            preprocess_fn=preprocess_image,
            predict_probs_fn=predict_probs,
            nutrient_risks_fn=compute_nutrient_risks,
            build_warning_fn=build_warning,
            base_dir=BASE,
            device=device,
            port=args.port,
        )
        return

    # Parse crop + positional image paths flexibly
    selected_crop: Optional[CropSpec] = None
    run_all_crops = False
    raw_paths: List[str] = list(args.target)

    if args.crop:
        if args.crop.lower().strip() == "all":
            run_all_crops = True
        else:
            selected_crop = match_crop_token(args.crop)
            if selected_crop is None:
                raise SystemExit(f"Unknown crop '{args.crop}'. Valid: {', '.join(CROP_SPECS.keys())}")
    elif raw_paths:
        first = raw_paths[0].lower().strip()
        if first == "all":
            run_all_crops = True
            raw_paths = raw_paths[1:]
        else:
            matched = match_crop_token(raw_paths[0])
            if matched is not None:
                selected_crop = matched
                raw_paths = raw_paths[1:]

    if args.check is not None:
        eg_spec = selected_crop or CROP_SPECS["eggplant"]
        run_eggplant_check(eg_spec, args.check, manager, device, args.lr)
        return

    # Interactive session loop if no crop/paths provided on CLI
    interactive_mode = not run_all_crops and selected_crop is None and not raw_paths

    while True:
        if interactive_mode:
            mode, chosen = select_crop_interactive()
            if mode == "all":
                run_all_crops = True
            else:
                selected_crop = chosen

        if run_all_crops:
            for sp in CROP_SPECS.values():
                imgs = list_input_images(sp.input_dir, IMAGE_EXTENSIONS)
                if not imgs:
                    print(f"[SKIP] {sp.display_name}: no images in INPUT/{sp.folder_name}")
                    continue
                print(f"\n>>> Processing {sp.display_name} ({len(imgs)} image(s))...")
                run_crop(
                    spec=sp,
                    image_paths=imgs,
                    manager=manager,
                    device=device,
                    model_variant=args.model,
                    all_models=args.all_models,
                    eggplant_lr=args.lr,
                    cam_method=args.cam_method,
                    enable_ig=not args.no_ig,
                    ig_steps=args.ig_steps,
                    enable_dashboard=not args.no_dashboard,
                )
        else:
            if selected_crop is None:
                raise SystemExit("Please specify a crop name (e.g., `python app.py coffee`).")
            image_paths = resolve_paths_for_crop(selected_crop, raw_paths, args.all)
            run_crop(
                spec=selected_crop,
                image_paths=image_paths,
                manager=manager,
                device=device,
                model_variant=args.model,
                all_models=args.all_models,
                eggplant_lr=args.lr,
                cam_method=args.cam_method,
                enable_ig=not args.no_ig,
                ig_steps=args.ig_steps,
                enable_dashboard=not args.no_dashboard,
            )

        if not interactive_mode:
            break

        try:
            again = input("\nAnalyze another crop/image? [y/N]: ").strip().lower()
        except (EOFError, KeyboardInterrupt):
            break
        if again not in ("y", "yes"):
            break
        selected_crop = None
        run_all_crops = False
        raw_paths = []


if __name__ == "__main__":
    main()
