"""
Grad-CAM++, Grad-CAM, and Integrated Gradients implementation for leaf
nutrient deficiency models.

Includes:
  - Grad-CAM++ (multi-spot weighted localization) and classic Grad-CAM
  - Horizontal-flip smoothed CAM averaging for stable leaf heatmaps
  - EnsembleGradCAM and EnsembleModel for multi-fold ensembles
  - Spatial focus diagnostics (coverage, focus type, leaf zone)
  - Adaptive thresholded heatmap overlays and dark-theme Integrated Gradients
"""

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image, ImageFilter

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib import cm as mpl_cm
    from matplotlib.colors import LinearSegmentedColormap
    HAS_MPL = True
except ImportError:
    HAS_MPL = False


# ------------------------------------------------------------------ #
#                    Grad-CAM / Grad-CAM++                             #
# ------------------------------------------------------------------ #

class GradCAM:
    """Grad-CAM and Grad-CAM++ visual explanations for convolutional/ConvNeXt models.

    Registers forward/backward hooks on a target spatial feature layer to
    capture activations and gradients, producing class-discriminative heatmaps.
    """

    def __init__(self, model, target_layer, method="gradcam++", smooth_flip=True):
        self.model = model
        self.target_layer = target_layer
        self.method = method
        self.smooth_flip = smooth_flip
        self.activations = None
        self.gradients = None
        self._hooks = []

        self._hooks.append(
            target_layer.register_forward_hook(self._save_activation)
        )
        self._hooks.append(
            target_layer.register_full_backward_hook(self._save_gradient)
        )

    def _save_activation(self, module, inp, out):
        self.activations = out.detach()

    def _save_gradient(self, module, grad_in, grad_out):
        self.gradients = grad_out[0].detach()

    def _compute_single(self, tensor, class_idx):
        self.model.eval()
        inp = tensor.detach().requires_grad_(True)
        output = self.model(inp)

        self.model.zero_grad(set_to_none=True)
        one_hot = torch.zeros_like(output)
        one_hot[0, class_idx] = 1.0
        output.backward(gradient=one_hot, retain_graph=False)

        act = self.activations
        grad = self.gradients

        if self.method == "gradcam++":
            g2 = grad.pow(2)
            g3 = grad.pow(3)
            # Use non-negative activations in denominator so ConvNeXt/SiLU
            # negative features never flip denominator sign when grad > 0.
            sum_act = F.relu(act).sum(dim=(2, 3), keepdim=True)
            denom = 2.0 * g2 + sum_act * g3 + 1e-7
            alpha = torch.where(grad > 0, g2 / denom, torch.zeros_like(grad))
            weights = (alpha * F.relu(grad)).sum(dim=(2, 3), keepdim=True)
        else:
            weights = grad.mean(dim=(2, 3), keepdim=True)

        cam = torch.sum(weights * act, dim=1, keepdim=True)
        cam = F.relu(cam)
        cam = F.interpolate(
            cam, size=inp.shape[2:], mode="bilinear", align_corners=False
        )
        return cam[0, 0]

    def generate(self, input_tensor, class_idx):
        """Return a normalised [H, W] numpy heatmap in [0, 1] for *class_idx*."""
        cam = self._compute_single(input_tensor, class_idx)
        if self.smooth_flip:
            cam_flip = self._compute_single(torch.flip(input_tensor, dims=[3]), class_idx)
            cam = 0.5 * (cam + torch.flip(cam_flip, dims=[1]))

        lo, hi = cam.min(), cam.max()
        if (hi - lo) > 1e-8:
            cam = (cam - lo) / (hi - lo)
        else:
            cam = torch.zeros_like(cam)

        return cam.cpu().numpy()

    def remove_hooks(self):
        for h in self._hooks:
            h.remove()
        self._hooks.clear()


# ------------------------------------------------------------------ #
#                   Target-layer detection                             #
# ------------------------------------------------------------------ #

def get_target_layer(backbone):
    """Find the last spatial feature-map layer in a timm EfficientNet or ConvNeXt."""
    for attr in ("bn2", "act2", "conv_head"):
        layer = getattr(backbone, attr, None)
        if layer is not None:
            return layer
    if hasattr(backbone, "stages") and len(backbone.stages) > 0:
        return backbone.stages[-1]
    if hasattr(backbone, "blocks") and len(backbone.blocks) > 0:
        return backbone.blocks[-1]
    raise ValueError("Could not find a suitable Grad-CAM target layer")


class EnsembleGradCAM:
    """Average Grad-CAM / Grad-CAM++ heatmaps across an ensemble of models."""

    def __init__(self, models, method="gradcam++", smooth_flip=True):
        self.method = method
        self.engines = []
        for m in models:
            backbone = getattr(m, "backbone", m)
            target_layer = get_target_layer(backbone)
            self.engines.append(
                GradCAM(m, target_layer, method=method, smooth_flip=smooth_flip)
            )

    @property
    def layer_name(self):
        if not self.engines:
            return "none"
        names = []
        for eng in self.engines:
            n = eng.target_layer.__class__.__name__
            if n not in names:
                names.append(n)
        return ", ".join(names)

    def generate(self, input_tensor, class_idx):
        """Return an averaged [H, W] heatmap in [0, 1] across ensemble models."""
        cams = []
        for i, engine in enumerate(self.engines):
            tensor_i = input_tensor[i] if isinstance(input_tensor, (list, tuple)) else input_tensor
            cams.append(engine.generate(tensor_i, class_idx))
        avg_cam = np.mean(cams, axis=0)
        lo, hi = avg_cam.min(), avg_cam.max()
        if (hi - lo) > 1e-8:
            avg_cam = (avg_cam - lo) / (hi - lo)
        else:
            avg_cam = np.zeros_like(avg_cam)
        return avg_cam

    def remove_hooks(self):
        for engine in self.engines:
            engine.remove_hooks()
        self.engines.clear()


class EnsembleModel(nn.Module):
    """Wrap multiple models into a single module outputting log-mean probabilities."""

    def __init__(self, models):
        super().__init__()
        self.models = nn.ModuleList(models)

    def forward(self, x):
        probs = torch.stack([F.softmax(m(x), dim=1) for m in self.models], dim=0).mean(dim=0)
        return torch.log(probs.clamp_min(1e-8))


# ------------------------------------------------------------------ #
#                Spatial diagnostics & heatmap helpers                 #
# ------------------------------------------------------------------ #

def analyze_cam_focus(heatmap):
    """Extract interpretable spatial diagnostics from a [0, 1] heatmap."""
    if heatmap is None or heatmap.size == 0:
        return {"coverage_pct": 0.0, "peak_val": 0.0, "focus_type": "None", "zone": "N/A"}

    hm = np.asarray(heatmap, dtype=np.float32)
    peak_val = float(hm.max())
    coverage_pct = float((hm >= 0.45).mean() * 100.0)

    if coverage_pct < 12.0:
        focus_type = "Focused"
    elif coverage_pct < 28.0:
        focus_type = "Regional"
    else:
        focus_type = "Diffuse"

    weights = np.clip(hm - 0.30, 0.0, None)
    w_sum = float(weights.sum())
    if w_sum > 1e-6:
        h, w = hm.shape
        yy, xx = np.mgrid[0:h, 0:w]
        cy = float((yy * weights).sum() / w_sum) / max(h - 1, 1)
        cx = float((xx * weights).sum() / w_sum) / max(w - 1, 1)
        v_pos = "Upper" if cy < 0.36 else ("Lower" if cy > 0.64 else "Mid")
        h_pos = "Left" if cx < 0.36 else ("Right" if cx > 0.64 else "Center")
        zone = "Central" if (v_pos == "Mid" and h_pos == "Center") else f"{v_pos}-{h_pos}".replace("Mid-", "").replace("-Center", "")
    else:
        cy, cx = 0.5, 0.5
        zone = "Minimal"

    return {
        "coverage_pct": coverage_pct,
        "peak_val": peak_val,
        "focus_type": focus_type,
        "zone": zone,
        "focus_point": {"x": round(cx, 4), "y": round(cy, 4)},
    }


def render_heatmap_rgba(heatmap, target_wh, colormap="turbo", threshold=0.14):
    """Render a [0-1] heatmap as an RGBA PIL Image for interactive web opacity blending."""
    w, h = target_wh
    hm_pil = Image.fromarray((np.clip(heatmap, 0, 1) * 255).astype(np.uint8))
    hm_resized = np.array(hm_pil.resize((w, h), Image.BILINEAR)) / 255.0

    try:
        cmap = mpl_cm.get_cmap(colormap)
    except ValueError:
        cmap = mpl_cm.get_cmap("jet")
    rgba = cmap(hm_resized)
    alpha = np.clip((hm_resized - threshold) / max(1.0 - threshold, 1e-6), 0.0, 1.0) ** 0.72
    rgba[:, :, 3] = alpha
    return Image.fromarray((np.clip(rgba, 0.0, 1.0) * 255).astype(np.uint8), mode="RGBA")


def overlay_heatmap(image_np, heatmap, alpha=0.62, colormap="turbo", threshold=0.14):
    """Blend a [0-1] heatmap onto an RGB image using confidence-modulated alpha.

    Pixels below *threshold* preserve the original leaf/background unmodified,
    while high-attention pixels glow brightly for clear symptom localization.
    """
    h, w = image_np.shape[:2]

    hm_pil = Image.fromarray((np.clip(heatmap, 0, 1) * 255).astype(np.uint8))
    hm_resized = np.array(hm_pil.resize((w, h), Image.BILINEAR)) / 255.0

    try:
        cmap = mpl_cm.get_cmap(colormap)
    except ValueError:
        cmap = mpl_cm.get_cmap("jet")
    coloured = cmap(hm_resized)[:, :, :3]

    if threshold > 0.0:
        eff_alpha = alpha * np.clip((hm_resized - threshold) / max(1.0 - threshold, 1e-6), 0.0, 1.0) ** 0.75
        eff_alpha = eff_alpha[:, :, None]
    else:
        eff_alpha = alpha

    blended = (1.0 - eff_alpha) * image_np + eff_alpha * coloured
    return np.clip(blended, 0.0, 1.0)


def draw_hotspot_contours(ax, heatmap, target_wh, levels=(0.55, 0.78)):
    """Overlay crisp hotspot contour boundaries on a matplotlib Axes."""
    w, h = target_wh
    hm_pil = Image.fromarray((np.clip(heatmap, 0, 1) * 255).astype(np.uint8))
    hm_resized = np.array(hm_pil.resize((w, h), Image.BILINEAR)) / 255.0

    valid_levels = [lv for lv in levels if hm_resized.max() >= lv and hm_resized.min() < lv]
    if not valid_levels:
        return
    styles = ["dashed", "solid"][:len(valid_levels)]
    colors = ["#79c0ff", "#ffffff"][:len(valid_levels)]
    ax.contour(
        hm_resized,
        levels=valid_levels,
        colors=colors,
        linewidths=1.2,
        linestyles=styles,
        alpha=0.85,
    )


def create_combined_heatmap(cam_maps, ranked_top):
    """Probability-weighted combination of per-class Grad-CAM / Grad-CAM++ maps."""
    combined = None
    total_w = 0.0
    for cls, prob in ranked_top:
        if cls in cam_maps:
            w = float(prob)
            combined = w * cam_maps[cls] if combined is None else combined + w * cam_maps[cls]
            total_w += w
    if combined is not None and total_w > 0:
        combined /= total_w
        lo, hi = combined.min(), combined.max()
        if (hi - lo) > 1e-8:
            combined = (combined - lo) / (hi - lo)
    else:
        combined = np.zeros((384, 384))
    return combined


# ------------------------------------------------------------------ #
#          Integrated Gradients  (SHAP-like attribution)               #
# ------------------------------------------------------------------ #

def compute_integrated_gradients(model, input_tensor, class_idx,
                                  n_steps=50, device=None, batch_size=4):
    """Pixel-level attribution via memory-efficient batched Integrated Gradients."""
    if device is None:
        device = input_tensor.device

    model.eval()
    baseline = torch.zeros_like(input_tensor)
    diff = input_tensor - baseline
    alphas = torch.linspace(0.0, 1.0, steps=n_steps + 1, device=device, dtype=input_tensor.dtype)
    total_grads = torch.zeros_like(input_tensor)

    sub_models = list(model.models) if isinstance(model, EnsembleModel) else None

    for start in range(0, len(alphas), batch_size):
        alpha_chunk = alphas[start:start + batch_size].view(-1, 1, 1, 1)
        interp_base = (baseline + alpha_chunk * diff).detach()

        if sub_models is not None:
            # Compute log(mean_prob[class_idx]) gradient one model at a time:
            # d/dx log(1/M sum p_m) = (sum d/dx p_m) / (sum p_m)
            with torch.no_grad():
                sum_p = sum(F.softmax(m(interp_base), dim=1)[:, class_idx] for m in sub_models).clamp_min(1e-8)

            interp = interp_base.clone().requires_grad_(True)
            for m in sub_models:
                p_m = F.softmax(m(interp), dim=1)[:, class_idx]
                loss = (p_m / sum_p).sum()
                m.zero_grad(set_to_none=True)
                loss.backward()
            total_grads += interp.grad.detach().sum(dim=0, keepdim=True)
        else:
            interp = interp_base.requires_grad_(True)
            out = model(interp)
            model.zero_grad(set_to_none=True)
            out[:, class_idx].sum().backward()
            total_grads += interp.grad.detach().sum(dim=0, keepdim=True)

    avg_grads = total_grads / (n_steps + 1)
    ig = diff.detach() * avg_grads
    return ig[0].sum(dim=0).cpu().numpy()


def _dark_diverging_cmap():
    """Dark-theme diverging colormap (Cyan -> Charcoal -> Coral/Amber)."""
    return LinearSegmentedColormap.from_list(
        "dark_ig",
        ["#00b4d8", "#1f6feb", "#12161f", "#f0883e", "#ff4d4f"],
        N=256,
    )


def save_attribution_image(original_img, attr_map, output_path,
                            title="Integrated Gradients Attribution"):
    """Save a three-panel dark-theme attribution visualisation.

    Panels: Original Leaf | Signed Attribution (99.5th pct clipped) | Smoothed Positive Overlay.
    """
    if not HAS_MPL:
        print("[WARN] matplotlib not available – skipping attribution image")
        return

    BG = "#0d1117"
    CARD = "#161b22"
    fig, axes = plt.subplots(1, 3, figsize=(21, 7.2), facecolor=BG)

    h, w = attr_map.shape[:2]
    img_np = np.array(original_img.resize((w, h), Image.LANCZOS)) / 255.0

    # 1) Original
    axes[0].imshow(img_np)
    axes[0].set_title("Original Leaf", color="#e6edf3", fontsize=14, fontweight="bold", pad=10)
    axes[0].axis("off")

    # 2) Signed attribution (percentile-clipped dark diverging map)
    abs_clip = float(np.percentile(np.abs(attr_map), 99.5))
    abs_clip = max(abs_clip, 1e-8)
    im = axes[1].imshow(
        attr_map,
        cmap=_dark_diverging_cmap(),
        vmin=-abs_clip,
        vmax=abs_clip,
    )
    axes[1].set_facecolor(CARD)
    axes[1].set_title(
        "Signed Attribution Map\n(Red: Supporting | Blue: Opposing)",
        color="#e6edf3", fontsize=13, fontweight="bold", pad=10,
    )
    axes[1].axis("off")
    cb = plt.colorbar(im, ax=axes[1], fraction=0.046, pad=0.04)
    cb.ax.yaxis.set_tick_params(color="#8b949e")
    plt.setp(cb.ax.yaxis.get_ticklabels(), color="#e6edf3")

    # 3) Smoothed positive-attribution overlay
    pos = np.clip(attr_map, 0, None)
    p99 = float(np.percentile(pos, 99.2))
    if p99 > 1e-8:
        pos = np.clip(pos / p99, 0.0, 1.0)
    else:
        pos = np.zeros_like(pos)
    pos_img = Image.fromarray((pos * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=1.5))
    pos_smooth = np.array(pos_img, dtype=np.float32) / 255.0
    if pos_smooth.max() > 1e-8:
        pos_smooth = pos_smooth / pos_smooth.max()

    overlay = overlay_heatmap(img_np, pos_smooth, alpha=0.72, colormap="inferno", threshold=0.10)
    axes[2].imshow(overlay)
    axes[2].set_title(
        "Positive Symptom Evidence\n(Smoothed Pixel Attribution)",
        color="#e6edf3", fontsize=13, fontweight="bold", pad=10,
    )
    axes[2].axis("off")

    fig.suptitle(title, fontsize=18, color="#58a6ff", fontweight="bold", y=0.98)
    fig.savefig(output_path, dpi=150, bbox_inches="tight",
                facecolor=BG, edgecolor="none")
    plt.close(fig)
