from pathlib import Path
import argparse

from ultralytics import YOLO


def parse_args():
    parser = argparse.ArgumentParser(description="Train a custom YOLO segmentation model for fruits.")
    parser.add_argument(
        "--data",
        default="model/fruits-seg-dataset.yaml",
        help="Path to YOLO dataset yaml file.",
    )
    parser.add_argument(
        "--model",
        default="yolov8n-seg.pt",
        help="Base YOLO segmentation weights. Example: yolov8n-seg.pt / yolov8l-seg.pt",
    )
    parser.add_argument("--imgsz", type=int, default=960, help="Training image size.")
    parser.add_argument("--epochs", type=int, default=120, help="Training epochs.")
    parser.add_argument("--batch", type=int, default=8, help="Batch size.")
    parser.add_argument("--device", default="0", help="Device id, e.g. 0 for GPU, cpu for CPU.")
    parser.add_argument("--name", default="fruits-seg", help="Run name in runs/segment/")
    return parser.parse_args()


def main():
    args = parse_args()
    data_yaml = Path(args.data)
    if not data_yaml.exists():
        raise FileNotFoundError(
            f"Dataset yaml not found: {data_yaml}\n"
            "Create/update model/fruits-seg-dataset.yaml before training."
        )

    model = YOLO(args.model)
    result = model.train(
        data=str(data_yaml),
        imgsz=args.imgsz,
        epochs=args.epochs,
        batch=args.batch,
        device=args.device,
        project="runs/segment",
        name=args.name,
        task="segment",
    )

    best_path = Path(result.save_dir) / "weights" / "best.pt"
    print(f"\nTraining finished. Best weights: {best_path}")
    print("Use in app (PowerShell):")
    print(f"  $env:DETECTION_WEIGHTS=\"{best_path}\"")


if __name__ == "__main__":
    main()
