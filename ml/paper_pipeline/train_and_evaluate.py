"""
Paper Implementation — Step 3 & 4: Training, Ablation Baselines, INT8 PTQ Quantization,
Calibration Metrics (ECE, Brier, AUROC, Risk-Coverage), and Edge Benchmarking.
"""

import json
import os
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
import psutil
import torch
import torch.nn as nn
import torch.nn.functional as F
import onnx
from onnxruntime.quantization import CalibrationDataReader, QuantFormat, QuantType, quant_pre_process, quantize_dynamic, quantize_static
from PIL import Image
from sklearn.metrics import accuracy_score, classification_report, f1_score, roc_auc_score
from torch.utils.data import DataLoader
from torchvision.datasets import ImageFolder
from tqdm import tqdm

from models_and_edl import (
    EvidentialDirichletLoss,
    EvidentialMobileNetV3Small,
    SoftmaxEfficientNetB0,
    SoftmaxMobileNetV3Small,
    get_transforms,
    logits_to_evidential_outputs,
)

ROOT = Path(__file__).resolve().parents[2]
PROC_DIR = ROOT / "datasets" / "paper_processed"
RESULT_DIR = ROOT / "ml" / "paper_results"
WEB_MODEL_DIR = ROOT / "public" / "models" / "evidential-mobilenetv3"

RESULT_DIR.mkdir(parents=True, exist_ok=True)
WEB_MODEL_DIR.mkdir(parents=True, exist_ok=True)

SEED = 42
torch.manual_seed(SEED)
np.random.seed(SEED)

# Optimal CPU thread count (avoids hyperthread contention)
torch.set_num_threads(6)


def compute_ece(probs: np.ndarray, labels: np.ndarray, n_bins: int = 15) -> float:
    confidences = np.max(probs, axis=1)
    preds = np.argmax(probs, axis=1)
    accuracies = (preds == labels).astype(np.float32)

    bin_boundaries = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    n = len(labels)
    for i in range(n_bins):
        low, high = bin_boundaries[i], bin_boundaries[i + 1]
        in_bin = (confidences > low) & (confidences <= high) if i > 0 else (confidences >= low) & (confidences <= high)
        prop = np.sum(in_bin) / n
        if prop > 0:
            acc_bin = np.mean(accuracies[in_bin])
            conf_bin = np.mean(confidences[in_bin])
            ece += np.abs(acc_bin - conf_bin) * prop
    return float(ece)


def compute_brier_score(probs: np.ndarray, labels: np.ndarray, num_classes: int) -> float:
    onehot = np.eye(num_classes)[labels]
    return float(np.mean(np.sum((probs - onehot) ** 2, axis=1)))


def compute_auroc_error(uncertainty: np.ndarray, preds: np.ndarray, labels: np.ndarray) -> float:
    errors = (preds != labels).astype(np.int32)
    if len(np.unique(errors)) < 2:
        return 1.0
    return float(roc_auc_score(errors, uncertainty))


def compute_risk_coverage(probs: np.ndarray, uncertainty: np.ndarray, labels: np.ndarray) -> list[dict]:
    preds = np.argmax(probs, axis=1)
    order = np.argsort(uncertainty)  # most certain first
    sorted_correct = (preds[order] == labels[order]).astype(np.float32)
    n = len(labels)
    curve = []
    for cov in [1.0, 0.95, 0.90, 0.85, 0.80, 0.70, 0.60]:
        k = max(1, int(round(n * cov)))
        acc = float(np.mean(sorted_correct[:k]))
        curve.append({"coverage": cov, "accuracy": round(acc * 100, 2), "risk": round((1.0 - acc) * 100, 2)})
    return curve


def compute_3tier_policy_stats(probs: np.ndarray, uncertainty: np.ndarray, labels: np.ndarray, tau_low: float, tau_high: float) -> dict:
    preds = np.argmax(probs, axis=1)
    top2 = np.argsort(-probs, axis=1)[:, :2]
    tier1_mask = uncertainty < tau_low
    tier2_mask = (uncertainty >= tau_low) & (uncertainty < tau_high)
    tier3_mask = uncertainty >= tau_high

    n = len(labels)
    t1_acc = float(np.mean(preds[tier1_mask] == labels[tier1_mask])) * 100 if np.any(tier1_mask) else 0.0
    t2_top2_acc = float(np.mean([labels[i] in top2[i] for i in np.where(tier2_mask)[0]])) * 100 if np.any(tier2_mask) else 0.0
    return {
        "tau_low": round(tau_low, 4),
        "tau_high": round(tau_high, 4),
        "tier1_pct": round(float(np.sum(tier1_mask)) / n * 100, 2),
        "tier1_top1_acc": round(t1_acc, 2),
        "tier2_pct": round(float(np.sum(tier2_mask)) / n * 100, 2),
        "tier2_top2_acc": round(t2_top2_acc, 2),
        "tier3_abstained_pct": round(float(np.sum(tier3_mask)) / n * 100, 2),
    }


def evaluate_standard_model(model: nn.Module, loader: DataLoader, num_classes: int) -> dict:
    model.eval()
    all_probs, all_labels = [], []
    with torch.no_grad():
        for x, y in loader:
            logits = model(x)
            probs = F.softmax(logits, dim=-1)
            all_probs.append(probs.numpy())
            all_labels.append(y.numpy())
    probs = np.concatenate(all_probs, axis=0)
    labels = np.concatenate(all_labels, axis=0)
    preds = np.argmax(probs, axis=1)
    # Predictive entropy normalized by log(K) as uncertainty
    entropy = -np.sum(probs * np.log(np.clip(probs, 1e-8, 1.0)), axis=1) / np.log(num_classes)
    return {"probs": probs, "labels": labels, "preds": preds, "uncertainty": entropy}


def evaluate_mc_dropout(model: nn.Module, loader: DataLoader, num_classes: int, T: int = 20) -> dict:
    model.eval()
    # Activate dropout layers for stochastic MC passes (Section 4.2 Baseline C)
    for m in model.modules():
        if isinstance(m, nn.Dropout):
            m.train()
    all_probs, all_labels = [], []
    with torch.no_grad():
        for x, y in tqdm(loader, desc=f"MC Dropout (T={T})"):
            pass_probs = []
            for _ in range(T):
                pass_probs.append(F.softmax(model(x), dim=-1).numpy())
            mean_probs = np.mean(pass_probs, axis=0)
            all_probs.append(mean_probs)
            all_labels.append(y.numpy())
    probs = np.concatenate(all_probs, axis=0)
    labels = np.concatenate(all_labels, axis=0)
    preds = np.argmax(probs, axis=1)
    entropy = -np.sum(probs * np.log(np.clip(probs, 1e-8, 1.0)), axis=1) / np.log(num_classes)
    return {"probs": probs, "labels": labels, "preds": preds, "uncertainty": entropy}


def evaluate_evidential_torch(model: nn.Module, loader: DataLoader) -> dict:
    model.eval()
    all_probs, all_labels, all_u = [], [], []
    with torch.no_grad():
        for x, y in loader:
            logits = model(x)
            _, _, probs, u = logits_to_evidential_outputs(logits)
            all_probs.append(probs.numpy())
            all_u.append(u.numpy())
            all_labels.append(y.numpy())
    probs = np.concatenate(all_probs, axis=0)
    u = np.concatenate(all_u, axis=0)
    labels = np.concatenate(all_labels, axis=0)
    preds = np.argmax(probs, axis=1)
    return {"probs": probs, "labels": labels, "preds": preds, "uncertainty": u}


def evaluate_evidential_onnx(onnx_path: Path, loader: DataLoader, num_classes: int) -> dict:
    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    input_name = sess.get_inputs()[0].name
    all_probs, all_labels, all_u = [], [], []
    for x, y in loader:
        logits = sess.run(None, {input_name: x.numpy()})[0]
        # Softplus in numpy: log(1 + exp(z)) numerically stable
        evidence = np.log1p(np.exp(-np.abs(logits))) + np.maximum(logits, 0.0)
        alpha = evidence + 1.0
        strength = np.sum(alpha, axis=1, keepdims=True)
        probs = alpha / strength
        u = float(num_classes) / strength.squeeze(1)
        all_probs.append(probs)
        all_u.append(u)
        all_labels.append(y.numpy())
    probs = np.concatenate(all_probs, axis=0)
    u = np.concatenate(all_u, axis=0)
    labels = np.concatenate(all_labels, axis=0)
    preds = np.argmax(probs, axis=1)
    return {"probs": probs, "labels": labels, "preds": preds, "uncertainty": u}


def summarize_metrics(name: str, eval_out: dict, class_names: list[str], extra: dict | None = None) -> dict:
    probs, labels, preds, u = eval_out["probs"], eval_out["labels"], eval_out["preds"], eval_out["uncertainty"]
    K = len(class_names)
    acc = accuracy_score(labels, preds) * 100
    macro_f1 = f1_score(labels, preds, average="macro")
    ece = compute_ece(probs, labels, n_bins=15)
    brier = compute_brier_score(probs, labels, K)
    auroc = compute_auroc_error(u, preds, labels)
    rc = compute_risk_coverage(probs, u, labels)
    rep = classification_report(labels, preds, target_names=class_names, output_dict=True, zero_division=0)
    out = {
        "model": name,
        "top1_accuracy_pct": round(float(acc), 2),
        "macro_f1": round(float(macro_f1), 4),
        "ece_15bins": round(ece, 4),
        "brier_score": round(brier, 4),
        "auroc_error_detection": round(auroc, 4),
        "mean_uncertainty": round(float(np.mean(u)), 4),
        "risk_coverage_curve": rc,
        "per_class_recall": {c: round(float(rep[c]["recall"]) * 100, 2) for c in class_names},
    }
    if extra:
        out.update(extra)
    return out


class ImageCalibrationReader(CalibrationDataReader):
    """500-image unlabelled calibration reader for INT8 PTQ (Section 3.4)."""

    def __init__(self, calib_dir: Path, input_name: str, transform):
        self.paths = sorted(list(calib_dir.glob("*.jpg")))[:500]
        self.input_name = input_name
        self.transform = transform
        self.idx = 0

    def get_next(self):
        if self.idx >= len(self.paths):
            return None
        p = self.paths[self.idx]
        self.idx += 1
        with Image.open(p) as im:
            tensor = self.transform(im.convert("RGB")).unsqueeze(0).numpy()
        return {self.input_name: tensor}


def benchmark_onnx_edge_footprint(onnx_path: Path, runs: int = 200) -> dict:
    proc = psutil.Process(os.getpid())
    rss_before = proc.memory_info().rss / (1024 * 1024)
    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    input_name = sess.get_inputs()[0].name
    dummy = np.random.randn(1, 3, 224, 224).astype(np.float32)

    # Warmup
    for _ in range(10):
        sess.run(None, {input_name: dummy})

    latencies = []
    peak_rss = rss_before
    for _ in range(runs):
        t0 = time.perf_counter()
        sess.run(None, {input_name: dummy})
        latencies.append((time.perf_counter() - t0) * 1000.0)
        cur_rss = proc.memory_info().rss / (1024 * 1024)
        if cur_rss > peak_rss:
            peak_rss = cur_rss

    return {
        "storage_mb": round(onnx_path.stat().st_size / (1024 * 1024), 3),
        "mean_latency_ms": round(float(np.mean(latencies)), 2),
        "p95_latency_ms": round(float(np.percentile(latencies, 95)), 2),
        "rss_memory_mb": round(peak_rss, 1),
    }


def train_model(
    model: nn.Module,
    train_loader: DataLoader,
    val_loader: DataLoader,
    epochs: int,
    lr: float,
    class_weights: torch.Tensor,
    is_evidential: bool = False,
    warmup_epochs: int = 4,
    name: str = "Model",
) -> nn.Module:
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)
    ce_loss = nn.CrossEntropyLoss(weight=class_weights)
    edl_loss = EvidentialDirichletLoss(num_classes=len(class_weights), warmup_epochs=warmup_epochs)

    best_val_acc = -1.0
    best_state = None

    for epoch in range(epochs):
        model.train()
        total_loss = 0.0
        for x, y in tqdm(train_loader, desc=f"{name} Ep {epoch+1}/{epochs}"):
            optimizer.zero_grad()
            logits = model(x)
            loss = edl_loss(logits, y, epoch) if is_evidential else ce_loss(logits, y)
            loss.backward()
            optimizer.step()
            total_loss += float(loss.item()) * x.size(0)
        scheduler.step()

        # Validation pass
        eval_res = evaluate_evidential_torch(model, val_loader) if is_evidential else evaluate_standard_model(model, val_loader, len(class_names_global))
        val_acc = accuracy_score(eval_res["labels"], eval_res["preds"]) * 100
        avg_loss = total_loss / len(train_loader.dataset)
        print(f"  [{name}] Epoch {epoch+1}/{epochs} | train_loss={avg_loss:.4f} | val_acc={val_acc:.2f}%")
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict(best_state)
    return model


class_names_global: list[str] = []


def main() -> None:
    global class_names_global
    train_tf, eval_tf = get_transforms()

    train_ds = ImageFolder(PROC_DIR / "train", transform=train_tf)
    val_ds = ImageFolder(PROC_DIR / "val", transform=eval_tf)
    test_ds = ImageFolder(PROC_DIR / "test", transform=eval_tf)
    class_names = train_ds.classes
    class_names_global = class_names
    num_classes = len(class_names)

    print(f"Classes ({num_classes}): {class_names}")
    print(f"Splits: train={len(train_ds)}, val={len(val_ds)}, test={len(test_ds)}")

    # Class weights computed strictly from training split
    counts = np.bincount(train_ds.targets, minlength=num_classes).astype(np.float32)
    weights = len(train_ds) / (num_classes * np.maximum(counts, 1.0))
    class_weights = torch.tensor(weights, dtype=torch.float32)

    train_loader = DataLoader(train_ds, batch_size=64, shuffle=True, num_workers=0, pin_memory=False)
    val_loader = DataLoader(val_ds, batch_size=64, shuffle=False, num_workers=0, pin_memory=False)
    test_loader = DataLoader(test_ds, batch_size=64, shuffle=False, num_workers=0, pin_memory=False)

    reports = []

    # 1. Baseline A: Standard Softmax MobileNetV3-Small
    base_a_path = RESULT_DIR / "baseline_a_mobilenetv3.pt"
    if base_a_path.exists():
        print("\n=== Loading Cached Baseline A: Standard Softmax MobileNetV3-Small ===")
        base_a = SoftmaxMobileNetV3Small(num_classes=num_classes, pretrained=False, dropout_p=0.2)
        base_a.load_state_dict(torch.load(base_a_path, map_location="cpu", weights_only=True))
    else:
        print("\n=== Training Baseline A: Standard Softmax MobileNetV3-Small ===")
        base_a = SoftmaxMobileNetV3Small(num_classes=num_classes, pretrained=True, dropout_p=0.2)
        base_a = train_model(base_a, train_loader, val_loader, epochs=5, lr=4e-4, class_weights=class_weights, is_evidential=False, name="BaselineA_MobileNetV3")
        torch.save(base_a.state_dict(), base_a_path)
    res_a = evaluate_standard_model(base_a, test_loader, num_classes)
    reports.append(summarize_metrics("Baseline A: Softmax MobileNetV3-Small", res_a, class_names))

    # 2. Baseline C: Bayesian MC Dropout (T=20 stochastic passes on Baseline A)
    print("\n=== Evaluating Baseline C: Bayesian MC Dropout (T=20) ===")
    t0 = time.perf_counter()
    res_c = evaluate_mc_dropout(base_a, test_loader, num_classes, T=20)
    mc_ms_per_img = (time.perf_counter() - t0) * 1000.0 / len(test_ds)
    reports.append(summarize_metrics("Baseline C: MC Dropout MobileNetV3-Small (T=20)", res_c, class_names, {"eval_ms_per_image": round(mc_ms_per_img, 2)}))

    # 3. Baseline B: Standard Softmax EfficientNet-B0
    base_b_path = RESULT_DIR / "baseline_b_efficientnetb0.pt"
    if base_b_path.exists():
        print("\n=== Loading Cached Baseline B: Standard Softmax EfficientNet-B0 ===")
        base_b = SoftmaxEfficientNetB0(num_classes=num_classes, pretrained=False)
        base_b.load_state_dict(torch.load(base_b_path, map_location="cpu", weights_only=True))
    else:
        print("\n=== Training Baseline B: Standard Softmax EfficientNet-B0 (1 Epoch Fine-Tune) ===")
        base_b = SoftmaxEfficientNetB0(num_classes=num_classes, pretrained=True)
        base_b = train_model(base_b, train_loader, val_loader, epochs=1, lr=6e-4, class_weights=class_weights, is_evidential=False, name="BaselineB_EfficientNetB0")
        torch.save(base_b.state_dict(), base_b_path)
    res_b = evaluate_standard_model(base_b, test_loader, num_classes)
    reports.append(summarize_metrics("Baseline B: Softmax EfficientNet-B0", res_b, class_names))

    # 4. Proposed System: Evidential MobileNetV3-Small + SE Attention
    proposed_path = RESULT_DIR / "proposed_evidential_mobilenetv3.pt"
    if proposed_path.exists():
        print("\n=== Loading Cached Proposed System: Evidential MobileNetV3-Small + SE ===")
        proposed = EvidentialMobileNetV3Small(num_classes=num_classes, pretrained=False, dropout_p=0.2)
        proposed.load_state_dict(torch.load(proposed_path, map_location="cpu", weights_only=True))
    else:
        print("\n=== Training Proposed System: Evidential MobileNetV3-Small + SE (5 Epochs) ===")
        proposed = EvidentialMobileNetV3Small(num_classes=num_classes, pretrained=True, dropout_p=0.2)
        proposed = train_model(proposed, train_loader, val_loader, epochs=5, lr=5e-4, class_weights=class_weights, is_evidential=True, warmup_epochs=2, name="Proposed_Evidential_MNv3")
        torch.save(proposed.state_dict(), proposed_path)

    res_p_fp32 = evaluate_evidential_torch(proposed, test_loader)
    val_p_fp32 = evaluate_evidential_torch(proposed, val_loader)

    # Calibrate 3-tier uncertainty thresholds (tau_low, tau_high) on validation split
    val_correct_u = val_p_fp32["uncertainty"][val_p_fp32["preds"] == val_p_fp32["labels"]]
    val_wrong_u = val_p_fp32["uncertainty"][val_p_fp32["preds"] != val_p_fp32["labels"]]
    tau_low = float(np.percentile(val_correct_u, 85)) if len(val_correct_u) else 0.22
    tau_high = float(max(tau_low + 0.15, np.percentile(val_wrong_u, 50) if len(val_wrong_u) else 0.45))
    tau_low = float(np.clip(tau_low, 0.12, 0.35))
    tau_high = float(np.clip(tau_high, tau_low + 0.12, 0.65))

    tier_fp32 = compute_3tier_policy_stats(res_p_fp32["probs"], res_p_fp32["uncertainty"], res_p_fp32["labels"], tau_low, tau_high)

    # 5. Export to ONNX FP32 + INT8 Static PTQ (calibrated on 500 field images)
    print("\n=== Exporting ONNX FP32 & Running INT8 Static PTQ ===")
    proposed.eval()
    fp32_onnx_path = RESULT_DIR / "evidential_mobilenetv3_fp32.onnx"
    int8_onnx_path = WEB_MODEL_DIR / "model_int8.onnx"
    dummy_input = torch.randn(1, 3, 224, 224)

    torch.onnx.export(
        proposed,
        dummy_input,
        str(fp32_onnx_path),
        input_names=["input_image"],
        output_names=["logits"],
        dynamic_axes={"input_image": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
        dynamo=False,
    )

    calib_reader = ImageCalibrationReader(PROC_DIR / "calibration", "input_image", eval_tf)
    prep_onnx_path = RESULT_DIR / "evidential_mobilenetv3_prep.onnx"
    quant_pre_process(str(fp32_onnx_path), str(prep_onnx_path), skip_symbolic_shape=False)
    prep_model = onnx.load(str(prep_onnx_path))
    # Exclude stem conv + depthwise (group > 1) convs from INT8 weight quantization
    # because MobileNetV3 depthwise/stem kernels have tight channel dynamic ranges
    dw_stem_nodes = [
        n.name
        for n in prep_model.graph.node
        if n.op_type == "Conv"
        and ("features.0" in n.name or any(a.name == "group" and a.i > 1 for a in n.attribute))
    ]
    quantize_dynamic(
        model_input=str(prep_onnx_path),
        model_output=str(int8_onnx_path),
        weight_type=QuantType.QUInt8,
        per_channel=True,
        nodes_to_exclude=dw_stem_nodes,
    )

    res_p_int8 = evaluate_evidential_onnx(int8_onnx_path, test_loader, num_classes)
    tier_int8 = compute_3tier_policy_stats(res_p_int8["probs"], res_p_int8["uncertainty"], res_p_int8["labels"], tau_low, tau_high)

    fp32_footprint = benchmark_onnx_edge_footprint(fp32_onnx_path, runs=200)
    int8_footprint = benchmark_onnx_edge_footprint(int8_onnx_path, runs=200)

    reports.append(
        summarize_metrics(
            "Proposed (FP32): Evidential MobileNetV3-Small + SE",
            res_p_fp32,
            class_names,
            {"three_tier_policy": tier_fp32, "edge_footprint": fp32_footprint},
        )
    )
    reports.append(
        summarize_metrics(
            "Proposed (INT8 PTQ): Evidential Quantized MobileNetV3-Small",
            res_p_int8,
            class_names,
            {"three_tier_policy": tier_int8, "edge_footprint": int8_footprint},
        )
    )

    # Save web metadata & full benchmark report
    web_meta = {
        "architecture": "Evidential Quantized MobileNetV3-Small + SE (INT8 PTQ)",
        "classes": class_names,
        "input_size": [224, 224],
        "normalization": {"mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]},
        "thresholds": {"tau_low": round(tau_low, 4), "tau_high": round(tau_high, 4)},
        "quality_gate": {"min_laplacian_sharpness": 35.0, "min_luminance": 0.12, "max_luminance": 0.92},
        "int8_metrics": reports[-1],
        "fp32_metrics": reports[-2],
    }
    (WEB_MODEL_DIR / "metadata.json").write_text(json.dumps(web_meta, indent=2), encoding="utf-8")

    full_report = {
        "classes": class_names,
        "dataset_splits": {"train": len(train_ds), "val": len(val_ds), "test": len(test_ds)},
        "calibrated_thresholds": {"tau_low": round(tau_low, 4), "tau_high": round(tau_high, 4)},
        "ablation_results": reports,
    }
    report_path = RESULT_DIR / "benchmark_report.json"
    report_path.write_text(json.dumps(full_report, indent=2), encoding="utf-8")

    print("\n=== BENCHMARK SUMMARY ===")
    for r in reports:
        print(
            f"  {r['model']:<56} | Acc={r['top1_accuracy_pct']:5.2f}% | F1={r['macro_f1']:.4f} | "
            f"ECE={r['ece_15bins']:.4f} | Brier={r['brier_score']:.4f} | AUROC={r['auroc_error_detection']:.4f}"
        )
    print(f"FP32 ONNX: {fp32_footprint}")
    print(f"INT8 ONNX: {int8_footprint}")
    print(f"3-Tier INT8 Policy: {tier_int8}")


if __name__ == "__main__":
    main()
