"""Shared pure-Python utilities for the TennisOnTable YOLO training pipeline."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Iterable, Sequence

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover - allows stdlib-only local test execution
    yaml = None

REQUIRED_CONFIG_KEYS = (
    "playlist_url",
    "sample_video_url",
    "max_videos",
    "classes",
    "extraction",
    "autolabel",
    "training",
)

REQUIRED_EXTRACTION_KEYS = (
    "sample_fps",
    "max_frames_per_video",
    "motion_threshold",
    "min_frame_diff_hist",
    "negative_frame_ratio",
    "val_match_count",
)

REQUIRED_AUTOLABEL_KEYS = (
    "conf_threshold",
    "high_conf_pseudo_threshold",
    "max_ball_area_ratio",
)

REQUIRED_TRAINING_KEYS = (
    "imgsz",
    "epochs",
    "batch",
    "patience",
    "flipud",
    "fliplr",
    "mosaic",
    "close_mosaic",
    "hsv_v",
    "export_imgsz_cpu",
)

# Class alias mappings so RacketVision weights AND COCO yolo11n.pt fallback work cleanly.
CLASS_ALIASES: dict[str, set[str]] = {
    "ball": {
        "ball",
        "sports ball",
        "sports_ball",
        "table tennis ball",
        "table_tennis_ball",
        "ping pong ball",
        "ping_pong_ball",
        "tt ball",
        "tt_ball",
        "pingpongball",
    },
    "bat": {
        "bat",
        "racket",
        "racquet",
        "paddle",
        "table tennis bat",
        "table_tennis_bat",
        "table tennis racket",
        "table_tennis_racket",
        "ping pong paddle",
        "ping_pong_paddle",
        "tennis racket",
        "tennis_racket",
    },
}

DEFAULT_CV_ROOT = Path(__file__).resolve().parent.parent


def _strip_yaml_comment(line: str) -> str:
    """Strip inline YAML comments outside quotes."""
    in_single = False
    in_double = False
    for idx, ch in enumerate(line):
        if ch == "'" and not in_double:
            in_single = not in_single
        elif ch == '"' and not in_single:
            in_double = not in_double
        elif ch == "#" and not in_single and not in_double:
            if idx == 0 or line[idx - 1].isspace():
                return line[:idx].rstrip()
    return line.rstrip()


def _parse_yaml_scalar(raw: str) -> Any:
    value = raw.strip()
    if value == "":
        return ""
    if (value.startswith('"') and value.endswith('"')) or (
        value.startswith("'") and value.endswith("'")
    ):
        return value[1:-1]
    lower = value.lower()
    if lower in ("true", "yes"):
        return True
    if lower in ("false", "no"):
        return False
    if lower in ("null", "none", "~"):
        return None
    if value.startswith("[") and value.endswith("]"):
        inner = value[1:-1].strip()
        if not inner:
            return []
        return [_parse_yaml_scalar(item) for item in inner.split(",")]
    if re.fullmatch(r"-?\d+", value):
        return int(value)
    if re.fullmatch(r"-?\d+\.\d+", value):
        return float(value)
    return value


def _parse_simple_yaml(text: str) -> dict[str, Any]:
    """Minimal safe fallback parser for config.yaml when PyYAML is not installed."""
    root: dict[str, Any] = {}
    stack: list[tuple[int, Any]] = [(-1, root)]

    for raw_line in text.splitlines():
        cleaned = _strip_yaml_comment(raw_line)
        if not cleaned.strip():
            continue
        indent = len(cleaned) - len(cleaned.lstrip(" "))
        content = cleaned.strip()

        while len(stack) > 1 and indent <= stack[-1][0]:
            stack.pop()
        parent = stack[-1][1]

        if content.startswith("- "):
            item_val = _parse_yaml_scalar(content[2:])
            if not isinstance(parent, list):
                raise ValueError(f"Unexpected YAML list item: {raw_line!r}")
            parent.append(item_val)
            continue

        if ":" not in content:
            raise ValueError(f"Invalid YAML line: {raw_line!r}")

        key, rest = content.split(":", 1)
        key = key.strip()
        rest = rest.strip()
        if not isinstance(parent, dict):
            raise ValueError(f"Unexpected YAML mapping entry: {raw_line!r}")

        if rest == "":
            # Peek next non-empty line to decide whether nested node is a list or dict.
            lines = text.splitlines()
            next_is_list = False
            try:
                cur_idx = lines.index(raw_line)
                for candidate in lines[cur_idx + 1 :]:
                    c_clean = _strip_yaml_comment(candidate)
                    if not c_clean.strip():
                        continue
                    c_indent = len(c_clean) - len(c_clean.lstrip(" "))
                    if c_indent > indent and c_clean.strip().startswith("- "):
                        next_is_list = True
                    break
            except ValueError:
                pass
            container: Any = [] if next_is_list else {}
            parent[key] = container
            stack.append((indent, container))
        else:
            parent[key] = _parse_yaml_scalar(rest)

    return root


def load_config(config_path: str | Path | None = None) -> dict[str, Any]:
    """Load and validate pipeline configuration from YAML."""
    path = Path(config_path) if config_path else DEFAULT_CV_ROOT / "config.yaml"
    if not path.exists():
        raise FileNotFoundError(f"Config file not found: {path}")

    text = path.read_text(encoding="utf-8")
    if yaml is not None:
        data = yaml.safe_load(text)
    else:
        data = _parse_simple_yaml(text)

    if not isinstance(data, dict):
        raise ValueError("config.yaml must contain a top-level mapping")

    validate_config(data)
    return data


def validate_config(config: dict[str, Any]) -> None:
    """Validate required config keys and safe numeric ranges."""
    missing = [key for key in REQUIRED_CONFIG_KEYS if key not in config]
    if missing:
        raise ValueError(f"Missing required config keys: {', '.join(missing)}")

    if not isinstance(config["classes"], list) or not config["classes"]:
        raise ValueError("config.classes must be a non-empty list")

    ext = config["extraction"]
    for key in REQUIRED_EXTRACTION_KEYS:
        if key not in ext:
            raise ValueError(f"Missing extraction.{key} in config.yaml")
    if not (0.0 <= float(ext["negative_frame_ratio"]) < 1.0):
        raise ValueError("extraction.negative_frame_ratio must be in [0, 1)")
    if int(ext["val_match_count"]) < 1:
        raise ValueError("extraction.val_match_count must be >= 1")

    al = config["autolabel"]
    for key in REQUIRED_AUTOLABEL_KEYS:
        if key not in al:
            raise ValueError(f"Missing autolabel.{key} in config.yaml")
    if not (0.0 < float(al["max_ball_area_ratio"]) <= 1.0):
        raise ValueError("autolabel.max_ball_area_ratio must be in (0, 1]")

    tr = config["training"]
    for key in REQUIRED_TRAINING_KEYS:
        if key not in tr:
            raise ValueError(f"Missing training.{key} in config.yaml")
    if int(tr["imgsz"]) <= 0 or int(tr["epochs"]) <= 0 or int(tr["batch"]) <= 0:
        raise ValueError("training.imgsz, epochs, and batch must be positive integers")


def resolve_path(base_dir: Path, raw_path: str | Path) -> Path:
    path = Path(raw_path)
    return path if path.is_absolute() else (base_dir / path).resolve()


def resolve_pretrained_weights(
    configured_weights: str | None,
    models_dir: Path,
    fallback: str = "yolo11n.pt",
) -> str:
    """Select configured weights, auto-discovered RacketVision .pt in models_dir, or fallback."""
    if configured_weights and configured_weights.strip():
        candidate = configured_weights.strip()
        candidate_path = Path(candidate)
        if candidate_path.exists():
            return str(candidate_path.resolve())
        # Allow bare Ultralytics hub weights like "yolo11n.pt" or URLs
        if "/" not in candidate and "\\" not in candidate and candidate.endswith(".pt"):
            return candidate
        if candidate.startswith(("http://", "https://")):
            return candidate
        print(f"[WARN] Configured weights not found at '{candidate}'. Checking {models_dir}...")

    if models_dir.exists():
        pt_files = sorted(
            p for p in models_dir.rglob("*.pt") if p.is_file()
        )
        if pt_files:
            preferred = [
                p for p in pt_files
                if any(tok in p.name.lower() for tok in ("racket", "tt", "ball", "ping", "best"))
            ]
            chosen = preferred[0] if preferred else pt_files[0]
            return str(chosen.resolve())

    return fallback


def load_manifest(manifest_path: Path) -> list[dict[str, Any]]:
    if not manifest_path.exists():
        raise FileNotFoundError(
            f"Video manifest not found: {manifest_path}. Run 01_download_videos.py first."
        )
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if isinstance(data, dict) and "videos" in data:
        videos = data["videos"]
    elif isinstance(data, list):
        videos = data
    else:
        raise ValueError("manifest.json must be a list of videos or an object with a 'videos' key")
    if not isinstance(videos, list):
        raise ValueError("manifest videos field must be a list")
    return videos


def save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


def assign_match_splits(
    videos: Sequence[dict[str, Any]],
    val_match_count: int = 1,
    allow_single_video: bool = False,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Strictly split videos at the FULL MATCH level so zero frames from the same
    match ever appear in both train and val.
    """
    if not videos:
        raise ValueError("Cannot split an empty video list")

    # Preserve deterministic order by filename / match index
    ordered = sorted(videos, key=lambda v: str(v.get("filename") or v.get("video_id") or ""))

    seen_ids: set[str] = set()
    for entry in ordered:
        vid = str(entry.get("video_id") or entry.get("filename") or "")
        if not vid:
            raise ValueError(f"Video entry missing video_id/filename: {entry}")
        if vid in seen_ids:
            raise ValueError(f"Duplicate video_id in manifest: {vid}")
        seen_ids.add(vid)

    if len(ordered) == 1:
        if not allow_single_video:
            raise ValueError(
                "At least 2 videos are required for a leak-free match-level train/val split. "
                "Download more videos or pass --allow-single-video for a quick smoke test."
            )
        return ordered, []

    effective_val_count = max(1, min(int(val_match_count), len(ordered) - 1))
    train_videos = ordered[:-effective_val_count]
    val_videos = ordered[-effective_val_count:]

    train_ids = {str(v.get("video_id") or v.get("filename")) for v in train_videos}
    val_ids = {str(v.get("video_id") or v.get("filename")) for v in val_videos}
    overlap = train_ids & val_ids
    if overlap:
        raise AssertionError(f"Data leakage detected between train and val video IDs: {overlap}")

    return train_videos, val_videos


def is_histogram_duplicate(correlation: float, min_frame_diff_hist: float) -> bool:
    """Return True if frame correlation indicates a near-duplicate of the previous saved frame."""
    threshold = 1.0 - float(min_frame_diff_hist)
    return float(correlation) > threshold


def select_evenly_spaced(items: Sequence[Any], count: int) -> list[Any]:
    """Deterministically pick up to `count` evenly spaced items from a sequence."""
    if count <= 0 or not items:
        return []
    if count >= len(items):
        return list(items)
    if count == 1:
        return [items[len(items) // 2]]
    step = (len(items) - 1) / (count - 1)
    indices = sorted({round(i * step) for i in range(count)})
    return [items[i] for i in indices]


def normalize_xyxy_to_yolo(
    xyxy: Sequence[float],
    img_width: int,
    img_height: int,
) -> tuple[float, float, float, float] | None:
    """Convert pixel [x1, y1, x2, y2] to normalized YOLO (xc, yc, w, h) in [0, 1]."""
    if img_width <= 0 or img_height <= 0 or len(xyxy) != 4:
        return None

    x1, y1, x2, y2 = (float(v) for v in xyxy)
    x1 = max(0.0, min(float(img_width), x1))
    y1 = max(0.0, min(float(img_height), y1))
    x2 = max(0.0, min(float(img_width), x2))
    y2 = max(0.0, min(float(img_height), y2))

    bw = x2 - x1
    bh = y2 - y1
    if bw <= 0.0 or bh <= 0.0:
        return None

    xc = (x1 + x2) / 2.0 / img_width
    yc = (y1 + y2) / 2.0 / img_height
    wn = bw / img_width
    hn = bh / img_height

    return (
        max(0.0, min(1.0, xc)),
        max(0.0, min(1.0, yc)),
        max(0.0, min(1.0, wn)),
        max(0.0, min(1.0, hn)),
    )


def is_valid_ball_box(
    box_w_norm: float,
    box_h_norm: float,
    max_ball_area_ratio: float,
) -> bool:
    """Reject degenerate boxes and giant false positives that cannot be a table tennis ball."""
    if box_w_norm <= 0.0 or box_h_norm <= 0.0:
        return False
    area_ratio = box_w_norm * box_h_norm
    return area_ratio <= float(max_ball_area_ratio)


def resolve_model_class_map(
    model_names: dict[int, str] | Sequence[str],
    target_classes: Sequence[str],
) -> dict[int, int]:
    """
    Map pretrained model class IDs to target class IDs using alias matching.
    Returns {model_class_id: target_class_id}.
    """
    if isinstance(model_names, dict):
        items = list(model_names.items())
    else:
        items = list(enumerate(model_names))

    target_lookup: dict[str, int] = {}
    for target_idx, raw_target in enumerate(target_classes):
        norm = raw_target.strip().lower()
        aliases = CLASS_ALIASES.get(norm, {norm})
        for alias in aliases:
            target_lookup[alias.lower()] = target_idx
        target_lookup[norm] = target_idx

    mapping: dict[int, int] = {}
    for model_id, model_name in items:
        norm_name = str(model_name).strip().lower()
        if norm_name in target_lookup:
            mapping[int(model_id)] = target_lookup[norm_name]

    return mapping


def filter_yolo_detections(
    raw_detections: Iterable[dict[str, Any]],
    img_width: int,
    img_height: int,
    target_classes: Sequence[str],
    model_class_map: dict[int, int],
    conf_threshold: float,
    max_ball_area_ratio: float,
) -> list[dict[str, Any]]:
    """Filter raw model detections and convert them to validated normalized YOLO boxes."""
    accepted: list[dict[str, Any]] = []
    for det in raw_detections:
        model_cls_id = int(det["class_id"])
        conf = float(det["conf"])
        if conf < float(conf_threshold):
            continue
        if model_cls_id not in model_class_map:
            continue

        target_cls_id = model_class_map[model_cls_id]
        target_name = target_classes[target_cls_id].strip().lower()
        norm_box = normalize_xyxy_to_yolo(det["xyxy"], img_width, img_height)
        if norm_box is None:
            continue

        xc, yc, wn, hn = norm_box
        if target_name == "ball" and not is_valid_ball_box(wn, hn, max_ball_area_ratio):
            continue

        accepted.append(
            {
                "class_id": target_cls_id,
                "class_name": target_classes[target_cls_id],
                "conf": conf,
                "xc": xc,
                "yc": yc,
                "w": wn,
                "h": hn,
                "xyxy": tuple(float(v) for v in det["xyxy"]),
            }
        )

    return accepted


def format_yolo_label_lines(boxes: Sequence[dict[str, Any]]) -> str:
    """Format normalized detections into YOLO label .txt content (empty string for negatives)."""
    if not boxes:
        return ""
    lines = []
    for box in boxes:
        cls_id = int(box["class_id"])
        xc = float(box["xc"])
        yc = float(box["yc"])
        w = float(box["w"])
        h = float(box["h"])
        for coord in (xc, yc, w, h):
            if not (0.0 <= coord <= 1.0):
                raise ValueError(f"YOLO coordinate out of [0, 1] range: {coord}")
        lines.append(f"{cls_id} {xc:.6f} {yc:.6f} {w:.6f} {h:.6f}")
    return "\n".join(lines) + "\n"


def write_yolo_label_file(label_path: Path, boxes: Sequence[dict[str, Any]]) -> None:
    label_path.parent.mkdir(parents=True, exist_ok=True)
    label_path.write_text(format_yolo_label_lines(boxes), encoding="utf-8")


def build_data_yaml_text(classes: Sequence[str], root_path: str = ".") -> str:
    """Build portable YOLO data.yaml text with relative train/val image paths."""
    lines = [
        f"path: {root_path}",
        "train: images/train",
        "val: images/val",
        "",
        f"nc: {len(classes)}",
        "names:",
    ]
    for idx, name in enumerate(classes):
        lines.append(f"  {idx}: {name}")
    return "\n".join(lines) + "\n"


def recommend_batch_size(requested_batch: int, vram_gb: float | None) -> int:
    """Auto-scale batch size down on smaller GPUs or CPU."""
    if vram_gb is None:
        return min(int(requested_batch), 4)
    if vram_gb < 12.0:
        return min(int(requested_batch), 8)
    return int(requested_batch)


def recommend_imgsz_from_box_px(avg_box_px: float) -> int:
    """Suggest 960px when the average ball bounding box is small (<20px)."""
    return 960 if avg_box_px < 20.0 else 640
