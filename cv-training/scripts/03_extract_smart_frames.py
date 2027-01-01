#!/usr/bin/env python3
"""Stage 3: Motion-gated rally frame extractor with dedup, hard negatives, and match-level split."""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from pipeline_utils import (
    DEFAULT_CV_ROOT,
    assign_match_splits,
    is_histogram_duplicate,
    load_config,
    load_manifest,
    resolve_path,
    save_json,
    select_evenly_spaced,
)


def compute_hsv_hist(frame_bgr: Any) -> Any:
    import cv2  # type: ignore

    small = cv2.resize(frame_bgr, (256, 144))
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0, 1], None, [32, 32], [0, 180, 0, 256])
    cv2.normalize(hist, hist, alpha=0, beta=1, norm_type=cv2.NORM_MINMAX)
    return hist


def extract_frames_from_video(
    video_entry: dict[str, Any],
    output_dir: Path,
    sample_fps: float,
    max_frames_per_video: int,
    motion_threshold: float,
    min_frame_diff_hist: float,
    negative_frame_ratio: float,
    jpeg_quality: int,
) -> dict[str, Any]:
    import cv2  # type: ignore

    video_path = Path(video_entry["path"])
    if not video_path.exists():
        raise FileNotFoundError(f"Video file missing: {video_path}")

    match_stem = Path(video_entry["filename"]).stem
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    sample_interval = max(1, int(round(fps / max(0.1, sample_fps))))

    output_dir.mkdir(parents=True, exist_ok=True)
    encode_params = [int(cv2.IMWRITE_JPEG_QUALITY), int(jpeg_quality)]

    prev_gray = None
    last_saved_hist = None
    saved_positive = 0
    skipped_dedup = 0
    skipped_idle = 0
    negative_candidate_indices: list[int] = []

    frame_idx = 0
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break

            if frame_idx % sample_interval != 0:
                frame_idx += 1
                continue

            small = cv2.resize(frame, (320, 180))
            gray = cv2.GaussianBlur(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), (5, 5), 0)

            if prev_gray is None:
                prev_gray = gray
                frame_idx += 1
                continue

            diff = cv2.absdiff(prev_gray, gray)
            changed_ratio = float((diff > 20).mean())
            prev_gray = gray

            if changed_ratio >= motion_threshold:
                if saved_positive < max_frames_per_video:
                    hist = compute_hsv_hist(frame)
                    if last_saved_hist is not None:
                        corr = float(cv2.compareHist(last_saved_hist, hist, cv2.HISTCMP_CORREL))
                        if is_histogram_duplicate(corr, min_frame_diff_hist):
                            skipped_dedup += 1
                            frame_idx += 1
                            continue
                    out_file = output_dir / f"{match_stem}_pos_{frame_idx:06d}.jpg"
                    cv2.imwrite(str(out_file), frame, encode_params)
                    last_saved_hist = hist
                    saved_positive += 1
            else:
                skipped_idle += 1
                negative_candidate_indices.append(frame_idx)

            frame_idx += 1

        # Sample hard-negative frames (empty table / dead time) evenly across the match
        target_negatives = max(
            1 if negative_frame_ratio > 0 and negative_candidate_indices else 0,
            int(round(saved_positive * negative_frame_ratio)),
        )
        chosen_negatives = select_evenly_spaced(negative_candidate_indices, target_negatives)

        saved_negative = 0
        for neg_idx in chosen_negatives:
            cap.set(cv2.CAP_PROP_POS_FRAMES, neg_idx)
            ok, neg_frame = cap.read()
            if not ok:
                continue
            out_file = output_dir / f"{match_stem}_neg_{neg_idx:06d}.jpg"
            cv2.imwrite(str(out_file), neg_frame, encode_params)
            saved_negative += 1
    finally:
        cap.release()

    return {
        "filename": video_entry["filename"],
        "video_id": video_entry["video_id"],
        "total_frames_scanned": total_frames,
        "saved_positive": saved_positive,
        "saved_negative": saved_negative,
        "skipped_idle": skipped_idle,
        "skipped_dedup": skipped_dedup,
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Extract motion-gated rally frames with strict match-level split.")
    parser.add_argument("--config", type=str, default=str(DEFAULT_CV_ROOT / "config.yaml"))
    parser.add_argument("--work-dir", type=str, default=None, help="Override work directory")
    parser.add_argument("--val-match-count", type=int, default=None, help="Override validation match count")
    parser.add_argument(
        "--allow-single-video",
        action="store_true",
        help="Allow smoke-test extraction with only 1 downloaded video (val split will be empty)",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    config = load_config(args.config)
    cv_root = Path(args.config).resolve().parent
    ext_cfg = config["extraction"]

    work_dir = resolve_path(cv_root, args.work_dir or config.get("paths", {}).get("work_dir", "work"))
    videos = load_manifest(work_dir / "videos" / "manifest.json")

    val_match_count = int(
        args.val_match_count if args.val_match_count is not None else ext_cfg["val_match_count"]
    )
    train_videos, val_videos = assign_match_splits(
        videos,
        val_match_count=val_match_count,
        allow_single_video=args.allow_single_video,
    )

    if not val_videos:
        print(
            "[WARN] Only 1 video found — running in single-video smoke-test mode with empty val split. "
            "Download at least 2 full matches for real validation metrics."
        )

    dataset_dir = work_dir / "dataset"
    train_img_dir = dataset_dir / "images" / "train"
    val_img_dir = dataset_dir / "images" / "val"

    # Clean previous extraction to guarantee zero stale cross-split leakage
    for folder in (train_img_dir, val_img_dir):
        if folder.exists():
            shutil.rmtree(folder)
        folder.mkdir(parents=True, exist_ok=True)

    train_stats: list[dict[str, Any]] = []
    val_stats: list[dict[str, Any]] = []

    print(f"[INFO] Match-level split: {len(train_videos)} train video(s), {len(val_videos)} val video(s)")
    for entry in train_videos:
        print(f"[INFO] Extracting TRAIN frames from {entry['filename']}...")
        stats = extract_frames_from_video(
            entry,
            train_img_dir,
            sample_fps=float(ext_cfg["sample_fps"]),
            max_frames_per_video=int(ext_cfg["max_frames_per_video"]),
            motion_threshold=float(ext_cfg["motion_threshold"]),
            min_frame_diff_hist=float(ext_cfg["min_frame_diff_hist"]),
            negative_frame_ratio=float(ext_cfg["negative_frame_ratio"]),
            jpeg_quality=int(ext_cfg.get("jpeg_quality", 95)),
        )
        train_stats.append(stats)

    for entry in val_videos:
        print(f"[INFO] Extracting VAL frames from {entry['filename']}...")
        stats = extract_frames_from_video(
            entry,
            val_img_dir,
            sample_fps=float(ext_cfg["sample_fps"]),
            max_frames_per_video=int(ext_cfg["max_frames_per_video"]),
            motion_threshold=float(ext_cfg["motion_threshold"]),
            min_frame_diff_hist=float(ext_cfg["min_frame_diff_hist"]),
            negative_frame_ratio=float(ext_cfg["negative_frame_ratio"]),
            jpeg_quality=int(ext_cfg.get("jpeg_quality", 95)),
        )
        val_stats.append(stats)

    # Hard assertion verifying zero video-ID overlap
    train_ids = {s["video_id"] for s in train_stats}
    val_ids = {s["video_id"] for s in val_stats}
    assert train_ids.isdisjoint(val_ids), f"Train/val leakage detected: {train_ids & val_ids}"

    summary = {
        "leakage_check_passed": True,
        "train_video_ids": sorted(train_ids),
        "val_video_ids": sorted(val_ids),
        "train_total_images": sum(s["saved_positive"] + s["saved_negative"] for s in train_stats),
        "val_total_images": sum(s["saved_positive"] + s["saved_negative"] for s in val_stats),
        "train": train_stats,
        "val": val_stats,
    }
    save_json(dataset_dir / "split_summary.json", summary)

    print("\n=== Smart Frame Extraction Summary ===")
    print(f"  Train matches ({len(train_ids)}): {sorted(train_ids)} -> {summary['train_total_images']} images")
    print(f"  Val matches   ({len(val_ids)}): {sorted(val_ids)} -> {summary['val_total_images']} images")
    print("  Zero match-level leakage verified: YES")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
