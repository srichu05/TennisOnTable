# TennisOnTable — Automated Table Tennis YOLO Fine-Tuning Pipeline

Self-contained Python + Google Colab T4 training workspace for fine-tuning a lightweight **YOLO11n** table tennis detector (`ball`, and optionally `bat`) from YouTube match footage.

> Completely isolated from the React frontend, Express backend, Prisma schema, and Clerk auth.

---

## 5-Minute Google Colab T4 Quickstart

1. Open [Google Colab](https://colab.research.google.com/) and upload `cv-training/train_tt_yolo_colab.ipynb`.
2. Switch runtime to GPU: **Runtime → Change runtime type → T4 GPU → Save**.
3. Upload this `cv-training/` folder to either:
   - `/content/drive/MyDrive/TennisOnTable_CV/cv-training`, **or**
   - `/content/cv-training`, **or**
   - Set `REPO_URL` in **Cell 1** to clone your GitHub repo directly.
4. *(Optional)* In **Cell 3**, confirm or edit:
   - `PLAYLIST_URL` (defaults to `https://youtube.com/playlist?list=PLLDd0LbXdF1Q&si=cFTOYulj7DmkRa5w`)
   - `SAMPLE_VIDEO_URL` (defaults to `https://youtu.be/5aeiYZNKECg?si=gFT4Shb4CLPG9AUf`)
   - `MAX_VIDEOS` (defaults to `5`; use `SINGLE_VIDEO_ONLY = True` only for a quick smoke test)
   - `CUSTOM_WEIGHTS` (leave `''` to auto-detect RacketVision `.pt` weights in `models/` or fall back to `yolo11n.pt`)
5. Run **Cells 1 → 7**:
   - Downloads matches (`match_01_<id>.mp4`, ...) via `yt-dlp`
   - Runs zero-shot baseline evaluation (`work/baseline/baseline_preview.mp4`)
   - Extracts active rally frames + ~12% hard negatives with a **strict match-level train/val split** (zero video overlap)
   - Auto-labels frames (`conf=0.15`), renders the 4×4 `qa_preview.jpg` montage inline, and builds `work/roboflow_upload.zip`
6. *(Optional)* Clean labels in Roboflow/CVAT (see below) and set `REVIEWED_ROBOFLOW_ZIP` in Cell 3 before running Cell 8.
7. Run **Cells 9 → 10**:
   - Trains `yolo11n` at `imgsz=960`, `batch=16` (auto-reduced to `8` if VRAM < 12 GB), `epochs=60`, `flipud=0.0`, `close_mosaic=10`, `hsv_v=0.4`, `patience=15`
   - Saves checkpoints to Google Drive (`/content/drive/MyDrive/TennisOnTable_CV/runs/tt_yolo11n/`) so Colab disconnects don't lose work
   - Evaluates precision/recall/`mAP50`/`mAP50-95` on the held-out validation match
   - Renders `comparison_before_after.mp4` side-by-side clip
   - Exports and downloads **`tennisontable_yolo_bundle.zip`** containing:
     - `best.pt`
     - `best.onnx` (`opset=12`, `simplify=True`)
     - `best_openvino_model/` (`half=False`, CPU-ready)
     - `data.yaml`, `metrics.json`, `results.png`, `comparison_before_after.mp4`

---

## Optional 30-Minute Roboflow / CVAT Label QA

1. Download `work/roboflow_upload.zip` from Cell 7.
2. Create an Object Detection project in Roboflow (or CVAT) and upload the zip.
3. Inspect the auto-generated `ball` boxes on ~150–400 frames:
   - Delete false positives (shirts, lamps, table corners).
   - Add missed small/motion-blurred balls.
   - Leave empty background/negative frames blank.
4. Export in **YOLOv8 / YOLO11** `.zip` format, upload to Google Drive, set `REVIEWED_ROBOFLOW_ZIP` in Cell 3, and run **Cells 8 → 10**.

---

## Running Individual Scripts (CLI)

```bash
cd cv-training
pip install -r requirements.txt

python scripts/01_download_videos.py
python scripts/02_baseline_eval.py --fetch-racketvision
python scripts/03_extract_smart_frames.py
python scripts/04_auto_label.py --mode qa        # or --mode pseudo for conf=0.45
python scripts/05_train_and_export.py --runs-dir runs --epochs 60 --imgsz 960
```

### Importing reviewed labels later
```bash
python scripts/04_auto_label.py --import-reviewed-zip /path/to/roboflow_export.zip
```

---

## Local Validation & Unit Tests

```bash
python -m py_compile cv-training/scripts/*.py
python -m unittest discover -s cv-training/tests -v
```

---

## Troubleshooting

- **RacketVision weights not inside git clone**: Some repos host `.pt` binaries on GitHub Releases or Google Drive rather than inside git. Download the table-tennis `.pt` file manually into `cv-training/models/` (or pass `--weights /path/to/file.pt`). Otherwise the pipeline automatically maps COCO `sports ball` on `yolo11n.pt`.
- **YouTube playlist download blocked / rate-limited**: Re-run with `--single` (`SINGLE_VIDEO_ONLY = True`) or lower `MAX_VIDEOS`, or upload match MP4s directly to `cv-training/work/videos/match_01_<id>.mp4`.
- **Laptop CPU inference speed**: Use `export_imgsz_cpu: 640` (default) with `best_openvino_model/` on Intel/AMD CPUs for fastest FPS. Re-export with `--export-imgsz 960` if your CPU handles it and distant balls are tiny (<12 px).
- **Training `bat` / paddle too**: Change `classes` in `config.yaml` to `["ball", "bat"]`. The `max_ball_area_ratio` filter applies only to `ball` so bats are never discarded.
