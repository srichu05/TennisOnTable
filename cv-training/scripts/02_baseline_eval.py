#!/usr/bin/env python3
"""Stage 2: Zero-shot baseline evaluation on a 30-second active rally clip."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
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
    recommend_imgsz_from_box_px,
    resolve_model_class_map,
    resolve_path,
    resolve_pretrained_weights,
    save_json,
)

RACKETVISION_REPO = "https://github.com/OrcustD/RacketVision"


def fetch_racketvision_weights(work_dir: Path, models_dir: Path) -> Path | None:
    """Shallow-clone RacketVision and copy any local .pt weights into models_dir."""
    repo_dir = work_dir / "racketvision_repo"
    models_dir.mkdir(parents=True, exist_ok=True)

    if not repo_dir.exists():
        print(f"[INFO] Cloning {RACKETVISION_REPO} into {repo_dir}...")
        result = subprocess.run(
            ["git", "clone", "--depth", "1", RACKETVISION_REPO, str(repo_dir)],
            check=False,
        )
        if result.returncode != 0:
            print(
                "[WARN] Could not clone RacketVision repository. "
                "Continuing with configured weights or yolo11n.pt fallback."
            )
            return None
    else:
        print(f"[INFO] RacketVision repo already present at {repo_dir}")

    pt_files = sorted(repo_dir.rglob("*.pt"))
    onnx_files = sorted(repo_dir.rglob("*.onnx"))

    if pt_files:
        chosen = pt_files[0]
        for candidate in pt_files:
            if any(tok in candidate.name.lower() for tok in ("table", "tt", "ball", "ping")):
                chosen = candidate
                break
        dest = models_dir / f"racketvision_{chosen.name}"
        if not dest.exists():
            shutil.copy2(chosen, dest)
        print(f"[OK] Found RacketVision PyTorch weights -> {dest}")
        return dest

    if onnx_files:
        print(
            "[INFO] Found ONNX weights in RacketVision repo (not PyTorch .pt): "
            + ", ".join(str(p.relative_to(repo_dir)) for p in onnx_files[:5])
        )
    else:
        print(
            "[INFO] No .pt/.onnx weights are committed directly inside the RacketVision git repo.\n"
            "       If you download a RacketVision table-tennis .pt file manually (from its README/Releases),\n"
            f"       place it inside {models_dir} or pass --weights /path/to/weights.pt.\n"
            "       Falling back to yolo11n.pt for now."
        )
    return None


def find_active_clip_start(video_path: Path, clip_seconds: int, motion_threshold: float) -> float:
    """Scan briefly to find a lively 30-second rally window instead of an intro slate."""
    import cv2  # type: ignore

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return 0.0
    try:
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        duration = total_frames / fps if fps > 0 else 0.0
        if duration <= clip_seconds + 5:
            return 0.0

        # Skip the first 10% (often title cards/warm-up) and sample 1 frame/sec up to 180s
        scan_start = min(15.0, duration * 0.1)
        scan_end = min(duration - clip_seconds, scan_start + 180.0)
        step = max(1, int(round(fps)))

        prev_gray = None
        best_start = scan_start
        best_score = -1.0
        window_scores: list[tuple[float, float]] = []

        sec = scan_start
        while sec <= scan_end:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(sec * fps))
            ok, frame = cap.read()
            if not ok:
                break
            small = cv2.resize(frame, (320, 180))
            gray = cv2.GaussianBlur(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), (5, 5), 0)
            if prev_gray is not None:
                diff = cv2.absdiff(prev_gray, gray)
                changed = float((diff > 20).mean())
                window_scores.append((sec, changed))
            prev_gray = gray
            sec += step / fps

        # Pick first segment above motion_threshold, else peak average window
        for t_sec, score in window_scores:
            if score >= motion_threshold:
                return round(t_sec, 1)
            if score > best_score:
                best_score = score
                best_start = t_sec
        return round(best_start, 1)
    finally:
        cap.release()


def evaluate_baseline(
    video_path: Path,
    weights: str,
    output_video: Path,
    target_classes: list[str],
    clip_seconds: int,
    conf_threshold: float,
    imgsz: int,
    max_ball_area_ratio: float,
    motion_threshold: float,
    start_sec: float | None = None,
) -> dict[str, Any]:
    import cv2  # type: ignore
    from ultralytics import YOLO  # type: ignore

    print(f"[INFO] Loading weights: {weights}")
    model = YOLO(weights)
    model_names = getattr(model, "names", {})
    class_map = resolve_model_class_map(model_names, target_classes)
    print(f"[INFO] Pretrained model classes mapped to {target_classes}: {class_map}")
    if not class_map:
        print(
            "[WARN] No matching class names found between pretrained model and config.classes. "
            "If using custom weights, verify model.names."
        )

    chosen_start = (
        float(start_sec)
        if start_sec is not None
        else find_active_clip_start(video_path, clip_seconds, motion_threshold)
    )

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    output_video.parent.mkdir(parents=True, exist_ok=True)
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    max_frames = max(1, int(round(clip_seconds * fps)))

    cap.set(cv2.CAP_PROP_POS_FRAMES, int(round(chosen_start * fps)))
    writer = cv2.VideoWriter(
        str(output_video),
        cv2.VideoWriter_fourcc(*"mp4v"),
        fps,
        (width, height),
    )

    total_frames = 0
    frames_with_ball = 0
    conf_values: list[float] = []
    box_widths: list[float] = []
    box_heights: list[float] = []
    area_ratios: list[float] = []

    try:
        while total_frames < max_frames:
            ok, frame = cap.read()
            if not ok:
                break
            total_frames += 1

            raw_dets: list[dict[str, Any]] = []
            if class_map:
                results = model.predict(
                    source=frame,
                    conf=conf_threshold,
                    imgsz=imgsz,
                    verbose=False,
                )
                if results and results[0].boxes is not None:
                    boxes = results[0].boxes
                    xyxy_list = boxes.xyxy.cpu().tolist()
                    conf_list = boxes.conf.cpu().tolist()
                    cls_list = boxes.cls.cpu().tolist()
                    for xyxy, conf, cls_id in zip(xyxy_list, conf_list, cls_list):
                        raw_dets.append(
                            {"xyxy": xyxy, "conf": float(conf), "class_id": int(cls_id)}
                        )

            dets = filter_yolo_detections(
                raw_dets,
                img_width=width,
                img_height=height,
                target_classes=target_classes,
                model_class_map=class_map,
                conf_threshold=conf_threshold,
                max_ball_area_ratio=max_ball_area_ratio,
            )

            ball_found = False
            for det in dets:
                x1, y1, x2, y2 = (int(round(v)) for v in det["xyxy"])
                color = (0, 255, 0) if det["class_name"].lower() == "ball" else (255, 165, 0)
                cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                cv2.putText(
                    frame,
                    f"{det['class_name']} {det['conf']:.2f}",
                    (x1, max(18, y1 - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    color,
                    2,
                )
                if det["class_name"].lower() == "ball":
                    ball_found = True
                    conf_values.append(det["conf"])
                    box_widths.append(x2 - x1)
                    box_heights.append(y2 - y1)
                    area_ratios.append(det["w"] * det["h"])

            if ball_found:
                frames_with_ball += 1

            cv2.putText(
                frame,
                f"Baseline | Frame {total_frames}/{max_frames} | Ball dets: {frames_with_ball}",
                (16, 32),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.75,
                (255, 255, 255),
                2,
            )
            writer.write(frame)
    finally:
        cap.release()
        writer.release()

    det_rate = (frames_with_ball / total_frames * 100.0) if total_frames > 0 else 0.0
    avg_conf = sum(conf_values) / len(conf_values) if conf_values else 0.0
    avg_w = sum(box_widths) / len(box_widths) if box_widths else 0.0
    avg_h = sum(box_heights) / len(box_heights) if box_heights else 0.0
    avg_box_px = (avg_w + avg_h) / 2.0
    avg_area_pct = (sum(area_ratios) / len(area_ratios) * 100.0) if area_ratios else 0.0
    recommended_imgsz = recommend_imgsz_from_box_px(avg_box_px) if conf_values else 960

    return {
        "video": video_path.name,
        "weights": weights,
        "start_sec": chosen_start,
        "clip_seconds": clip_seconds,
        "total_frames": total_frames,
        "frames_with_ball": frames_with_ball,
        "ball_detection_rate_pct": round(det_rate, 2),
        "avg_confidence": round(avg_conf, 4),
        "avg_box_width_px": round(avg_w, 1),
        "avg_box_height_px": round(avg_h, 1),
        "avg_box_area_pct": round(avg_area_pct, 4),
        "recommended_imgsz": recommended_imgsz,
        "preview_video": str(output_video),
        "class_map": {str(k): v for k, v in class_map.items()},
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Evaluate zero-shot pre-trained YOLO weights on a 30s rally clip.")
    parser.add_argument("--config", type=str, default=str(DEFAULT_CV_ROOT / "config.yaml"))
    parser.add_argument("--video", type=str, default=None, help="Override path to input video")
    parser.add_argument("--weights", type=str, default=None, help="Override pre-trained .pt weights")
    parser.add_argument("--start-sec", type=float, default=None, help="Clip start timestamp in seconds")
    parser.add_argument("--clip-seconds", type=int, default=None, help="Clip duration in seconds")
    parser.add_argument("--fetch-racketvision", action="store_true", help="Clone/inspect RacketVision repo for weights")
    parser.add_argument("--work-dir", type=str, default=None, help="Override work directory")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    config = load_config(args.config)
    cv_root = Path(args.config).resolve().parent

    work_dir = resolve_path(cv_root, args.work_dir or config.get("paths", {}).get("work_dir", "work"))
    models_dir = resolve_path(cv_root, config.get("paths", {}).get("models_dir", "models"))

    if args.fetch_racketvision:
        fetch_racketvision_weights(work_dir, models_dir)

    if args.video:
        video_path = Path(args.video).resolve()
    else:
        videos = load_manifest(work_dir / "videos" / "manifest.json")
        if not videos:
            raise RuntimeError("manifest.json contains no videos")
        video_path = Path(videos[0]["path"])

    weights = resolve_pretrained_weights(
        args.weights if args.weights is not None else config.get("pretrained_weights"),
        models_dir,
        fallback=config.get("training", {}).get("base_model", "yolo11n.pt"),
    )

    baseline_cfg = config.get("baseline", {})
    clip_seconds = int(args.clip_seconds or baseline_cfg.get("clip_seconds", 30))
    conf_threshold = float(baseline_cfg.get("conf_threshold", 0.25))
    imgsz = int(baseline_cfg.get("imgsz", config["training"]["imgsz"]))
    max_ball_area_ratio = float(config["autolabel"]["max_ball_area_ratio"])
    motion_threshold = float(config["extraction"]["motion_threshold"])

    output_video = work_dir / "baseline" / "baseline_preview.mp4"
    metrics_path = work_dir / "baseline" / "baseline_metrics.json"

    metrics = evaluate_baseline(
        video_path=video_path,
        weights=weights,
        output_video=output_video,
        target_classes=list(config["classes"]),
        clip_seconds=clip_seconds,
        conf_threshold=conf_threshold,
        imgsz=imgsz,
        max_ball_area_ratio=max_ball_area_ratio,
        motion_threshold=motion_threshold,
        start_sec=args.start_sec,
    )
    save_json(metrics_path, metrics)

    print("\n=== Baseline Evaluation Report ===")
    print(f"  Video:                  {metrics['video']} (start={metrics['start_sec']}s, len={metrics['clip_seconds']}s)")
    print(f"  Weights:                {metrics['weights']}")
    print(f"  Total frames:           {metrics['total_frames']}")
    print(f"  Frames w/ >=1 ball:     {metrics['frames_with_ball']} ({metrics['ball_detection_rate_pct']}%)")
    print(f"  Avg confidence:         {metrics['avg_confidence']:.3f}")
    print(f"  Avg ball box size:      {metrics['avg_box_width_px']}x{metrics['avg_box_height_px']} px ({metrics['avg_box_area_pct']}% of frame)")
    print(f"  Recommended imgsz:      {metrics['recommended_imgsz']}")
    print(f"  Preview video saved to: {output_video}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
