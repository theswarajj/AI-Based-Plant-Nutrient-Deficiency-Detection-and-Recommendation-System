"""
Premium dashboard visualisation for crop nutrient deficiency analysis.

Creates a dark-themed composite clinical/agronomy output dashboard:
  Header — Crop, Image, Model Architecture, Agreement & Attention Method
  Row 1  — Original leaf | Combined Grad-CAM++ Focus | Top-3 Class Heatmaps + Colorbar
  Row 2  — Diagnostic Status, Confidence & Warning Banner
  Row 3  — Probability Distribution Chart (left) | Structured Action Plan (right)
"""

import os
import textwrap
import numpy as np

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import matplotlib.gridspec as gridspec
    from matplotlib import cm as mpl_cm
    from matplotlib.colors import Normalize
    from matplotlib.patches import FancyBboxPatch
    from PIL import Image
    HAS_MPL = True
except ImportError:
    HAS_MPL = False

from .gradcam import analyze_cam_focus, draw_hotspot_contours, overlay_heatmap
from .recommendations import pretty_class_name

# ------------------------------------------------------------------ #
#  Dark-theme colour palette                                           #
# ------------------------------------------------------------------ #
BG_COLOR       = "#0d1117"
BG_CARD        = "#161b22"
BG_ELEVATED    = "#1c222b"
TEXT_PRIMARY   = "#e6edf3"
TEXT_SECONDARY = "#8b949e"
ACCENT_BLUE    = "#58a6ff"
ACCENT_CYAN    = "#79c0ff"
ACCENT_RED     = "#f85149"
ACCENT_ORANGE  = "#d29922"
ACCENT_GREEN   = "#3fb950"
ACCENT_YELLOW  = "#e3b341"
BORDER         = "#30363d"


# ------------------------------------------------------------------ #
#  Helpers                                                             #
# ------------------------------------------------------------------ #

def _bar_color(prob, is_healthy=False):
    if is_healthy:
        return ACCENT_GREEN if prob >= 0.40 else "#2ea043"
    if prob >= 0.60:
        return ACCENT_RED
    if prob >= 0.40:
        return ACCENT_ORANGE
    if prob >= 0.20:
        return ACCENT_YELLOW
    return "#388bfd"


def _severity(ranked, has_healthy=True):
    """Return (confidence_label, colour, one-liner) for the top prediction."""
    top_cls, top_p = ranked[0]
    pretty_top = pretty_class_name(top_cls)
    if top_cls.lower() == "healthy":
        if top_p >= 0.70:
            return f"{top_p:.0%}", ACCENT_GREEN, "Leaf appears healthy — no deficiency detected"
        if top_p >= 0.50:
            return f"{top_p:.0%}", ACCENT_GREEN, "Likely healthy — no major deficiency detected"
        return f"{top_p:.0%}", ACCENT_YELLOW, "Possible healthy or mild stress — inspect leaf"
    if top_p >= 0.70:
        return f"{top_p:.0%}", ACCENT_RED, f"Strong {pretty_top} deficiency signal"
    if top_p >= 0.50:
        return f"{top_p:.0%}", ACCENT_ORANGE, f"{pretty_top} deficiency indicated"
    return f"{top_p:.0%}", ACCENT_YELLOW, f"Possible {pretty_top} signal — inspect closely"


def _title_color(cls_name, prob):
    if cls_name.lower() == "healthy":
        return ACCENT_GREEN
    if prob >= 0.50:
        return ACCENT_RED
    if prob >= 0.30:
        return ACCENT_ORANGE
    return ACCENT_YELLOW


# ------------------------------------------------------------------ #
#  Main dashboard builder                                              #
# ------------------------------------------------------------------ #

def create_dashboard(original_img, cam_maps, combined_cam, ranked,
                     crop_name, image_name, output_path,
                     recommendations_dict=None, metadata=None):
    """Create and save a composite precision-agronomy analysis dashboard.

    Parameters
    ----------
    original_img : PIL.Image
    cam_maps : dict  class_name -> ndarray [H, W] in [0, 1]
    combined_cam : ndarray [H, W]
    ranked : list of (class_name, probability)
    crop_name : str   display name like "Coffee"
    image_name : str  original file name
    output_path : str where to write the PNG
    recommendations_dict : dict  class_name -> dict(region, description, action, severity_note)
    metadata : optional dict with keys:
        model_info, agreement, warning, nutrient_risks, model_note, cam_method
    """
    if not HAS_MPL:
        print("[WARN] matplotlib not available — cannot create dashboard")
        return None

    meta = metadata or {}
    ow, oh = original_img.size
    scale = 400.0 / max(ow, oh, 1)
    display_wh = (max(1, int(round(ow * scale))), max(1, int(round(oh * scale))))
    img_resized = original_img.resize(display_wh, Image.LANCZOS)
    img_np = np.array(img_resized) / 255.0

    has_healthy = any(c.lower() == "healthy" for c, _ in ranked)
    sev_label, sev_color, sev_desc = _severity(ranked, has_healthy)
    top_n = min(3, len(ranked))
    top_cls, top_prob = ranked[0]
    pretty_top = pretty_class_name(top_cls)
    margin = (top_prob - ranked[1][1]) if len(ranked) > 1 else top_prob

    focus_stats = analyze_cam_focus(cam_maps.get(top_cls, combined_cam))
    cam_label = meta.get("cam_method", "Grad-CAM++")

    plt.rcParams.update({
        "figure.facecolor": BG_COLOR,
        "axes.facecolor": BG_CARD,
        "text.color": TEXT_PRIMARY,
        "axes.labelcolor": TEXT_PRIMARY,
        "xtick.color": TEXT_SECONDARY,
        "ytick.color": TEXT_SECONDARY,
        "font.family": "sans-serif",
    })

    fig = plt.figure(figsize=(28, 18.5))
    fig.suptitle(
        f"{crop_name} Nutrient Deficiency Analysis — {image_name}",
        fontsize=22, fontweight="bold", color=TEXT_PRIMARY, y=0.982,
    )

    # Subtitle with model / agreement / spatial stats
    sub_parts = []
    if meta.get("model_info"):
        sub_parts.append(meta["model_info"])
    if meta.get("agreement"):
        sub_parts.append(f"Agreement: {meta['agreement']}")
    sub_parts.append(f"Explainability: {cam_label}")
    sub_parts.append(
        f"Symptom Focus: {focus_stats['focus_type']} ({focus_stats['zone']}, {focus_stats['coverage_pct']:.0f}% area)"
    )
    fig.text(
        0.5, 0.952, "   •   ".join(sub_parts),
        ha="center", va="center", fontsize=11.5, color=TEXT_SECONDARY,
    )

    gs = gridspec.GridSpec(
        3, 6,
        width_ratios=[1.0, 1.0, 1.0, 1.0, 1.0, 0.08],
        height_ratios=[4.0, 0.72, 4.3],
        hspace=0.28, wspace=0.11,
        left=0.03, right=0.96, top=0.915, bottom=0.045,
    )

    # ---- ROW 0 — Visual Explainability Strip -------------------------
    orig_w, orig_h = meta.get("orig_size", original_img.size)
    ax0 = fig.add_subplot(gs[0, 0])
    ax0.imshow(img_np)
    ax0.set_title(
        f"Original Leaf\n({orig_w}×{orig_h})",
        fontsize=12.5, color=TEXT_PRIMARY, fontweight="bold", pad=10,
    )
    ax0.axis("off")

    ax1 = fig.add_subplot(gs[0, 1])
    ax1.imshow(overlay_heatmap(img_np, combined_cam, alpha=0.62, colormap="turbo", threshold=0.14))
    draw_hotspot_contours(ax1, combined_cam, display_wh)
    ax1.set_title(
        f"Combined {cam_label}\n(Focus: {focus_stats['zone']} • {focus_stats['coverage_pct']:.0f}%)",
        fontsize=12, color=ACCENT_CYAN, fontweight="bold", pad=10,
    )
    ax1.axis("off")

    for i in range(3):
        ax = fig.add_subplot(gs[0, 2 + i])
        if i < top_n:
            cls_name, cls_prob = ranked[i]
            if cls_name in cam_maps:
                hm = cam_maps[cls_name]
                ax.imshow(overlay_heatmap(img_np, hm, alpha=0.65, colormap="turbo", threshold=0.14))
                draw_hotspot_contours(ax, hm, display_wh)
            else:
                ax.imshow(img_np)
            rank_tag = f"#{i + 1} "
            ax.set_title(
                f"{rank_tag}{pretty_class_name(cls_name)}\n({cls_prob:.1%})",
                fontsize=12.5, color=_title_color(cls_name, cls_prob),
                fontweight="bold", pad=10,
            )
        else:
            ax.set_facecolor(BG_COLOR)
        ax.axis("off")

    # Slim attention intensity colorbar
    ax_cb = fig.add_subplot(gs[0, 5])
    sm = mpl_cm.ScalarMappable(norm=Normalize(vmin=0, vmax=1), cmap="turbo")
    cb = fig.colorbar(sm, cax=ax_cb)
    cb.set_ticks([0.0, 0.25, 0.5, 0.75, 1.0])
    cb.set_ticklabels(["Low", "0.25", "Med", "0.75", "Peak"])
    cb.ax.tick_params(colors=TEXT_SECONDARY, labelsize=9.5)
    cb.outline.set_edgecolor(BORDER)
    ax_cb.set_title("Focus", fontsize=10, color=TEXT_SECONDARY, pad=8)

    # ---- ROW 1 — Diagnostic Status & Reliability Banner --------------
    ax_ban = fig.add_subplot(gs[1, :5])
    ax_ban.set_facecolor(BG_COLOR)
    ax_ban.axis("off")

    urgent = [pretty_class_name(c) for c, p in ranked if c.lower() != "healthy" and p >= 0.40]
    banner_main = f"CONFIDENCE: {sev_label}   |   PREDICTION: {pretty_top} ({top_prob:.1%})"
    if urgent and urgent != [pretty_top]:
        banner_main += f"   |   ATTENTION: {', '.join(urgent)}"

    warning_msg = meta.get("warning")
    if warning_msg:
        status_line = f"[!] {warning_msg}"
        status_col = ACCENT_YELLOW
    else:
        status_line = f"{sev_desc}   •   Confidence Margin over #2: +{margin:.1%}"
        status_col = TEXT_PRIMARY

    box = FancyBboxPatch(
        (0.02, 0.12), 0.96, 0.76,
        boxstyle="round,pad=0.015,rounding_size=0.03",
        facecolor=BG_CARD, edgecolor=sev_color, linewidth=2.2,
        transform=ax_ban.transAxes, clip_on=False,
    )
    ax_ban.add_patch(box)
    ax_ban.text(
        0.5, 0.65, banner_main,
        fontsize=15.5, fontweight="bold", color=sev_color,
        ha="center", va="center", transform=ax_ban.transAxes,
    )
    ax_ban.text(
        0.5, 0.26, status_line[:145] + ("..." if len(status_line) > 145 else ""),
        fontsize=11, color=status_col,
        ha="center", va="center", transform=ax_ban.transAxes,
    )

    # ---- ROW 2 LEFT — Probability Bar Chart --------------------------
    ax_bars = fig.add_subplot(gs[2, :2])
    ax_bars.set_facecolor(BG_CARD)

    classes = [pretty_class_name(c) for c, _ in ranked]
    probs = [float(p) for _, p in ranked]
    colors = [_bar_color(p, c.lower() == "healthy") for c, p in ranked]

    y_pos = np.arange(len(classes))[::-1]
    bars = ax_bars.barh(y_pos, probs, color=colors, height=0.58, edgecolor="none", alpha=0.92)

    for bar, prob in zip(bars, probs):
        w = bar.get_width()
        lx = w + 0.02 if w < 0.80 else w - 0.03
        lha = "left" if w < 0.80 else "right"
        lcol = TEXT_PRIMARY if w < 0.80 else BG_COLOR
        ax_bars.text(
            lx, bar.get_y() + bar.get_height() / 2,
            f"{prob:.1%}", va="center", ha=lha,
            fontsize=11.5, fontweight="bold", color=lcol,
        )

    ax_bars.set_yticks(y_pos)
    ax_bars.set_yticklabels(classes, fontsize=11.5, fontweight="bold")
    ax_bars.set_xlim(0, 1.12)
    ax_bars.set_xticks([0.0, 0.2, 0.4, 0.6, 0.8, 1.0])
    ax_bars.set_xticklabels(["0%", "20%", "40%", "60%", "80%", "100%"], fontsize=10)
    ax_bars.grid(axis="x", color=BORDER, linestyle=":", alpha=0.45)
    ax_bars.set_axisbelow(True)

    ax_bars.axvline(x=0.50, color=ACCENT_RED, ls="--", alpha=0.65, lw=1.3)
    # Place threshold label cleanly at top (never colliding with x-axis ticks)
    ax_bars.text(
        0.50, 1.01, "50% Confidence Ref.",
        transform=ax_bars.get_xaxis_transform(),
        ha="center", va="bottom", fontsize=9.5, fontweight="bold", color=ACCENT_RED,
    )

    title_extra = ""
    if meta.get("nutrient_risks"):
        risk_txt = "   |   ".join(f"{k}: {v:.0f}%" for k, v in meta["nutrient_risks"].items())
        title_extra = f"\n({risk_txt})"
    ax_bars.set_title(
        f"Class Probability Distribution{title_extra}",
        fontsize=13.5, color=TEXT_PRIMARY, fontweight="bold", pad=28,
    )

    for spine in ("top", "right"):
        ax_bars.spines[spine].set_visible(False)
    for spine in ("bottom", "left"):
        ax_bars.spines[spine].set_color(BORDER)

    # ---- ROW 2 RIGHT — Structured Agronomic Action Plan --------------
    ax_sum = fig.add_subplot(gs[2, 2:5])
    ax_sum.set_facecolor(BG_CARD)
    ax_sum.set_xticks([])
    ax_sum.set_yticks([])
    for sp in ax_sum.spines.values():
        sp.set_visible(True)
        sp.set_color(BORDER)
        sp.set_linewidth(1.5)

    lines = []  # (text, size, weight, colour, indent_x)
    lines.append(("Agronomic Diagnosis & Treatment Plan", 16.5, "bold", ACCENT_BLUE, 0.03))
    lines.append((
        f"Primary Finding: {pretty_top} ({top_prob:.1%})   •   Confidence: {sev_label}",
        13, "bold", sev_color, 0.03,
    ))

    positive = [(c, p) for c, p in ranked if c.lower() != "healthy" and p >= 0.15]
    lines.append((
        f"Elevated Deficiency Signals (>=15%): {len(positive)}"
        + (f"   |   Urgent (>=40%): {len(urgent)}" if urgent else "")
        + f"   |   Leaf Focus: {focus_stats['zone']} ({focus_stats['focus_type']})",
        10.5, "normal", TEXT_SECONDARY, 0.03,
    ))

    if meta.get("model_note"):
        for wl in textwrap.wrap(f"Model Note: {meta['model_note']}", width=94):
            lines.append((wl, 9.8, "italic", ACCENT_YELLOW, 0.03))

    lines.append(("", 5, "normal", TEXT_PRIMARY, 0.03))

    shown = 0
    for idx_cls, (cls, prob) in enumerate(ranked[:4]):
        if idx_cls > 0 and prob < 0.12:
            continue
        shown += 1
        marker = "!!" if (prob >= 0.50 and cls.lower() != "healthy") else ("*" if prob >= 0.25 else "·")
        col = (
            ACCENT_GREEN if cls.lower() == "healthy"
            else (ACCENT_RED if prob >= 0.50 else (ACCENT_ORANGE if prob >= 0.25 else ACCENT_CYAN))
        )
        lines.append((f"{marker} {pretty_class_name(cls)} — {prob:.1%}", 12, "bold", col, 0.03))

        if recommendations_dict and cls in recommendations_dict:
            rec = recommendations_dict[cls]
            if isinstance(rec, dict):
                if rec.get("description") and idx_cls == 0:
                    for j, wl in enumerate(textwrap.wrap(rec["description"], width=86)):
                        prefix = "Symptoms: " if j == 0 else "          "
                        lines.append((prefix + wl, 10, "normal", TEXT_PRIMARY, 0.055))
                if rec.get("region"):
                    lines.append((f"Target Zone: {rec['region']}", 10, "normal", TEXT_SECONDARY, 0.055))
                if rec.get("action"):
                    for j, wl in enumerate(textwrap.wrap(rec["action"], width=86)):
                        prefix = "Action:   " if j == 0 else "          "
                        lines.append((prefix + wl, 10.2, "bold" if j == 0 and idx_cls == 0 else "normal", TEXT_PRIMARY if idx_cls == 0 else TEXT_SECONDARY, 0.055))
                if rec.get("severity_note") and idx_cls == 0:
                    for j, wl in enumerate(textwrap.wrap(rec["severity_note"], width=86)):
                        prefix = "Note:     " if j == 0 else "          "
                        lines.append((prefix + wl, 9.5, "italic", TEXT_SECONDARY, 0.055))
        lines.append(("", 4, "normal", TEXT_PRIMARY, 0.03))

    if shown < len(ranked):
        other_str = ", ".join(f"{pretty_class_name(c)} ({p:.1%})" for c, p in ranked[shown:6])
        lines.append((f"Lower-probability classes: {other_str}", 9.5, "normal", TEXT_SECONDARY, 0.03))

    y = 0.955
    for txt, sz, wt, col, x_pos in lines:
        if y < 0.03:
            break
        if not txt:
            y -= 0.022
            continue
        fw = wt if wt in ("bold", "normal") else "normal"
        fs = "italic" if wt == "italic" else "normal"
        ax_sum.text(
            x_pos, y, txt,
            fontsize=sz, fontweight=fw, color=col,
            transform=ax_sum.transAxes, va="top",
            fontfamily="sans-serif", fontstyle=fs,
        )
        y -= 0.035 + max(sz - 9, 0) * 0.0032

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    fig.savefig(output_path, dpi=150, bbox_inches="tight",
                facecolor=BG_COLOR, edgecolor="none")
    plt.close(fig)
    return output_path
