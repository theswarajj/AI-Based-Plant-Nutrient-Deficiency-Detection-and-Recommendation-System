"""
Fine-tune a pretrained EfficientNet-B3 on the PROCESSED cucumber dataset.

Expected folders (created by preprocess.py):
    PROCESSED/train/<class>/*.jpg
    PROCESSED/val/<class>/*.jpg
    PROCESSED/test/<class>/*.jpg

Install:  pip install torch torchvision timm scikit-learn matplotlib
Run:      python finetune.py

Why this setup works well for a small dataset (~170 training images):
  - ImageNet-pretrained backbone, 2-stage training (head first, then everything)
  - lower learning rate for the backbone than for the new head
  - warm-up + cosine decay, AdamW, label smoothing, class weights
  - strong augmentation that does NOT change leaf colour (no hue/saturation jitter)
  - model selection on validation macro-F1; test set is used only once at the end
  - test-time augmentation (original + flips) for the final prediction
"""
import random
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from torch.utils.data import DataLoader
from torchvision import datasets
from torchvision import transforms as T

import timm
from timm.data import resolve_data_config

# ---------------- settings ----------------
DATA_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\cucumber\PROCESSED")
MODEL_NAME = "efficientnet_b3.ra2_in1k"   # or "convnext_tiny.fb_in1k"
IMG_SIZE = 384
BATCH_SIZE = 16            # lower to 8 if you get an out-of-memory error
HEAD_EPOCHS = 5            # stage 1: only the new classifier layer trains
FT_EPOCHS = 40             # stage 2: whole network trains
WARMUP_EPOCHS = 2
LR_HEAD = 1e-3             # stage 1
LR_BACKBONE = 1e-4         # stage 2, pretrained layers
LR_NEW_HEAD = 1e-3         # stage 2, new classifier layer
WEIGHT_DECAY = 1e-2
LABEL_SMOOTHING = 0.1
PATIENCE = 12              # early stopping on val macro-F1
NUM_WORKERS = 0            # 0 is safest on Windows; try 2-4 for speed
SEED = 42
SAVE_PATH = "best_cucumber_model.pth"
# ------------------------------------------


def seed_everything(seed):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


def make_transforms(mean, std):
    # Leaf colour is the deficiency signal, so only brightness/contrast are jittered.
    train_tf = T.Compose([
        T.RandomResizedCrop(IMG_SIZE, scale=(0.5, 1.0), ratio=(0.85, 1.15)),
        T.RandomHorizontalFlip(),
        T.RandomVerticalFlip(),
        T.RandomApply([T.RandomRotation(30)], p=0.7),
        T.ColorJitter(brightness=0.2, contrast=0.2),
        T.RandomApply([T.GaussianBlur(3, sigma=(0.1, 1.5))], p=0.2),
        T.ToTensor(),
        T.Normalize(mean, std),
        T.RandomErasing(p=0.25, scale=(0.02, 0.12), value="random"),
    ])
    eval_tf = T.Compose([
        T.Resize((IMG_SIZE, IMG_SIZE)),
        T.ToTensor(),
        T.Normalize(mean, std),
    ])
    return train_tf, eval_tf


def set_backbone_trainable(model, trainable):
    for p in model.parameters():
        p.requires_grad = trainable
    for p in model.get_classifier().parameters():  # head always trains
        p.requires_grad = True


def run_epoch(model, loader, criterion, device, optimizer=None, scaler=None):
    train = optimizer is not None
    model.train(train)
    total_loss, preds, targets = 0.0, [], []
    use_amp = device.type == "cuda"
    with torch.set_grad_enabled(train):
        for x, y in loader:
            x, y = x.to(device), y.to(device)
            with torch.autocast(device_type=device.type, enabled=use_amp):
                out = model(x)
                loss = criterion(out, y)
            if train:
                optimizer.zero_grad(set_to_none=True)
                scaler.scale(loss).backward()
                scaler.unscale_(optimizer)
                nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                scaler.step(optimizer)
                scaler.update()
            total_loss += loss.item() * x.size(0)
            preds += out.argmax(1).cpu().tolist()
            targets += y.cpu().tolist()
    n = len(loader.dataset)
    acc = float(np.mean(np.array(preds) == np.array(targets)))
    f1 = f1_score(targets, preds, average="macro")
    return total_loss / n, acc, f1


@torch.no_grad()
def predict_tta(model, loader, device):
    """Average softmax over original + horizontal flip + vertical flip."""
    model.eval()
    all_probs, all_targets = [], []
    for x, y in loader:
        x = x.to(device)
        probs = model(x).softmax(1)
        probs += model(torch.flip(x, dims=[3])).softmax(1)
        probs += model(torch.flip(x, dims=[2])).softmax(1)
        all_probs.append((probs / 3).cpu())
        all_targets += y.tolist()
    probs = torch.cat(all_probs)
    return probs.argmax(1).numpy(), np.array(all_targets)


def main():
    seed_everything(SEED)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("Device:", device)
    if device.type == "cpu":
        print("No GPU found: training will be slow. Consider Google Colab / Kaggle (free GPU).")

    # ---- model: pretrained weights download automatically ----
    train_probe = datasets.ImageFolder(DATA_DIR / "train")
    classes = train_probe.classes
    model = timm.create_model(MODEL_NAME, pretrained=True, num_classes=len(classes),
                              drop_rate=0.3, drop_path_rate=0.1)
    cfg = resolve_data_config({}, model=model)
    train_tf, eval_tf = make_transforms(cfg["mean"], cfg["std"])
    model.to(device)

    train_ds = datasets.ImageFolder(DATA_DIR / "train", transform=train_tf)
    val_ds = datasets.ImageFolder(DATA_DIR / "val", transform=eval_tf)
    test_ds = datasets.ImageFolder(DATA_DIR / "test", transform=eval_tf)
    print("Classes:", classes)
    print(f"train {len(train_ds)} | val {len(val_ds)} | test {len(test_ds)}")

    pin = device.type == "cuda"
    train_dl = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True,
                          num_workers=NUM_WORKERS, pin_memory=pin, drop_last=len(train_ds) > BATCH_SIZE)
    val_dl = DataLoader(val_ds, batch_size=BATCH_SIZE, num_workers=NUM_WORKERS, pin_memory=pin)
    test_dl = DataLoader(test_ds, batch_size=BATCH_SIZE, num_workers=NUM_WORKERS, pin_memory=pin)

    # class weights handle imbalance (healthy has fewer images)
    counts = np.bincount(train_ds.targets, minlength=len(classes))
    weights = torch.tensor(counts.sum() / (len(classes) * counts), dtype=torch.float32).to(device)
    criterion = nn.CrossEntropyLoss(weight=weights, label_smoothing=LABEL_SMOOTHING)
    scaler = torch.amp.GradScaler("cuda", enabled=device.type == "cuda")

    best = {"f1": -1.0, "loss": 1e9}
    bad_epochs = 0

    def save_checkpoint(stage, ep, vf1, vloss):
        torch.save({"model": MODEL_NAME, "state_dict": model.state_dict(), "classes": classes,
                    "img_size": IMG_SIZE, "mean": cfg["mean"], "std": cfg["std"],
                    "stage": stage, "epoch": ep, "val_macro_f1": vf1}, SAVE_PATH)

    def is_better(vf1, vloss):
        return vf1 > best["f1"] or (vf1 == best["f1"] and vloss < best["loss"])

    # ---------- Stage 1: train only the new classifier ----------
    print("\n=== Stage 1: classifier head ===")
    set_backbone_trainable(model, False)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],
                            lr=LR_HEAD, weight_decay=WEIGHT_DECAY)
    for ep in range(1, HEAD_EPOCHS + 1):
        tl, ta, tf1 = run_epoch(model, train_dl, criterion, device, opt, scaler)
        vl, va, vf1 = run_epoch(model, val_dl, criterion, device)
        print(f"[head {ep:02d}] train loss {tl:.3f} acc {ta:.3f} | val loss {vl:.3f} acc {va:.3f} F1 {vf1:.3f}")
        if is_better(vf1, vl):
            best.update(f1=vf1, loss=vl)
            save_checkpoint("head", ep, vf1, vl)

    # ---------- Stage 2: fine-tune the whole network ----------
    print("\n=== Stage 2: full fine-tuning ===")
    set_backbone_trainable(model, True)
    head_ids = {id(p) for p in model.get_classifier().parameters()}
    backbone_params = [p for p in model.parameters() if id(p) not in head_ids]
    head_params = list(model.get_classifier().parameters())
    opt = torch.optim.AdamW([
        {"params": backbone_params, "lr": LR_BACKBONE},
        {"params": head_params, "lr": LR_NEW_HEAD},
    ], weight_decay=WEIGHT_DECAY)

    def lr_lambda(epoch):  # warm-up, then cosine decay
        if epoch < WARMUP_EPOCHS:
            return (epoch + 1) / WARMUP_EPOCHS
        progress = (epoch - WARMUP_EPOCHS) / max(1, FT_EPOCHS - WARMUP_EPOCHS)
        return 0.01 + 0.99 * 0.5 * (1 + np.cos(np.pi * progress))

    sched = torch.optim.lr_scheduler.LambdaLR(opt, lr_lambda)

    for ep in range(1, FT_EPOCHS + 1):
        tl, ta, tf1 = run_epoch(model, train_dl, criterion, device, opt, scaler)
        vl, va, vf1 = run_epoch(model, val_dl, criterion, device)
        sched.step()
        print(f"[ft {ep:02d}] train loss {tl:.3f} acc {ta:.3f} | val loss {vl:.3f} acc {va:.3f} F1 {vf1:.3f}")
        if is_better(vf1, vl):
            best.update(f1=vf1, loss=vl)
            bad_epochs = 0
            save_checkpoint("finetune", ep, vf1, vl)
            print("   -> saved new best model")
        else:
            bad_epochs += 1
            if bad_epochs >= PATIENCE:
                print("Early stopping.")
                break

    # ---------- Final evaluation on the held-out test set ----------
    print("\n=== Test results (best checkpoint, with TTA) ===")
    ckpt = torch.load(SAVE_PATH, map_location=device)
    model.load_state_dict(ckpt["state_dict"])
    print(f"Best checkpoint: {ckpt['stage']} epoch {ckpt['epoch']}, val macro-F1 {ckpt['val_macro_f1']:.3f}")

    y_pred, y_true = predict_tta(model, test_dl, device)
    acc = float(np.mean(y_pred == y_true))
    f1 = f1_score(y_true, y_pred, average="macro")
    print(f"Test accuracy: {acc:.4f} | macro-F1: {f1:.4f}\n")
    print(classification_report(y_true, y_pred, target_names=classes, digits=3, zero_division=0))
    cm = confusion_matrix(y_true, y_pred)
    print("Confusion matrix (rows = true, cols = predicted):")
    print(cm)

    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        fig, ax = plt.subplots(figsize=(5, 5))
        ax.imshow(cm, cmap="Blues")
        ax.set_xticks(range(len(classes)), classes, rotation=45, ha="right")
        ax.set_yticks(range(len(classes)), classes)
        for i in range(len(classes)):
            for j in range(len(classes)):
                ax.text(j, i, cm[i, j], ha="center", va="center")
        ax.set_xlabel("Predicted")
        ax.set_ylabel("True")
        fig.tight_layout()
        fig.savefig("confusion_matrix.png", dpi=150)
        print("Saved confusion_matrix.png")
    except ImportError:
        pass


if __name__ == "__main__":
    main()