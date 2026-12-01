"""
Full-stack HTTP API & static SPA adapter for Harita (app.py backend).

Exposes:
  - Live 8-crop PyTorch ensemble inference, Grad-CAM / Grad-CAM++, and
    Integrated Gradients via app.py's ModelManager and preprocessing pipeline
  - Disk-persisted application state (OUTPUT/harita_backend_state.json) covering
    farmer/admin accounts, approvals, plots, scan feedback, fertilizer product
    catalogue, custom crop treatment recommendations, workspace settings, and
    the chronological audit log
  - Aligned desktop specimen PNG assets under OUTPUT/.web_scans/<scanId>/
  - Optional single-server static serving when FRONTEND/dist/ is built

Uses only Python standard library HTTP tooling plus the existing PyTorch/PIL
dependencies required by app.py (zero extra web framework packages).
"""

import base64
import copy
import glob
import io
import json
import mimetypes
import os
import tempfile
import threading
import uuid
from datetime import datetime
from email.parser import BytesParser
from email.policy import default as default_email_policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import unquote, urlparse

import numpy as np
import torch
from PIL import Image, ImageFilter

from utils.gradcam import (
    EnsembleGradCAM,
    EnsembleModel,
    analyze_cam_focus,
    compute_integrated_gradients,
    create_combined_heatmap,
    overlay_heatmap,
    render_heatmap_rgba,
)
from utils.recommendations import get_all_recommendations, get_recommendations, pretty_class_name
from utils.selection import list_input_images


# ------------------------------------------------------------------ #
#  Default Initial State Seeds                                         #
# ------------------------------------------------------------------ #

SEED_USERS: List[Dict[str, Any]] = [
    {
        "id": "usr-farmer-1",
        "name": "Arjun Nair",
        "contact": "arjun.nair@fertileaf.ai",
        "role": "farmer",
        "status": "active",
        "location": "Thrissur, Kerala",
        "crops": ["tomato", "banana", "eggplant", "rice"],
        "plots": [
            {"id": "plot-1", "name": "Polyhouse Tomato Plot", "crop": "tomato", "areaValue": 1.25, "unit": "acre"},
            {"id": "plot-2", "name": "Riverbank Nendran", "crop": "banana", "areaValue": 0.8, "unit": "ha"},
        ],
        "language": "EN",
        "lastActive": "2026-11-28T15:18:04",
        "joinedAt": "2026-09-14",
    },
    {
        "id": "usr-farmer-2",
        "name": "Meera Deshmukh",
        "contact": "meera.d@fertileaf.ai",
        "role": "farmer",
        "status": "active",
        "location": "Wayanad, Kerala",
        "crops": ["coffee", "rice"],
        "plots": [
            {"id": "plot-3", "name": "Wayanad Arabica Slope", "crop": "coffee", "areaValue": 2.5, "unit": "acre"},
        ],
        "language": "EN",
        "lastActive": "2026-11-28T15:12:20",
        "joinedAt": "2026-09-22",
    },
    {
        "id": "usr-farmer-3",
        "name": "Karthik Reddy",
        "contact": "karthik.r@fertileaf.ai",
        "role": "farmer",
        "status": "active",
        "location": "Guntur, Andhra Pradesh",
        "crops": ["cucumber", "ashgourd", "bitter_gourd"],
        "plots": [
            {"id": "plot-4", "name": "Drip Line Block 3", "crop": "cucumber", "areaValue": 1.0, "unit": "acre"},
        ],
        "language": "EN",
        "lastActive": "2026-11-28T14:58:10",
        "joinedAt": "2026-10-05",
    },
    {
        "id": "usr-pending-1",
        "name": "Lakshmi Devi",
        "contact": "lakshmi.devi@farmmail.in",
        "role": "farmer",
        "status": "pending",
        "location": "Coimbatore, Tamil Nadu",
        "crops": ["banana", "tomato", "eggplant"],
        "plots": [
            {"id": "plot-5", "name": "East Well Plot", "crop": "eggplant", "areaValue": 1.5, "unit": "acre"},
        ],
        "language": "TA",
        "lastActive": "2026-11-28T11:40:00",
        "joinedAt": "2026-11-28",
    },
    {
        "id": "usr-pending-2",
        "name": "Suresh Gowda",
        "contact": "suresh.gowda@coffeeestate.in",
        "role": "farmer",
        "status": "pending",
        "location": "Chikkamagaluru, Karnataka",
        "crops": ["coffee"],
        "plots": [
            {"id": "plot-6", "name": "Hill Shade Block", "crop": "coffee", "areaValue": 3.0, "unit": "acre"},
        ],
        "language": "KN",
        "lastActive": "2026-11-28T10:15:00",
        "joinedAt": "2026-11-28",
    },
    {
        "id": "usr-admin-1",
        "name": "Dr. Jyothika Menon",
        "contact": "admin@fertileaf.ai",
        "role": "admin",
        "status": "active",
        "location": "Agronomy HQ",
        "crops": ["rice", "banana", "ashgourd", "bitter_gourd", "coffee", "cucumber", "eggplant", "tomato"],
        "plots": [],
        "language": "EN",
        "lastActive": "2026-11-28T18:10:00",
        "joinedAt": "2026-08-01",
    },
]

SEED_PRODUCTS: List[Dict[str, Any]] = [
    {
        "id": "urea",
        "name": "Neem-Coated Urea",
        "type": "chemical",
        "grade": "46-0-0",
        "n": 46,
        "p2o5": 0,
        "k2o": 0,
        "packSizeKg": 45,
        "pricePerBagInr": 266,
        "targetNutrients": ["Nitrogen"],
        "crops": ["rice", "banana", "ashgourd", "bitter_gourd", "coffee", "cucumber", "eggplant", "tomato"],
        "applicationMethod": "top-dress",
        "description": "High-analysis slow-release nitrogen granules for vegetative vigour and leaf chlorophyll recovery.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Neem+Coated+Urea",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "dap",
        "name": "Diammonium Phosphate (DAP)",
        "type": "chemical",
        "grade": "18-46-0",
        "n": 18,
        "p2o5": 46,
        "k2o": 0,
        "packSizeKg": 50,
        "pricePerBagInr": 1350,
        "targetNutrients": ["Phosphorus", "Nitrogen"],
        "crops": ["rice", "coffee", "tomato", "eggplant", "cucumber"],
        "applicationMethod": "basal",
        "description": "Primary phosphorus source with 18% starter nitrogen (automatically credited in calculator).",
        "retailerLabel": "Order on IFFCO Bazar",
        "retailerUrl": "https://www.iffcobazar.in/en/catalogsearch/result/?q=DAP",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "mop",
        "name": "Muriate of Potash (MOP)",
        "type": "chemical",
        "grade": "0-0-60",
        "n": 0,
        "p2o5": 0,
        "k2o": 60,
        "packSizeKg": 50,
        "pricePerBagInr": 1650,
        "targetNutrients": ["Potassium"],
        "crops": ["rice", "banana", "ashgourd", "bitter_gourd", "coffee", "eggplant"],
        "applicationMethod": "basal",
        "description": "Concentrated potassium chloride supporting fruit weight, turgor, and disease tolerance.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Muriate+of+Potash",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "sop",
        "name": "Potassium Sulfate (SOP)",
        "type": "chemical",
        "grade": "0-0-50 (+17.5 S)",
        "n": 0,
        "p2o5": 0,
        "k2o": 50,
        "packSizeKg": 25,
        "pricePerBagInr": 1950,
        "targetNutrients": ["Potassium", "Sulphur"],
        "crops": ["tomato", "cucumber", "banana", "coffee"],
        "applicationMethod": "foliar",
        "description": "Chloride-free water-soluble potassium with sulphur, ideal for fruiting vegetables and drip lines.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Potassium+Sulphate+0+0+50",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "epsom",
        "name": "Magnesium Sulfate (Epsom Salt)",
        "type": "chemical",
        "grade": "Mg 9.6% · S 12%",
        "n": 0,
        "p2o5": 0,
        "k2o": 0,
        "packSizeKg": 25,
        "pricePerBagInr": 680,
        "targetNutrients": ["Magnesium", "Sulphur"],
        "crops": ["banana", "ashgourd", "bitter_gourd", "coffee"],
        "applicationMethod": "foliar",
        "description": "Rapidly soluble 2% foliar spray to halt interveinal chlorosis on mature leaves.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Magnesium+Sulphate",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "vermicompost",
        "name": "Enriched Vermicompost",
        "type": "organic",
        "grade": "1.5-0.8-1.2 (Organic)",
        "n": 1.5,
        "p2o5": 0.8,
        "k2o": 1.2,
        "packSizeKg": 50,
        "pricePerBagInr": 420,
        "targetNutrients": ["Nitrogen", "Organic Matter"],
        "crops": ["rice", "banana", "ashgourd", "bitter_gourd", "coffee", "cucumber", "eggplant", "tomato"],
        "applicationMethod": "ring",
        "description": "Humus-rich earthworm castings improving soil cation exchange and microbial nutrient release.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Vermicompost",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "neem-cake",
        "name": "Cold-Pressed Neem Cake",
        "type": "organic",
        "grade": "4.5-1.0-1.5 (Organic)",
        "n": 4.5,
        "p2o5": 1.0,
        "k2o": 1.5,
        "packSizeKg": 25,
        "pricePerBagInr": 720,
        "targetNutrients": ["Nitrogen", "Soil Health"],
        "crops": ["eggplant", "tomato", "banana", "coffee", "cucumber"],
        "applicationMethod": "basal",
        "description": "Natural nitrification inhibitor and organic nitrogen supplement applied at planting.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Neem+Cake+Fertilizer",
        "isAffiliate": False,
        "status": "published",
    },
    {
        "id": "wood-ash",
        "name": "Sieved Hardwood Ash",
        "type": "organic",
        "grade": "0-1.5-5.0 + Ca (Organic)",
        "n": 0,
        "p2o5": 1.5,
        "k2o": 5.0,
        "packSizeKg": 25,
        "pricePerBagInr": 290,
        "targetNutrients": ["Potassium", "Calcium"],
        "crops": ["ashgourd", "bitter_gourd", "banana", "coffee", "eggplant"],
        "applicationMethod": "ring",
        "description": "Traditional alkaline potassium and calcium amendment for acidic beds.",
        "retailerLabel": "Order on BigHaat",
        "retailerUrl": "https://www.bighaat.com/search?q=Wood+Ash+Fertilizer",
        "isAffiliate": False,
        "status": "published",
    },
]

SEED_AUDIT: List[Dict[str, Any]] = [
    {
        "id": "aud-1",
        "actor": "Dr. Jyothika Menon",
        "actorRole": "admin",
        "action": "Published Catalogue",
        "target": "Potassium Sulfate (SOP)",
        "details": "Updated drip fertigation guidance for Tomato and Cucumber.",
        "timestamp": "2026-11-28T14:15:00",
    },
    {
        "id": "aud-2",
        "actor": "Arjun Nair",
        "actorRole": "farmer",
        "action": "Analyzed Leaf",
        "target": "Tomato · tomato__N_K (16).JPG",
        "details": "Top prediction: Nitrogen + Potassium (82.6% confidence).",
        "timestamp": "2026-11-28T15:18:04",
    },
    {
        "id": "aud-3",
        "actor": "Meera Deshmukh",
        "actorRole": "farmer",
        "action": "Analyzed Leaf",
        "target": "Coffee · Ca (3).jpg",
        "details": "Top prediction: Calcium (Ca) (91.1% confidence).",
        "timestamp": "2026-11-28T15:12:20",
    },
]


# ------------------------------------------------------------------ #
#  Image & Request Parsing Helpers                                     #
# ------------------------------------------------------------------ #

def _fit_display_image(img: Image.Image, max_side: int = 720) -> Image.Image:
    """Keep specimen images within a fast, crisp desktop resolution."""
    w, h = img.size
    if max(w, h) <= max_side:
        return img
    scale = max_side / float(max(w, h))
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    return img.resize((nw, nh), Image.LANCZOS)


def _save_png(img: Image.Image, path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, format="PNG")


def _render_ig_overlays(display_img: Image.Image, attr_map: np.ndarray) -> Tuple[Image.Image, Image.Image]:
    """Render pixel-aligned positive evidence and dark signed attribution PIL images."""
    disp_w, disp_h = display_img.size
    img_np = np.array(display_img) / 255.0

    pos = np.clip(attr_map, 0, None)
    p99 = float(np.percentile(pos, 99.2))
    pos = np.clip(pos / p99, 0.0, 1.0) if p99 > 1e-8 else np.zeros_like(pos)
    pos_img = Image.fromarray((pos * 255).astype(np.uint8))
    pos_resized = pos_img.resize((disp_w, disp_h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(radius=1.8))
    pos_smooth = np.array(pos_resized, dtype=np.float32) / 255.0
    if pos_smooth.max() > 1e-8:
        pos_smooth = pos_smooth / pos_smooth.max()

    pos_overlay_np = overlay_heatmap(img_np, pos_smooth, alpha=0.74, colormap="inferno", threshold=0.10)
    pos_overlay_pil = Image.fromarray((pos_overlay_np * 255).astype(np.uint8))

    # Signed RGB visualization resized cleanly to match specimen plate dimensions
    clip_val = max(float(np.percentile(np.abs(attr_map), 99.5)), 1e-8)
    norm_s = np.clip(attr_map / clip_val, -1.0, 1.0)
    signed_rgb = np.zeros((attr_map.shape[0], attr_map.shape[1], 3), dtype=np.float32)
    signed_rgb[:, :, 0] = 0.08 + 0.90 * np.clip(norm_s, 0.0, 1.0)
    signed_rgb[:, :, 1] = 0.10 + 0.38 * np.clip(norm_s, 0.0, 1.0) + 0.62 * np.clip(-norm_s, 0.0, 1.0)
    signed_rgb[:, :, 2] = 0.14 + 0.82 * np.clip(-norm_s, 0.0, 1.0)
    signed_pil = Image.fromarray((np.clip(signed_rgb, 0.0, 1.0) * 255).astype(np.uint8)).resize(
        (disp_w, disp_h), Image.BILINEAR
    )
    return pos_overlay_pil, signed_pil


def _parse_multipart(content_type: str, body: bytes) -> Dict[str, Any]:
    raw = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8") + body
    msg = BytesParser(policy=default_email_policy).parsebytes(raw)
    fields: Dict[str, Any] = {}
    for part in msg.iter_parts():
        name = part.get_param("name", header="content-disposition")
        if not name:
            continue
        filename = part.get_filename()
        payload = part.get_payload(decode=True) or b""
        if filename:
            fields[name] = {"filename": filename, "bytes": payload}
        else:
            fields[name] = payload.decode("utf-8", errors="replace")
    return fields


# ------------------------------------------------------------------ #
#  Persistent State Store & Server Entry Point                         #
# ------------------------------------------------------------------ #

def serve_api(
    crop_specs: Dict[str, Any],
    manager: Any,
    preprocess_fn: Any,
    predict_probs_fn: Any,
    nutrient_risks_fn: Any,
    device: torch.device,
    build_warning_fn: Optional[Any] = None,
    base_dir: Optional[str] = None,
    host: str = "127.0.0.1",
    port: int = 8000,
) -> None:
    """Start multi-threaded HTTP API & optional SPA server backed by app.py."""
    root_dir = base_dir or os.path.dirname(os.path.abspath(__file__))
    output_root = os.path.join(root_dir, "OUTPUT")
    state_file = os.path.join(output_root, "harita_backend_state.json")
    web_scans_dir = os.path.join(output_root, ".web_scans")
    dist_dir = os.path.join(root_dir, "FRONTEND", "dist")
    has_dist = os.path.isfile(os.path.join(dist_dir, "index.html"))

    os.makedirs(output_root, exist_ok=True)
    os.makedirs(web_scans_dir, exist_ok=True)

    infer_lock = threading.Lock()
    state_lock = threading.Lock()

    # Cache checkpoint class lists + disk weight counts cleanly without loading full models upfront
    crop_disk_meta: Dict[str, Dict[str, Any]] = {}
    for key, sp in crop_specs.items():
        classes: List[str] = []
        weights_count = 0
        labels_path = os.path.join(sp.model_dir, sp.labels_file or "labels.json")
        if sp.loader_kind == "effnetv2_single":
            weights_count = 1 if os.path.isfile(os.path.join(sp.model_dir, sp.model_file or "")) else 0
        else:
            weights_count = len(glob.glob(os.path.join(sp.model_dir, sp.default_pattern)))

        if os.path.isfile(labels_path):
            try:
                with open(labels_path, encoding="utf-8") as fh:
                    classes = json.load(fh)
            except Exception:
                classes = []
        elif sp.loader_kind == "timm_ckpt":
            ckpt_paths = sorted(Path(sp.model_dir).glob(sp.default_pattern))
            if ckpt_paths:
                try:
                    ck = torch.load(ckpt_paths[0], map_location="cpu", weights_only=True)
                    classes = list(ck.get("classes", []))
                except Exception:
                    classes = []
        if not classes:
            classes = list(get_all_recommendations(key).keys())

        crop_disk_meta[key] = {
            "classes": classes,
            "weightsCount": weights_count,
            "allWeightsCount": len(glob.glob(os.path.join(sp.model_dir, sp.all_pattern))) if sp.loader_kind == "timm_ckpt" else weights_count,
        }

    def _default_state() -> Dict[str, Any]:
        return {
            "users": copy.deepcopy(SEED_USERS),
            "products": copy.deepcopy(SEED_PRODUCTS),
            "customRecommendations": {},
            "settings": {
                "announcementBanner": "All 8 crop ensembles ready for desktop specimen inspection and Grad-CAM++ visualization.",
                "defaultUnit": "acre",
                "language": "EN",
                "pdfSettings": {
                    "brandName": "Fertileaf AI",
                    "reportSubtitle": "Botanical Nutrient Diagnosis & Precision Fertilizer Report",
                    "softwareDetails": "Fertileaf AI Agronomy Platform · Grad-CAM++ & Integrated Gradients",
                    "footerText": "Fertileaf AI Precision Agronomy Platform · 8-Crop Leaf Diagnostics & Nutrient Planner",
                    "advisoryNote": "Generated by Fertileaf AI Desktop Precision Agronomy Workbench (EffNetV2-S / ConvNeXt-Tiny 8-crop deep ensembles, Grad-CAM++, Integrated Gradients, and DAP 18% N-credit extension calculator). Verify persistent field deficiencies with a local agronomist or soil test before heavy commercial application.",
                    "watermarkEnabled": True,
                    "watermarkText": "FERTILEAF AI",
                    "watermarkOpacity": 0.055,
                },
                "landingSettings": {
                    "brandName": "Fertileaf AI",
                    "heroTitle": "Botanical precision for crop nutrient diagnosis.",
                    "heroSubtitle": "Inspect leaf specimens across eight crops with ranked confidence breakdowns, interactive Grad-CAM++ heatmaps, and field-ready fertilizer quantities.",
                    "primaryCtaLabel": "Open Farmer Workspace",
                    "secondaryCtaLabel": "Create account",
                    "stats": [
                        {"value": "8", "label": "Trained crop engines ready"},
                        {"value": "Grad-CAM++", "label": "Interactive leaf attention"},
                        {"value": "DAP Credit", "label": "Extension-grade calculator"},
                    ],
                    "confidenceEyebrow": "Ranked diagnostic confidence",
                    "confidenceTitle": "Ranked confidence in every diagnosis.",
                    "confidenceDescription": "Instead of guessing from a single label, both Farmer and Admin workspaces display the primary confidence score, ensemble agreement dots, and every candidate class ordered by rank.",
                    "confidenceBullets": [
                        "Top-1 through Top-N ranked probability bars",
                        "Combined Nitrogen & Potassium signal summaries",
                        "Honest dataset scope notes per crop",
                    ],
                    "workflowEyebrow": "Desktop diagnostic workflow",
                    "workflowTitle": "How a field diagnosis flows",
                    "workflowSubtitle": "Designed for rapid desktop leaf review connected directly to your Python app.py backend.",
                    "workflowSteps": [
                        {
                            "step": "01",
                            "title": "Select crop engine",
                            "detail": "Choose Rice, Banana, Ash Gourd, Bitter Gourd, Coffee, Cucumber, Eggplant, or Tomato.",
                        },
                        {
                            "step": "02",
                            "title": "Upload or pick sample",
                            "detail": "On-device brightness and blur inspection checks leaf clarity before running inference.",
                        },
                        {
                            "step": "03",
                            "title": "Inspect specimen plate",
                            "detail": "Slide between the raw leaf, Grad-CAM++ attention map, and Integrated Gradients evidence.",
                        },
                        {
                            "step": "04",
                            "title": "Compute plot bags",
                            "detail": "Convert kg/ha extension doses across hectares, acres, cents, or gunthas with DAP credit.",
                        },
                    ],
                    "ctaBannerTitle": "Ready to inspect your leaf specimens?",
                    "ctaBannerDescription": "Sign in as a Farmer for field scanning and plot bag calculation, or open the Admin console to run specimens across all 8 crop engines and manage fertilizer content.",
                    "ctaFarmerLabel": "Farmer login",
                    "ctaAdminLabel": "Admin login",
                },
            },
            "auditLog": copy.deepcopy(SEED_AUDIT),
            "scans": [],
            "feedbackByScanId": {},
        }

    def _merge_settings(defaults: Dict[str, Any], saved: Any) -> Dict[str, Any]:
        merged = copy.deepcopy(defaults)
        if not isinstance(saved, dict):
            return merged
        for sk, sv in saved.items():
            if sk in ("pdfSettings", "landingSettings") and isinstance(sv, dict) and isinstance(merged.get(sk), dict):
                merged[sk].update(sv)
            else:
                merged[sk] = sv

        pdf_cfg = merged.get("pdfSettings")
        if isinstance(pdf_cfg, dict):
            if pdf_cfg.get("brandName") == "Harita":
                pdf_cfg["brandName"] = "Fertileaf AI"
            if pdf_cfg.get("watermarkText") == "HARITA":
                pdf_cfg["watermarkText"] = "FERTILEAF AI"
            for fk in ("softwareDetails", "footerText", "advisoryNote"):
                if isinstance(pdf_cfg.get(fk), str) and "Harita" in pdf_cfg[fk]:
                    pdf_cfg[fk] = pdf_cfg[fk].replace("Harita", "Fertileaf AI")

        land_cfg = merged.get("landingSettings")
        if isinstance(land_cfg, dict):
            if land_cfg.get("brandName") == "Harita":
                land_cfg["brandName"] = "Fertileaf AI"
            for lk in ("heroSubtitle", "confidenceDescription", "workflowSubtitle"):
                if isinstance(land_cfg.get(lk), str) and "Harita " in land_cfg[lk]:
                    land_cfg[lk] = land_cfg[lk].replace("Harita ", "Fertileaf AI ")
        return merged

    def _load_state() -> Dict[str, Any]:
        if os.path.isfile(state_file):
            try:
                with open(state_file, encoding="utf-8") as fh:
                    raw = json.load(fh)
                base = _default_state()
                for k in base:
                    if k in raw:
                        if k == "settings":
                            base[k] = _merge_settings(base[k], raw[k])
                        elif k == "users" and isinstance(raw[k], list):
                            cleaned_users = []
                            for u in raw[k]:
                                if isinstance(u, dict):
                                    cu = dict(u)
                                    if isinstance(cu.get("contact"), str) and cu["contact"].endswith("@harita.farm"):
                                        cu["contact"] = cu["contact"].replace("@harita.farm", "@fertileaf.ai")
                                    cleaned_users.append(cu)
                            base[k] = cleaned_users
                        else:
                            base[k] = raw[k]
                return base
            except Exception:
                pass
        st = _default_state()
        _save_state(st)
        return st

    def _save_state(st: Dict[str, Any]) -> None:
        tmp_path = state_file + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as fh:
            json.dump(st, fh, indent=2)
        os.replace(tmp_path, state_file)

    state: Dict[str, Any] = _load_state()

    def _effective_recommendations_for_crop(st: Dict[str, Any], crop_key: str) -> Dict[str, Dict[str, str]]:
        merged = copy.deepcopy(get_all_recommendations(crop_key))
        overrides = st.get("customRecommendations", {}).get(crop_key, {})
        for cls_key, item in overrides.items():
            merged[cls_key] = copy.deepcopy(item)
        return merged

    def _effective_rec(st: Dict[str, Any], crop_key: str, cls_name: str) -> Dict[str, str]:
        overrides = st.get("customRecommendations", {}).get(crop_key, {})
        if cls_name in overrides:
            return copy.deepcopy(overrides[cls_name])
        return copy.deepcopy(get_recommendations(crop_key, cls_name))

    def _append_audit(
        st: Dict[str, Any],
        actor: str,
        actor_role: str,
        action: str,
        target: str,
        details: str,
    ) -> Dict[str, Any]:
        entry = {
            "id": f"aud-{uuid.uuid4().hex[:8]}",
            "actor": actor or "System",
            "actorRole": actor_role if actor_role in ("admin", "farmer") else "farmer",
            "action": action,
            "target": target,
            "details": details,
            "timestamp": datetime.now().isoformat(timespec="seconds"),
        }
        st["auditLog"].insert(0, entry)
        st["auditLog"] = st["auditLog"][:150]
        return entry

    def build_crop_payload(st: Dict[str, Any]) -> List[Dict[str, Any]]:
        out = []
        for key, sp in crop_specs.items():
            meta = crop_disk_meta[key]
            recs = _effective_recommendations_for_crop(st, key)
            samples = [os.path.basename(p) for p in list_input_images(sp.input_dir)]
            out.append({
                "key": sp.key,
                "displayName": sp.display_name,
                "status": "ready" if meta["weightsCount"] > 0 else "training",
                "hasHealthy": sp.has_healthy,
                "architectureLabel": sp.description.split("(")[0].strip() if sp.description else "Neural Ensemble",
                "weightsCount": meta["weightsCount"],
                "allWeightsCount": meta["allWeightsCount"],
                "supportsAllModels": meta["allWeightsCount"] > meta["weightsCount"],
                "supportsLrSwitch": sp.key == "eggplant" and bool(sp.alt_model_dir and os.path.isdir(sp.alt_model_dir)),
                "modelNote": sp.model_note,
                "description": sp.description,
                "classes": [{"raw": c, "label": pretty_class_name(c)} for c in meta["classes"]],
                "sampleImages": samples,
                "recommendations": recs,
            })
        return out

    def load_saved_history(st: Dict[str, Any]) -> List[Dict[str, Any]]:
        fb_map = st.get("feedbackByScanId", {})
        history: List[Dict[str, Any]] = []
        seen_ids = set()

        for sc in st.get("scans", []):
            item = copy.deepcopy(sc)
            if item["scanId"] in fb_map:
                item["farmerFeedback"] = fb_map[item["scanId"]]
            history.append(item)
            seen_ids.add(item["scanId"])

        for key, sp in crop_specs.items():
            report_path = os.path.join(sp.output_dir, f"{key}_report.json")
            if not os.path.isfile(report_path):
                continue
            try:
                with open(report_path, encoding="utf-8") as fh:
                    rep = json.load(fh)
                for idx, r in enumerate(rep.get("results", [])):
                    img_name = r.get("image", f"sample_{idx}.jpg")
                    base = os.path.splitext(img_name)[0]
                    scan_id = f"disk-{key}-{base}"
                    if scan_id in seen_ids:
                        continue
                    ranked = [
                        {
                            "rawClass": cls_key,
                            "label": pretty_class_name(cls_key),
                            "confidence": float(prob),
                            "isHealthy": cls_key.lower() == "healthy",
                            "recommendation": _effective_rec(st, key, cls_key),
                        }
                        for cls_key, prob in r.get("probabilities", {}).items()
                    ]
                    dash_file = f"{base}_dashboard.png"
                    focus = r.get("gradcam_focus", {})
                    sample_exists = os.path.isfile(os.path.join(sp.input_dir, img_name))
                    orig_url = f"/api/samples/{key}/{img_name}" if sample_exists else None
                    # Never overlay multi-panel dashboard figure directly onto single leaf canvas
                    item = {
                        "scanId": scan_id,
                        "crop": key,
                        "cropDisplay": sp.display_name,
                        "imageName": img_name,
                        "predictedClass": r.get("predicted_class", ""),
                        "predictedLabel": r.get("predicted_label", pretty_class_name(r.get("predicted_class", ""))),
                        "confidence": float(r.get("confidence", 0.0)),
                        "agreement": r.get("agreement", "1/1"),
                        "ranked": ranked,
                        "nutrientRisks": r.get("nutrient_risks", {}),
                        "gradcamFocus": focus,
                        "focusPoint": focus.get("focus_point", {"x": 0.5, "y": 0.5}),
                        "recommendation": r.get("recommendation", _effective_rec(st, key, r.get("predicted_class", ""))),
                        "modelNote": sp.model_note,
                        "modelInfo": rep.get("model_info"),
                        "warning": r.get("warning"),
                        "dashboardUrl": f"/api/output/{key}/{dash_file}" if os.path.isfile(os.path.join(sp.output_dir, dash_file)) else None,
                        "originalUrl": orig_url,
                        "gradcamOverlayUrl": orig_url,
                        "gradcamHeatmapUrl": None,
                        "igOverlayUrl": None,
                        "igSignedUrl": None,
                        "createdAt": rep.get("generated_at", datetime.now().isoformat(timespec="seconds")),
                    }
                    if scan_id in fb_map:
                        item["farmerFeedback"] = fb_map[scan_id]
                    history.append(item)
                    seen_ids.add(scan_id)
            except Exception:
                continue
        return history

    def _build_bootstrap_payload() -> Dict[str, Any]:
        with state_lock:
            recs_by_crop = {k: _effective_recommendations_for_crop(state, k) for k in crop_specs}
            crops_payload = build_crop_payload(state)
            scans_payload = load_saved_history(state)
            return {
                "health": {
                    "status": "ok",
                    "connected": True,
                    "device": device.type.upper(),
                    "cropsReady": sum(1 for c in crops_payload if c["status"] == "ready"),
                    "totalScans": len(scans_payload),
                    "totalUsers": len(state["users"]),
                },
                "crops": crops_payload,
                "scans": scans_payload,
                "state": {
                    "users": copy.deepcopy(state["users"]),
                    "products": copy.deepcopy(state["products"]),
                    "recommendations": recs_by_crop,
                    "auditLog": copy.deepcopy(state["auditLog"]),
                    "settings": copy.deepcopy(state["settings"]),
                },
            }

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            print(f"[API] {self.address_string()} - {format % args}")

        def _send_cors(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def _send_json(self, code: int, payload: Any) -> None:
            data = json.dumps(payload).encode("utf-8")
            self.send_response(code)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _send_file(self, filepath: str) -> None:
            if not os.path.isfile(filepath):
                self._send_json(404, {"error": "File not found"})
                return
            ctype, _ = mimetypes.guess_type(filepath)
            with open(filepath, "rb") as fh:
                data = fh.read()
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _read_json_body(self) -> Dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0:
                return {}
            if length > 25 * 1024 * 1024:
                raise ValueError("Request body exceeds 25 MB limit.")
            raw = self.rfile.read(length)
            return json.loads(raw.decode("utf-8"))

        def do_OPTIONS(self) -> None:
            self.send_response(204)
            self._send_cors()
            self.end_headers()

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = unquote(parsed.path)

            if path == "/api/health":
                with state_lock:
                    ready = sum(1 for m in crop_disk_meta.values() if m["weightsCount"] > 0)
                    total_users = len(state["users"])
                    total_scans = len(state["scans"])
                self._send_json(200, {
                    "status": "ok",
                    "device": device.type,
                    "cropsReady": ready or len(crop_specs),
                    "totalUsers": total_users,
                    "totalScans": total_scans,
                })
                return

            if path == "/api/bootstrap":
                self._send_json(200, _build_bootstrap_payload())
                return

            if path == "/api/crops":
                with state_lock:
                    self._send_json(200, {"crops": build_crop_payload(state)})
                return

            if path == "/api/history":
                with state_lock:
                    self._send_json(200, {"scans": load_saved_history(state)})
                return

            if path.startswith("/api/samples/"):
                parts = path[len("/api/samples/"):].split("/", 1)
                if len(parts) == 2 and parts[0] in crop_specs:
                    safe_name = os.path.basename(parts[1])
                    self._send_file(os.path.join(crop_specs[parts[0]].input_dir, safe_name))
                    return

            if path.startswith("/api/output/"):
                parts = path[len("/api/output/"):].split("/", 1)
                if len(parts) == 2 and parts[0] in crop_specs:
                    safe_name = os.path.basename(parts[1])
                    self._send_file(os.path.join(crop_specs[parts[0]].output_dir, safe_name))
                    return

            if path.startswith("/api/web_assets/"):
                parts = path[len("/api/web_assets/"):].split("/", 1)
                if len(parts) == 2:
                    scan_dir = os.path.basename(parts[0])
                    asset_name = os.path.basename(parts[1])
                    self._send_file(os.path.join(web_scans_dir, scan_dir, asset_name))
                    return

            # Optional single-server static SPA serving if FRONTEND/dist/ exists
            if not path.startswith("/api/") and has_dist:
                rel = path.lstrip("/")
                candidate = os.path.normpath(os.path.join(dist_dir, rel)) if rel else ""
                if rel and candidate.startswith(os.path.normpath(dist_dir)) and os.path.isfile(candidate):
                    self._send_file(candidate)
                    return
                self._send_file(os.path.join(dist_dir, "index.html"))
                return

            self._send_json(404, {"error": f"Unknown endpoint: {path}"})

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            path = unquote(parsed.path)

            if path == "/api/predict":
                self._handle_predict()
                return

            try:
                payload = self._read_json_body()
            except Exception as exc:
                self._send_json(400, {"error": f"Invalid JSON payload: {exc}"})
                return

            if path == "/api/auth/login":
                with state_lock:
                    user = None
                    if payload.get("userId"):
                        uid = str(payload["userId"])
                        user = next((u for u in state["users"] if u["id"] == uid), None)
                    else:
                        q = str(payload.get("contact", "")).strip().lower()
                        role_hint = payload.get("roleHint")
                        user = next(
                            (
                                u
                                for u in state["users"]
                                if u["contact"].strip().lower() == q
                                and (not role_hint or u["role"] == role_hint)
                            ),
                            None,
                        )
                    if not user:
                        self._send_json(404, {"error": "Account not found."})
                        return
                    user["lastActive"] = datetime.now().isoformat(timespec="seconds")
                    _append_audit(
                        state,
                        user["name"],
                        user["role"],
                        "Signed In",
                        user["name"],
                        f"Authenticated ({user['status']}) against app.py backend.",
                    )
                    _save_state(state)
                    self._send_json(200, {"user": copy.deepcopy(user)})
                return

            if path == "/api/auth/register":
                with state_lock:
                    crops = payload.get("crops") or ["rice"]
                    area_val = payload.get("areaValue")
                    plots = []
                    if area_val:
                        plots.append({
                            "id": f"plot-{uuid.uuid4().hex[:6]}",
                            "name": payload.get("plotName") or "Primary Plot",
                            "crop": crops[0],
                            "areaValue": float(area_val),
                            "unit": payload.get("unit") or "acre",
                        })
                    new_user = {
                        "id": f"usr-{uuid.uuid4().hex[:8]}",
                        "name": str(payload.get("name") or "New Farmer"),
                        "contact": str(payload.get("contact") or f"farmer-{uuid.uuid4().hex[:4]}@harita.farm"),
                        "role": "farmer",
                        "status": "pending",
                        "location": str(payload.get("location") or "India"),
                        "crops": crops,
                        "plots": plots,
                        "language": str(payload.get("language") or "EN"),
                        "lastActive": datetime.now().isoformat(timespec="seconds"),
                        "joinedAt": datetime.now().date().isoformat(),
                    }
                    state["users"].insert(0, new_user)
                    _append_audit(
                        state,
                        new_user["name"],
                        "farmer",
                        "Registered Account",
                        new_user["name"],
                        "New farmer registration pending admin approval.",
                    )
                    _save_state(state)
                    self._send_json(201, {"user": copy.deepcopy(new_user)})
                return

            if path == "/api/users":
                raw_user = payload.get("user") if isinstance(payload.get("user"), dict) else payload
                name = str(raw_user.get("name") or "").strip()
                contact = str(raw_user.get("contact") or "").strip()
                if not name or not contact:
                    self._send_json(400, {"error": "Name and contact are required."})
                    return
                with state_lock:
                    new_user = {
                        "id": str(raw_user.get("id") or f"usr-{uuid.uuid4().hex[:8]}"),
                        "name": name,
                        "contact": contact,
                        "role": str(raw_user.get("role") or "farmer"),
                        "status": str(raw_user.get("status") or "active"),
                        "location": str(raw_user.get("location") or "India").strip() or "India",
                        "crops": list(raw_user.get("crops") or ["rice"]),
                        "plots": list(raw_user.get("plots") or []),
                        "language": str(raw_user.get("language") or "EN"),
                        "lastActive": str(raw_user.get("lastActive") or datetime.now().isoformat(timespec="seconds")),
                        "joinedAt": str(raw_user.get("joinedAt") or datetime.now().date().isoformat()),
                        "notes": str(raw_user.get("notes") or ""),
                    }
                    state["users"].insert(0, new_user)
                    _append_audit(
                        state,
                        str(payload.get("actor") or "Admin"),
                        "admin",
                        "Created Account",
                        new_user["name"],
                        f"Added {new_user['role']} profile ({new_user['status']}).",
                    )
                    _save_state(state)
                    self._send_json(201, {"user": copy.deepcopy(new_user)})
                return

            if path.startswith("/api/users/") and path.endswith("/status"):
                uid = path[len("/api/users/"):-len("/status")].strip("/")
                status_val = payload.get("status")
                reason = payload.get("reason")
                with state_lock:
                    user = next((u for u in state["users"] if u["id"] == uid), None)
                    if not user:
                        self._send_json(404, {"error": "User not found."})
                        return
                    user["status"] = status_val
                    action = (
                        "Approved Account" if status_val == "active"
                        else "Suspended Account" if status_val == "suspended"
                        else "Updated Status"
                    )
                    _append_audit(
                        state,
                        str(payload.get("actor") or "Admin"),
                        "admin",
                        action,
                        user["name"],
                        str(reason or f"Account status changed to {status_val}."),
                    )
                    _save_state(state)
                    self._send_json(200, {"user": copy.deepcopy(user)})
                return

            if path.startswith("/api/users/") and path.endswith("/role"):
                uid = path[len("/api/users/"):-len("/role")].strip("/")
                role_val = payload.get("role")
                with state_lock:
                    user = next((u for u in state["users"] if u["id"] == uid), None)
                    if not user:
                        self._send_json(404, {"error": "User not found."})
                        return
                    user["role"] = role_val
                    _append_audit(
                        state,
                        str(payload.get("actor") or "Admin"),
                        "admin",
                        "Changed Role",
                        user["name"],
                        f"Role updated to {role_val}.",
                    )
                    _save_state(state)
                    self._send_json(200, {"user": copy.deepcopy(user)})
                return

            if path.startswith("/api/users/") and path.endswith("/plots"):
                uid = path[len("/api/users/"):-len("/plots")].strip("/")
                plot = payload.get("plot") or {}
                with state_lock:
                    user = next((u for u in state["users"] if u["id"] == uid), None)
                    if not user:
                        self._send_json(404, {"error": "User not found."})
                        return
                    user["plots"].append(plot)
                    _save_state(state)
                    self._send_json(200, {"user": copy.deepcopy(user)})
                return

            if path.startswith("/api/scans/") and path.endswith("/feedback"):
                scan_id = path[len("/api/scans/"):-len("/feedback")].strip("/")
                fb = {
                    "verdict": payload.get("verdict", "confirmed"),
                    "correctedLabel": payload.get("correctedLabel"),
                    "note": payload.get("note"),
                    "reviewedByAdmin": bool(payload.get("reviewedByAdmin", False)),
                }
                with state_lock:
                    state["feedbackByScanId"][scan_id] = fb
                    for sc in state["scans"]:
                        if sc["scanId"] == scan_id:
                            sc["farmerFeedback"] = fb
                    _append_audit(
                        state,
                        str(payload.get("actor") or "Field Operator"),
                        str(payload.get("actorRole") or "farmer"),
                        "Submitted Field Feedback",
                        scan_id,
                        "Confirmed result matched field leaf."
                        if fb["verdict"] == "confirmed"
                        else f"Noted alternate condition: {fb.get('correctedLabel')}",
                    )
                    _save_state(state)
                    self._send_json(200, {"ok": True, "farmerFeedback": fb})
                return

            if path == "/api/audit":
                with state_lock:
                    entry = _append_audit(
                        state,
                        str(payload.get("actor") or "System"),
                        str(payload.get("actorRole") or "farmer"),
                        str(payload.get("action") or "Activity"),
                        str(payload.get("target") or ""),
                        str(payload.get("details") or ""),
                    )
                    _save_state(state)
                    self._send_json(201, {"entry": entry})
                return

            self._send_json(404, {"error": f"Unknown endpoint: {path}"})

        def do_PUT(self) -> None:
            parsed = urlparse(self.path)
            path = unquote(parsed.path)
            try:
                payload = self._read_json_body()
            except Exception as exc:
                self._send_json(400, {"error": f"Invalid JSON payload: {exc}"})
                return

            if path == "/api/products":
                prod = payload.get("product") or payload
                with state_lock:
                    idx = next((i for i, p in enumerate(state["products"]) if p["id"] == prod["id"]), None)
                    if idx is not None:
                        state["products"][idx] = prod
                    else:
                        state["products"].insert(0, prod)
                    _append_audit(
                        state,
                        str(payload.get("actor") or "Admin"),
                        "admin",
                        "Saved Product",
                        prod.get("name", prod["id"]),
                        f"{prod.get('type')} · {prod.get('grade')} ({prod.get('status')}).",
                    )
                    _save_state(state)
                    self._send_json(200, {"product": prod})
                return

            if path.startswith("/api/recommendations/"):
                parts = path[len("/api/recommendations/"):].split("/", 1)
                if len(parts) == 2 and parts[0] in crop_specs:
                    crop_key, raw_cls = parts
                    item = payload.get("item") or payload
                    with state_lock:
                        state["customRecommendations"].setdefault(crop_key, {})[raw_cls] = item
                        _append_audit(
                            state,
                            str(payload.get("actor") or "Admin"),
                            "admin",
                            "Updated Recommendation",
                            f"{crop_specs[crop_key].display_name} · {raw_cls}",
                            "Saved updated treatment guidance.",
                        )
                        _save_state(state)
                        self._send_json(200, {"recommendation": item})
                    return

            if path == "/api/settings":
                with state_lock:
                    for key in (
                        "announcementBanner",
                        "defaultUnit",
                        "language",
                        "pdfSettings",
                        "landingSettings",
                    ):
                        if key in payload:
                            if key in ("pdfSettings", "landingSettings") and isinstance(payload[key], dict):
                                cur = state["settings"].get(key)
                                if isinstance(cur, dict):
                                    cur.update(payload[key])
                                else:
                                    state["settings"][key] = payload[key]
                            else:
                                state["settings"][key] = payload[key]
                    _append_audit(
                        state,
                        str(payload.get("actor") or "Admin"),
                        "admin",
                        "Updated Settings",
                        "Workspace Defaults",
                        f"Banner/unit/language saved ({state['settings']['defaultUnit']}, {state['settings']['language']}).",
                    )
                    _save_state(state)
                    self._send_json(200, {"settings": copy.deepcopy(state["settings"])})
                return

            if path.startswith("/api/users/"):
                rest = path[len("/api/users/"):].strip("/")
                parts = rest.split("/")
                if len(parts) == 3 and parts[1] == "plots":
                    uid, plot_id = parts[0], parts[2]
                    plot = payload.get("plot") if isinstance(payload.get("plot"), dict) else payload
                    with state_lock:
                        user = next((u for u in state["users"] if u["id"] == uid), None)
                        if not user:
                            self._send_json(404, {"error": "User not found."})
                            return
                        plots = user.setdefault("plots", [])
                        idx = next((i for i, p in enumerate(plots) if p.get("id") == plot_id), None)
                        if idx is not None:
                            plots[idx] = {**plots[idx], **plot, "id": plot_id}
                        else:
                            plots.append({**plot, "id": plot_id})
                        _save_state(state)
                        self._send_json(200, {"user": copy.deepcopy(user)})
                    return

                if len(parts) == 1 and parts[0]:
                    uid = parts[0]
                    patch = payload.get("patch") if isinstance(payload.get("patch"), dict) else payload
                    with state_lock:
                        user = next((u for u in state["users"] if u["id"] == uid), None)
                        if not user:
                            self._send_json(404, {"error": "User not found."})
                            return
                        old_name = user.get("name", "")
                        editable_fields = (
                            "name",
                            "contact",
                            "location",
                            "language",
                            "crops",
                            "plots",
                            "notes",
                            "role",
                            "status",
                        )
                        for fk in editable_fields:
                            if fk in patch and patch[fk] is not None:
                                if fk in ("name", "contact", "location", "language"):
                                    val = str(patch[fk]).strip()
                                    if fk in ("name", "contact") and not val:
                                        self._send_json(400, {"error": f"{fk.capitalize()} cannot be empty."})
                                        return
                                    user[fk] = val
                                elif fk == "notes":
                                    user[fk] = str(patch[fk])
                                else:
                                    user[fk] = patch[fk]
                        new_name = user.get("name", "")
                        if old_name and new_name and old_name != new_name:
                            for sc in state.get("scans", []):
                                if sc.get("farmerName") == old_name:
                                    sc["farmerName"] = new_name
                        _append_audit(
                            state,
                            str(payload.get("actor") or new_name or "System"),
                            str(payload.get("actorRole") or user.get("role") or "farmer"),
                            "Updated Profile",
                            new_name or uid,
                            f"Updated profile details ({user.get('role', 'farmer')} · {user.get('location', '')}).",
                        )
                        _save_state(state)
                        self._send_json(200, {"user": copy.deepcopy(user)})
                    return

            self._send_json(404, {"error": f"Unknown endpoint: {path}"})

        def do_DELETE(self) -> None:
            parsed = urlparse(self.path)
            path = unquote(parsed.path)

            if path.startswith("/api/products/"):
                prod_id = path[len("/api/products/"):].strip("/")
                with state_lock:
                    found = next((p for p in state["products"] if p["id"] == prod_id), None)
                    state["products"] = [p for p in state["products"] if p["id"] != prod_id]
                    _append_audit(
                        state,
                        "Admin",
                        "admin",
                        "Removed Product",
                        found["name"] if found else prod_id,
                        "Deleted from fertilizer catalogue.",
                    )
                    _save_state(state)
                    self._send_json(200, {"ok": True})
                return

            if path.startswith("/api/users/"):
                rest = path[len("/api/users/"):].strip("/")
                parts = rest.split("/")
                if len(parts) == 3 and parts[1] == "plots":
                    uid, plot_id = parts[0], parts[2]
                    with state_lock:
                        user = next((u for u in state["users"] if u["id"] == uid), None)
                        if not user:
                            self._send_json(404, {"error": "User not found."})
                            return
                        user["plots"] = [p for p in user.get("plots", []) if p.get("id") != plot_id]
                        _save_state(state)
                        self._send_json(200, {"user": copy.deepcopy(user)})
                    return

                if len(parts) == 1 and parts[0]:
                    uid = parts[0]
                    with state_lock:
                        found = next((u for u in state["users"] if u["id"] == uid), None)
                        state["users"] = [u for u in state["users"] if u["id"] != uid]
                        _append_audit(
                            state,
                            "Admin",
                            "admin",
                            "Removed Account",
                            found.get("name", uid) if found else uid,
                            "Deleted user profile from directory.",
                        )
                        _save_state(state)
                        self._send_json(200, {"ok": True})
                    return

            self._send_json(404, {"error": f"Unknown endpoint: {path}"})

        def _handle_predict(self) -> None:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 25 * 1024 * 1024:
                self._send_json(400, {"error": "Invalid or oversized payload (max 25 MB)."})
                return

            body = self.rfile.read(length)
            ctype = self.headers.get("Content-Type", "")
            tmp_path: Optional[str] = None

            try:
                if "multipart/form-data" in ctype:
                    fields = _parse_multipart(ctype, body)
                    crop_key = str(fields.get("crop", "")).strip()
                    include_ig = str(fields.get("includeIg", "true")).lower() != "false"
                    cam_method = str(fields.get("camMethod", "gradcam++")).strip() or "gradcam++"
                    all_models = str(fields.get("allModels", "false")).lower() == "true"
                    model_variant = fields.get("modelVariant") or None
                    eggplant_lr = str(fields.get("eggplantLr", "5e-05"))
                    farmer_name = fields.get("farmerName") or "Field Operator"
                    plot_name = fields.get("plotName") or "Desktop Specimen"
                    actor_role = fields.get("actorRole") or "farmer"
                    file_part = fields.get("file")
                    sample_name = fields.get("sampleName")
                else:
                    payload = json.loads(body.decode("utf-8"))
                    crop_key = str(payload.get("crop", "")).strip()
                    include_ig = bool(payload.get("includeIg", True))
                    cam_method = str(payload.get("camMethod", "gradcam++")).strip() or "gradcam++"
                    all_models = bool(payload.get("allModels", False))
                    model_variant = payload.get("modelVariant") or None
                    eggplant_lr = str(payload.get("eggplantLr", "5e-05"))
                    farmer_name = str(payload.get("farmerName") or "Field Operator")
                    plot_name = str(payload.get("plotName") or "Desktop Specimen")
                    actor_role = str(payload.get("actorRole") or "farmer")
                    sample_name = payload.get("sampleName")
                    file_part = None
                    if payload.get("imageBase64"):
                        raw_b64 = payload["imageBase64"].split(",")[-1]
                        file_part = {
                            "filename": payload.get("filename", "leaf.jpg"),
                            "bytes": base64.b64decode(raw_b64),
                        }

                if crop_key not in crop_specs:
                    self._send_json(400, {"error": f"Unsupported crop '{crop_key}'."})
                    return

                spec = crop_specs[crop_key]

                if sample_name:
                    safe_sample = os.path.basename(str(sample_name))
                    img_path = os.path.join(spec.input_dir, safe_sample)
                    if not os.path.isfile(img_path):
                        self._send_json(404, {"error": f"Sample image '{safe_sample}' not found."})
                        return
                    img_name = safe_sample
                elif isinstance(file_part, dict):
                    img_name = os.path.basename(file_part["filename"]) or "leaf.jpg"
                    suffix = os.path.splitext(img_name)[1] or ".jpg"
                    fd, tmp_path = tempfile.mkstemp(suffix=suffix)
                    with os.fdopen(fd, "wb") as tfh:
                        tfh.write(file_part["bytes"])
                    img_path = tmp_path
                else:
                    self._send_json(400, {"error": "Provide an image file or sampleName."})
                    return

                with infer_lock:
                    bundle = manager.get(
                        spec,
                        model_variant=model_variant,
                        all_models=all_models,
                        eggplant_lr=eggplant_lr,
                    )
                    models = bundle.models
                    class_names = bundle.class_names

                    img_preprocessed = preprocess_fn(img_path, spec, bundle.cache_wh)
                    input_tensor = bundle.transform(img_preprocessed).unsqueeze(0).to(device)
                    mean_probs, per_model_probs = predict_probs_fn(
                        models, input_tensor, device, tta_mode=spec.tta_mode
                    )
                    ranked_pairs = sorted(
                        zip(class_names, mean_probs.tolist()),
                        key=lambda t: t[1],
                        reverse=True,
                    )
                    top_class, top_prob = ranked_pairs[0]
                    votes = int((per_model_probs.argmax(axis=1) == class_names.index(top_class)).sum())
                    warning_msg = build_warning_fn(ranked_pairs, spec) if build_warning_fn else None

                    gradcam_engine = EnsembleGradCAM(
                        models,
                        method=cam_method if cam_method in ("gradcam", "gradcam++") else "gradcam++",
                        smooth_flip=True,
                    )
                    try:
                        top_n = min(3, len(ranked_pairs))
                        cam_maps = {
                            c: gradcam_engine.generate(input_tensor, class_names.index(c))
                            for c, _ in ranked_pairs[:top_n]
                        }
                        _ = create_combined_heatmap(cam_maps, ranked_pairs[:top_n])
                    finally:
                        gradcam_engine.remove_hooks()

                    top_cam = cam_maps[top_class]
                    focus_stats = analyze_cam_focus(top_cam)

                    # Normalize display size so every layer shares pixel-exact desktop alignment
                    disp_img = _fit_display_image(img_preprocessed, max_side=720)
                    disp_w, disp_h = disp_img.size
                    img_np = np.array(disp_img) / 255.0
                    overlay_np = overlay_heatmap(img_np, top_cam, alpha=0.62, colormap="turbo", threshold=0.14)
                    overlay_pil = Image.fromarray((overlay_np * 255).astype(np.uint8))
                    rgba_pil = render_heatmap_rgba(top_cam, (disp_w, disp_h), colormap="turbo", threshold=0.14)

                    ig_overlay_pil = None
                    ig_signed_pil = None
                    if include_ig:
                        ig_model = EnsembleModel(models).to(device).eval()
                        steps = 18 if len(models) > 1 else 32
                        attr_map = compute_integrated_gradients(
                            ig_model,
                            input_tensor,
                            class_names.index(top_class),
                            n_steps=steps,
                            device=device,
                            batch_size=4,
                        )
                        ig_overlay_pil, ig_signed_pil = _render_ig_overlays(disp_img, attr_map)

                    scan_id = f"live-{uuid.uuid4().hex[:10]}"
                    scan_dir = os.path.join(web_scans_dir, scan_id)
                    _save_png(disp_img, os.path.join(scan_dir, "orig.png"))
                    _save_png(overlay_pil, os.path.join(scan_dir, "cam_overlay.png"))
                    _save_png(rgba_pil, os.path.join(scan_dir, "cam_rgba.png"))
                    ig_overlay_url = None
                    ig_signed_url = None
                    if ig_overlay_pil is not None and ig_signed_pil is not None:
                        _save_png(ig_overlay_pil, os.path.join(scan_dir, "ig_overlay.png"))
                        _save_png(ig_signed_pil, os.path.join(scan_dir, "ig_signed.png"))
                        ig_overlay_url = f"/api/web_assets/{scan_id}/ig_overlay.png"
                        ig_signed_url = f"/api/web_assets/{scan_id}/ig_signed.png"

                with state_lock:
                    ranked_payload = [
                        {
                            "rawClass": cls_key,
                            "label": pretty_class_name(cls_key),
                            "confidence": round(float(prob), 4),
                            "isHealthy": cls_key.lower() == "healthy",
                            "recommendation": _effective_rec(state, spec.key, cls_key),
                        }
                        for cls_key, prob in ranked_pairs
                    ]
                    nutrient_risks = nutrient_risks_fn(class_names, mean_probs)
                    top_rec = _effective_rec(state, spec.key, top_class)

                    scan_record = {
                        "scanId": scan_id,
                        "crop": spec.key,
                        "cropDisplay": spec.display_name,
                        "imageName": img_name,
                        "predictedClass": top_class,
                        "predictedLabel": pretty_class_name(top_class),
                        "confidence": round(float(top_prob), 4),
                        "agreement": f"{votes}/{len(models)}",
                        "votes": {"agree": votes, "of": len(models)},
                        "ranked": ranked_payload,
                        "nutrientRisks": {k: round(float(v), 2) for k, v in nutrient_risks.items()},
                        "gradcamFocus": focus_stats,
                        "focusPoint": focus_stats.get("focus_point", {"x": 0.5, "y": 0.5}),
                        "recommendation": top_rec,
                        "modelNote": spec.model_note,
                        "modelInfo": bundle.model_info,
                        "warning": warning_msg,
                        "originalUrl": f"/api/web_assets/{scan_id}/orig.png",
                        "gradcamOverlayUrl": f"/api/web_assets/{scan_id}/cam_overlay.png",
                        "gradcamHeatmapUrl": f"/api/web_assets/{scan_id}/cam_rgba.png",
                        "igOverlayUrl": ig_overlay_url,
                        "igSignedUrl": ig_signed_url,
                        "farmerName": farmer_name,
                        "plotName": plot_name,
                        "createdAt": datetime.now().isoformat(timespec="seconds"),
                    }

                    state["scans"].insert(0, scan_record)
                    state["scans"] = state["scans"][:60]
                    _append_audit(
                        state,
                        farmer_name,
                        actor_role,
                        "Analyzed Leaf",
                        f"{spec.display_name} · {img_name}",
                        f"Top prediction: {scan_record['predictedLabel']} ({top_prob * 100:.1f}% confidence via {bundle.model_info}).",
                    )
                    _save_state(state)

                self._send_json(200, scan_record)
            except Exception as exc:
                self._send_json(500, {"error": f"Prediction failed: {exc}"})
            finally:
                if tmp_path and os.path.exists(tmp_path):
                    try:
                        os.remove(tmp_path)
                    except OSError:
                        pass

    server = ThreadingHTTPServer((host, port), Handler)
    print(f"Fertileaf AI backend server listening on http://{host}:{port} (device: {device})")
    print("API routes: /api/health, /api/bootstrap, /api/crops, /api/history, /api/predict")
    if has_dist:
        print(f"Serving built React frontend from: {dist_dir} -> open http://{host}:{port}")
    else:
        print("Dev tip: run `npm run dev` inside FRONTEND/ (Vite proxies /api -> http://127.0.0.1:%d)" % port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Fertileaf AI server.")
    finally:
        server.server_close()
