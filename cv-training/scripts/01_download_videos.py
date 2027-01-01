#!/usr/bin/env python3
"""Stage 1: Download YouTube table tennis match footage with yt-dlp and write manifest.json."""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from pipeline_utils import DEFAULT_CV_ROOT, load_config, resolve_path, save_json

FORMAT_SELECTOR = (
    "bestvideo[height<=1080][fps>=50][ext=mp4]+bestaudio[ext=m4a]/"
    "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/"
    "best[height<=1080][ext=mp4]/best"
)


def extract_video_id_from_name(filename: str) -> str:
    stem = Path(filename).stem
    match = re.search(r"([A-Za-z0-9_-]{11})$", stem)
    if match:
        return match.group(1)
    parts = stem.split("_")
    return parts[-1] if parts else stem


def probe_video_metadata(video_path: Path) -> dict[str, Any]:
    """Read width, height, FPS, frame count, and duration via OpenCV."""
    import cv2  # type: ignore

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Could not open downloaded video: {video_path}")
    try:
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        duration_sec = round(frame_count / fps, 2) if fps > 0 else 0.0
    finally:
        cap.release()

    return {
        "width": width,
        "height": height,
        "fps": round(fps, 2),
        "frame_count": frame_count,
        "duration_sec": duration_sec,
    }


def run_yt_dlp(
    url: str,
    raw_dir: Path,
    max_videos: int,
    single: bool = False,
) -> int:
    raw_dir.mkdir(parents=True, exist_ok=True)
    output_template = (
        str(raw_dir / "single_%(id)s.%(ext)s")
        if single
        else str(raw_dir / "%(playlist_index|01)02d_%(id)s.%(ext)s")
    )

    cmd = [
        sys.executable,
        "-m",
        "yt_dlp",
        "--ignore-errors",
        "--no-overwrites",
        "--continue",
        "--format",
        FORMAT_SELECTOR,
        "--merge-output-format",
        "mp4",
        "--output",
        output_template,
    ]
    if single:
        cmd.append("--no-playlist")
    else:
        cmd.extend(["--yes-playlist", "--playlist-end", str(max_videos)])

    cmd.append(url)
    print(f"[INFO] Running: {' '.join(cmd)}")
    completed = subprocess.run(cmd, check=False)
    return completed.returncode


def normalize_downloaded_files(raw_dir: Path, videos_dir: Path, max_videos: int) -> list[dict[str, Any]]:
    """Assign deterministic match_01_<id>.mp4 filenames and preserve existing matches."""
    videos_dir.mkdir(parents=True, exist_ok=True)

    existing_matches = sorted(videos_dir.glob("match_*.mp4"))
    known_ids = {extract_video_id_from_name(p.name): p for p in existing_matches}

    raw_candidates = sorted(
        p for p in raw_dir.glob("*.mp4") if p.is_file() and p.stat().st_size > 0
    )

    for candidate in raw_candidates:
        if len(known_ids) >= max_videos:
            break
        vid = extract_video_id_from_name(candidate.name)
        if vid in known_ids:
            continue
        next_index = len(known_ids) + 1
        dest = videos_dir / f"match_{next_index:02d}_{vid}.mp4"
        shutil.move(str(candidate), str(dest))
        known_ids[vid] = dest
        print(f"[OK] Saved {dest.name}")

    final_files = sorted(videos_dir.glob("match_*.mp4"))[:max_videos]
    manifest_videos: list[dict[str, Any]] = []
    for video_file in final_files:
        vid = extract_video_id_from_name(video_file.name)
        meta = probe_video_metadata(video_file)
        manifest_videos.append(
            {
                "filename": video_file.name,
                "path": str(video_file.resolve()),
                "video_id": vid,
                "size_mb": round(video_file.stat().st_size / (1024 * 1024), 2),
                **meta,
            }
        )

    return manifest_videos


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Download YouTube table tennis matches via yt-dlp.")
    parser.add_argument("--config", type=str, default=str(DEFAULT_CV_ROOT / "config.yaml"))
    parser.add_argument("--playlist-url", type=str, default=None, help="Override playlist URL")
    parser.add_argument("--sample-url", type=str, default=None, help="Override single test video URL")
    parser.add_argument("--max-videos", type=int, default=None, help="Override max videos to download")
    parser.add_argument("--single", action="store_true", help="Download only the single sample video")
    parser.add_argument("--work-dir", type=str, default=None, help="Override work directory")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    config = load_config(args.config)
    cv_root = Path(args.config).resolve().parent

    work_dir = resolve_path(cv_root, args.work_dir or config.get("paths", {}).get("work_dir", "work"))
    videos_dir = work_dir / "videos"
    raw_dir = videos_dir / "_raw"
    manifest_path = videos_dir / "manifest.json"

    playlist_url = (args.playlist_url or config["playlist_url"]).strip()
    sample_url = (args.sample_url or config["sample_video_url"]).strip()
    max_videos = int(args.max_videos if args.max_videos is not None else config["max_videos"])
    if max_videos < 1:
        raise ValueError("max_videos must be >= 1")

    existing = sorted(videos_dir.glob("match_*.mp4"))
    if len(existing) >= max_videos and not args.single:
        print(f"[INFO] Already have {len(existing)} videos in {videos_dir}; skipping download.")
    elif args.single:
        if len(existing) >= 1 and any(extract_video_id_from_name(p.name) in sample_url for p in existing):
            print("[INFO] Single sample video already downloaded; skipping.")
        else:
            run_yt_dlp(sample_url, raw_dir, max_videos=1, single=True)
    else:
        remaining = max(1, max_videos - len(existing))
        rc = run_yt_dlp(playlist_url, raw_dir, max_videos=max_videos, single=False)
        downloaded_now = list(raw_dir.glob("*.mp4"))
        if rc != 0 and not downloaded_now and not existing:
            print(
                f"[WARN] Playlist download failed (exit {rc}). "
                f"Falling back to single sample video: {sample_url}"
            )
            run_yt_dlp(sample_url, raw_dir, max_videos=1, single=True)
        elif not downloaded_now and not existing:
            print(
                "[WARN] Playlist yielded 0 videos. "
                f"Falling back to single sample video: {sample_url}"
            )
            run_yt_dlp(sample_url, raw_dir, max_videos=1, single=True)
        elif remaining > 0 and len(downloaded_now) == 0:
            print("[INFO] No new videos downloaded from playlist.")

    videos = normalize_downloaded_files(raw_dir, videos_dir, max_videos=1 if args.single else max_videos)
    if not videos:
        print("[ERROR] No videos available after download attempt.", file=sys.stderr)
        return 1

    manifest = {
        "source_playlist": playlist_url,
        "source_sample_video": sample_url,
        "single_mode": bool(args.single),
        "video_count": len(videos),
        "videos": videos,
    }
    save_json(manifest_path, manifest)

    print("\n=== Downloaded Match Videos ===")
    for item in videos:
        print(
            f"  {item['filename']} | {item['width']}x{item['height']} @ {item['fps']} fps "
            f"| {item['duration_sec']}s | {item['size_mb']} MB"
        )
    print(f"[OK] Wrote manifest: {manifest_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
