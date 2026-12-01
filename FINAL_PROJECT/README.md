<p align="center">
  <img src="assets/fertileaf-logo.png" width="116" alt="Fertileaf AI Logo" />
</p>

<h1 align="center">Fertileaf AI</h1>
<h3 align="center">AI-Based Plant Nutrient Deficiency Detection, Explainable Visual Diagnostics &amp; Precision Fertilizer System</h3>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10%2B-blue.svg?logo=python&logoColor=white" alt="Python 3.10+" />
  <img src="https://img.shields.io/badge/PyTorch-2.5%2B-ee4c2c.svg?logo=pytorch&logoColor=white" alt="PyTorch 2.5+" />
  <img src="https://img.shields.io/badge/Crop%20Engines-8%20Species%20Integrated-1b7a4c.svg" alt="8 Crop Engines" />
  <img src="https://img.shields.io/badge/Explainable%20AI-Grad--CAM%2B%2B%20%7C%20Integrated%20Gradients-orange.svg" alt="Explainable AI" />
  <img src="https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript%20%7C%20Vite-61dafb.svg?logo=react&logoColor=black" alt="React + TypeScript + Vite" />
  <img src="https://img.shields.io/badge/Portal-Farmer%20%26%20Admin%20Dual%20Workspace-15613c.svg" alt="Farmer and Admin Portal" />
</p>

> **Fertileaf AI** is a complete, full-stack precision agriculture platform that diagnoses plant nutrient deficiencies from single-leaf images across **8 crop species**, illuminates model focus using **Grad-CAM++** and **Integrated Gradients**, computes **land-scaled split fertilizer quantities with 18% DAP Nitrogen credit**, exports **watermarked 2-page diagnostic PDF reports with clickable supplier links**, and provides dedicated **Farmer** and **Admin** desktop web workspaces powered by a unified Python + PyTorch backend.

---

## Table of Contents

1. [Project Location & Full-Stack Structure](#-project-location--full-stack-structure)
2. [Overview & My Engineering Approach](#-overview--my-engineering-approach)
3. [System Architecture](#-system-architecture)
4. [Supported Crops & Deficiency Taxonomy (8 Species)](#-supported-crops--deficiency-taxonomy-8-species)
5. [Visual Showcase: Diagnostic Dashboards & Pixel Attributions](#-visual-showcase-diagnostic-dashboards--pixel-attributions)
6. [Data Engineering & Preprocessing Pipeline](#-data-engineering--preprocessing-pipeline)
7. [Deep Learning Backbones & Two-Stage Training Strategy](#-deep-learning-backbones--two-stage-training-strategy)
8. [Explainable AI Suite: Grad-CAM++ & Integrated Gradients (SHAP)](#-explainable-ai-suite-grad-cam--integrated-gradients-shap)
9. [Backend Inference & API Engine (`FINAL_PROJECT/app.py` & `web_api.py`)](#-backend-inference--api-engine-final_projectapppy--web_apipy)
10. [Full Frontend Platform & All User Facilities (`FINAL_PROJECT/FRONTEND/`)](#-full-frontend-platform--all-user-facilities-final_projectfrontend)
    - [Botanical Motion System, Intro & Public Landing Page](#1-botanical-motion-system-intro--public-landing-page)
    - [Role-Based Authentication & Account Guards](#2-role-based-authentication--account-guards)
    - [Farmer Workspace Facilities (`/app`)](#3-farmer-workspace-facilities-app)
    - [Admin Console Facilities (`/admin`)](#4-admin-console-facilities-admin)
11. [Agronomic Dosage Math & Nutrient Planner](#-agronomic-dosage-math--nutrient-planner)
12. [Complete Repository Layout](#-complete-repository-layout)
13. [Installation & Running Fertileaf AI](#-installation--running-fertileaf-ai)
14. [REST API Reference (`web_api.py`)](#-rest-api-reference-web_apipy)
15. [Pushing Safely to GitHub with GitHub Desktop](#-pushing-safely-to-github-with-github-desktop)
16. [Author & Engineering Ownership](#-author--engineering-ownership)

---

## 📍 Project Location & Full-Stack Structure

All finalized, production-integrated code lives inside the **`FINAL_PROJECT/`** folder, cleanly split into a unified Python deep-learning backend and a modern React web frontend:

| Component | Exact Location Inside Repository | Purpose |
|:---|:---|:---|
| **Final Project Root** | **`FINAL_PROJECT/`** | Complete integrated system uniting all 8 crop engines, shared XAI utilities, CLI tools, sample inputs, backend API, and the web frontend. |
| **Python AI Backend Entry** | **`FINAL_PROJECT/app.py`** | Main PyTorch inference orchestrator loading all 8 calibrated crop models, running preprocessing + TTA, computing Grad-CAM++ & Integrated Gradients, generating CLI visual boards, and launching the web server (`--serve`). |
| **HTTP REST & SPA Gateway** | **`FINAL_PROJECT/web_api.py`** | Threaded HTTP API server bridged into `app.py` exposing scan prediction, sample image streaming, multi-user persistence, fertilizer catalogue CRUD, and live Landing/PDF settings synchronization. |
| **React + TypeScript Frontend** | **`FINAL_PROJECT/FRONTEND/`** | Standalone Vite + React 18 + Tailwind CSS v4 + Motion + GSAP web application with dual Farmer & Admin workspaces, Specimen Plate inspector, Land Fertilizer Calculator, and 2-page PDF exporter. |
| **Shared XAI & Agronomy Modules** | **`FINAL_PROJECT/utils/`** | Reusable modules (`gradcam.py`, `visualization.py`, `recommendations.py`, `selection.py`, `pipeline.py`) shared across `app.py` and standalone `run_<crop>.py` scripts. |

---

## 🔬 Overview & My Engineering Approach

In agricultural field conditions, spotting a nutrient deficiency early—or separating it from fungal infection like Powdery Mildew—can decide whether a plot recovers cleanly or suffers avoidable yield loss. Conventional chemical leaf-tissue assays take days and require lab access, whereas manual field scouting varies widely between observers.

When I built **Fertileaf AI**, my goal was an **agronomy-first, explainable, and immediately actionable platform** rather than a black-box image labeler:

1. **Species-Isolated Modular Engines**: Instead of forcing disparate leaf anatomies (long narrow paddy blades vs. broad banana laminas vs. lobed cucurbit leaves) into one monolithic network, I engineered **8 dedicated species-specific pipelines**. Each crop preserves its natural leaf geometry (`resize`, aspect-preserving `contain_square`, `pad_square`, or `landscape`) and species-specific nutrient label space.
2. **Color-Fidelitous Leaf Handling**: Unlike everyday photo tasks where aggressive hue jitter is common, **leaf coloration is the core diagnostic signal** (interveinal yellowing, marginal necrosis scorch, phosphorus purpling, pale sulfur flushes). Every pipeline avoids hue shifts so physiological pigments remain authentic.
3. **Dual Explainable AI Before Recommendation**: Every inference pairs **Grad-CAM++ / Grad-CAM** region localization (identifying *where* and *how wide* the focus area spans across the leaf) with **Integrated Gradients** (axiomatic pixel-level positive and opposing evidence).
4. **Confidence Calibration & Clinical Caution Guardrails**: Known visually overlapping deficiencies (such as Nitrogen vs. Potassium, or Healthy vs. early Sulfur deficiency) and thin confidence margins between #1 and #2 candidates surface clear operator warnings instead of hiding ambiguity.
5. **From Diagnosis Straight to Fertilizer Bags & Purchase Orders**: Every predicted class links directly to plot-scale `kg/ha` extension schedules, automatically deducts **18% starter Nitrogen when DAP is chosen**, scales rates by deficiency intensity, calculates exact bags and `₹` estimates, and exports a **watermarked 2-page PDF report with clickable purchase links**.

---

## 🏛️ System Architecture

```mermaid
flowchart TB
    subgraph Frontend ["FINAL_PROJECT/FRONTEND (React 18 · TypeScript · Tailwind · Vite)"]
        Intro["Botanical HelloIntro & Landing Showcase (/)"]
        Auth["Role Auth: Farmer / Admin Login, 3-Step Register & Guards"]
        Farmer["Farmer Workspace (/app): Leaf Scan, Overview, Result XAI Plate, Land Planner, PDF, History, Plots"]
        Admin["Admin Console (/admin): Overview, Approvals, Users, 8-Crop Workbench, Catalogue/Advice, Audit, Live Content Studio"]
        Intro --> Auth
        Auth --> Farmer
        Auth --> Admin
    end

    subgraph Backend ["FINAL_PROJECT/ (Python · PyTorch · timm Backend)"]
        API["web_api.py (Threaded HTTP REST + Static Dist Adapter)"]
        Engine["app.py (Unified CROP_SPECS Registry & Single-Slot VRAM ModelManager)"]
        XAI["utils/gradcam.py (Grad-CAM++ & Integrated Gradients)"]
        Agro["utils/recommendations.py & utils/visualization.py"]
        API <--> Engine
        Engine --> XAI
        Engine --> Agro
    end

    Frontend <== "REST JSON & Multipart Upload (/api/*)" ==> API
```

---

## 🌾 Supported Crops & Deficiency Taxonomy (8 Species)

All 8 crop pipelines are registered cleanly inside **`FINAL_PROJECT/app.py`** (`CROP_SPECS`) and mirrored in **`FINAL_PROJECT/FRONTEND/src/config/crops.ts`**:

| # | Crop | Botanical Name | Model Backbone & Ensemble Type | Input Size & Framing | TTA | Healthy Class | Modeled Nutrient / Disorder Classes |
|:---:|:---|:---|:---|:---:|:---:|:---:|:---|
| **1** | **Rice** | *Oryza sativa* | EfficientNetV2-S (Single model) | `384×384` Resize | 2-way | No | **3**: Nitrogen (N), Phosphorus (P), Potassium (K) |
| **2** | **Banana** | *Musa acuminata* | EfficientNetV2-S (Single model) | `384×384` Resize | 2-way | Yes | **8**: Healthy, Boron (B), Calcium (Ca), Iron (Fe), Magnesium (Mg), Potassium (K), Sulphur (S), Zinc (Zn) *(Manganese omitted due to dataset scarcity)* |
| **3** | **Ash Gourd** | *Benincasa hispida* | EfficientNetV2-S (Single model) | `384×384` Resize | 2-way | Yes | **7**: Healthy, Nitrogen (N), Potassium (K), Nitrogen+Potassium, Nitrogen+Magnesium, Potassium+Magnesium, Powdery Mildew *(fungal separation)* |
| **4** | **Bitter Gourd** | *Momordica charantia* | EfficientNetV2-S (Single model) | `384×384` Resize | 2-way | Yes | **6**: Healthy, Nitrogen (N), Nitrogen+Potassium, Nitrogen+Magnesium, Potassium (K), Potassium+Magnesium |
| **5** | **Coffee** | *Coffea arabica* | ConvNeXt-Small 5-Fold CV *(+ ConvNeXt-Tiny option)* | `384×512` Landscape | 4-way | No | **9**: Boron (B), Calcium (Ca), Iron (Fe), Magnesium (Mg), Manganese (Mn), Multiple Deficiencies, Nitrogen (N), Phosphorus (P), Potassium (K) |
| **6** | **Cucumber** | *Cucumis sativus* | ConvNeXt-Tiny 5-Fold CV *(+ EffNet-B3 10-model option)* | `448×448` Black-Pad Square | 4-way | Yes | **4**: Healthy, Potassium (K), Nitrogen (N), Nitrogen+Potassium |
| **7** | **Eggplant** | *Solanum melongena* | EfficientNetV2-S 5-Fold CV (`lr=5e-05` & `1e-05` checkpoints) | `384×384` Contain Square | 2-way | Yes | **4**: Healthy, Nitrogen (N), Nitrogen+Potassium, Potassium (K) |
| **8** | **Tomato** | *Solanum lycopersicum* | ConvNeXt-Tiny 5-Fold CV | `448×448` Black-Pad Square | 4-way | Yes | **4**: Healthy, Potassium (K), Nitrogen (N), Nitrogen+Potassium |

---

## 🖼️ Visual Showcase: Diagnostic Dashboards & Pixel Attributions

Every prediction rendered by `app.py` / `utils/visualization.py` produces a high-DPI composite board alongside Integrated Gradients attribution plots (displayed inside the web Specimen Plate and saved on disk for inspection).

### 1. Banana — Boron Deficiency (Interveinal Lamina Deformation)
| Clinical Diagnostic Dashboard (`b_2_dashboard.png`) | Integrated Gradients Attribution (`b_2_attributions.png`) |
|:---:|:---:|
| ![Banana Boron Dashboard](assets/dashboards/banana_boron_dashboard.png) | ![Banana Boron Attributions](assets/attributions/banana_boron_attributions.png) |

### 2. Tomato — Combined Nitrogen + Potassium Stress (ConvNeXt-Tiny 5-Fold Ensemble)
| Clinical Diagnostic Dashboard (`tomato__N_K (16)`) | Integrated Gradients Attribution (`tomato__N_K (16)`) |
|:---:|:---:|
| ![Tomato N+K Dashboard](assets/dashboards/tomato_nk_dashboard.png) | ![Tomato N+K Attributions](assets/attributions/tomato_nk_attributions.png) |

### 3. Rice — Potassium Marginal Tip Scorch
| Clinical Diagnostic Dashboard (`IMG_3785`) | Integrated Gradients Attribution (`IMG_3785`) |
|:---:|:---:|
| ![Rice Potassium Dashboard](assets/dashboards/rice_potassium_dashboard.png) | ![Rice Potassium Attributions](assets/attributions/rice_potassium_attributions.png) |

### 4. Coffee — Calcium Deficiency (ConvNeXt-Small 5-Fold Ensemble)
| Clinical Diagnostic Dashboard (`Ca (2)`) | Integrated Gradients Attribution (`Ca (2)`) |
|:---:|:---:|
| ![Coffee Calcium Dashboard](assets/dashboards/coffee_calcium_dashboard.png) | ![Coffee Calcium Attributions](assets/attributions/coffee_calcium_attributions.png) |

### 5. Cucumber (Nitrogen Stress) & Ash Gourd (Low-Confidence Guardrail Assessment)
| Cucumber Nitrogen Deficiency (`cucumber__N (2)`) | Ash Gourd Guardrail Flagged Example (`ash_gourd__healthy (3)`) |
|:---:|:---:|
| ![Cucumber Nitrogen Dashboard](assets/dashboards/cucumber_nitrogen_dashboard.png) | ![Ash Gourd Guardrail Dashboard](assets/dashboards/ash_gourd_healthy_dashboard.png) |

---

## 🛠️ Data Engineering & Preprocessing Pipeline

Field leaf datasets often suffer from corrupted camera writes, EXIF rotation mismatches, cross-folder duplicates, and burst-photo leakage between splits. To keep training clean across all 8 crop datasets, I built a strict multi-stage preprocessing workflow before fine-tuning:

```mermaid
flowchart TD
    A["Raw Crop Leaf Imagery"] --> B["1. Integrity Check & EXIF Orientation Fix<br/>(Drop unreadable files; apply exif_transpose)"]
    B --> C["2. Exact Duplicate Elimination<br/>(SHA-256 content hash deduplication)"]
    C --> D["3. Cross-Class Conflict Removal<br/>(Remove ambiguous photos present in >1 class)"]
    D --> E["4. Near-Duplicate Burst Clustering (dHash)<br/>(Keep similar frames inside the same split — zero leakage)"]
    E --> F["5. Stratified Data Splitting<br/>(70/15/15 Train/Val/Test or 5-Fold Stratified CV)"]
    F --> G["6. Species-Specific Aspect & Resolution Framing<br/>(resize / contain_square / black-pad 384x384, 448x448, 384x512)"]
    G --> H["7. Pigment-Safe Leaf Augmentation<br/>(Flips, rotations, crop scale & contrast — NO hue/saturation jitter)"]
```

### Core Preprocessing Principles I Applied:
1. **Zero Split Leakage via Perceptual `dHash` Clustering**: Burst photos or slightly shifted angles of the same physical leaf are clustered using perceptual difference hashing (`dHash`) so every near-duplicate cluster stays strictly in one fold/split rather than leaking across train and validation partitions.
2. **Exact Deduplication & Class Hygiene**: Cryptographic `SHA-256` hashing strips byte-identical copies, and cross-class conflict filtering removes samples labeled under multiple categories.
3. **Crop-Specific Aspect Preservation**:
   - **Black-Canvas Square Padding (`pad_square`, `448×448` / `contain_square`, `384×384`)** for **Tomato**, **Cucumber**, and **Eggplant** prevents stretching leaf vein geometry or serrated margin shapes into artificial distortions.
   - **Landscape Framing (`384×512`)** for **Coffee** preserves elongated foliar morphology and tip cupping.
   - **Standard Square Resize (`384×384`)** matches **Rice**, **Banana**, **Ash Gourd**, and **Bitter Gourd** camera inputs cleanly before ImageNet normalization (`mean=(0.485, 0.456, 0.406)`, `std=(0.229, 0.224, 0.225)`).
4. **Pigment-Fidelitous Augmentations (No Hue or Saturation Jitter)**: Because chlorosis yellowing (N/Fe/Mg), marginal scorch browning (K), and anthocyanin purpling (P) depend directly on leaf color spectra, **hue and saturation jitter were strictly omitted**. Only geometric transforms (horizontal/vertical flips, rotations, affine crop scaling) and gentle contrast/brightness variance are used.

---

## 🏗️ Deep Learning Backbones & Two-Stage Training Strategy

Each crop species runs an isolated visual classification pipeline built on pretrained ImageNet-21k / ImageNet-1k vision backbones via `timm` and PyTorch:

```text
Preprocessed Leaf Tensor ([3, 384, 384] / [3, 448, 448] / [3, 384, 512])
       │
       ▼
Pretrained Vision Backbone (EfficientNetV2-S · ConvNeXt-Small · ConvNeXt-Tiny · EfficientNet-B3)
  ├─ Multi-scale Spatial Feature Extraction
  └─ Global Pooled Feature Vector
       │
       ▼
Regularized Classification Head (Dropout p = 0.3 → Linear [feat_dim → num_crop_classes])
       │
       ▼
TTA Softmax Averaging (2-way / 4-way Views + Multi-Fold Probability Blend)
```

### Key Elements of My Training Strategy:
1. **Modular Single-Species Specialization**: Training dedicated per-crop models (`Rice`, `Banana`, `Ash Gourd`, `Bitter Gourd`, `Coffee`, `Cucumber`, `Eggplant`, `Tomato`) eliminates inter-species anatomical interference and ensures every output neuron strictly represents valid disorders for that species.
2. **Two-Stage Transfer Learning & Progressive Unfreezing**:
   - **Stage 1 — Classifier Head Warmup**: All pretrained backbone parameters are frozen while training only the linear classification head (`Dropout(0.3) -> Linear`) for initial warmup epochs (~10 epochs with `AdamW`, higher head LR `1e-3`) so randomly initialized classifier weights align cleanly without destabilizing pretrained filters.
   - **Stage 2 — Deep Backbone Fine-Tuning**: Deep feature stages are unfrozen and trained end-to-end with small learning rates (`5e-5` to `1e-4`, plus an alternate `1e-5` CV tuning exploration on Eggplant) modulated by a **Cosine Annealing** learning rate schedule.
3. **Single-Mechanism Class Imbalance Control (Square-Root Sampling)**: Natural field collections contain far more healthy or common leaves than rare multi-deficiency examples. Rather than stacking class-weighted cross-entropy losses on top of oversampling (which over-corrects toward minority classes), I adopted one calibrated imbalance mechanism: **`WeightedRandomSampler`** weighted by $\text{weight}_c = \frac{1}{\sqrt{N_c}}$.
4. **5-Fold Stratified Cross-Validation Ensembling**: Multi-fold crop pipelines (**Coffee**, **Cucumber**, **Eggplant**, **Tomato**) combine predictions across all 5 fold checkpoints (and optionally **10 checkpoints across dual `ConvNeXt-Tiny + EfficientNet-B3` backbones** for Cucumber) to reduce variance and track inter-model agreement.
5. **Multi-View Test-Time Augmentation (`2way` / `4way` TTA)**: At inference (`predict_probs` inside `app.py`), predictions are averaged across raw and mirrored/flipped views so borderline margin or tip symptoms remain stable.

---

## 🧠 Explainable AI Suite: Grad-CAM++ & Integrated Gradients (SHAP)

A deficiency diagnosis without transparent visual grounding cannot be trusted in real farming decisions. Every prediction in **Fertileaf AI** passes through two complementary attribution mechanisms implemented in **`FINAL_PROJECT/utils/gradcam.py`**:

```text
                       ┌──────────────────────────────────────────────────┐
                       │      Dual Explainable AI (XAI) Engine            │
                       └──────────────────────────────────────────────────┘
                                                 │
                 ┌───────────────────────────────┴───────────────────────────────┐
                 ▼                                                               ▼
   Grad-CAM++ / Grad-CAM (Region Level)                Integrated Gradients · SHAP-Axiomatic (Pixel Level)
   • Auto-detects final spatial layer                  • 50-step Riemann path integration from black baseline
   • Higher-order weighted localization                • Exact EnsembleModel log-mean probability gradients
   • ReLU-stabilized activations for ConvNeXt/SiLU     • Signed divergence map (Supporting vs. Opposing)
   • Flip-smoothed & ensemble-averaged heatmaps        • Gaussian-smoothed positive evidence overlay
```

### 1. Grad-CAM++ & Classic Grad-CAM (`GradCAM` / `EnsembleGradCAM`)
- **Automatic Layer Discovery (`get_target_layer`)**: Resolves the final spatial feature map automatically across architectures (`bn2` / `act2` / `conv_head` for EfficientNetV2-S & EfficientNet-B3, and `stages[-1]` / `blocks[-1]` for ConvNeXt models).
- **Grad-CAM++ Multi-Spot Localization**: Computes second- and third-order gradient importance weights to highlight multiple scattered lesions or full-margin defoliation spots:
  $$\alpha_{i,j}^{kc} = \frac{\left(\frac{\partial Y^c}{\partial A_{i,j}^k}\right)^2}{2\left(\frac{\partial Y^c}{\partial A_{i,j}^k}\right)^2 + \sum \text{ReLU}(A^k) \left(\frac{\partial Y^c}{\partial A_{i,j}^k}\right)^3 + \epsilon}$$
  Non-negative activation stabilization (`F.relu(act)`) prevents negative ConvNeXt/SiLU features from inverting denominator signs.
- **Flip-Smoothed & Ensemble-Averaged Maps**: Each heatmap is computed across both original and horizontally flipped inputs (`smooth_flip=True`), averaged cleanly across ensemble folds (`EnsembleGradCAM`), combined proportionally across top predictions (`create_combined_heatmap`), and quantified into spatial metadata (`analyze_cam_focus`: **focus coverage %**, **focus spread tier**, and **dominant leaf zone**).
- **Thresholded Overlay & Hotspot Contours**: Pixels below attention threshold (`0.14`) leave natural healthy green leaf pixels visible cleanly underneath (`render_heatmap_rgba` / `overlay_heatmap`), accompanied by dashed/solid contour boundaries (`levels=(0.55, 0.78)`).

### 2. Integrated Gradients — SHAP-Axiomatic Pixel Attribution (`compute_integrated_gradients`)
- Evaluates fine-grained, pixel-level attribution satisfying both **Completeness** and **Implementation Invariance** by integrating gradients along a straight linear path from a zero baseline $x'$ to the leaf input $x$:
  $$\text{IG}_i(x) = (x_i - x'_i) \times \frac{1}{m + 1} \sum_{k=0}^{m} \frac{\partial F\left(x' + \frac{k}{m}(x - x')\right)}{\partial x_i}, \quad m = 50 \text{ steps}$$
- **Memory-Efficient Ensemble Differentiation (`EnsembleModel`)**: Processes interpolation alphas in mini-batches (`batch_size=4`) and computes exact ensemble probability gradients $\nabla_x \log\left(\frac{1}{M}\sum_{m=1}^{M} p_m\right)$ one model at a time to stay lightweight on GPU memory.
- **Dual Visual Outputs (`save_attribution_image`)**:
  1. **Signed Attribution Map**: Diverging Cyan → Charcoal → Coral/Amber scale (`99.5th` percentile clipped) revealing positive supporting pixel evidence vs. opposing pixels.
  2. **Positive Symptom Evidence**: Gaussian-smoothed (`radius=1.5`) positive attributions blended onto the leaf surface.

---

## ⚙️ Backend Inference & API Engine (`FINAL_PROJECT/app.py` & `web_api.py`)

- **Unified Single-Process Loader (`ModelManager`)**: Automatically switches architectures (`EffNetV2-S`, `ConvNeXt-Small`, `ConvNeXt-Tiny`, `EfficientNet-B3`) and clears GPU VRAM when switching between crops so all 8 models run smoothly on consumer GPUs or CPUs.
- **Clinical Caution & Confusable-Pair Guardrails (`CROP_SPECS` / `build_warning`)**: Surfaces warnings for known overlapping deficiency pairs (e.g., Nitrogen vs. Potassium or Healthy vs. Sulfur) and tight prediction margins between top candidate classes.
- **Offline Preview + Live Bridge Architecture**: If the React frontend is opened while `app.py --serve` is not running yet, the frontend stays interactive in **Preview Mode** with bundled visual plates and immediately switches to **Live Engine (`CUDA` / `CPU`)** when the Python backend connects.

---

## 💻 Full Frontend Platform & All User Facilities (`FINAL_PROJECT/FRONTEND/`)

The web frontend in `FINAL_PROJECT/FRONTEND/` is crafted around a cohesive botanical emerald-and-ivory design language featuring `Fraunces` editorial serif headers, `Hanken Grotesk` UI body typography, GSAP scroll choreography, `Motion` spring physics, shared-layout `layoutId` pills, auto-dimming/brightening interactive cards, and accessible reduced-motion support.

### 1. Botanical Motion System, Intro & Public Landing Page
- **Regional Botanical Hello Curtain (`HelloIntro.tsx`)**: Plays on first arrival (and is replayable anytime) with stroke-drawn circuit-leaf traces morphing into the glowing **Fertileaf AI** logo while cycling greetings across **English (`Hello`), Hindi (`नमस्ते`), Malayalam (`നമസ്കാരം`), Tamil (`வணக்கம்`), Telugu (`నమస్కారం`), and Kannada (`ನಮஸ்கಾರ`)**, followed by a full-screen botanical curtain wipe.
- **Public Editorial Landing Page (`/`)**:
  - Top navigation with brand emblem, smooth section anchors, intro replay button, and direct **Admin login** / **Farmer login** access.
  - Atmospheric radial halo + masked dot-vein hero with staggered headline animation and hover-dimming glass-emerald feature cards.
  - **Edge-Faded 8-Crop Marquee**: Scrolling strip displaying all 8 crops, botanical names, and class counts with unfilled emerald outline pills that pause on hover.
  - **Interactive Confidence Showcase**: Live preview specimen switcher letting visitors cycle between sample crop scans (`Tomato`, `Banana`, `Rice`) with animated roll-up numbers (`AnimatedNumber`) and synchronized highlight cards.
  - **Editable via Admin Settings**: All landing headings, stat cards, highlight pills, workflow steps, and CTA labels can be updated directly inside Admin Settings without touching source code.

### 2. Role-Based Authentication & Account Guards
- **Unified Sign-In (`/login`)**: Animated Farmer / Admin role switcher (`layoutId`), credential lookup, and one-click **Demo Farmer** & **Demo Admin** workspace previews.
- **3-Step Farmer Registration Wizard (`/register`)**: Guided multi-step onboarding collecting farmer identity & language preference, an 8-crop interactive grid (with auto-dimming selection feedback), initial land plot dimensions, and a plain-language privacy consent summary. New registrations enter the Admin **Approvals Queue** (`pending`).
- **Status Route Guards**: Dedicated **`/pending`** and **`/suspended`** screens plus strict `RequireFarmer` / `RequireAdmin` routing.

### 3. Farmer Workspace Facilities (`/app`)
- **Opens Directly into Scan Leaf Specimen (`/app`)**: After signing in, farmers land straight on the streamlined leaf upload workflow with:
  - 8-crop interactive grid featuring **auto-dimming/brightening focus states** (`NewScanPage.tsx`).
  - Drag-and-drop leaf upload or one-click bundled crop sample presets from `INPUT/<crop>/`.
  - Automatic browser-side **image clarity pre-check** (resolution, brightness, Laplacian-style sharpness hints).
  - Determinate 4-step live pipeline status strip (`Upload & EXIF` → `Photo Quality` → `Leaf Ensemble` → `Grad-CAM++ & IG Maps`).
- **Farm Overview (`/app/overview`)**: Accessible anytime by clicking the **Fertileaf AI logo header** in the sidebar; shows the latest scan summary, saved land plot cards, total recorded scans, and an 8-crop quick launcher grid.
- **Diagnosis Result & Precision XAI Specimen Plate (`/app/result/:scanId`)**:
  - **4 Inspection Modes**: `Split Compare` (draggable comparison curtain), `Grad-CAM++ Blend` (variable heatmap opacity slider), `Positive Evidence (IG)`, and `Signed Attribution`.
  - **Desktop Precision Controls**: Hold **`Space`** (or button) to inspect raw leaf untouched, **`←`/`→`** arrow keys to move comparison divider, **`+`/`-`** zoom up to `3.5×` with pan dragging, **`A`** key / toggle for peak focus callout marker, and fullscreen plate expansion.
  - **Physiological SVG Nutrient Explainer**: Interactive animated mechanism visualizers for `N`, `P`, `K`, `Mg`, and trace nutrients paired with a **Healthy-to-Symptom morph slider**.
  - **Ranked Confidence Breakdown (`ConfidencePanel`)**: Displays `#1` verdict, ensemble model-agreement dots (`votes.agree / votes.of`), aggregate **Nitrogen & Potassium signal tags**, ranked bars for every evaluated class (clickable to inspect alternative candidate guidance), low-confidence/confusion guardrails, and farmer verdict feedback (`Matches field observation` or submit corrected class & note).
- **Smart Land Area & Fertilizer Quantity Planner (`FieldFertilizerPlanner`)**:
  - Multi-unit land entry (`Acres`, `Hectares`, `Cents`, `Gunthas`) with one-click saved plot chips from the farmer's profile.
  - **AI Suggested Intensity Scaling (`Mild` / `Moderate` / `Severe`)**: Automatically detects field severity using leaf focus coverage %, symptom spread, and confidence scores, scaling agronomic `kg/ha` extension rates proportionally.
  - **Intelligent Product Selection & Auto-Dimming UI**: Auto-selects the most suitable chemical or organic fertilizers for each required nutrient (`N`, `P`, `K`, `Mg`) per crop, highlighting active selections while subtly dimming unpicked alternatives.
  - **18% DAP Nitrogen Credit**: Automatically deducts starter Nitrogen supplied by Diammonium Phosphate (`18-46-0`) from Urea top-dress needs so farmers never over-apply Nitrogen.
  - **Full Manual Override Controls**: Farmers can fine-tune exact required `kg`, bag counts, and local `₹` bag prices directly in the planner, copy an itemized shopping list to clipboard, and open supplier product links pre-filled with calculated quantities (`?qty=N`).
  - **Healthy / Fungal Guardrail Behavior**: Automatically hides heavy NPK purchasing for healthy leaves and highlights Sulfur / Potassium Bicarbonate treatment notes for Powdery Mildew instead of NPK.
- **Watermarked 2-Page PDF Report Download (`pdfReport.ts`)**:
  - One-click generation of **`Fertileaf_AI_<Crop>_<Condition>_Report.pdf`** (client-side Canvas2D → JPEG → pure PDF 1.4 writer with working clickable URI annotations).
  - **Page 1**: Branded **Fertileaf AI** logo & software provenance header, farmer/crop/selected-land metadata bar, high-res 4-panel specimen XAI figures (`Raw Leaf`, `Grad-CAM++`, `Heatmap`, `Integrated Gradients`), attention focus metrics, and ranked class probability bars.
  - **Page 2**: Clinical symptoms & agronomic treatment guidance, selected land area & intensity context strip, itemized fertilizer order table (exact `kg`, bags, basal/top-dress split, `₹` price, and **clickable `Order Online` buttons** inside PDF readers), grand total summary, field compliance note, and a **large low-opacity Fertileaf AI logo watermark centered across every page**.
- **Fertilizer Options Catalogue (`/app/fertilizers`)**: Searchable/filterable (`All` / `Chemical` / `Organic`, Crop & Nutrient filters) grid with spring slide-over product drawer containing guaranteed NPK analysis (`N%`, `P₂O₅%`, `K₂O%`), pack sizes, pricing, and buy links.
- **Scan History & Side-by-Side Comparison (`/app/history`)**: Prediction confidence trend line chart (`Recharts`), filterable scan table with checkbox selection highlighting, and a modal for inspecting any two specimens side by side.
- **Plots & Profile (`/app/profile`)**: Combined footer card linking to farmer account profile, saved land plot manager, language selector (`EN`, `HI`, `ML`, `TA`, `TE`, `KN`), global `Reduce Motion` toggle, and JSON account/scan export.
- **`Ctrl + K` Quick Crop Jump Palette**: Keyboard-accessible modal right from the sidebar footer to jump immediately to scanning any of the 8 crops.

### 4. Admin Console Facilities (`/admin`)
- **Operations Overview (`/admin`)**: Unified light botanical theme matching the Farmer console with operational KPI cards (Active Farmers, Pending Approvals badge, Scans Recorded, Mean Scan Confidence), 8-crop scan distribution bar chart, recent specimen quick-jump list, and live activity feed.
- **Pending Farmer Approvals (`/admin/approvals`)**: Queue displaying applicant details, location, language, requested crops, and instant Approve / Reject controls.
- **Farmers & Account Directory (`/admin/users`)**: Searchable & status-filterable table with monogram badges, slide-over user profile drawer, Approve/Suspend controls, Role switcher (`Farmer` ↔ `Admin`), plot/scan history inspection, and one-click **Preview as Farmer** (read-only impersonation mode).
- **8-Crop Diagnostic Workbench (`/admin/workbench`)**: Admin parity with the Farmer diagnostic flow — test bundled samples or new leaf photos across all 8 crops with selectable `Grad-CAM++` / `Grad-CAM`, `All models` (10-model Coffee/Cucumber ensemble option), Eggplant LR (`5e-05` / `1e-05`), IG toggle, animated 4-stage pipeline progress, CLI dashboard PNG preview link, JSON export, integrated **`FieldFertilizerPlanner`**, and **Full 2-Page Watermarked PDF Report export**.
- **Fertilizer Catalogue & Field Advice Studio (`/admin/catalogue`)**:
  - Tab 1 (`Fertilizer Products`): Searchable table showing product grade, pack/rate, partner badges, clickable store links, and Create/Edit form exposing full **`Retailer / Link Button Label`**, **`Store / Order URL` with live `Test link` preview**, **`Partner / Affiliate` flag**, NPK percentages, and crop tags.
  - Tab 2 (`Crop Treatment Advice`): Interactive crop & class selector with live updates to leaf region, clinical description, dosage instructions, and mobility notes (plus Reset to defaults).
- **Activity & Audit Log (`/admin/audit`)**: Searchable, role-filtered timeline of logins, registrations, approvals, scans, catalogue changes, and report exports with CSV download (`fertileaf-activity-audit.csv`).
- **System Settings & Live Content Studio (`/admin/settings`)**:
  - Broadcast seasonal notices via the **Farmer Announcement Banner**.
  - Configure default area unit, workspace locale, `Reduce Motion`, replay the intro curtain, and re-probe the `app.py` backend.
  - **Settings-Only Editable PDF Template & Watermark Studio** (with real-time live header & watermark opacity preview card): edit PDF brand name, subtitle, software details, footer text, Page 2 advisory text, watermark toggle, watermark text, and watermark opacity slider (`2%`–`15%`).
  - **Settings-Only Editable Landing Page Studio**: customize wordmark, hero title/subtitle/buttons, 3 stat bento cards, confidence copy & bullets, 4 workflow cards, and bottom CTA banner copy/buttons.

---

## 🧮 Agronomic Dosage Math & Nutrient Planner

Implemented in **`FINAL_PROJECT/FRONTEND/src/features/calculator/plan.ts`**, the planner handles real farm unit conversions cleanly:

- **Supported Units → Hectares (`ha`)**:
  - `1 Hectare = 1.0 ha` · `1 Acre = 0.404686 ha` · `1 Cent = 0.00404686 ha` · `1 Guntha = 0.010117 ha`
- **Deficiency Intensity Multipliers**:
  - Automatically inferred from scan confidence and lesion focus coverage % (`Mild`: lower baseline × `0.78` · `Moderate`: extension midpoint × `1.00` · `Severe`: upper bound × `1.20` with safe agronomic ceiling clamp).
- **18% DAP Starter Nitrogen Credit**:
  1. Compute required Phosphorus product first (`kg_P = target_P2O5_kg / (product.p2o5 / 100)`).
  2. Calculate Nitrogen already delivered by that Phosphorus source (`N_credit = kg_P × (product.n / 100)`).
  3. Subtract `N_credit` from total crop Nitrogen demand before calculating Urea (`46-0-0`) or organic Nitrogen quantities (`net_N = max(0, target_N_kg - N_credit)`).
- **Bag Count & Order Quantities**:
  - Rounds up to practical purchasable bag counts (`ceil(requiredKg / packSizeKg)`), computes total estimated price in `₹`, preserves split basal vs. top-dress weights (`basalKg`, `topDressKg`), and supports direct per-line manual override.

---

## 📂 Complete Repository Layout

```text
FINAL_PROJECT/                              # Root directory pushed to GitHub via GitHub Desktop
├── app.py                                  # Python AI backend orchestrator (8 crops, TTA, XAI, CLI & --serve)
├── web_api.py                              # Threaded HTTP REST server + built SPA static adapter
├── select_and_run.py                       # Unified interactive terminal menu runner
├── run.py                                  # Quick wrapper launching select_and_run.py
├── run_ashgourd.py                         # Standalone Ash Gourd CLI runner
├── run_banana.py                           # Standalone Banana CLI runner
├── run_bitter_gourd.py                     # Standalone Bitter Gourd CLI runner
├── run_coffee.py                           # Standalone Coffee CLI runner
├── run_cucumber.py                         # Standalone Cucumber CLI runner
├── run_eggplant.py                         # Standalone Eggplant CLI runner
├── run_rice.py                             # Standalone Rice CLI runner
├── run_tomato.py                           # Standalone Tomato CLI runner
├── requirements.txt                        # Python backend dependencies
├── README.md                               # Project documentation
├── .gitignore                              # Excludes >100 MB weights (.pt/.pth), node_modules, dist, OUTPUT
├── .gitattributes                          # Normalizes text line endings & binary PNG rules
│
├── utils/                                  # Shared PyTorch XAI, agronomy & dashboard modules
│   ├── __init__.py
│   ├── gradcam.py                          # EnsembleGradCAM (Grad-CAM++ / Grad-CAM) & Integrated Gradients
│   ├── recommendations.py                  # 8-crop agronomic symptom & chemical dosage catalog
│   ├── visualization.py                    # Dark-theme clinical dashboard & attribution chart synthesizer
│   ├── selection.py                        # Interactive image menu & extension scanner
│   └── pipeline.py                         # Crop pipeline helper utilities
│
├── FRONTEND/                               # React 18 + TypeScript + Vite Web Application
│   ├── index.html                          # Entry HTML with Fertileaf AI title & favicon
│   ├── package.json                        # Frontend scripts & dependencies (fertileaf-ai-frontend)
│   ├── package-lock.json                   # Deterministic npm dependency lockfile
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.ts                      # Vite build & /api proxy to 127.0.0.1:8000
│   ├── public/                             # Static public assets (fertileaf-logo.png)
│   └── src/
│       ├── main.tsx & App.tsx              # Router, Auth guards, MotionConfig & backend bootstrap
│       ├── index.css & design/             # Design tokens, typography & botanical CSS utilities
│       ├── assets/fertileafLogo.ts         # Embedded PNG logo URI for offline UI & PDF export
│       ├── config/                         # crops.ts (8 crops), units.ts, motion.ts
│       ├── data/mockData.ts                # Demo scan plates, fertilizers, accounts & audit trail
│       ├── store/useAppStore.ts            # Persisted Zustand state + backend hydration
│       ├── lib/                            # api.ts, imageCheck.ts, pdfReport.ts (2-page watermarked PDF)
│       ├── types/index.ts                  # TypeScript models & settings contracts
│       └── features/
│           ├── intro/                      # HelloIntro.tsx & LeafMark.tsx (FertileafLogo + SVG circuit-leaf)
│           ├── landing/                    # LandingPage.tsx
│           ├── auth/                       # AuthPages.tsx (Login, 3-Step Register, Pending, Suspended)
│           ├── layouts/                    # FarmerLayout.tsx & AdminLayout.tsx (sidebars + Ctrl+K palette)
│           ├── components/                 # SpecimenPlate, ConfidencePanel, FieldFertilizerPlanner, NutrientExplainer, MotionPrimitives, AnimatedNumber
│           ├── calculator/                 # FertilizerCalculatorPage.tsx & plan.ts (+ Vitest tests)
│           ├── farmer/                     # NewScanPage, FarmerHomePage, ScanResultPage, FertilizersPage, HistoryPage, ProfilePage
│           └── admin/                      # AdminOverviewPage, AdminApprovalsPage, AdminUsersPage, AdminWorkbenchPage, AdminCataloguePage, AdminAuditPage, AdminSettingsPage
│
├── assets/                                 # Curated showcase assets referenced by README.md
│   ├── fertileaf-logo.png
│   ├── dashboards/                         # Generated multi-panel visual diagnostic boards
│   └── attributions/                       # Generated Integrated Gradients attribution maps
│
├── INPUT/                                  # Sample leaf photos ready for immediate CLI / UI testing
│   ├── ashgourd/
│   ├── banana/
│   ├── bitter_gourd/
│   ├── coffee/
│   ├── cucumber/
│   ├── eggplant/
│   ├── rice/
│   └── tomato/
│
└── trained_model_*/labels.json             # Class label manifests (heavy .pt/.pth weights ignored by Git)
```

---

## 🚀 Installation & Running Fertileaf AI

All commands below assume your terminal working directory is **`FINAL_PROJECT/`**:

### 1. Python Backend Environment (`FINAL_PROJECT/`)
```powershell
cd FINAL_PROJECT
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install PyTorch (CUDA 12.x / CPU) and requirements
pip install torch torchvision
pip install -r requirements.txt
```

### 2. Frontend Setup (`FINAL_PROJECT/FRONTEND/`)
```powershell
cd FRONTEND
npm install
cd ..
```

### 3. Run Options

#### Option A — Full-Stack Development Mode (Live `app.py` Backend + Vite HMR Frontend)
Open two terminals inside `FINAL_PROJECT/`:

- **Terminal 1 (Python Inference Server — runs on `http://127.0.0.1:8000`)**:
  ```powershell
  python app.py --serve --port 8000
  ```
- **Terminal 2 (React Frontend — opens with auto-proxied `/api`)**:
  ```powershell
  cd FRONTEND
  npm run dev
  ```

#### Option B — Single-Server Production Build
Build the React app once into `FRONTEND/dist/` and let `app.py` serve both the API and the entire SPA from one origin (`http://127.0.0.1:8000`):
```powershell
cd FRONTEND
npm run build
cd ..
python app.py --serve --port 8000
```

#### Option C — Offline UI Preview (Zero Backend Required)
Run only `cd FRONTEND && npm run dev` to explore the full Landing Page, Hello Curtain, Farmer Workspace, Land Fertilizer Calculator, 2-Page PDF Export, and Admin Console using bundled specimen data in Preview Mode.

#### Option D — Interactive Terminal & Batch CLI (`app.py`)
```powershell
python app.py --status                       # Inspect crop models, sample images & CUDA/CPU device
python app.py                                # Interactive crop & sample image selector menu
python app.py tomato path/to/leaf.jpg        # Analyze a custom Tomato leaf with TTA + Grad-CAM++ + IG
python app.py coffee --all                   # Batch-process all sample images in INPUT/coffee/
python app.py --crop all --all               # Run all 8 crops across INPUT/*
python app.py cucumber leaf.jpg --all-models # Run full 10-model Cucumber ensemble
```

### Verification Tests (`FRONTEND/`)
```powershell
cd FRONTEND
npm run build   # TypeScript typecheck (tsc -b) + Vite production bundle
npm test        # Vitest unit tests (plan math + binary PDF generation)
```

---

## 🌐 REST API Reference (`web_api.py`)

When launched via `python app.py --serve`, **`web_api.py`** exposes the following endpoints to `FRONTEND/`:

| Method | Endpoint | Purpose |
|:---:|:---|:---|
| `GET` | `/api/health` | Engine readiness, active compute device (`CUDA` / `CPU`), and count of ready crop pipelines |
| `GET` | `/api/bootstrap` | Full initial state hydration (crops, sample filenames, users, products, recommendations, scans, audit log, PDF & Landing settings) |
| `GET` | `/api/crops` | Registry metadata, botanical names, classes, and default agronomy baselines across all 8 crops |
| `GET` | `/api/history` | Saved desktop/web diagnostic history records |
| `POST` | `/api/predict` | Live multi-part image upload or bundled sample inference returning ranked probabilities, Grad-CAM++/heatmap URLs, IG overlays, focus coordinates, and warnings |
| `GET` | `/api/samples/<crop>/<file>` | Streams bundled leaf sample images from `INPUT/` |
| `GET` | `/api/output/<path>` | Streams generated CLI dashboards & per-scan visual overlays from `OUTPUT/` |
| `POST` | `/api/auth/login` & `/api/auth/register` | Account login and farmer registration queue submission |
| `PUT` | `/api/users/<id>/status` & `/role` & `POST /plots` | Admin approvals, role management, and farmer saved land plots |
| `POST` | `/api/scans/<scanId>/feedback` | Saves farmer field verification verdicts & notes |
| `GET/POST/DELETE` | `/api/products` & `/api/products/<id>` | Fertilizer SKU CRUD synced to Admin Catalogue & Farmer Planner |
| `PUT` | `/api/recommendations/<crop>/<cls>` | Updates crop × condition field treatment guidance |
| `PUT` | `/api/settings` | Persists announcement banner, units, locale, PDF template/watermark settings, and Landing Page copy |

---

## 🐙 Pushing Safely to GitHub with GitHub Desktop

Because trained PyTorch checkpoints (`.pt` / `.pth`, **41 MB – 189 MB per file**) exceed GitHub's standard 100 MB file limit and `node_modules/` holds thousands of generated package files, **`FINAL_PROJECT/`** is already configured cleanly for GitHub Desktop:

1. **`.gitignore` Protections Already Configured**:
   - Excludes heavy weights (`*.pt`, `*.pth`, `*.safetensors`, `*.onnx`, `*.ckpt`, `*.bin`, `*.h5`), keeping repository size fast and under GitHub limits while preserving `trained_model_*/labels.json`.
   - Excludes `FRONTEND/node_modules/`, `FRONTEND/dist/`, `FRONTEND/*.tsbuildinfo`, `OUTPUT/`, `.web_scans/`, `harita_backend_state.json`, `__pycache__/`, `.venv/`, `.vscode/`, and raw `DATASET/` folders.
   - Keeps curated README showcase imagery tracked safely inside **`assets/`** (all images `< 2.6 MB`).
2. **Adding & Pushing in GitHub Desktop**:
   - **If creating a fresh repository from `FINAL_PROJECT/`**: Open **GitHub Desktop → File → Add Local Repository → Choose `FINAL_PROJECT/`** → click *Create a repository* (set *Git Ignore* to **`None`** so our prebuilt `.gitignore` stays active) → commit → **Publish repository**.
   - **If copying into an already-cloned GitHub repository**: Copy the contents of `FINAL_PROJECT/` (including hidden `.gitignore` and `.gitattributes`) into your cloned repo folder, review the clean Changes list in **GitHub Desktop** (confirming zero `.pt`/`.pth` or `node_modules` files appear), commit, and click **Push origin**.
3. **Keeping Local Checkpoints Functional**: Your local `.pt` and `.pth` weight files stay untouched on disk right inside `FINAL_PROJECT/` so `python app.py --serve` continues running live inference seamlessly after pushing.

---

## 👨‍💻 Author & Engineering Ownership

### **Swaraj Krishna P P**
*AI / ML & Full-Stack Deep Learning Engineer*  
Graduating Class of 2026 — **APJ Abdul Kalam Technological University (KTU)**

I conceptualized, trained, and engineered **Fertileaf AI** end-to-end across deep learning, explainable computer vision, agronomy calculation modeling, and full-stack desktop web design:

- **Modular Multi-Crop Deep Vision Pipeline (`app.py`, `utils/`)**: Unified 8 crop species across `EfficientNetV2-S`, `ConvNeXt-Small`, `ConvNeXt-Tiny`, and `EfficientNet-B3` backbones with single-slot VRAM management, TTA, and species-specific aspect framing.
- **Dual Explainable AI Suite (`utils/gradcam.py`, `utils/visualization.py`)**: Combined `Grad-CAM++` / `Grad-CAM` spatial focus zone quantification with 50-step `Integrated Gradients` attributions and clinical severity/confusion guardrails.
- **Full-Stack Web Platform (`web_api.py` + `FRONTEND/`)**: Architected and built the React 18 + TypeScript + Tailwind desktop platform featuring the `HelloIntro` curtain, interactive Landing Showcase, Farmer Diagnosis & Specimen Plate viewer, Smart Intensity-Scaled Land & Fertilizer Planner (with 18% DAP credit and dynamic store links), Pure-TS 2-Page Watermarked PDF Reporter, and full Admin Operations & Content Studio.
