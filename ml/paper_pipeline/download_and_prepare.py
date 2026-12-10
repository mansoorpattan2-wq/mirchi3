"""
Paper Implementation — Step 1 & 2: Dataset Acquisition, Integrity Check,
Perceptual Deduplication, Quality Auditing, and 70/15/15 Stratified Splitting.

Paper: "An Uncertainty-Aware, Offline-First and Multilingual AI Framework for
Chilli Disease Recognition and Farmer-Centric Decision Support in
Resource-Constrained Agricultural Environments"

Sources:
1. Primary Benchmark: Chilli Leaf Disease Image Dataset (Mendeley Data, DOI: 10.17632/tm3v4zmh7c.1)
   -> Bacterial_Spot, Cercospora_Leaf_Spot, Curl_Virus, Healthy_Leaf
2. Supplemental Real-Field Benchmark: Project-AgML/COLD_chili_leaf_disease_classification (HuggingFace)
   -> Nutrient_Deficiency ('nutritional'), Powdery_Mildew ('powdery mildew')
   (Or uses local Nutrient_Deficiency.zip / Powdery_Mildew.zip if placed in datasets/paper_archives/)
"""

import hashlib
import io
import json
import random
import shutil
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pandas as pd
import requests
from PIL import Image, ImageOps
from tqdm import tqdm

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE_DIR = ROOT / "datasets" / "paper_archives"
RAW_DIR = ROOT / "datasets" / "paper_raw"
PROC_DIR = ROOT / "datasets" / "paper_processed"
REPORT_DIR = ROOT / "ml" / "paper_results"

for d in (ARCHIVE_DIR, RAW_DIR, PROC_DIR, REPORT_DIR):
    d.mkdir(parents=True, exist_ok=True)

SEED = 42
random.seed(SEED)
np.random.seed(SEED)

CLASSES = [
    "Bacterial_Spot",
    "Cercospora_Leaf_Spot",
    "Curl_Virus",
    "Healthy_Leaf",
    "Nutrient_Deficiency",
    "Powdery_Mildew",
]

MENDELEY_API = "https://data.mendeley.com/public-api/datasets/tm3v4zmh7c/files?folder_id=root&version=1"
HF_RAW_PARQUET = "https://huggingface.co/datasets/Project-AgML/COLD_chili_leaf_disease_classification/resolve/main/raw/train-00000-of-00001.parquet"
HF_AUG_PARQUET = "https://huggingface.co/datasets/Project-AgML/COLD_chili_leaf_disease_classification/resolve/main/augmented/train-00000-of-00001.parquet"


def download_file(url: str, dest: Path, expected_size: int | None = None) -> Path:
    if dest.exists() and (expected_size is None or dest.stat().st_size == expected_size):
        print(f"[SKIP] {dest.name} already downloaded ({dest.stat().st_size / 1048576:.1f} MB)")
        return dest
    print(f"[DOWNLOAD] {dest.name} from {url[:75]}...")
    with requests.get(url, stream=True, allow_redirects=True, timeout=60) as r:
        r.raise_for_status()
        total = int(r.headers.get("content-length", expected_size or 0))
        tmp = dest.with_suffix(dest.suffix + ".part")
        with open(tmp, "wb") as f, tqdm(total=total, unit="B", unit_scale=True, desc=dest.name) as bar:
            for chunk in r.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    f.write(chunk)
                    bar.update(len(chunk))
        tmp.replace(dest)
    return dest


def fetch_mendeley_classes() -> None:
    print("\n=== Fetching Mendeley Data (10.17632/tm3v4zmh7c.1) ===")
    files = requests.get(MENDELEY_API, timeout=30).json()
    for item in files:
        fname = item["filename"]
        cls_name = Path(fname).stem
        if cls_name not in CLASSES:
            continue
        zip_path = ARCHIVE_DIR / fname
        download_file(item["content_details"]["download_url"], zip_path, item["size"])

        cls_raw_dir = RAW_DIR / cls_name
        existing = list(cls_raw_dir.glob("*")) if cls_raw_dir.exists() else []
        if len(existing) >= 500:
            print(f"[SKIP EXTRACT] {cls_name} already has {len(existing)} images")
            continue

        cls_raw_dir.mkdir(parents=True, exist_ok=True)
        print(f"[EXTRACT] {fname} -> {cls_raw_dir}")
        with zipfile.ZipFile(zip_path, "r") as zf:
            members = [m for m in zf.infolist() if not m.is_dir() and m.filename.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))]
            for idx, m in enumerate(tqdm(members, desc=f"Extracting {cls_name}")):
                ext = Path(m.filename).suffix.lower() or ".jpg"
                out_file = cls_raw_dir / f"mendeley_{cls_name}_{idx:05d}{ext}"
                with zf.open(m) as src, open(out_file, "wb") as dst:
                    shutil.copyfileobj(src, dst)


def fetch_cold_supplemental_classes() -> None:
    """
    Populates Nutrient_Deficiency and Powdery_Mildew.
    Checks local zip archives first; otherwise extracts from Project-AgML COLD dataset on HuggingFace.
    """
    needed = []
    for cls_name in ("Nutrient_Deficiency", "Powdery_Mildew"):
        local_zip = ARCHIVE_DIR / f"{cls_name}.zip"
        cls_raw_dir = RAW_DIR / cls_name
        existing = list(cls_raw_dir.glob("*")) if cls_raw_dir.exists() else []
        if len(existing) >= 400:
            print(f"[SKIP] {cls_name} already populated ({len(existing)} images)")
            continue
        if local_zip.exists():
            cls_raw_dir.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(local_zip, "r") as zf:
                members = [m for m in zf.infolist() if not m.is_dir() and m.filename.lower().endswith((".jpg", ".jpeg", ".png"))]
                for idx, m in enumerate(members):
                    ext = Path(m.filename).suffix.lower() or ".jpg"
                    with zf.open(m) as src, open(cls_raw_dir / f"local_{cls_name}_{idx:05d}{ext}", "wb") as dst:
                        shutil.copyfileobj(src, dst)
            print(f"[LOCAL ZIP] Extracted {len(members)} images for {cls_name}")
        else:
            needed.append(cls_name)

    if not needed:
        return

    print(f"\n=== Fetching Supplemental Classes {needed} from HuggingFace COLD Dataset ===")
    raw_pq = download_file(HF_RAW_PARQUET, ARCHIVE_DIR / "cold_raw.parquet")
    aug_pq = download_file(HF_AUG_PARQUET, ARCHIVE_DIR / "cold_aug.parquet")

    # Label mapping in Project-AgML/COLD_chili_leaf_disease_classification:
    # ['cercospora', 'healthy', 'mites_and_trips', 'nutritional', 'powdery mildew']
    label_map = {3: "Nutrient_Deficiency", 4: "Powdery_Mildew"}

    saved_counts = Counter()
    for tag, pq_path in [("raw", raw_pq), ("aug", aug_pq)]:
        df = pd.read_parquet(pq_path)
        for idx, row in tqdm(df.iterrows(), total=len(df), desc=f"Extracting COLD ({tag})"):
            lbl = int(row["label"])
            if lbl not in label_map:
                continue
            target_cls = label_map[lbl]
            if target_cls not in needed:
                continue
            # Cap augmented rows per class so dataset stays well-balanced with Mendeley (~1,200-1,600)
            if tag == "aug" and saved_counts[target_cls] >= 1200:
                continue
            img_info = row["image"]
            img_bytes = img_info["bytes"] if isinstance(img_info, dict) else img_info
            out_dir = RAW_DIR / target_cls
            out_dir.mkdir(parents=True, exist_ok=True)
            out_path = out_dir / f"cold_{tag}_{target_cls}_{idx:05d}.jpg"
            with open(out_path, "wb") as f:
                f.write(img_bytes)
            saved_counts[target_cls] += 1

    print("COLD extracted counts:", dict(saved_counts))


def compute_dhash(img: Image.Image, hash_size: int = 8) -> str:
    gray = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
    pixels = np.asarray(gray, dtype=np.int16)
    diff = pixels[:, 1:] > pixels[:, :-1]
    bits = "".join("1" if b else "0" for b in diff.flatten())
    return f"{int(bits, 2):016x}"


def compute_quality_metrics(img_224: Image.Image) -> tuple[float, float]:
    """Computes Laplacian variance sharpness and mean normalized luminance (0..1)."""
    gray = np.asarray(img_224.convert("L"), dtype=np.float32)
    luminance = float(gray.mean() / 255.0)
    # Discrete 3x3 Laplacian kernel: [0,1,0; 1,-4,1; 0,1,0]
    lap = (
        gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
        - 4.0 * gray[1:-1, 1:-1]
    )
    sharpness = float(lap.var())
    return sharpness, luminance


def preprocess_and_split() -> None:
    print("\n=== Preprocessing, Deduplicating & Splitting (70/15/15 Stratified) ===")
    if PROC_DIR.exists():
        shutil.rmtree(PROC_DIR)
    for split in ("train", "val", "test"):
        for c in CLASSES:
            (PROC_DIR / split / c).mkdir(parents=True, exist_ok=True)
    (PROC_DIR / "calibration").mkdir(parents=True, exist_ok=True)

    audit = {
        "seed": SEED,
        "target_size": [224, 224],
        "split_ratios": {"train": 0.70, "val": 0.15, "test": 0.15},
        "classes": {},
        "total_raw": 0,
        "total_corrupt": 0,
        "total_exact_duplicates_removed": 0,
        "total_clean_kept": 0,
    }

    all_train_paths: list[Path] = []

    for cls_name in CLASSES:
        cls_raw = RAW_DIR / cls_name
        files = sorted([p for p in cls_raw.glob("*") if p.is_file()]) if cls_raw.exists() else []
        seen_sha = set()
        dhash_clusters: dict[str, list[tuple[Path, Image.Image, float, float]]] = defaultdict(list)

        corrupt = 0
        exact_dups = 0
        sharpness_vals = []
        luminance_vals = []

        for p in tqdm(files, desc=f"Auditing {cls_name}"):
            try:
                raw_bytes = p.read_bytes()
                sha = hashlib.sha256(raw_bytes).hexdigest()
                if sha in seen_sha:
                    exact_dups += 1
                    continue
                seen_sha.add(sha)

                with Image.open(io.BytesIO(raw_bytes)) as im:
                    im = ImageOps.exif_transpose(im).convert("RGB")
                    resized = im.resize((224, 224), Image.Resampling.BILINEAR)
                    dhash = compute_dhash(resized)
                    sharp, lum = compute_quality_metrics(resized)
                    sharpness_vals.append(sharp)
                    luminance_vals.append(lum)
                    # Group exact dHash matches together so augmented/near-identical copies stay in same split
                    dhash_clusters[dhash].append((p, resized, sharp, lum))
            except Exception:
                corrupt += 1

        # Group-level stratified split by dHash cluster (prevents spatial/augmentation leakage)
        clusters = list(dhash_clusters.values())
        random.shuffle(clusters)

        total_kept = sum(len(c) for c in clusters)
        n_train_target = int(round(total_kept * 0.70))
        n_val_target = int(round(total_kept * 0.15))

        split_items: dict[str, list[tuple[Path, Image.Image]]] = {"train": [], "val": [], "test": []}
        for cluster in clusters:
            if len(split_items["train"]) < n_train_target:
                target_split = "train"
            elif len(split_items["val"]) < n_val_target:
                target_split = "val"
            else:
                target_split = "test"
            for p, resized, _, _ in cluster:
                split_items[target_split].append((p, resized))

        for split_name, items in split_items.items():
            for idx, (orig_path, resized_img) in enumerate(items):
                out_path = PROC_DIR / split_name / cls_name / f"{cls_name}_{idx:05d}.jpg"
                resized_img.save(out_path, format="JPEG", quality=95)
                if split_name == "train":
                    all_train_paths.append(out_path)

        audit["total_raw"] += len(files)
        audit["total_corrupt"] += corrupt
        audit["total_exact_duplicates_removed"] += exact_dups
        audit["total_clean_kept"] += total_kept
        audit["classes"][cls_name] = {
            "raw_count": len(files),
            "corrupt_removed": corrupt,
            "exact_duplicates_removed": exact_dups,
            "clean_count": total_kept,
            "dhash_clusters": len(clusters),
            "train": len(split_items["train"]),
            "val": len(split_items["val"]),
            "test": len(split_items["test"]),
            "mean_laplacian_sharpness": round(float(np.mean(sharpness_vals)) if sharpness_vals else 0.0, 2),
            "mean_luminance": round(float(np.mean(luminance_vals)) if luminance_vals else 0.0, 4),
        }

    # Build 500-image unlabelled calibration split for INT8 PTQ (Section 3.4)
    random.shuffle(all_train_paths)
    calib_sample = all_train_paths[: min(500, len(all_train_paths))]
    for idx, src_path in enumerate(calib_sample):
        shutil.copy2(src_path, PROC_DIR / "calibration" / f"calib_{idx:04d}.jpg")
    audit["calibration_images"] = len(calib_sample)

    audit_path = REPORT_DIR / "dataset_audit.json"
    audit_path.write_text(json.dumps(audit, indent=2), encoding="utf-8")
    print(f"\n[DONE] Saved dataset audit to {audit_path}")
    print(json.dumps({k: v for k, v in audit.items() if k != "classes"}, indent=2))
    for cname, cinfo in audit["classes"].items():
        print(f"  {cname:<22}: clean={cinfo['clean_count']:4d} | train={cinfo['train']:4d} | val={cinfo['val']:4d} | test={cinfo['test']:4d}")


if __name__ == "__main__":
    fetch_mendeley_classes()
    fetch_cold_supplemental_classes()
    preprocess_and_split()
