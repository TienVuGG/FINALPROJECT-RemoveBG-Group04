# FINALPROJECT-RemoveBG-Group04 Submission Guide

## 1) Project scope in this ZIP
This ZIP intentionally excludes heavy model weight files (for LMS size limit) and includes source code + reproducible training instructions.

## 2) Public model link (required)
Publish model weights to Hugging Face or GitHub Release, then put link here:
- YOLO segmentation model: `REPLACE_WITH_PUBLIC_MODEL_LINK`

Optional direct download example:
- `https://huggingface.co/<user>/<repo>/resolve/main/<model>.pt`

## 3) Environment setup
```bash
python -m venv .venv
.venv\\Scripts\\activate
pip install -r requirements.txt
```

## 4) Reproduce training (required)
Run notebook step-by-step:
- `notebooks/train_model.ipynb`

Notebook includes:
- environment check
- dataset YAML validation
- training command
- evaluation command
- export/use best weight
- reproducibility notes

## 5) Run application
```bash
flask --app app.py --debug run
```

## 6) Use custom trained model for inference
PowerShell:
```powershell
$env:DETECTION_WEIGHTS="D:\\path\\to\\best.pt"
flask --app app.py --debug run
```

## 7) Notes for graders
- If model file is not inside this ZIP, use the public link in section (2).
- Full training workflow and reproducibility are provided in `notebooks/train_model.ipynb`.
