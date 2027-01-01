#!/usr/bin/env python3
"""Stage 5: Fine-tune YOLO11n on Colab T4, evaluate on val match, render comparison clip, export ONNX + OpenVINO."""

from __future__ import annotations

import argparse
import shutil
import sys
import zipfile
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from pipeline_utils import (
    DEFAULT_CV_ROOT,
    filter_yolo_detections,
    load_config,
    load_manifest,
    recommend_batch_size,
    resolve_model_class_map,
    resolve_path,
    resolve_pretrained_weights,
    save_json,
)


def detect_compute_device(requested_batch: int) -> tuple[str, int, str, float | None]:
    """Detect CUDA GPU and VRAM; auto-scale batch size from 16 -> 8 if VRAM < 12 GB."""
    try:
        import torch  # type: ignore
    except ImportError:
        return "cpu", recommend_batch_size(requested_batch, None), "CPU (torch missing)", None

    if torch.cuda.is_available():
        props = torch.cuda.get_device_properties(0)
        vram_gb = props.total_memory / (1024**3)
        batch = recommend_batch_size(requested_batch, vram_gb)
        return "0", batch, props.name, round(vram_gb, 2)

    return "cpu", recommend_batch_size(requested_batch, None), "CPU", None


def pick_validation_video(work_dir: Path) -> Path | None:
    """Pick the held-out validation video from split_summary.json + manifest.json."""
    manifest_path = work_dir / "videos" / "manifest.json"
    split_path = work_dir / "dataset" / "split_summary.json"
    if not manifest_path.exists():
        return None
    videos = load_manifest(manifest_path)
    if not videos:
        return None

    if split_path.exists():
        import json

        split = json.loads(split_path.read_text(encoding="utf-8"))
        val_ids = set(split.get("val_video_ids") or [])
        for entry in videos:
            if entry.get("video_id") in val_ids:
                candidate = Path(entry["path"])
                if candidate.exists():
                    return candidate

    fallback = Path(videos[-1]["path"])
    return fallback if fallback.exists() else None


def render_comparison_clip(
    video_path: Path,
    baseline_weights: str,
    finetuned_weights: Path,
    output_path: Path,
    target_classes: list[str],
    clip_seconds: int,
    imgsz: int,
    conf_threshold: float,
    max_ball_area_ratio: float,
) -> dict[str, Any] | None:
    """Render side-by-side Before (baseline) vs After (fine-tuned) annotated comparison video."""
    import cv2  # type: ignore
    import numpy as np  # type: ignore
    from ultralytics import YOLO  # type: ignore

    if not video_path.exists():
        return None

    base_model = YOLO(baseline_weights)
    tuned_model = YOLO(str(finetuned_weights))
    base_map = resolve_model_class_map(getattr(base_model, "names", {}), target_classes)
    tuned_map = resolve_model_class_map(getattr(tuned_model, "names", {}), target_classes)

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return None

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total_frames_src = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    max_frames = max(1, int(round(clip_seconds * fps)))

    # Start ~20% into the video to avoid intro slates
    if total_frames_src > max_frames * 2:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(total_frames_src * 0.2))

    panel_w = min(640, src_w)
    panel_h = int(round(src_h * (panel_w / max(1, src_w))))
    out_w = panel_w * 2
    out_h = panel_h

    output_path.parent.mkdir(parents=True, exist_ok=True)
    writer = cv2.VideoWriter(
        str(output_path),
        cv2.VideoWriter_fourcc(*"mp4v"),
        fps,
        (out_w, out_h),
    )

    def annotate(frame: Any, model: Any, class_map: dict[int, int], title: str) -> bool:
        raw_dets: list[dict[str, Any]] = []
        if class_map:
            results = model.predict(source=frame, conf=conf_threshold, imgsz=imgsz, verbose=False)
            if results and results[0].boxes is not None:
                res_boxes = results[0].boxes
                for xyxy, conf, cls_id in zip(
                    res_boxes.xyxy.cpu().tolist(),
                    res_boxes.conf.cpu().tolist(),
                    res_boxes.cls.cpu().tolist(),
                ):
                    raw_dets.append({"xyxy": xyxy, "conf": float(conf), "class_id": int(cls_id)})
        dets = filter_yolo_detections(
            raw_dets,
            img_width=src_w,
            img_height=src_h,
            target_classes=target_classes,
            model_class_map=class_map,
            conf_threshold=conf_threshold,
            max_ball_area_ratio=max_ball_area_ratio,
        )
        found_ball = False
        for det in dets:
            x1, y1, x2, y2 = (int(round(v)) for v in det["xyxy"])
            color = (0, 255, 0) if det["class_name"].lower() == "ball" else (255, 165, 0)
            cv2.rectangle(frame, (x1, y1), (x2, y2), color, 3)
            cv2.putText(
                frame,
                f"{det['class_name']} {det['conf']:.2f}",
                (max(4, x1), max(24, y1 - 8)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.65,
                color,
                2,
            )
            if det["class_name"].lower() == "ball":
                found_ball = True
        cv2.rectangle(frame, (0, 0), (src_w, 42), (0, 0, 0), -1)
        cv2.putText(
            frame,
            title,
            (14, 29),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.85,
            (255, 255, 255),
            2,
        )
        return found_ball

    frames = 0
    base_hits = 0
    tuned_hits = 0
    try:
        while frames < max_frames:
            ok, frame = cap.read()
            if not ok:
                break
            frames += 1
            left = frame.copy()
            right = frame.copy()
            if annotate(left, base_model, base_map, f"BEFORE (Baseline) | F{frames}"):
                base_hits += 1
            if annotate(right, tuned_model, tuned_map, f"AFTER (Fine-Tuned) | F{frames}"):
                tuned_hits += 1
            left_small = cv2.resize(left, (panel_w, panel_h))
            right_small = cv2.resize(right, (panel_w, panel_h))
            combined = np.hstack([left_small, right_small])
            writer.write(combined)
    finally:
        cap.release()
        writer.release()

    return {
        "video": video_path.name,
        "frames": frames,
        "baseline_ball_rate_pct": round(base_hits / frames * 100.0, 2) if frames else 0.0,
        "finetuned_ball_rate_pct": round(tuned_hits / frames * 100.0, 2) if frames else 0.0,
        "output_video": str(output_path),
    }


def export_models(
    best_pt: Path,
    export_dir: Path,
    export_imgsz: int,
) -> dict[str, str]:
    """Export best.pt to ONNX (opset=12, simplify=True) and OpenVINO (FP32 CPU)."""
    from ultralytics import YOLO  # type: ignore

    export_dir.mkdir(parents=True, exist_ok=True)
    exported: dict[str, str] = {}

    best_copy = export_dir / "best.pt"
    if best_pt.resolve() != best_copy.resolve():
        shutil.copy2(best_pt, best_copy)
    exported["pt"] = str(best_copy)

    print(f"[INFO] Exporting ONNX (imgsz={export_imgsz}, opset=12, simplify=True)...")
    model_onnx = YOLO(str(best_pt))
    onnx_out = Path(
        model_onnx.export(format="onnx", imgsz=export_imgsz, opset=12, simplify=True)
    )
    target_onnx = export_dir / "best.onnx"
    if onnx_out.resolve() != target_onnx.resolve():
        shutil.copy2(onnx_out, target_onnx)
    exported["onnx"] = str(target_onnx)

    print(f"[INFO] Exporting OpenVINO (imgsz={export_imgsz}, half=False)...")
    model_ov = YOLO(str(best_pt))
    ov_out = Path(model_ov.export(format="openvino", imgsz=export_imgsz, half=False))
    target_ov = export_dir / "best_openvino_model"
    if ov_out.resolve() != target_ov.resolve():
        if target_ov.exists():
            shutil.rmtree(target_ov)
        shutil.copytree(ov_out, target_ov)
    exported["openvino"] = str(target_ov)

    return exported


def build_bundle_zip(
    bundle_path: Path,
    export_dir: Path,
    data_yaml: Path,
    metrics_json: Path,
    results_png: Path | None,
    comparison_mp4: Path | None,
) -> None:
    """Package best.pt, best.onnx, best_openvino_model/, data.yaml, metrics.json into downloadable zip."""
    bundle_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(bundle_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_name in ("best.pt", "best.onnx"):
            candidate = export_dir / file_name
            if candidate.exists():
                zf.write(candidate, arcname=file_name)

        ov_dir = export_dir / "best_openvino_model"
        if ov_dir.exists():
            for file_path in sorted(ov_dir.rglob("*")):
                if file_path.is_file():
                    zf.write(file_path, arcname=f"best_openvino_model/{file_path.relative_to(ov_dir).as_posix()}")

        if data_yaml.exists():
            zf.write(data_yaml, arcname="data.yaml")
        if metrics_json.exists():
            zf.write(metrics_json, arcname="metrics.json")
        if results_png and results_png.exists():
            zf.write(results_png, arcname="results.png")
        if comparison_mp4 and comparison_mp4.exists():
            zf.write(comparison_mp4, arcname="comparison_before_after.mp4")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fine-tune YOLO11n and export ONNX + OpenVINO CPU models.")
    parser.add_argument("--config", type=str, default=str(DEFAULT_CV_ROOT / "config.yaml"))
    parser.add_argument("--work-dir", type=str, default=None, help="Override work directory")
    parser.add_argument("--runs-dir", type=str, default=None, help="Override runs/checkpoints directory (e.g. Google Drive)")
    parser.add_argument("--weights", type=str, default=None, help="Override starting .pt weights")
    parser.add_argument("--epochs", type=int, default=None, help="Override epoch count")
    parser.add_argument("--imgsz", type=int, default=None, help="Override training imgsz")
    parser.add_argument("--batch", type=int, default=None, help="Override batch size")
    parser.add_argument("--export-imgsz", type=int, default=None, help="Override ONNX/OpenVINO export imgsz (640 or 960)")
    parser.add_argument("--run-name", type=str, default="tt_yolo11n", help="Training run subfolder name")
    parser.add_argument("--resume", action="store_true", help="Resume from last.pt if present in run folder")
    parser.add_argument("--skip-comparison", action="store_true", help="Skip rendering before-vs-after comparison clip")
    parser.add_argument("--bundle-path", type=str, default=None, help="Output zip path")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    config = load_config(args.config)
    cv_root = Path(args.config).resolve().parent
    tr_cfg = config["training"]

    work_dir = resolve_path(cv_root, args.work_dir or config.get("paths", {}).get("work_dir", "work"))
    models_dir = resolve_path(cv_root, config.get("paths", {}).get("models_dir", "models"))
    runs_dir = resolve_path(cv_root, args.runs_dir or config.get("paths", {}).get("runs_dir", "runs"))

    dataset_dir = work_dir / "dataset"
    data_yaml = dataset_dir / "data.yaml"
    if not data_yaml.exists():
        raise FileNotFoundError(f"data.yaml not found at {data_yaml}. Run 04_auto_label.py first.")

    val_images_dir = dataset_dir / "images" / "val"
    has_val_images = val_images_dir.exists() and any(val_images_dir.glob("*"))

    requested_batch = int(args.batch if args.batch is not None else tr_cfg["batch"])
    device, batch, device_name, vram_gb = detect_compute_device(requested_batch)
    print(f"[INFO] Compute device: {device_name} (VRAM: {vram_gb if vram_gb is not None else 'N/A'} GB)")
    if batch != requested_batch:
        print(f"[INFO] Auto-adjusted batch size: {requested_batch} -> {batch}")

    imgsz = int(args.imgsz if args.imgsz is not None else tr_cfg["imgsz"])
    epochs = int(args.epochs if args.epochs is not None else tr_cfg["epochs"])
    export_imgsz = int(args.export_imgsz if args.export_imgsz is not None else tr_cfg["export_imgsz_cpu"])

    starting_weights = resolve_pretrained_weights(
        args.weights if args.weights is not None else config.get("pretrained_weights"),
        models_dir,
        fallback=str(tr_cfg.get("base_model", "yolo11n.pt")),
    )
    baseline_weights = starting_weights

    from ultralytics import YOLO  # type: ignore

    run_dir = runs_dir / args.run_name
    last_pt = run_dir / "weights" / "last.pt"

    if args.resume and last_pt.exists():
        print(f"[INFO] Resuming training from checkpoint: {last_pt}")
        model = YOLO(str(last_pt))
        model.train(resume=True)
    else:
        print(f"[INFO] Starting fine-tuning from {starting_weights} -> {run_dir}")
        model = YOLO(starting_weights)
        model.train(
            data=str(data_yaml),
            epochs=epochs,
            imgsz=imgsz,
            batch=batch,
            device=device,
            project=str(runs_dir),
            name=args.run_name,
            exist_ok=True,
            patience=int(tr_cfg["patience"]),
            flipud=float(tr_cfg["flipud"]),
            fliplr=float(tr_cfg["fliplr"]),
            mosaic=float(tr_cfg["mosaic"]),
            close_mosaic=int(tr_cfg["close_mosaic"]),
            hsv_v=float(tr_cfg["hsv_v"]),
            save=True,
            save_period=int(tr_cfg.get("save_period", 10)),
            plots=True,
            val=has_val_images,
        )

    best_pt = run_dir / "weights" / "best.pt"
    if not best_pt.exists():
        if last_pt.exists():
            best_pt = last_pt
        else:
            raise FileNotFoundError(f"Trained checkpoint not found under {run_dir / 'weights'}")

    # Evaluate on held-out validation match
    val_metrics: dict[str, Any] = {"val_evaluated": False}
    if has_val_images:
        print("[INFO] Evaluating best.pt on held-out validation match...")
        eval_model = YOLO(str(best_pt))
        res = eval_model.val(data=str(data_yaml), imgsz=imgsz, device=device, verbose=False)
        box_metrics = getattr(res, "box", None)
        val_metrics = {
            "val_evaluated": True,
            "precision": round(float(getattr(box_metrics, "mp", 0.0)), 4),
            "recall": round(float(getattr(box_metrics, "mr", 0.0)), 4),
            "mAP50": round(float(getattr(box_metrics, "map50", 0.0)), 4),
            "mAP50_95": round(float(getattr(box_metrics, "map", 0.0)), 4),
        }
        print(
            f"[OK] Val metrics -> P={val_metrics['precision']:.3f} | R={val_metrics['recall']:.3f} | "
            f"mAP50={val_metrics['mAP50']:.3f} | mAP50-95={val_metrics['mAP50_95']:.3f}"
        )
    else:
        print("[WARN] Validation split is empty (single-video mode). Skipping held-out evaluation.")

    # Render side-by-side comparison clip on validation match
    comparison_stats: dict[str, Any] | None = None
    comparison_mp4 = run_dir / "comparison_before_after.mp4"
    if not args.skip_comparison:
        val_video = pick_validation_video(work_dir)
        if val_video:
            print(f"[INFO] Rendering before-vs-after comparison clip on {val_video.name}...")
            comparison_stats = render_comparison_clip(
                video_path=val_video,
                baseline_weights=baseline_weights,
                finetuned_weights=best_pt,
                output_path=comparison_mp4,
                target_classes=list(config["classes"]),
                clip_seconds=int(tr_cfg.get("comparison_clip_seconds", 15)),
                imgsz=imgsz,
                conf_threshold=float(config.get("baseline", {}).get("conf_threshold", 0.25)),
                max_ball_area_ratio=float(config["autolabel"]["max_ball_area_ratio"]),
            )
            if comparison_stats:
                print(
                    f"[OK] Comparison clip: baseline={comparison_stats['baseline_ball_rate_pct']}% "
                    f"vs fine-tuned={comparison_stats['finetuned_ball_rate_pct']}%"
                )

    # Export ONNX & OpenVINO for laptop CPU inference
    export_dir = run_dir / "exported"
    exported_paths = export_models(best_pt, export_dir, export_imgsz=export_imgsz)

    metrics_payload = {
        "device": device_name,
        "vram_gb": vram_gb,
        "starting_weights": starting_weights,
        "imgsz": imgsz,
        "export_imgsz": export_imgsz,
        "epochs": epochs,
        "batch": batch,
        "classes": list(config["classes"]),
        "validation": val_metrics,
        "comparison": comparison_stats,
        "exports": exported_paths,
    }
    metrics_path = run_dir / "metrics.json"
    save_json(metrics_path, metrics_payload)

    # Package downloadable zip
    bundle_path = (
        Path(args.bundle_path).resolve()
        if args.bundle_path
        else runs_dir / "tennisontable_yolo_bundle.zip"
    )
    results_png = run_dir / "results.png"
    build_bundle_zip(
        bundle_path=bundle_path,
        export_dir=export_dir,
        data_yaml=data_yaml,
        metrics_json=metrics_path,
        results_png=results_png if results_png.exists() else None,
        comparison_mp4=comparison_mp4 if comparison_stats and comparison_mp4.exists() else None,
    )

    print("\n=== Training & Export Complete ===")
    print(f"  Best PyTorch weights: {exported_paths['pt']}")
    print(f"  ONNX model:           {exported_paths['onnx']}")
    print(f"  OpenVINO model dir:   {exported_paths['openvino']}")
    print(f"  Metrics JSON:         {metrics_path}")
    print(f"  Downloadable bundle:  {bundle_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
