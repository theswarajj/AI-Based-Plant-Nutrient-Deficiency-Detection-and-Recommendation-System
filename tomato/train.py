"""
Best-accuracy pipeline for the TOMATO nutrient-deficiency dataset (OLID I).

What is different from finetune.py:
  - ALL images are used: 5-fold stratified cross-validation (every image is tested once,
    out-of-fold), so the reported score is far more reliable than a 40-image test set
  - higher resolution (cached at 512 px, trained at 448 px) to keep subtle symptoms
  - one-stage training with warm-up and a lower backbone LR (fixes the stuck "head" stage)
  - mixup / cutmix, label smoothing, class weights, drop-path, weight EMA
  - balanced class sampling (healthy dominates tomato) and flip TTA
  - fixed number of epochs and last-epoch weights, so the score is not inflated by
    picking the best epoch on the same data

Install:   pip install torch torchvision timm scikit-learn pillow matplotlib

Train:     python cv_train.py
Predict:   python cv_train.py --predict "C:\\path\\to\\leaf.jpg"
"""
import argparse
import hashlib
import random
import shutil
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from PIL import Image, ImageOps, UnidentifiedImageError
from sklearn.metrics import balanced_accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedKFold
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
from torchvision import transforms as T

import timm
from timm.data import resolve_data_config
from timm.utils import ModelEmaV2

# ---------------- settings ----------------
SRC_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\tomato\DATASET")
CACHE_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\tomato\CACHE_512")
MODEL_DIR = Path(r"C:\Users\swrjk\OneDrive\Desktop\jyothika\tomato\models")

# ConvNeXt-Tiny was clearly the better backbone on cucumber, so it is used alone here.
# Add "efficientnet_b3.ra2_in1k" to the list only if you want to compare / ensemble.
MODELS = ["convnext_tiny.fb_in1k"]
CACHE_SIZE = 512
IMG_SIZE = 448            # lower to 384 if you run out of GPU memory
BATCH_SIZE = 12           # lower to 8 if you run out of GPU memory
N_FOLDS = 5
EPOCHS = 60
WARMUP_EPOCHS = 3
LR_BACKBONE = 1e-4
LR_HEAD = 1e-3
WEIGHT_DECAY = 0.05
LABEL_SMOOTHING = 0.1
MIX_PROB = 0.5            # chance a batch uses mixup/cutmix
EMA_DECAY = 0.98
NUM_WORKERS = 0           # 0 is safest on Windows
SEED = 42
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
# ------------------------------------------


def seed_everything(seed):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


# ---------------- data preparation ----------------
def clean_name(name):
    """tomato__K -> K, tomato__N_K -> N_K, tomato__healthy -> healthy"""
    return name.split("__", 1)[-1]


def load_square(path, size):
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    w, h = img.size
    if w != h:  # pad, do not stretch
        side = max(w, h)
        canvas = Image.new("RGB", (side, side), (0, 0, 0))
        canvas.paste(img, ((side - w) // 2, (side - h) // 2))
        img = canvas
    return img.resize((size, size), Image.LANCZOS)


def build_cache():
    """Clean + resize once.
    - skips corrupt files
    - keeps one copy of exact duplicates inside the same class
    - DROPS every copy of an image that appears under more than one class
      (the same photo with two different labels would poison training)
    """
    print("Building cache (first run only)...")
    items = []  # (class, path, md5)
    for cdir in sorted(d for d in SRC_DIR.iterdir() if d.is_dir()):
        cls = clean_name(cdir.name)
        for p in sorted(cdir.rglob("*")):
            if p.suffix.lower() in IMG_EXT:
                items.append((cls, p, hashlib.md5(p.read_bytes()).hexdigest()))

    classes_per_hash = {}
    for cls, _, h in items:
        classes_per_hash.setdefault(h, set()).add(cls)

    seen, counts = set(), {}
    for cls, p, h in items:
        if len(classes_per_hash[h]) > 1:
            print(f"  [drop: same image in classes {sorted(classes_per_hash[h])}] {p.name}")
            continue
        if h in seen:
            print(f"  [skip duplicate] {p.name}")
            continue
        try:
            img = load_square(p, CACHE_SIZE)
        except (UnidentifiedImageError, OSError):
            print(f"  [skip corrupt] {p.name}")
            continue
        seen.add(h)
        out_dir = CACHE_DIR / cls
        out_dir.mkdir(parents=True, exist_ok=True)
        n = counts.get(cls, 0)
        img.save(out_dir / f"{cls}_{n:04d}.jpg", quality=95)
        counts[cls] = n + 1
    for cls, n in sorted(counts.items()):
        print(f"  {cls}: {n} images")


def collect_cache():
    if not CACHE_DIR.exists():
        build_cache()
    class_dirs = sorted(d for d in CACHE_DIR.iterdir() if d.is_dir())
    classes = [d.name for d in class_dirs]
    paths, labels = [], []
    for i, d in enumerate(class_dirs):
        for p in sorted(d.glob("*.jpg")):
            paths.append(p)
            labels.append(i)
    return paths, np.array(labels), classes


class LeafDataset(Dataset):
    def __init__(self, paths, labels, transform):
        self.paths, self.labels, self.transform = paths, labels, transform

    def __len__(self):
        return len(self.paths)

    def __getitem__(self, i):
        img = Image.open(self.paths[i]).convert("RGB")
        return self.transform(img), int(self.labels[i])


def make_transforms(mean, std):
    # Leaf colour is the deficiency signal: only brightness/contrast are jittered.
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


# ---------------- training helpers ----------------
def mix_batch(x, y):
    """Random mixup or cutmix. Returns mixed x, both label sets, and lambda."""
    lam = np.random.beta(1.0, 1.0)
    idx = torch.randperm(x.size(0), device=x.device)
    if random.random() < 0.5:  # cutmix
        h, w = x.shape[2:]
        r = np.sqrt(1.0 - lam)
        ch, cw = int(h * r), int(w * r)
        cy, cx = np.random.randint(h), np.random.randint(w)
        y1, y2 = max(cy - ch // 2, 0), min(cy + ch // 2, h)
        x1, x2 = max(cx - cw // 2, 0), min(cx + cw // 2, w)
        x[:, :, y1:y2, x1:x2] = x[idx, :, y1:y2, x1:x2]
        lam = 1.0 - ((y2 - y1) * (x2 - x1) / (h * w))
    else:  # mixup
        x = lam * x + (1.0 - lam) * x[idx]
    return x, y, y[idx], lam


@torch.no_grad()
def predict_probs(model, loader, device):
    """Softmax averaged over 4 views: original, h-flip, v-flip, both flips."""
    model.eval()
    out = []
    for x, _ in loader:
        x = x.to(device)
        p = model(x).softmax(1)
        p += model(torch.flip(x, dims=[3])).softmax(1)
        p += model(torch.flip(x, dims=[2])).softmax(1)
        p += model(torch.flip(x, dims=[2, 3])).softmax(1)
        out.append((p / 4).cpu())
    return torch.cat(out).numpy()


def train_fold(model_name, fold, tr_paths, tr_labels, va_paths, va_labels, classes, device):
    model = timm.create_model(model_name, pretrained=True, num_classes=len(classes),
                              drop_rate=0.3, drop_path_rate=0.1)
    cfg = resolve_data_config({}, model=model)
    train_tf, eval_tf = make_transforms(cfg["mean"], cfg["std"])
    model.to(device)
    ema = ModelEmaV2(model, decay=EMA_DECAY)

    pin = device.type == "cuda"
    # Class imbalance (healthy is ~66% of tomato images): sample every class equally often.
    cls_counts = np.bincount(tr_labels, minlength=len(classes))
    sample_w = (1.0 / cls_counts)[tr_labels]
    sampler = WeightedRandomSampler(torch.tensor(sample_w, dtype=torch.double),
                                    num_samples=len(tr_labels), replacement=True)
    train_dl = DataLoader(LeafDataset(tr_paths, tr_labels, train_tf), batch_size=BATCH_SIZE,
                          sampler=sampler, drop_last=True, num_workers=NUM_WORKERS, pin_memory=pin)
    val_dl = DataLoader(LeafDataset(va_paths, va_labels, eval_tf), batch_size=BATCH_SIZE,
                        num_workers=NUM_WORKERS, pin_memory=pin)

    criterion = nn.CrossEntropyLoss(label_smoothing=LABEL_SMOOTHING)  # balance comes from the sampler
    scaler = torch.amp.GradScaler("cuda", enabled=pin)

    head_ids = {id(p) for p in model.get_classifier().parameters()}
    backbone = [p for p in model.parameters() if id(p) not in head_ids]
    head = list(model.get_classifier().parameters())
    opt = torch.optim.AdamW([{"params": backbone, "lr": LR_BACKBONE},
                             {"params": head, "lr": LR_HEAD}], weight_decay=WEIGHT_DECAY)

    def lr_lambda(ep):
        if ep < WARMUP_EPOCHS:
            return (ep + 1) / WARMUP_EPOCHS
        prog = (ep - WARMUP_EPOCHS) / max(1, EPOCHS - WARMUP_EPOCHS)
        return 0.01 + 0.99 * 0.5 * (1 + np.cos(np.pi * prog))

    sched = torch.optim.lr_scheduler.LambdaLR(opt, lr_lambda)

    for ep in range(1, EPOCHS + 1):
        model.train()
        total = 0.0
        for x, y in train_dl:
            x, y = x.to(device), y.to(device)
            with torch.autocast(device_type=device.type, enabled=pin):
                if random.random() < MIX_PROB:
                    x, ya, yb, lam = mix_batch(x, y)
                    out = model(x)
                    loss = lam * criterion(out, ya) + (1 - lam) * criterion(out, yb)
                else:
                    loss = criterion(model(x), y)
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.unscale_(opt)
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(opt)
            scaler.update()
            ema.update(model)
            total += loss.item()
        sched.step()
        msg = f"  [{model_name.split('.')[0]} fold {fold + 1}] epoch {ep:02d}/{EPOCHS} loss {total / len(train_dl):.3f}"
        if ep % 10 == 0 or ep == EPOCHS:  # monitoring only: never used to pick weights
            probs = predict_probs(ema.module, val_dl, device)
            pred = probs.argmax(1)
            msg += f" | held-out acc {np.mean(pred == va_labels):.3f} F1 {f1_score(va_labels, pred, average='macro'):.3f}"
        print(msg)

    probs = predict_probs(ema.module, val_dl, device)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    torch.save({"model": model_name, "state_dict": ema.module.state_dict(), "classes": classes,
                "img_size": IMG_SIZE, "mean": cfg["mean"], "std": cfg["std"]},
               MODEL_DIR / f"{model_name.split('.')[0]}_fold{fold + 1}.pth")
    return probs


def report(name, labels, probs, classes):
    pred = probs.argmax(1)
    acc = float(np.mean(pred == labels))
    f1 = f1_score(labels, pred, average="macro")
    bal = balanced_accuracy_score(labels, pred)
    print(f"\n=== {name}: out-of-fold accuracy {acc:.4f} | balanced accuracy {bal:.4f} | macro-F1 {f1:.4f} ===")
    return acc, f1


def save_confusion(labels, probs, classes, filename):
    cm = confusion_matrix(labels, probs.argmax(1))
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
        fig.savefig(filename, dpi=150)
        print(f"Saved {filename}")
    except ImportError:
        pass


def train_all():
    seed_everything(SEED)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("Device:", device)
    paths, labels, classes = collect_cache()
    print(f"{len(paths)} images | classes: {classes} | counts: {np.bincount(labels).tolist()}")

    if MODEL_DIR.exists():
        shutil.rmtree(MODEL_DIR)  # remove models from older runs

    skf = StratifiedKFold(n_splits=N_FOLDS, shuffle=True, random_state=SEED)
    oof = {m: np.zeros((len(paths), len(classes))) for m in MODELS}

    for fold, (tr, va) in enumerate(skf.split(paths, labels)):
        print(f"\n########## FOLD {fold + 1}/{N_FOLDS}: train {len(tr)} | held-out {len(va)} ##########")
        for m in MODELS:
            oof[m][va] = train_fold(m, fold, [paths[i] for i in tr], labels[tr],
                                    [paths[i] for i in va], labels[va], classes, device)
            torch.cuda.empty_cache()

    for m in MODELS:
        report(m, labels, oof[m], classes)
    ens = np.mean([oof[m] for m in MODELS], axis=0)
    report("ENSEMBLE of all models", labels, ens, classes)
    print(classification_report(labels, ens.argmax(1), target_names=classes, digits=3, zero_division=0))
    save_confusion(labels, ens, classes, "confusion_matrix_cv.png")
    print(f"\nSaved {N_FOLDS * len(MODELS)} models to {MODEL_DIR}")
    print("Use them together with:  python cv_train.py --predict <image path>")


# ---------------- inference ----------------
@torch.no_grad()
def predict_image(image_path):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    ckpt_paths = sorted(MODEL_DIR.glob("*.pth"))
    if not ckpt_paths:
        raise SystemExit(f"No models found in {MODEL_DIR}. Train first.")
    img = load_square(image_path, CACHE_SIZE)
    total, classes = None, None
    for cp in ckpt_paths:
        ck = torch.load(cp, map_location=device, weights_only=True)
        model = timm.create_model(ck["model"], pretrained=False, num_classes=len(ck["classes"]))
        model.load_state_dict(ck["state_dict"])
        model.to(device).eval()
        tf = T.Compose([T.Resize((ck["img_size"], ck["img_size"])), T.ToTensor(),
                        T.Normalize(ck["mean"], ck["std"])])
        x = tf(img).unsqueeze(0).to(device)
        p = model(x).softmax(1)
        p += model(torch.flip(x, dims=[3])).softmax(1)
        p += model(torch.flip(x, dims=[2])).softmax(1)
        p += model(torch.flip(x, dims=[2, 3])).softmax(1)
        p = (p / 4).cpu().numpy()[0]
        total = p if total is None else total + p
        classes = ck["classes"]
    probs = total / len(ckpt_paths)
    order = probs.argsort()[::-1]
    print(f"\nPrediction: {classes[order[0]]}  ({probs[order[0]] * 100:.1f}%)")
    for i in order:
        print(f"  {classes[i]:<10} {probs[i] * 100:5.1f}%")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--predict", help="path to a leaf image to classify with the saved ensemble")
    args = ap.parse_args()
    if args.predict:
        predict_image(args.predict)
    else:
        train_all()