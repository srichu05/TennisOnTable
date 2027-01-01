"""Unit tests for TennisOnTable CV training pipeline utilities."""

from __future__ import annotations

import ast
import json
import sys
import tempfile
import unittest
from pathlib import Path

CV_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = CV_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from pipeline_utils import (
    assign_match_splits,
    build_data_yaml_text,
    filter_yolo_detections,
    format_yolo_label_lines,
    is_histogram_duplicate,
    is_valid_ball_box,
    load_config,
    normalize_xyxy_to_yolo,
    recommend_batch_size,
    recommend_imgsz_from_box_px,
    resolve_model_class_map,
    select_evenly_spaced,
    write_yolo_label_file,
)


class PipelineUtilsTests(unittest.TestCase):
    def test_config_yaml_loads_with_required_keys(self) -> None:
        config = load_config(CV_ROOT / "config.yaml")
        self.assertIn("PLLDd0LbXdF1Q", config["playlist_url"])
        self.assertIn("5aeiYZNKECg", config["sample_video_url"])
        self.assertEqual(config["max_videos"], 5)
        self.assertEqual(config["classes"], ["ball"])
        self.assertEqual(config["extraction"]["val_match_count"], 1)
        self.assertAlmostEqual(config["extraction"]["negative_frame_ratio"], 0.12)
        self.assertAlmostEqual(config["autolabel"]["conf_threshold"], 0.15)
        self.assertAlmostEqual(config["autolabel"]["max_ball_area_ratio"], 0.01)
        self.assertEqual(config["training"]["imgsz"], 960)
        self.assertEqual(config["training"]["batch"], 16)
        self.assertEqual(config["training"]["epochs"], 60)
        self.assertEqual(config["training"]["flipud"], 0.0)
        self.assertEqual(config["training"]["close_mosaic"], 10)
        self.assertAlmostEqual(config["training"]["hsv_v"], 0.4)
        self.assertEqual(config["training"]["patience"], 15)

    def test_match_level_split_has_zero_video_overlap(self) -> None:
        videos = [
            {"filename": f"match_0{i}_vid0000000{i}.mp4", "video_id": f"vid0000000{i}"}
            for i in range(1, 5)
        ]
        train, val = assign_match_splits(videos, val_match_count=1)
        self.assertEqual(len(train), 3)
        self.assertEqual(len(val), 1)
        train_ids = {v["video_id"] for v in train}
        val_ids = {v["video_id"] for v in val}
        self.assertTrue(train_ids.isdisjoint(val_ids))
        self.assertEqual(val[0]["video_id"], "vid00000004")

        # Clamp val_match_count when >= total video count
        train2, val2 = assign_match_splits(videos, val_match_count=10)
        self.assertEqual(len(train2), 1)
        self.assertEqual(len(val2), 3)
        self.assertTrue({v["video_id"] for v in train2}.isdisjoint({v["video_id"] for v in val2}))

    def test_match_level_split_edge_cases(self) -> None:
        with self.assertRaises(ValueError):
            assign_match_splits([])

        single = [{"filename": "match_01_abc12345678.mp4", "video_id": "abc12345678"}]
        with self.assertRaises(ValueError):
            assign_match_splits(single, val_match_count=1, allow_single_video=False)

        train, val = assign_match_splits(single, val_match_count=1, allow_single_video=True)
        self.assertEqual(len(train), 1)
        self.assertEqual(val, [])

        # Duplicate video IDs must be rejected
        dup = [
            {"filename": "match_01_sameid12345.mp4", "video_id": "sameid12345"},
            {"filename": "match_02_sameid12345.mp4", "video_id": "sameid12345"},
        ]
        with self.assertRaises(ValueError):
            assign_match_splits(dup)

    def test_ball_area_ratio_filters_giant_false_positives(self) -> None:
        # 12x12 ball on 1280x720 = 0.000156 area ratio -> valid
        self.assertTrue(is_valid_ball_box(12 / 1280, 12 / 720, max_ball_area_ratio=0.01))
        # 200x200 shirt/head blob on 1280x720 = 0.0434 area ratio -> rejected
        self.assertFalse(is_valid_ball_box(200 / 1280, 200 / 720, max_ball_area_ratio=0.01))
        # Degenerate zero-size box -> rejected
        self.assertFalse(is_valid_ball_box(0.0, 0.01, max_ball_area_ratio=0.01))

        # Full detection filter pipeline (keeps tiny ball + larger bat, drops giant ball)
        class_map = resolve_model_class_map({0: "sports ball", 1: "tennis racket"}, ["ball", "bat"])
        self.assertEqual(class_map, {0: 0, 1: 1})

        raw = [
            {"class_id": 0, "conf": 0.50, "xyxy": [100, 100, 114, 114]},  # tiny ball -> keep
            {"class_id": 0, "conf": 0.90, "xyxy": [100, 100, 350, 350]},  # giant ball -> drop
            {"class_id": 0, "conf": 0.05, "xyxy": [200, 200, 212, 212]},  # below conf -> drop
            {"class_id": 1, "conf": 0.60, "xyxy": [400, 200, 560, 360]},  # bat -> keep (not ball area-capped)
        ]
        filtered = filter_yolo_detections(
            raw,
            img_width=1280,
            img_height=720,
            target_classes=["ball", "bat"],
            model_class_map=class_map,
            conf_threshold=0.15,
            max_ball_area_ratio=0.01,
        )
        self.assertEqual([d["class_name"] for d in filtered], ["ball", "bat"])

    def test_yolo_label_formatting_and_negative_empty_files(self) -> None:
        norm = normalize_xyxy_to_yolo([-10, 0, 100, 50], img_width=1000, img_height=500)
        self.assertIsNotNone(norm)
        xc, yc, wn, hn = norm  # type: ignore[misc]
        for val in (xc, yc, wn, hn):
            self.assertGreaterEqual(val, 0.0)
            self.assertLessEqual(val, 1.0)
        self.assertAlmostEqual(xc, 0.05)
        self.assertAlmostEqual(yc, 0.05)
        self.assertAlmostEqual(wn, 0.10)
        self.assertAlmostEqual(hn, 0.10)

        with tempfile.TemporaryDirectory() as tmp:
            pos_path = Path(tmp) / "pos.txt"
            neg_path = Path(tmp) / "neg.txt"
            write_yolo_label_file(
                pos_path,
                [{"class_id": 0, "xc": xc, "yc": yc, "w": wn, "h": hn}],
            )
            write_yolo_label_file(neg_path, [])

            self.assertEqual(pos_path.read_text(encoding="utf-8"), "0 0.050000 0.050000 0.100000 0.100000\n")
            self.assertEqual(neg_path.read_text(encoding="utf-8"), "")

        # Out-of-range coordinate must raise
        with self.assertRaises(ValueError):
            format_yolo_label_lines([{"class_id": 0, "xc": 1.2, "yc": 0.5, "w": 0.1, "h": 0.1}])

    def test_histogram_dedup_and_helpers(self) -> None:
        # min_frame_diff_hist=0.08 -> correlation > 0.92 is considered duplicate
        self.assertTrue(is_histogram_duplicate(0.95, 0.08))
        self.assertFalse(is_histogram_duplicate(0.85, 0.08))
        self.assertEqual(select_evenly_spaced([0, 10, 20, 30, 40], 3), [0, 20, 40])
        self.assertEqual(recommend_batch_size(16, 15.0), 16)
        self.assertEqual(recommend_batch_size(16, 8.0), 8)
        self.assertEqual(recommend_batch_size(16, None), 4)
        self.assertEqual(recommend_imgsz_from_box_px(12.0), 960)
        self.assertEqual(recommend_imgsz_from_box_px(28.0), 640)

        yaml_text = build_data_yaml_text(["ball", "bat"])
        self.assertIn("train: images/train", yaml_text)
        self.assertIn("val: images/val", yaml_text)
        self.assertIn("nc: 2", yaml_text)
        self.assertIn("0: ball", yaml_text)
        self.assertIn("1: bat", yaml_text)

    def test_colab_notebook_is_valid_nbformat_4(self) -> None:
        nb_path = CV_ROOT / "train_tt_yolo_colab.ipynb"
        nb = json.loads(nb_path.read_text(encoding="utf-8"))
        self.assertEqual(nb.get("nbformat"), 4)
        self.assertGreaterEqual(nb.get("nbformat_minor", 0), 0)
        self.assertEqual(nb.get("metadata", {}).get("accelerator"), "GPU")
        self.assertEqual(nb.get("metadata", {}).get("colab", {}).get("gpuType"), "T4")

        cells = nb.get("cells", [])
        self.assertGreaterEqual(len(cells), 10)
        code_cells = [c for c in cells if c.get("cell_type") == "code"]
        self.assertGreaterEqual(len(code_cells), 10)

        for cell in cells:
            self.assertIn(cell.get("cell_type"), ("markdown", "code"))
            self.assertIsInstance(cell.get("source"), list)
            self.assertIsInstance(cell.get("metadata"), dict)
            if cell["cell_type"] == "code":
                self.assertIn("outputs", cell)
                self.assertIn("execution_count", cell)
                # Strip shell/magic commands (including backslash continuations) before AST parse
                cleaned_lines: list[str] = []
                in_shell_cont = False
                shell_indent = ""
                for line in cell["source"]:
                    stripped = line.lstrip()
                    if in_shell_cont:
                        in_shell_cont = line.rstrip().endswith("\\")
                        cleaned_lines.append(f"{shell_indent}pass\n")
                    elif stripped.startswith(("!", "%")):
                        shell_indent = line[: len(line) - len(stripped)]
                        in_shell_cont = line.rstrip().endswith("\\")
                        cleaned_lines.append(f"{shell_indent}pass\n")
                    else:
                        cleaned_lines.append(line)
                ast.parse("".join(cleaned_lines), filename=cell.get("id", "cell"))


if __name__ == "__main__":
    unittest.main()
