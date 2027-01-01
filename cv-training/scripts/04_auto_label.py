#!/usr/bin/env python3
"""Stage 4: Auto-label extracted frames, render qa_preview.jpg, and export/import Roboflow zips."""

from __future__ import annotations

import argparse
import math
import random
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
    build_data_yaml_text,
    filter_yolo_detections,
    load_config,
    resolve_model_class_map,
    resolve_path,
    resolve_pretrained_weights,
    save_json,
    write_yolo_label_file,
)


def safe_extract_zip(zip_path: Path, dest_dir: Path) -> None:
    """Safely extract a zip archive while blocking Zip-Slip path traversal."""
    dest_resolved = dest_dir.resolve()
    dest_resolved.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.infolist():
            target = (dest_resolved / member.filename).resolve()
            if not str(target).startswith(str(dest_resolved)):
                raise ValueError(f"Unsafe path in zip archive: {member.filename}")
        zf.extractall(dest_resolved)


def import_reviewed_zip(zip_path: Path, dataset_dir: Path, classes: list[str]) -> int:
    """Swap in reviewed Roboflow/CVAT YOLO export labels & images."""
    if not zip_path.exists():
        raise FileNotFoundError(f"Reviewed zip not found: {zip_path}")

    staging_dir = dataset_dir.parent / "_reviewed_import_staging"
    if staging_dir.exists():
        shutil.rmtree(staging_dir)
    safe_extract_zip(zip_path, staging_dir)

    backup_labels = dataset_dir.parent / "labels_autolabel_backup"
    labels_root = dataset_dir / "labels"
    if labels_root.exists():
        if backup_labels.exists():
            shutil.rmtree(backup_labels)
        shutil.copytree(labels_root, backup_labels)

    # Support both standard layout (images/train, labels/train) and Roboflow layout (train/images, valid/images)
    split_candidates = {
        "train": [
            (staging_dir / "images" / "train", staging_dir / "labels" / "train"),
            (staging_dir / "train" / "images", staging_dir / "train" / "labels"),
        ],
        "val": [
            (staging_dir / "images" / "val", staging_dir / "labels" / "val"),
            (staging_dir / "valid" / "images", staging_dir / "valid" / "labels"),
            (staging_dir / "val" / "images", staging_dir / "val" / "labels"),
        ],
    }

    counts: dict[str, dict[str, int]] = {}
    for split, pairs in split_candidates.items():
        img_src = None
        lbl_src = None
        for cand_img, cand_lbl in pairs:
            if cand_img.exists() or cand_lbl.exists():
                img_src, lbl_src = cand_img, cand_lbl
                break
        if img_src is None and lbl_src is None:
            continue

        img_dst = dataset_dir / "images" / split
        lbl_dst = dataset_dir / "labels" / split
        img_dst.mkdir(parents=True, exist_ok=True)
        lbl_dst.mkdir(parents=True, exist_ok=True)

        copied_imgs = 0
        copied_lbls = 0
        if img_src and img_src.exists():
            for src in sorted(img_src.glob("*")):
                if src.is_file() and src.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                    shutil.copy2(src, img_dst / src.name)
                    copied_imgs += 1
        if lbl_src and lbl_src.exists():
            for src in sorted(lbl_src.glob("*.txt")):
                shutil.copy2(src, lbl_dst / src.name)
                copied_lbls += 1
        counts[split] = {"images": copied_imgs, "labels": copied_lbls}

    if not counts:
        raise RuntimeError(
            "Could not find YOLO train/val images or labels inside the provided zip archive."
        )

    # Preserve data.yaml if present in zip, otherwise write portable data.yaml
    data_yaml_path = dataset_dir / "data.yaml"
    data_yaml_path.write_text(build_data_yaml_text(classes, root_path="."), encoding="utf-8")
    shutil.rmtree(staging_dir, ignore_errors=True)

    print("\n=== Imported Reviewed Dataset ===")
    for split, c in counts.items():
        print(f"  {split}: {c['images']} images, {c['labels']} label files")
    print(f"[OK] Auto-labels backed up to: {backup_labels}")
    return 0


def render_qa_contact_sheet(
    annotated_samples: list[tuple[Path, list[dict[str, Any]]]],
    output_path: Path,
    grid_size: int = 16,
    seed: int = 42,
) -> None:
    """Render a 4x4 annotated contact sheet (qa_preview.jpg) for fast visual QA."""
    import cv2  # type: ignore
    import numpy as np  # type: ignore

    if not annotated_samples:
        return

    rng = random.Random(seed)
    chosen = (
        rng.sample(annotated_samples, k=grid_size)
        if len(annotated_samples) > grid_size
        else list(annotated_samples)
    )

    cols = int(math.ceil(math.sqrt(grid_size)))
    rows = int(math.ceil(grid_size / cols))
    tile_w, tile_h = 480, 270
    canvas = np.full((rows * tile_h, cols * tile_w, 3), 24, dtype=np.uint8)

    for idx, (img_path, boxes) in enumerate(chosen):
        if idx >= rows * cols:
            break
        img = cv2.imread(str(img_path))
        if img is None:
            continue
        h, w = img.shape[:2]
        for box in boxes:
            x1 = int(round((box["xc"] - box["w"] / 2.0) * w))
            y1 = int(round((box["yc"] - box["h"] / 2.0) * h))
            x2 = int(round((box["xc"] + box["w"] / 2.0) * w))
            y2 = int(round((box["yc"] + box["h"] / 2.0) * h))
            color = (0, 255, 0) if box["class_name"].lower() == "ball" else (255, 165, 0)
            cv2.rectangle(img, (x1, y1), (x2, y2), color, 3)
            cv2.putText(
                img,
                f"{box['class_name']} {box['conf']:.2f}",
                (max(4, x1), max(24, y1 - 8)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                color,
                2,
            )

        tile = cv2.resize(img, (tile_w, tile_h))
        label = f"{img_path.name} ({len(boxes)} box)"
        cv2.rectangle(tile, (0, 0), (tile_w, 26), (0, 0, 0), -1)
        cv2.putText(
            tile,
            label[:52],
            (8, 18),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.48,
            (255, 255, 255),
            1,
        )

        r, c = divmod(idx, cols)
        canvas[r * tile_h : (r + 1) * tile_h, c * tile_w : (c + 1) * tile_w] = tile

    output_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_path), canvas, [int(cv2.IMWRITE_JPEG_QUALITY), 92])


def package_roboflow_zip(dataset_dir: Path, zip_path: Path) -> None:
    """Zip images, labels, and data.yaml for optional Roboflow/CVAT QA."""
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        data_yaml = dataset_dir / "data.yaml"
        if data_yaml.exists():
            zf.write(data_yaml, arcname="data.yaml")
        for sub in ("images/train", "images/val", "labels/train", "labels/val"):
            folder = dataset_dir / sub
            if not folder.exists():
                continue
            for file_path in sorted(folder.glob("*")):
                if file_path.is_file():
                    zf.write(file_path, arcname=f"{sub}/{file_path.name}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Auto-label extracted frames into YOLO format.")
    parser.add_argument("--config", type=str, default=str(DEFAULT_CV_ROOT / "config.yaml"))
    parser.add_argument("--work-dir", type=str, default=None, help="Override work directory")
    parser.add_argument("--weights", type=str, default=None, help="Override pre-trained .pt weights")
    parser.add_argument(
        "--mode",
        choices=("qa", "pseudo"),
        default="qa",
        help="'qa' uses conf_threshold (0.15) for human cleanup; 'pseudo' uses high_conf_pseudo_threshold (0.45)",
    )
    parser.add_argument("--conf", type=float, default=None, help="Explicit confidence threshold override")
    parser.add_argument(
        "--import-reviewed-zip",
        type=str,
        default=None,
        help="Import a cleaned Roboflow/CVAT YOLO zip instead of auto-labeling",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    config = load_config(args.config)
    cv_root = Path(args.config).resolve().parent

    work_dir = resolve_path(cv_root, args.work_dir or config.get("paths", {}).get("work_dir", "work"))
    models_dir = resolve_path(cv_root, config.get("paths", {}).get("models_dir", "models"))
    dataset_dir = work_dir / "dataset"
    target_classes = list(config["classes"])

    if args.import_reviewed_zip:
        return import_reviewed_zip(Path(args.import_reviewed_zip).resolve(), dataset_dir, target_classes)

    import cv2  # type: ignore
    from ultralytics import YOLO  # type: ignore

    al_cfg = config["autolabel"]
    conf_threshold = (
        float(args.conf)
        if args.conf is not None
        else float(
            al_cfg["conf_threshold"]
            if args.mode == "qa"
            else al_cfg["high_conf_pseudo_threshold"]
        )
    )
    max_ball_area_ratio = float(al_cfg["max_ball_area_ratio"])
    imgsz = int(config["training"]["imgsz"])
    qa_grid_size = int(al_cfg.get("qa_grid_size", 16))

    weights = resolve_pretrained_weights(
        args.weights if args.weights is not None else config.get("pretrained_weights"),
        models_dir,
        fallback=config.get("training", {}).get("base_model", "yolo11n.pt"),
    )
    print(f"[INFO] Auto-labeling with {weights} (mode={args.mode}, conf={conf_threshold}, imgsz={imgsz})")
    model = YOLO(weights)
    class_map = resolve_model_class_map(getattr(model, "names", {}), target_classes)
    print(f"[INFO] Mapped model classes to {target_classes}: {class_map}")

    qa_candidates: list[tuple[Path, list[dict[str, Any]]]] = []
    stats: dict[str, dict[str, int]] = {}

    for split in ("train", "val"):
        img_dir = dataset_dir / "images" / split
        lbl_dir = dataset_dir / "labels" / split
        if lbl_dir.exists():
            shutil.rmtree(lbl_dir)
        lbl_dir.mkdir(parents=True, exist_ok=True)

        image_files = sorted(
            p for p in img_dir.glob("*") if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png"}
        ) if img_dir.exists() else []

        labeled_images = 0
        empty_labels = 0
        total_boxes = 0

        for img_path in image_files:
            # Explicit negative frames always get empty background labels
            is_negative = "_neg_" in img_path.stem
            boxes: list[dict[str, Any]] = []

            if not is_negative and class_map:
                img = cv2.imread(str(img_path))
                if img is not None:
                    h, w = img.shape[:2]
                    results = model.predict(
                        source=img,
                        conf=conf_threshold,
                        imgsz=imgsz,
                        verbose=False,
                    )
                    raw_dets: list[dict[str, Any]] = []
                    if results and results[0].boxes is not None:
                        res_boxes = results[0].boxes
                        for xyxy, conf, cls_id in zip(
                            res_boxes.xyxy.cpu().tolist(),
                            res_boxes.conf.cpu().tolist(),
                            res_boxes.cls.cpu().tolist(),
                        ):
                            raw_dets.append(
                                {"xyxy": xyxy, "conf": float(conf), "class_id": int(cls_id)}
                            )
                    boxes = filter_yolo_detections(
                        raw_dets,
                        img_width=w,
                        img_height=h,
                        target_classes=target_classes,
                        model_class_map=class_map,
                        conf_threshold=conf_threshold,
                        max_ball_area_ratio=max_ball_area_ratio,
                    )

            write_yolo_label_file(lbl_dir / f"{img_path.stem}.txt", boxes)
            if boxes:
                labeled_images += 1
                total_boxes += len(boxes)
                qa_candidates.append((img_path, boxes))
            else:
                empty_labels += 1

        stats[split] = {
            "total_images": len(image_files),
            "labeled_images": labeled_images,
            "empty_or_negative_images": empty_labels,
            "total_boxes": total_boxes,
        }

    # Write portable data.yaml
    data_yaml_path = dataset_dir / "data.yaml"
    data_yaml_path.write_text(build_data_yaml_text(target_classes, root_path="."), encoding="utf-8")

    # Render 4x4 QA contact sheet
    qa_preview_path = dataset_dir / "qa_preview.jpg"
    render_qa_contact_sheet(qa_candidates, qa_preview_path, grid_size=qa_grid_size)

    # Package Roboflow upload archive
    zip_path = work_dir / "roboflow_upload.zip"
    package_roboflow_zip(dataset_dir, zip_path)

    summary = {
        "mode": args.mode,
        "conf_threshold": conf_threshold,
        "max_ball_area_ratio": max_ball_area_ratio,
        "weights": weights,
        "classes": target_classes,
        "splits": stats,
        "qa_preview": str(qa_preview_path),
        "roboflow_upload_zip": str(zip_path),
    }
    save_json(dataset_dir / "autolabel_summary.json", summary)

    print("\n=== Auto-Labeling Summary ===")
    for split, s in stats.items():
        print(
            f"  {split}: {s['total_images']} images | {s['labeled_images']} w/ boxes "
            f"({s['total_boxes']} boxes) | {s['empty_or_negative_images']} empty/negative"
        )
    print(f"  QA preview grid:     {qa_preview_path}")
    print(f"  Roboflow upload zip: {zip_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
