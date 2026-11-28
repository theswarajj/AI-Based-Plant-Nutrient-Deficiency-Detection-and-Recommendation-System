# 🌱 AI-Based Plant Nutrient Deficiency Detection and Recommendation System (Fertileaf AI)

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg?logo=python&logoColor=white)](https://www.python.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.5%2B-ee4c2c.svg?logo=pytorch&logoColor=white)](https://pytorch.org/)
[![Backbones](https://img.shields.io/badge/Backbones-EfficientNetV2--S%20%7C%20ConvNeXt%20%7C%20EffNet--B3-brightgreen.svg)](https://github.com/huggingface/pytorch-image-models)
[![Explainable AI](https://img.shields.io/badge/XAI-Grad--CAM%2B%2B%20%7C%20Integrated%20Gradients-orange.svg)](https://arxiv.org/abs/1710.11063)
[![Frontend](https://img.shields.io/badge/Web%20Portal-React%2018%20%7C%20Vite%206%20%7C%20TypeScript-61dafb.svg?logo=react&logoColor=black)](https://react.dev/)
[![Status](https://img.shields.io/badge/Status-Completed%20(8%20Crops%20%2B%20Full--Stack%20Platform)-success.svg)](#-project-completion-overview)

> **An end-to-end intelligent precision agriculture platform that diagnoses single-leaf nutrient deficiencies across 8 crop species using dedicated deep learning models & 5-fold ensembles (`EfficientNetV2-S`, `ConvNeXt-Tiny`, `ConvNeXt-Small`, and `EfficientNet-B3`), explains every decision with dual Explainable AI (`Grad-CAM++` & `Integrated Gradients`), synthesizes clinical-grade visual diagnostic dashboards, and delivers a full-stack dual-role React web workbench (`Fertileaf AI`) with an extension-grade fertilizer dosage calculator (including DAP 18% N-credit), PDF reports, and direct supplier procurement links.**

---

## 📌 Table of Contents
1. [Project Overview & Philosophy](#-project-overview--philosophy)
2. [Key Highlights & Capabilities](#-key-highlights--capabilities)
3. [Project Completion Overview](#-project-completion-overview)
4. [Supported Crops & Dataset Inventory (All 8 Crops)](#-supported-crops--dataset-inventory-all-8-crops)
5. [Data Engineering & Preprocessing Strategies](#-data-engineering--preprocessing-strategies)
6. [Deep Learning Architectures & Training Strategies](#-deep-learning-architectures--training-strategies)
7. [Explainable AI (XAI) & Diagnostic Dashboards](#-explainable-ai-xai--diagnostic-dashboards)
8. [Visual Showcase: Diagnostic Dashboards & Attributions](#-visual-showcase-diagnostic-dashboards--attributions)
9. [Agronomic Recommendation & Fertilizer Dosage Engine](#-agronomic-recommendation--fertilizer-dosage-engine)
10. [Full-Stack Platform Architecture (Fertileaf AI Web Portal)](#-full-stack-platform-architecture-fertileaf-ai-web-portal)
11. [Repository Layout](#-repository-layout)
12. [Installation & Getting Started](#-installation--getting-started)
13. [Running Inference, CLI & Full-Stack Web Workbench](#-running-inference-cli--full-stack-web-workbench)
14. [How to Reproduce Preprocessing & Training](#-how-to-reproduce-preprocessing--training)
15. [Author & Acknowledgments](#-author--acknowledgments)

---

## 🔬 Project Overview & Philosophy

Nutrient deficiencies in agricultural crops cause severe yield loss when diagnosed late or mistaken for fungal or pest damage. Traditional diagnosis relies either on slow laboratory soil/tissue testing or subjective visual field scouting.

This project implements an **agronomy-first, explainable, species-modular AI diagnostic system**:
- **Species-Independent Model Architecture**: Instead of pooling all crops into a single monolithic classifier (which causes cross-species background bias and incompatible label spaces), each of the **8 crop species** has its own dedicated preprocessing pipeline, backbone family, and calibrated inference configuration inside [`FINAL_PROJECT/app.py`](FINAL_PROJECT/app.py).
- **Dual Explainable AI (XAI)**:
  1. **Grad-CAM++ / Grad-CAM** (`EnsembleGradCAM` in [`FINAL_PROJECT/utils/gradcam.py`](FINAL_PROJECT/utils/gradcam.py)) for spatial symptom localization (verifying veins, margins, tips, or interveinal chlorosis) with quantitative focus area & zone analytics.
  2. **Integrated Gradients** (`compute_integrated_gradients`) for pixel-level signed and positive symptom attributions.
- **Clinical Dashboards & Calibrated Guardrails**: Generates dark-themed composite PNG dashboards, JSON/CSV/TXT reports, and domain-calibrated reliability warnings (`LOW CONFIDENCE`, `UNCERTAIN` confusable-pair alerts, and combined `N` / `K` risk summaries).
- **Full-Stack Dual-Role Workbench (`Fertileaf AI`)**: A React 18 + TypeScript + Vite web application ([`FINAL_PROJECT/FRONTEND/`](FINAL_PROJECT/FRONTEND/)) connected to a zero-dependency Python stdlib HTTP API ([`FINAL_PROJECT/web_api.py`](FINAL_PROJECT/web_api.py)) serving both **Farmers** (leaf scanning, Specimen Plate XAI inspection, multi-unit land fertilizer calculator with DAP credit, PDF export, procurement links) and **Admins** (farmer approvals, user management, 8-crop live workbench, fertilizer catalogue CRUD, recommendation editor, audit logs, and white-label PDF/landing customization).

---

## ⚡ Key Highlights & Capabilities

- 🌿 **8 Independent Crop Engines**: Rice (`3` classes), Banana (`8`), Ash Gourd (`7`), Bitter Gourd (`6`), Coffee (`9`), Cucumber (`4`), Eggplant (`4`), and Tomato (`4`) — all verified `READY` in `FINAL_PROJECT/app.py --status`.
- 🧠 **Tailored Vision Backbones**: Uses `tf_efficientnetv2_s.in21k_ft_in1k` for 5 crops (single-split and 5-fold CV) and upgrades smaller/high-resolution or multi-micronutrient crops (`COFFEE`, `cucumber`, `tomato`) to 5-fold `ConvNeXt-Tiny`, `ConvNeXt-Small`, and `EfficientNet-B3` ensembles with `ModelEmaV2`, `Mixup`/`CutMix`, and 4-view flip TTA.
- 🧹 **Leakage-Free Preprocessing**: Exact MD5 deduplication, cross-class label conflict removal, `64-bit dHash` perceptual near-duplicate clustering via Union-Find, EXIF orientation correction, and crop-aware geometry (`384×384` / `512×512` padded squares vs native `4:3` `640×480` landscape for Coffee).
- 🎨 **Color-Preserving Augmentations**: Strictly omits hue/saturation jitter across all 8 pipelines so physiological chlorophyll, purpling, and necrotic hues remain intact.
- 🔍 **Dual XAI & Interactive Specimen Plate**: Desktop web workbench features split raw-vs-heatmap slider, opacity control, Integrated Gradients positive/signed maps, synchronized zoom/pan, keyboard shortcuts, and focus callouts.
- 🧮 **Extension-Grade Fertilizer & DAP N-Credit Engine**: Converts `kg/ha` extension schedules across `ha`, `acre`, `cent`, `guntha`, and `m²`, scales intensity from Grad-CAM++ leaf coverage, subtracts DAP's `18%` starter nitrogen credit before sizing Urea bags, estimates INR costs, splits basal/top-dress schedules, and exports A4 multi-page PDF reports.

---

## 📈 Project Completion Overview

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                         FINAL PROJECT COMPLETION STATUS                      │
├──────────────────────────────────────────────────────────────────────────────┤
│  [========================================================================]  │
│        All 8 Crop Models + Dual XAI + Full-Stack Fertileaf AI Complete       │
└──────────────────────────────────────────────────────────────────────────────┘
```

| Workstream | Scope Delivered | Status | Key Modules |
|:---|:---|:---:|:---|
| **Group A Crops (`EfficientNetV2-S`)** | Ash Gourd, Banana, Bitter Gourd, Rice, Eggplant (5-fold CV + LR ablation) | ✅ Completed | `ashgourd/`, `banana/`, `bitter_gourd/`, `RICE/`, `egg_plant/` |
| **Group B Crops (`ConvNeXt` / `EffNet-B3`)** | Coffee (9-class `ConvNeXt-Small/Tiny`), Cucumber (`ConvNeXt-Tiny/EffNet-B3`), Tomato (`ConvNeXt-Tiny`) | ✅ Completed | `COFFEE/`, `cucumber/`, `tomato/` |
| **Unified CLI & XAI Engine** | `CropSpec` registry, `ModelManager`, `Grad-CAM++`, `Integrated Gradients`, clinical dashboards | ✅ Completed | `FINAL_PROJECT/app.py`, `FINAL_PROJECT/utils/*`, `FINAL_PROJECT/run_*.py` |
| **Full-Stack Web Platform** | Python stdlib JSON API + React 18 / Vite 6 / TS dual-role Farmer & Admin portal + PDF export | ✅ Completed | `FINAL_PROJECT/web_api.py`, `FINAL_PROJECT/FRONTEND/` |

---

## 🌾 Supported Crops & Dataset Inventory (All 8 Crops)

| Crop Species | Training Folder | `FINAL_PROJECT` Model Folder | Raw Images | Clean Used Images | Classes Trained | Healthy Class? | Exclusions / Data Hygiene Notes |
|:---|:---|:---|:---:|:---:|:---|:---:|:---|
| **Banana** | `banana/` | `trained_model_banana/` | 3,100 (`RAW`) | 2,983 trained (`3,007` pre-excl.) | **8**: `Boron`, `Calcium`, `Healthy`, `Iron`, `Magnesium`, `Potassium`, `Sulphur`, `Zinc` | Yes | Pre-augmented folder ignored; `7` exact dups & `86` label conflicts dropped; `Manganese` (`24` total) excluded at training |
| **Rice** | `RICE/` | `trained_model_rice/` | 1,156 | 1,156 (`808 / 174 / 174`) | **3**: `Nitrogen`, `Phosphorus`, `Potassium` | **No** | `9` dHash near-duplicate pairs grouped inside same splits |
| **Ash Gourd** | `ashgourd/` | `trained_model_ashgourd/` | 997 (`OLID I`) | 997 (`694 / 152 / 151`) | **7**: `Healthy`, `Nitrogen`, `Nitrogen_Magnesium`, `Nitrogen_Potassium`, `Potassium`, `Potassium_Magnesium`, `Powdery_Mildew` | Yes | Filtered strictly for `ash_gourd_*` in multi-crop OLID I directory; includes fungal `Powdery_Mildew` |
| **Coffee** | `COFFEE/` | `models_coffee/` | 1,006 (`CoLeaf-DB`) | 960 (`CACHE/`) | **9**: `boron-B`, `calcium-Ca`, `iron-Fe`, `magnesium-Mg`, `manganese-Mn`, `more-deficiencies`, `nitrogen-N`, `phosphorus-P`, `potasium-K` | **No** | `healthy` (`6` images) excluded; `7` cross-class conflicts (Fe/Mg/Mn) & duplicates dropped |
| **Bitter Gourd** | `bitter_gourd/` | `trained_model_bitter_gourd/` | 667 (`OLID I`) | 667 (`464 / 103 / 100`) | **6**: `Healthy`, `Nitrogen`, `Nitrogen_Magnesium`, `Nitrogen_Potassium`, `Potassium`, `Potassium_Magnesium` | Yes | Disease/pest folders (`DM`, `JAS`, `LS`) excluded prior to scanning |
| **Eggplant** | `egg_plant/` | `trained_model_cv_lr5e-05_eggplant/` | 371 (`OLID I`) | 369 (`313` CV + `56` test) | **4**: `Healthy`, `Nitrogen`, `Nitrogen_Potassium`, `Potassium` | Yes | Insect folders (`EB`, `FB`, `JAS`, `MIT`, `MIT_EB`) excluded; `2` conflict images dropped |
| **Tomato** | `tomato/` | `model_tomato/` | 359 (`OLID I`) | 353 (`CACHE_512/`) | **4**: `healthy`, `K`, `N`, `N_K` | Yes | Exact duplicates & cross-class conflicts dropped |
| **Cucumber** | `cucumber/` | `models_cucumber/` | 249 | 248 (`CACHE_512/` & `PROCESSED/`) | **4**: `healthy`, `K`, `N`, `N_K` | Yes | `1` exact duplicate dropped |

---

## 🛠️ Data Engineering & Preprocessing Strategies

Across the 8 crop folders, **two distinct leakage-free preprocessing pipelines** were engineered to match dataset size, folder taxonomy, and native camera geometry:

```mermaid
flowchart TD
    A["Raw Crop Leaf Datasets"] --> B["1. Source Filtering & Domain Scope<br/>(Prefix filters, RAW-only Banana, nutrient-only Eggplant/Bitter Gourd)"]
    B --> C["2. Integrity & EXIF Orientation<br/>(PIL Image.verify + exif_transpose + RGB)"]
    C --> D["3. MD5 Deduplication & Conflict Purge<br/>(Drop identical files across conflicting classes)"]

    D --> E1["Strategy A: 70/15/15 Split Crops<br/>(Rice, Banana, Ash Gourd, Bitter Gourd, Eggplant)"]
    D --> E2["Strategy B: 5-Fold Cached CV Crops<br/>(Coffee, Cucumber, Tomato)"]

    E1 --> F1["4A. 64-bit dHash + Union-Find Grouping<br/>(Hamming <= 4 clustered into same split)"]
    F1 --> G1["5A. Group-Aware Stratified 70/15/15 Split<br/>(Saved to processed/ + split_report.json)"]
    G1 --> H1["6A. Aspect-Preserving Square Padding (384x384)"]

    E2 --> F2["4B. Crop-Specific Geometry Caching<br/>(Coffee: 90° rotate -> 640x480 4:3;<br/>Cucumber & Tomato: 512x512 square pad)"]
    F2 --> G2["5B. 5-Fold Stratified Cross-Validation<br/>(Out-of-fold evaluation across 100% of clean images)"]

    H1 --> I["7. Color-Preserving Training Augmentation<br/>(Flips, Rotation, Crop, Brightness/Contrast ONLY — NO Hue/Sat Jitter)"]
    G2 --> I
```

### Strategy A — Leakage-Free 70/15/15 Split with `dHash` Clustering (`RICE`, `banana`, `ashgourd`, `bitter_gourd`, `egg_plant`)
Implemented in each crop's `preprocess.py` with full audit output in `processed/split_report.json`:
1. **Strict Raw-Source & Domain Filtering**:
   - **Banana**: Explicitly targets `Nutrient Deficient RAW Images of Banana Leaves` and ignores the dataset's pre-generated `Augmented Images` folder so synthetic rotations/flips never leak across `train`/`val`/`test`.
   - **Multi-Crop OLID I Filtering**: `ashgourd/preprocess.py` and `bitter_gourd/preprocess.py` filter only matching prefix folders (`ash_gourd_*`, `bitter_gourd_*`), normalizing double-underscore naming (`ash_gourd__K_Mg` → `Potassium_Magnesium`).
   - **Nutrient-Only Focus**: `bitter_gourd/preprocess.py` excludes `DM`, `JAS`, `LS`; `egg_plant/preprocess.py` excludes `EB`, `FB`, `JAS`, `MIT`, `MIT_EB`.
2. **Corruption Screening & EXIF Normalization**: `Image.verify()` skips broken images; `ImageOps.exif_transpose()` fixes phone rotation before RGB conversion.
3. **Exact MD5 Deduplication & Cross-Class Conflict Removal**: Exact intra-class duplicates keep one copy (`banana`: 7 removed); files appearing in multiple conflicting classes are dropped completely (`banana`: 86 dropped; `egg_plant`: 2 dropped).
4. **Perceptual `dHash` Clustering (`UnionFind`)**: Computes a 64-bit horizontal gradient hash on `9×8` grayscale images (`LANCZOS`) and links pairs with Hamming distance $\le 4$ (`RICE`: 9 pairs, `banana`: 12 pairs, `ashgourd`: 1 pair, `bitter_gourd`: 1 pair, `egg_plant`: 0 pairs). Each cluster is kept intact inside one split.
5. **Group-Aware Stratified Split & Square Padding**: Clusters are shuffled (`SEED=42`), sorted largest-first, and assigned greedily to the split furthest below its `70/15/15` quota, then padded with black borders via `ImageOps.contain` to `384×384` (JPEG quality 95).

### Strategy B — High-Resolution Cached 5-Fold CV (`COFFEE`, `cucumber`, `tomato`)
Implemented in `COFFEE/train.py`, `cucumber/cv_train.py`, and `tomato/train.py` (alongside dataset audit tools `COFFEE/insepect_dataset.py`, `tomato/inspect_tomato.py`, and single-split `cucumber/preprocess.py`):
1. **Aspect-Ratio Optimization**:
   - **Coffee (`load_landscape`)**: CoLeaf-DB images are `4000×3000` or `3000×4000` (`4:3`). Portrait images are rotated 90° to landscape and cached directly at `640×480` (`CACHE/`) and trained at `512×384`, avoiding wasted black padding bars.
   - **Cucumber & Tomato (`load_square`)**: Square-padded on black `(0, 0, 0)` canvas, cached once at `512×512` (`CACHE_512/`), and trained at `448×448` to preserve subtle foliar chlorosis and necrotic edges.
2. **MD5 Conflict Drop & Caching**: Excludes cross-class conflicts (e.g., 7 conflicts in Coffee between iron/magnesium/manganese), drops corrupt/duplicate files, and caches clean images so `StratifiedKFold(n_splits=5, shuffle=True, random_state=42)` evaluates every image out-of-fold.

### Universal Color-Preservation Augmentation Rule
Across **all 8 crops**, **hue and saturation jitter are strictly disabled** because leaf pigment coloration is the ground-truth biological signal for nutrient stress:
- **Group A (`EfficientNetV2-S`)**: `RandomHorizontalFlip`, `RandomVerticalFlip`, `RandomRotation(20°/15°)`, `RandomResizedCrop(384, scale=(0.6/0.7, 1.0))`, `ColorJitter(brightness=0.15, contrast=0.15)`, ImageNet normalization.
- **Group B (`ConvNeXt` / `EffNet-B3`)**: `RandomResizedCrop(scale=(0.5, 1.0))`, `RandomHorizontalFlip`, `RandomVerticalFlip`, `RandomApply(RandomRotation)`, `ColorJitter(brightness=0.2, contrast=0.2)`, `GaussianBlur` (`p=0.2`), `RandomErasing` (`p=0.25`), plus batch-level **`Mixup` / `CutMix`** (`p=0.5`, `Beta(1.0, 1.0)`).

---

## 🏗️ Deep Learning Architectures & Training Strategies

### Pipeline Family 1 — Two-Stage `EfficientNetV2-S` (`RICE`, `banana`, `ashgourd`, `bitter_gourd`, `egg_plant`)

```
Input Image [3, 384, 384]
       │
       ▼
EfficientNetV2-S Backbone (timm: tf_efficientnetv2_s.in21k_ft_in1k, num_classes=0)
       │
       ▼
Dropout (p = 0.3) ──► Linear Head [feat_dim -> Num_Classes] ──► Softmax + Label Smoothing (0.1)
```

- **Stage 1 (Head Warmup)**: Freeze backbone; train only linear head with `Adam(lr=1e-3)` for `10` epochs (`8` in `RICE/finetune.py`).
- **Stage 2 (Partial Backbone Fine-Tuning)**: Unfreeze `backbone.blocks[-4:]` + `conv_head`; train with `Adam` (`lr=1e-5`, AMP `GradScaler`).
  - `RICE`, `banana`, `ashgourd`, `bitter_gourd`: `ReduceLROnPlateau(mode="max", factor=0.3, patience=3)` with early stopping (`PATIENCE=12`, `10` for Rice), selecting checkpoints by **Validation Macro-F1** (accuracy on Rice).
  - `egg_plant/train.py` (5-Fold CV): Fixed `CosineAnnealingLR(T_max=25)` with no epoch cherry-picking + learning-rate ablation (`1e-5`, `5e-5`, `1e-4` saved in `trained_model_cv_lr*`).
- **Imbalance Handling Discovery (from `banana/finetune.py`)**: Stacking `WeightedRandomSampler` (`1/count`) on top of class-weighted loss over-corrected and hurt majority classes (`Healthy`, `Sulphur`). Adopting **one** imbalance control — partial square-root `WeightedRandomSampler` ($\text{weight} = 1 / N_c^{0.5}$) with unweighted `CrossEntropyLoss(label_smoothing=0.1)` — became the unified standard across Banana, Ash Gourd, Bitter Gourd, and Eggplant. (`RICE` uses inverse-frequency loss weights directly.)

### Pipeline Family 2 — One-Stage 5-Fold `ConvNeXt` & `EfficientNet-B3` with EMA (`COFFEE`, `cucumber`, `tomato`)

- **Backbones**:
  - **Coffee (`COFFEE/train.py`)**: Compares & ensembles 5-fold `convnext_tiny.fb_in1k` and `convnext_small.fb_in1k` (10 checkpoints; `FINAL_PROJECT` defaults to `convnext_small` 5-fold with `--model convnext_tiny` or `--all-models`).
  - **Cucumber (`cucumber/cv_train.py`)**: Trains 5-fold `convnext_tiny.fb_in1k` and `efficientnet_b3.ra2_in1k` ensembles (`FINAL_PROJECT` defaults to the 5-fold `convnext_tiny` ensemble with `--all-models` to run all 10 models). Also retains single-split `cucumber/train.py` (`efficientnet_b3`).
  - **Tomato (`tomato/train.py`)**: 5-fold `convnext_tiny.fb_in1k` (`60` epochs).
- **Optimization & Regularization**: Differential `AdamW` (`lr_backbone=1e-4`, `lr_head=1e-3`, `weight_decay=0.05`), 3-epoch linear warmup + cosine decay to `1%`, `drop_rate=0.3`, `drop_path_rate=0.1`, gradient norm clipping (`1.0`), `ModelEmaV2(decay=0.98)`, `Mixup`/`CutMix`, `label_smoothing=0.1`, inverse-frequency `WeightedRandomSampler` (`COFFEE`, `tomato`) or class-weighted loss (`cucumber`), and **4-view flip TTA**.

### Per-Crop Model & Inference Configuration Summary

| Crop | Backbone(s) | Input Resolution | Validation Regime | Imbalance Mechanism | Inference TTA |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **Ash Gourd** | `tf_efficientnetv2_s` | `384×384` | 70/15/15 + Val Macro-F1 | `WeightedRandomSampler (p=0.5)` | 2-way flip |
| **Banana** | `tf_efficientnetv2_s` | `384×384` | 70/15/15 + Val Macro-F1 | `WeightedRandomSampler (p=0.5)` | 2-way flip |
| **Bitter Gourd** | `tf_efficientnetv2_s` | `384×384` | 70/15/15 + Val Macro-F1 | `WeightedRandomSampler (p=0.5)` | 2-way flip |
| **Rice** | `tf_efficientnetv2_s` | `384×384` | 70/15/15 + Val Acc | Inverse-freq loss weights | 2-way flip |
| **Eggplant** | `tf_efficientnetv2_s` (5-Fold) | `384×384` | 5-Fold Stratified CV + Test | `WeightedRandomSampler (p=0.5)` | 2-way flip |
| **Coffee** | `convnext_small` / `tiny` (5-Fold) | `384×512` | 5-Fold Stratified OOF CV | `WeightedRandomSampler (1/count)` | 4-way flip |
| **Cucumber** | `convnext_tiny` (+ `effnet_b3`) | `448×448` | 5-Fold Stratified OOF CV | Inverse-freq loss weights | 4-way flip |
| **Tomato** | `convnext_tiny` (5-Fold) | `448×448` | 5-Fold Stratified OOF CV | `WeightedRandomSampler (1/count)` | 4-way flip |

---

## 🧠 Explainable AI (XAI) & Diagnostic Dashboards

Implemented in [`FINAL_PROJECT/utils/gradcam.py`](FINAL_PROJECT/utils/gradcam.py) and [`FINAL_PROJECT/utils/visualization.py`](FINAL_PROJECT/utils/visualization.py):

1. **Ensemble Grad-CAM++ & Grad-CAM (`EnsembleGradCAM`)**:
   - Dynamically hooks the final spatial feature layer (`bn2`, `act2`, `conv_head`, `stages[-1]`, or `blocks[-1]`) across EfficientNet and ConvNeXt models.
   - Stabilizes Grad-CAM++ with `F.relu(act)` in the denominator so negative SiLU/GELU activations never flip weight signs.
   - Averages horizontal-flip-smoothed heatmaps across all ensemble folds (`smooth_flip=True`) and extracts spatial diagnostics (`analyze_cam_focus`: coverage `% >= 0.45`, focus type `Focused` / `Regional` / `Diffuse`, anatomical zone, and peak focus coordinates).
2. **Ensemble Integrated Gradients (`compute_integrated_gradients`)**:
   - Wraps multi-fold ensembles into `EnsembleModel` outputting $\log(\frac{1}{M}\sum_m p_m)$ and approximates the path integral from a black baseline $x'$ to input $x$:
     $$\text{IG}_i(x) = (x_i - x_i') \times \int_0^1 \frac{\partial F(x' + \alpha(x - x'))}{\partial x_i}\,d\alpha$$
   - Outputs 3-panel dark-theme visualizations: `Original Leaf | Signed Attribution Map (Red: Supporting | Blue: Opposing) | Positive Symptom Evidence`.
3. **Reliability Guardrails & Composite Dashboards**:
   - Flags `LOW CONFIDENCE` (`< 0.45`, or `< 0.50` for Coffee) and `UNCERTAIN` visually similar class pairs (`CONFUSABLE_PAIRS`), plus aggregated `Nitrogen Risk` (`N + N_K + N_Mg`) and `Potassium Risk` (`K + N_K + K_Mg`).
   - Synthesizes high-DPI dark-themed PNG dashboards alongside `*_result.txt`, `*_summary.txt`, `*_predictions.csv`, and `*_report.json`.

---

## 🖼️ Visual Showcase: Diagnostic Dashboards & Attributions

Actual diagnostic dashboards and Integrated Gradients attributions generated in [`FINAL_PROJECT/OUTPUT/`](FINAL_PROJECT/OUTPUT/):

### 🍌 1. Banana — Boron Deficiency (97.7% Confidence)
![Banana Boron Deficiency Dashboard](FINAL_PROJECT/OUTPUT/banana/b_2_dashboard.png)
![Banana Boron Integrated Gradients](FINAL_PROJECT/OUTPUT/banana/b_2_attributions.png)

### 🍅 2. Tomato — Combined Nitrogen + Potassium Deficiency (94.0% Confidence, 5/5 Ensemble Agreement)
![Tomato N_K Deficiency Dashboard](FINAL_PROJECT/OUTPUT/tomato/tomato__N_K%20%283%29_dashboard.png)
![Tomato N_K Integrated Gradients](FINAL_PROJECT/OUTPUT/tomato/tomato__N_K%20%283%29_attributions.png)

### ☕ 3. Coffee — Calcium Deficiency (75.2% Confidence, 4/5 ConvNeXt-Small Agreement)
![Coffee Calcium Deficiency Dashboard](FINAL_PROJECT/OUTPUT/coffee/Ca%20%282%29_dashboard.png)

### 🌾 4. Rice — Potassium Deficiency (86.6% Confidence)
![Rice Potassium Deficiency Dashboard](FINAL_PROJECT/OUTPUT/rice/IMG_3785_dashboard.png)
![Rice Potassium Integrated Gradients](FINAL_PROJECT/OUTPUT/rice/IMG_3785_attributions.png)

### 🥒 5. Bitter Gourd — Potassium Deficiency (87.2% Confidence)
![Bitter Gourd Potassium Dashboard](FINAL_PROJECT/OUTPUT/bitter_gourd/2_dashboard.png)
![Bitter Gourd Potassium Integrated Gradients](FINAL_PROJECT/OUTPUT/bitter_gourd/2_attributions.png)

---

## 💊 Agronomic Recommendation & Fertilizer Dosage Engine

Every crop and predicted condition maps to physiological symptom descriptions, target zones, corrective treatments, and mobility notes inside [`FINAL_PROJECT/utils/recommendations.py`](FINAL_PROJECT/utils/recommendations.py) and [`FINAL_PROJECT/FRONTEND/src/config/crops.ts`](FINAL_PROJECT/FRONTEND/src/config/crops.ts):

### Sample Agronomic Remedies
| Crop | Condition | Target Region | Biological Symptoms | Corrective Action & Dosage |
|:---|:---|:---|:---|:---|
| **Banana** | **Boron** | Young leaves & growing points | Curled/deformed new leaves, white streaks, thickened lamina | Apply Borax at `10–20 g/plant` or `0.2%` boric acid foliar spray |
| **Rice** | **Potassium** | Older leaf tips & margins | Brown scorched leaf tips, lodging susceptibility | Apply MOP (`0-0-60`) at `40–60 kg K₂O/ha` (`50%` basal + `50%` panicle initiation) |
| **Coffee** | **calcium-Ca** | Young leaves & margins | Cupping / downward hooking of young leaves, pale margins | Apply agricultural lime or gypsum (`CaSO₄`), or `0.5%` calcium nitrate foliar spray |
| **Tomato / Cucumber** | **N_K** | Older leaves & leaflet margins | General chlorosis paired with brown marginal scorch | Apply balanced NPK (`19-19-19`) or potassium nitrate (`13-0-45`) + nitrogen top-dressing |
| **Ash Gourd** | **Powdery_Mildew** | Upper leaf surface | White powdery fungal patches *(non-nutrient disease)* | Apply sulfur-based fungicide or potassium bicarbonate spray; improve airflow |

### Extension-Service Dosage & DAP 18% Nitrogen-Credit Formulas
Implemented in [`FINAL_PROJECT/FRONTEND/src/features/calculator/plan.ts`](FINAL_PROJECT/FRONTEND/src/features/calculator/plan.ts):
1. **Multi-Unit Land Area Conversion** (`ha`, `acre = 4046.86 m²`, `cent = 40.4686 m²`, `guntha = 101.17 m²`, `m²`):
   $$\text{Area (ha)} = \frac{\text{Area Value} \times \text{Unit Area (m}^2\text{)}}{10,000}$$
2. **Grad-CAM++ Intensity Auto-Scaling**: Maps heatmap coverage (`< 11%` → `mild`, `11–25%` → `moderate`, `>= 25%` → `severe`) to select low/midpoint/high `kg/ha` extension targets.
3. **DAP Nitrogen Credit & Bag Sizing**:
   $$\text{DAP Required (kg)} = \frac{\text{P}_2\text{O}_5\text{ Need (kg)}}{0.46}, \qquad \text{N Credit (kg)} = \text{DAP (kg)} \times 0.18$$
   $$\text{Urea Required (kg)} = \frac{\max\bigl(0,\ \text{N Need (kg)} - \text{N Credit (kg)}\bigr)}{0.46}, \qquad \text{MOP Required (kg)} = \frac{\text{K}_2\text{O Need (kg)}}{0.60}$$
   Quantities are rounded up to commercial bag pack sizes (`packSizeKg`), split into basal vs top-dressing schedules, priced in INR, and paired with quantity-aware procurement URLs.

---

## 💻 Full-Stack Platform Architecture (Fertileaf AI Web Portal)

[`FINAL_PROJECT/web_api.py`](FINAL_PROJECT/web_api.py) + [`FINAL_PROJECT/FRONTEND/`](FINAL_PROJECT/FRONTEND/) implement the complete desktop/web platform:

```mermaid
graph LR
    subgraph Frontend ["FINAL_PROJECT/FRONTEND (React 18 + Vite 6 + TypeScript + Tailwind v4)"]
        A["Landing & Role Auth<br/>(/, /login, /register)"] --> B["Farmer Workspace (/app/*)<br/>Scan · Specimen Plate · Dosage Calc · History"]
        A --> C["Admin Console (/admin/*)<br/>Overview · Approvals · 8-Crop Workbench · Catalogue · Audit · Settings"]
    end

    subgraph Backend ["FINAL_PROJECT/app.py --serve (Python stdlib ThreadingHTTPServer)"]
        D["/api/predict & /api/bootstrap"] --> E["ModelManager (8 Crop Engines + 2/4-way TTA)"]
        E --> F["EnsembleGradCAM + Integrated Gradients PNGs"]
        D --> G["JSON State Store (OUTPUT/harita_backend_state.json)"]
    end

    Frontend <-->|"HTTP JSON & Specimen Assets"| Backend
```

### Key Platform Capabilities
- **Client-Side Photo Quality Pre-Check (`src/lib/imageCheck.ts`)**: Checks resolution (`>= 220px`), mean luminance (`48–228`), and Laplacian sharpness before running inference.
- **Interactive Specimen Plate (`src/features/components/SpecimenPlate.tsx`)**: Split before/after comparison slider, smooth Grad-CAM++ opacity blend, Integrated Gradients positive & signed views, zoom/pan, keyboard shortcuts (`Space`, `←`/`→`, `+`/`-`, `a`), and focus-coordinate callouts.
- **Dual-Role Workspaces & Persistence**:
  - **Farmer Console (`/app/*`)**: Instant leaf scan (`NewScanPage`), interactive results (`ScanResultPage`), field fertilizer planner (`FieldFertilizerPlanner` & `FertilizerCalculatorPage`), product catalogue (`FertilizersPage`), scan history (`HistoryPage`), and farm plots (`ProfilePage`). Demo sign-in: `arjun.nair@fertileaf.ai`.
  - **Admin Console (`/admin/*`)**: Operations overview, pending farmer approvals, user role/status management, live 8-crop diagnostic workbench (`--all-models`, Eggplant `--lr` switcher, Grad-CAM vs Grad-CAM++), fertilizer product CRUD, per-crop recommendation overrides, audit trail, and PDF/landing page branding settings. Demo sign-in: `admin@fertileaf.ai`.
- **A4 Multi-Page PDF Report Generator (`src/lib/pdfReport.ts`)**: Exports downloadable A4 agronomic reports embedding leaf specimen visuals, ranked probabilities, and itemized fertilizer schedules.

---

## 📂 Repository Layout

```text
AI-Based Plant Nutrient Deficiency Detection and Recommendation System/
├── .gitignore                          # Excludes weights (.pt/.pth/.h5/.keras), raw datasets, caches, node_modules
├── .gitattributes                      # LF normalization
├── requirements.txt                    # Core Python dependencies
├── README.md                           # Full repository documentation (this file)
│
├── ashgourd/                           # Ash Gourd Training Pipeline (EffNetV2-S, 7 classes)
│   ├── download.py / preprocess.py / finetune.py / run_ashgourd.py
│   └── processed/split_report.json
├── banana/                             # Banana Training Pipeline (EffNetV2-S, 8 trained classes)
│   ├── download.py / preprocess.py / finetune.py / run_banana.py
│   └── processed/split_report.json
├── bitter_gourd/                       # Bitter Gourd Training Pipeline (EffNetV2-S, 6 nutrient classes)
│   ├── download.py / preprocess.py / finetune.py / run_bitter_gourd.py
│   └── processed/split_report.json
├── COFFEE/                             # Coffee 5-Fold CV Pipeline (ConvNeXt-Small/Tiny, 9 classes)
│   └── download.py / insepect_dataset.py / train.py / run_coffee.py
├── cucumber/                           # Cucumber 5-Fold CV Pipeline (ConvNeXt-Tiny + EffNet-B3, 4 classes)
│   └── download.py / preprocess.py / train.py / cv_train.py / run_cucumber.py
├── egg_plant/                          # Eggplant 5-Fold CV + LR Ablation (EffNetV2-S, 4 classes)
│   ├── download.py / preprocess.py / train.py / run_eggplant.py
│   └── processed/split_report.json
├── RICE/                               # Rice Training Pipeline (EffNetV2-S, 3 NPK classes)
│   ├── download.py / download_torch.py / preprocess.py / finetune.py / run_rice.py
│   └── processed/split_report.json
├── tomato/                             # Tomato 5-Fold CV Pipeline (ConvNeXt-Tiny, 4 classes)
│   └── downlaod.py / inspect_tomato.py / train.py / run_tomato.py
│
└── FINAL_PROJECT/                      # Unified Production CLI, XAI Engine, API & React Web Platform
    ├── app.py                          # Unified CLI, CropSpec registry, ModelManager, --status, --serve
    ├── web_api.py                      # Python stdlib ThreadingHTTPServer API & SPA host
    ├── select_and_run.py / run.py      # Interactive crop & image selector
    ├── run_<crop>.py                   # 8 standalone XAI + dashboard scripts
    ├── requirements.txt                # Runtime dependencies
    ├── utils/                          # gradcam.py, pipeline.py, recommendations.py, selection.py, visualization.py
    ├── INPUT/<crop>/                   # Curated sample leaf images for all 8 crops
    ├── OUTPUT/<crop>/                  # Generated dashboards, IG attributions, JSON, CSV & TXT reports
    ├── trained_model_*/ & model*/      # Saved label dictionaries & local checkpoints (weights gitignored)
    └── FRONTEND/                       # Fertileaf AI React 18 + Vite 6 + TypeScript + Tailwind v4 app
        ├── package.json / vite.config.ts / tailwind.config.js / tsconfig.json
        ├── public/                     # Brand icon & logo assets
        └── src/                        # App.tsx, config/, data/, store/, lib/, features/
```

---

## 🚀 Installation & Getting Started

### 1. Clone & Python Environment
```bash
git clone https://github.com/theswarajj/AI-Based-Plant-Nutrient-Deficiency-Detection-and-Recommendation-System.git
cd "AI-Based-Plant-Nutrient-Deficiency-Detection-and-Recommendation-System"

python -m venv venv
.\venv\Scripts\Activate.ps1   # Windows PowerShell (or `source venv/bin/activate` on Linux/macOS)

# Install PyTorch (CUDA 12.4 example; omit --index-url for CPU-only)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
pip install -r requirements.txt
```

### 2. Verify All 8 Crop Engines
```bash
cd FINAL_PROJECT
python app.py --status
```

---

## 🎮 Running Inference, CLI & Full-Stack Web Workbench

### 1. Unified CLI (`FINAL_PROJECT/app.py`)
```bash
cd FINAL_PROJECT

# Interactive crop & specimen selection
python app.py

# Run specific crop(s) across sample inputs
python app.py coffee --all
python app.py tomato path/to/leaf.jpg
python app.py cucumber leaf.jpg --all-models
python app.py --crop all --all

# Legacy interactive selector or individual crop runners
python select_and_run.py
python run_banana.py --all
```

### 2. Full-Stack "Fertileaf AI" Web Workbench (`web_api.py` + `FRONTEND/`)
```bash
# Terminal 1 — Start Python inference & API server (http://127.0.0.1:8000)
cd FINAL_PROJECT
python app.py --serve --port 8000

# Terminal 2 — Start React Vite dev server (http://localhost:5173, proxies /api -> :8000)
cd FINAL_PROJECT/FRONTEND
npm install
npm test      # Runs Vitest unit tests (plan.test.ts, pdfReport.test.ts)
npm run dev
```
For single-server deployment, run `npm run build` inside `FINAL_PROJECT/FRONTEND/`, then start `python app.py --serve --port 8000` — the backend automatically serves `FRONTEND/dist/`.

---

## 🏋️ How to Reproduce Preprocessing & Training

Because model checkpoints (`*.pt`, `*.pth`, `41–192 MB`) and raw datasets (`>28 GB`) are excluded by `.gitignore`, follow these steps in any crop directory to re-train from raw images:

1. **Group A Crops (`ashgourd/`, `banana/`, `bitter_gourd/`, `egg_plant/`, `RICE/`)**:
   ```bash
   cd ashgourd
   python download.py      # use download_torch.py in RICE/
   python preprocess.py    # creates leakage-free processed/{train,val,test}/ + split_report.json
   python finetune.py      # use train.py in egg_plant/ for 5-fold CV
   ```
2. **Group B Crops (`COFFEE/`, `cucumber/`, `tomato/`)**:
   ```bash
   cd COFFEE
   python download.py      # downlaod.py in tomato/
   python train.py         # use cv_train.py in cucumber/ for 5-fold ConvNeXt + EffNet-B3 CV
   ```
3. Place the resulting checkpoints in the corresponding `FINAL_PROJECT/` model directories (`trained_model_<crop>/`, `models_coffee/`, `models_cucumber/`, `model_tomato/`, `trained_model_cv_lr5e-05_eggplant/`).

---

## 👨‍💻 Author & Acknowledgments

### **Swaraj Krishna P P**
*AI / ML & Deep Learning Engineer*  
🎓 **Graduate from APJ Abdul Kalam Technological University (KTU) — Class of 2026**

- **Modular Multi-Crop Vision Architecture**: Engineered 8 species-specific pipelines (`EfficientNetV2-S`, `ConvNeXt-Tiny`, `ConvNeXt-Small`, `EfficientNet-B3`) inside `FINAL_PROJECT/app.py`.
- **Leakage-Free Data Engineering**: Built MD5 conflict purging, `dHash` Union-Find perceptual clustering, and aspect-preserving landscape/square caching pipelines.
- **Dual Explainable AI & Clinical Dashboards**: Implemented ensemble `Grad-CAM++` / `Grad-CAM` + `Integrated Gradients` and automated dark-theme diagnostic dashboards.
- **Full-Stack Agronomy Platform**: Built the zero-dependency Python HTTP API (`web_api.py`), React + TypeScript dual-role Farmer/Admin workbench, DAP 18% N-credit fertilizer calculator, and A4 PDF report generator.

**Core Tech Stack**: [PyTorch](https://pytorch.org/) · [torchvision](https://pytorch.org/vision/) · [timm](https://github.com/huggingface/pytorch-image-models) · [Scikit-Learn](https://scikit-learn.org/) · [Matplotlib](https://matplotlib.org/) · [React 18](https://react.dev/) · [Vite 6](https://vite.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Tailwind CSS v4](https://tailwindcss.com/) · [Zustand](https://zustand-demo.pmnd.rs/) · [Recharts](https://recharts.org/)

⭐ *If you find this project helpful, please consider starring the repository!*
