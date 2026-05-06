from io import BytesIO
import os
from threading import Lock
from urllib.parse import quote_plus
from urllib.request import Request, urlopen
from flask import Flask, render_template, request, jsonify
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
import base64
import numpy as np
from rembg import new_session, remove
from scipy import ndimage
from skimage.measure import find_contours, regionprops
from skimage.segmentation import felzenszwalb
from ultralytics import YOLO

app = Flask(__name__)

if os.environ.get("FORCE_CPU", "0").strip() == "1":
    os.environ["CUDA_VISIBLE_DEVICES"] = "-1"
AI_BACKGROUND_MODEL_ID = os.environ.get("BACKGROUND_MODEL_ID", "stabilityai/stable-diffusion-xl-base-1.0").strip() or "stabilityai/stable-diffusion-xl-base-1.0"
ENABLE_ONLINE_BG_FALLBACK = os.environ.get("ENABLE_ONLINE_BG_FALLBACK", "1").strip() != "0"
AI_BACKGROUND_PIPELINE = None
AI_BACKGROUND_PIPELINE_LOCK = Lock()
OPEN_VOCAB_MODEL_ID = os.environ.get("OPEN_VOCAB_MODEL_ID", "IDEA-Research/grounding-dino-base").strip() or "IDEA-Research/grounding-dino-base"
OPEN_VOCAB_PIPELINE = None
OPEN_VOCAB_PIPELINE_LOCK = Lock()

def build_session(model_name):
    try:
        return new_session(model_name, providers=["CPUExecutionProvider"])
    except TypeError:
        return new_session(model_name)
    except Exception:
        return None

try:
    HUMAN_SESSION = build_session("u2net_human_seg")
    DEFAULT_SESSION = build_session("isnet-general-use")
except Exception:
    HUMAN_SESSION = None
    DEFAULT_SESSION = None

def is_cuda_available():
    try:
        import torch
        return bool(torch.cuda.is_available())
    except Exception:
        return False


def resolve_detection_model_candidates():
    custom_weights = os.environ.get("DETECTION_WEIGHTS", "").strip()
    candidates = []

    if custom_weights:
        candidates.append(custom_weights)

    # Prefer a stronger segmentation model for richer indoor/object classes.
    candidates.extend([
        "yolov8x-seg.pt",
        "yolov8l-seg.pt",
        "yolov8n-seg.pt",
    ])

    deduped = []
    for item in candidates:
        if item and item not in deduped:
            deduped.append(item)
    return deduped


def load_object_model():
    for model_path in resolve_detection_model_candidates():
        try:
            return YOLO(model_path), model_path
        except Exception:
            continue
    return None, None


OBJECT_MODEL, OBJECT_MODEL_NAME = load_object_model()


def get_torch_inference_device():
    return 0 if is_cuda_available() else -1


def load_open_vocab_pipeline():
    global OPEN_VOCAB_PIPELINE
    if OPEN_VOCAB_PIPELINE is not None:
        return OPEN_VOCAB_PIPELINE

    with OPEN_VOCAB_PIPELINE_LOCK:
        if OPEN_VOCAB_PIPELINE is not None:
            return OPEN_VOCAB_PIPELINE

        try:
            from transformers import pipeline
            OPEN_VOCAB_PIPELINE = pipeline(
                task="zero-shot-object-detection",
                model=OPEN_VOCAB_MODEL_ID,
                device=get_torch_inference_device(),
            )
            return OPEN_VOCAB_PIPELINE
        except Exception as error:
            raise RuntimeError(
                "Open-vocabulary detector is unavailable. "
                "Install/verify transformers + torch and model access, or set OPEN_VOCAB_MODEL_ID."
            ) from error

# Kiểm tra định dạng ảnh
def validate_image(file):
    try:
        img = Image.open(file)
        if img.format not in ['PNG', 'JPEG']:
            return False
        file.seek(0)
        return True
    except:
        return False


def prepare_portrait_image(image):
    image = ImageOps.exif_transpose(image).convert("RGBA")

    rgb = image.convert("RGB")
    rgb = ImageOps.autocontrast(rgb, cutoff=1)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.12)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.08)
    rgb = rgb.filter(ImageFilter.MedianFilter(size=3))

    alpha = Image.new("L", rgb.size, 255)
    return Image.merge("RGBA", (*rgb.split(), alpha))


def extract_subject(image, session=None):
    return remove(
        image,
        session=session,
        alpha_matting=True,
        alpha_matting_foreground_threshold=235,
        alpha_matting_background_threshold=12,
        alpha_matting_erode_size=4,
        post_process_mask=True,
    )


def score_extraction(image):
    alpha = np.asarray(image.getchannel("A"), dtype=np.uint8)
    visible_ratio = float(np.count_nonzero(alpha > 0)) / alpha.size
    solid_ratio = float(np.count_nonzero(alpha > 200)) / alpha.size

    score = (visible_ratio * 1.5) + (solid_ratio * 2.0)

    if visible_ratio < 0.03:
        score -= 1.0
    if visible_ratio > 0.72:
        score -= 0.8

    return score


def remove_background_safely(input_image):
    prepared_image = prepare_portrait_image(input_image)
    candidates = []

    if HUMAN_SESSION is not None:
        try:
            candidates.append(extract_subject(prepared_image, session=HUMAN_SESSION))
        except Exception:
            pass

    try:
        candidates.append(extract_subject(prepared_image, session=DEFAULT_SESSION))
    except Exception:
        pass

    try:
        candidates.append(remove(input_image.convert("RGBA"), session=DEFAULT_SESSION))
    except Exception:
        pass

    if not candidates:
        raise RuntimeError("Background removal failed")

    return max(candidates, key=score_extraction)


def image_to_data_url(image, format_name="PNG"):
    buffered = BytesIO()
    image.save(buffered, format=format_name)
    img_str = base64.b64encode(buffered.getvalue()).decode()
    mime = "image/png" if format_name.upper() == "PNG" else "image/jpeg"
    return f"data:{mime};base64,{img_str}"


def clamp_int(value, minimum, maximum, default):
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(maximum, parsed))


def clamp_float(value, minimum, maximum, default):
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(maximum, parsed))


def get_generation_device():
    import torch
    return "cuda" if torch.cuda.is_available() else "cpu"


def model_looks_like_sdxl(model_id):
    return "stable-diffusion-xl" in str(model_id or "").strip().lower()


def get_available_ram_gb():
    try:
        import psutil
        return psutil.virtual_memory().available / (1024 ** 3)
    except Exception:
        return None


def enforce_safe_generation_limits(width, height, num_inference_steps, device, model_id):
    if device != "cpu":
        return width, height, num_inference_steps

    if model_looks_like_sdxl(model_id):
        width = min(width, 768)
        height = min(height, 768)
        num_inference_steps = min(num_inference_steps, 20)
    else:
        width = min(width, 896)
        height = min(height, 896)
        num_inference_steps = min(num_inference_steps, 24)

    return width, height, num_inference_steps


def load_background_generation_pipeline():
    global AI_BACKGROUND_PIPELINE
    if AI_BACKGROUND_PIPELINE is not None:
        return AI_BACKGROUND_PIPELINE

    with AI_BACKGROUND_PIPELINE_LOCK:
        if AI_BACKGROUND_PIPELINE is not None:
            return AI_BACKGROUND_PIPELINE

        import torch
        from diffusers import DiffusionPipeline

        device = get_generation_device()
        use_cuda = device == "cuda"
        pipeline_kwargs = {"use_safetensors": True, "low_cpu_mem_usage": True}
        if use_cuda:
            pipeline_kwargs["torch_dtype"] = torch.float16
            pipeline_kwargs["variant"] = "fp16"
        else:
            pipeline_kwargs["torch_dtype"] = torch.float32

        pipeline = DiffusionPipeline.from_pretrained(AI_BACKGROUND_MODEL_ID, **pipeline_kwargs)
        pipeline = pipeline.to(device)
        if not use_cuda:
            pipeline.enable_attention_slicing()
        pipeline.set_progress_bar_config(disable=True)
        AI_BACKGROUND_PIPELINE = pipeline
        return AI_BACKGROUND_PIPELINE


def generate_background_image(prompt, negative_prompt, width, height, num_inference_steps, guidance_scale):
    pipeline = load_background_generation_pipeline()
    generated = pipeline(
        prompt=prompt,
        negative_prompt=negative_prompt,
        width=width,
        height=height,
        num_inference_steps=num_inference_steps,
        guidance_scale=guidance_scale,
    )
    return generated.images[0].convert("RGBA")


def generate_background_image_online(prompt, width, height):
    encoded_prompt = quote_plus(prompt)
    url = (
        f"https://image.pollinations.ai/prompt/{encoded_prompt}"
        f"?width={width}&height={height}&nologo=true&enhance=true"
    )
    request_obj = Request(
        url,
        headers={
            "User-Agent": "DigitalAtelier/1.0 (+background-fallback)"
        },
    )
    with urlopen(request_obj, timeout=90) as response:
        content_type = str(response.headers.get("Content-Type", "")).lower()
        if "image" not in content_type:
            raise RuntimeError(f"Fallback did not return image (content-type={content_type or 'unknown'})")
        image_bytes = response.read()

    generated = Image.open(BytesIO(image_bytes)).convert("RGBA")
    return generated


def bbox_iou(box_a, box_b):
    ax1 = box_a["x"]
    ay1 = box_a["y"]
    ax2 = box_a["x"] + box_a["width"]
    ay2 = box_a["y"] + box_a["height"]

    bx1 = box_b["x"]
    by1 = box_b["y"]
    bx2 = box_b["x"] + box_b["width"]
    by2 = box_b["y"] + box_b["height"]

    inter_w = max(0, min(ax2, bx2) - max(ax1, bx1))
    inter_h = max(0, min(ay2, by2) - max(ay1, by1))
    inter_area = inter_w * inter_h

    area_a = max(1, (ax2 - ax1) * (ay2 - ay1))
    area_b = max(1, (bx2 - bx1) * (by2 - by1))
    union = area_a + area_b - inter_area

    return (inter_area / union) if union > 0 else 0.0


def score_detection_candidate(candidate, image_area):
    bbox = candidate.get("bbox", {})
    box_width = max(1, int(bbox.get("width", 1)))
    box_height = max(1, int(bbox.get("height", 1)))
    box_area = box_width * box_height
    area_ratio = box_area / max(1, image_area)

    confidence = float(candidate.get("confidence", 0.42 if candidate.get("source") == "region" else 0.5))
    confidence = min(1.0, max(0.0, confidence))

    contour_count = max(1, len(candidate.get("paths", [])))
    contour_quality = min(1.0, 0.25 + (0.2 * contour_count))
    area_prior = max(0.0, 1.0 - (abs(area_ratio - 0.12) / 0.12))

    score = (confidence * 0.65) + (area_prior * 0.2) + (contour_quality * 0.15)
    if area_ratio < 0.0015:
        score *= 0.25
    elif area_ratio < 0.003:
        score *= 0.45
    elif area_ratio < 0.006:
        score *= 0.7

    if min(box_width, box_height) < 28:
        score *= 0.6

    return float(score)


def is_person_label(label):
    return str(label).strip().lower() == "person"


def is_unknown_detection_label(label):
    key = str(label or "").strip().lower().replace("_", " ")
    if not key:
        return True

    unknown_tokens = {
        "unknown",
        "unknown object",
        "unidentified",
        "unidentified object",
        "n/a",
        "na",
        "none",
        "null",
    }
    if key in unknown_tokens:
        return True

    return key.startswith("class-")


def calibrate_class_confidence(label, raw_confidence, target_mode="all"):
    label_key = str(label).strip().lower()
    confidence = float(raw_confidence)

    if label_key == "person":
        adjusted = (confidence * 1.18) + (0.06 if confidence >= 0.45 else 0.0)
    else:
        adjusted = (confidence * 0.9) - (0.01 if confidence < 0.4 else 0.0)
        if target_mode == "object":
            adjusted += 0.05

    return min(0.99, max(0.01, adjusted))


def get_class_keep_threshold(label, target_mode="all"):
    if is_person_label(label):
        return 0.65 if target_mode in {"all", "person"} else 0.99
    return 0.50 if target_mode in {"all", "object"} else 0.99


def format_detection_label(label):
    text = str(label or "").strip().replace("_", " ")
    if not text:
        return "Unknown object"
    return " ".join(part.capitalize() for part in text.split())


def is_person_like_label(label):
    key = str(label or "").strip().lower()
    person_tokens = {"person", "people", "human", "man", "woman", "boy", "girl", "child"}
    return any(token in key for token in person_tokens)


def parse_open_vocab_labels(detection_prompt, target_mode):
    text = str(detection_prompt or "").strip()
    if text:
        labels = [
            item.strip()
            for chunk in text.replace("\n", ",").split(",")
            for item in [chunk]
            if item.strip()
        ]
        deduped = []
        seen = set()
        for label in labels:
            key = label.lower()
            if key in seen:
                continue
            seen.add(key)
            deduped.append(label)
        if deduped:
            return deduped[:48]

    if target_mode == "person":
        return ["person", "man", "woman", "child", "people"]

    return [
        "banana", "orange", "apple", "pear", "pineapple", "watermelon", "melon", "mango", "guava",
        "lychee", "dragon fruit", "rambutan", "fruit", "bottle", "cup", "bowl", "vase", "chair",
        "table", "bag", "book", "phone", "laptop"
    ]


def suppress_person_overlap_false_positives(object_candidates, person_candidates):
    if not object_candidates or not person_candidates:
        return object_candidates

    person_boxes = [item.get("bbox", {}) for item in person_candidates if item.get("bbox")]
    if not person_boxes:
        return object_candidates

    suspicious_animal_labels = {"cat", "dog", "bird", "horse", "sheep", "cow"}
    filtered = []
    for candidate in object_candidates:
        box = candidate.get("bbox", {})
        label = str(candidate.get("label", "")).strip().lower()
        confidence = float(candidate.get("confidence", 0.0))
        max_overlap = 0.0
        for person_box in person_boxes:
            max_overlap = max(max_overlap, bbox_iou(box, person_box))

        is_suspicious = label in suspicious_animal_labels or confidence < 0.42
        if is_suspicious and max_overlap >= 0.24:
            continue
        filtered.append(candidate)

    return filtered


def weighted_fuse_bbox(box_a, box_b, weight_a, weight_b):
    ax1 = box_a["x"]
    ay1 = box_a["y"]
    ax2 = box_a["x"] + box_a["width"]
    ay2 = box_a["y"] + box_a["height"]

    bx1 = box_b["x"]
    by1 = box_b["y"]
    bx2 = box_b["x"] + box_b["width"]
    by2 = box_b["y"] + box_b["height"]

    total_weight = max(1e-6, weight_a + weight_b)
    fused_x1 = int(round((ax1 * weight_a + bx1 * weight_b) / total_weight))
    fused_y1 = int(round((ay1 * weight_a + by1 * weight_b) / total_weight))
    fused_x2 = int(round((ax2 * weight_a + bx2 * weight_b) / total_weight))
    fused_y2 = int(round((ay2 * weight_a + by2 * weight_b) / total_weight))

    return {
        "x": fused_x1,
        "y": fused_y1,
        "width": max(1, fused_x2 - fused_x1),
        "height": max(1, fused_y2 - fused_y1),
    }


def bbox_intersection_over_min(box_a, box_b):
    ax1 = box_a["x"]
    ay1 = box_a["y"]
    ax2 = box_a["x"] + box_a["width"]
    ay2 = box_a["y"] + box_a["height"]

    bx1 = box_b["x"]
    by1 = box_b["y"]
    bx2 = box_b["x"] + box_b["width"]
    by2 = box_b["y"] + box_b["height"]

    inter_w = max(0, min(ax2, bx2) - max(ax1, bx1))
    inter_h = max(0, min(ay2, by2) - max(ay1, by1))
    inter_area = inter_w * inter_h

    area_a = max(1, box_a["width"] * box_a["height"])
    area_b = max(1, box_b["width"] * box_b["height"])
    min_area = min(area_a, area_b)
    return inter_area / min_area


def bbox_center_distance_ratio(box_a, box_b):
    center_ax = box_a["x"] + (box_a["width"] / 2.0)
    center_ay = box_a["y"] + (box_a["height"] / 2.0)
    center_bx = box_b["x"] + (box_b["width"] / 2.0)
    center_by = box_b["y"] + (box_b["height"] / 2.0)

    distance = float(np.hypot(center_ax - center_bx, center_ay - center_by))
    diag_a = float(np.hypot(box_a["width"], box_a["height"]))
    diag_b = float(np.hypot(box_b["width"], box_b["height"]))
    normalizer = max(1.0, min(diag_a, diag_b))
    return distance / normalizer


def is_near_duplicate_layout(box_a, box_b):
    iou = bbox_iou(box_a, box_b)
    if iou >= 0.33:
        return True

    overlap_min = bbox_intersection_over_min(box_a, box_b)
    if overlap_min >= 0.72:
        return True

    distance_ratio = bbox_center_distance_ratio(box_a, box_b)
    area_a = max(1, box_a["width"] * box_a["height"])
    area_b = max(1, box_b["width"] * box_b["height"])
    size_ratio = max(area_a, area_b) / max(1, min(area_a, area_b))
    return distance_ratio < 0.2 and size_ratio < 1.9


def prune_nested_layouts(candidates, max_nested_per_parent=1, containment_threshold=0.9, child_area_ratio=0.6):
    if not candidates:
        return []

    working = [dict(item) for item in candidates]
    order = sorted(
        range(len(working)),
        key=lambda idx: (
            working[idx]["bbox"]["width"] * working[idx]["bbox"]["height"],
            float(working[idx].get("quality_score", 0.0)),
        ),
        reverse=True,
    )

    accepted = []
    nested_counts = {}

    for idx in order:
        candidate = working[idx]
        candidate_box = candidate["bbox"]
        candidate_area = max(1, candidate_box["width"] * candidate_box["height"])
        candidate_label = str(candidate.get("label", "")).lower()

        parent_index = -1
        best_containment = 0.0

        for accepted_index, parent in enumerate(accepted):
            parent_box = parent["bbox"]
            parent_area = max(1, parent_box["width"] * parent_box["height"])
            if candidate_area >= parent_area:
                continue

            parent_label = str(parent.get("label", "")).lower()
            if candidate_label and parent_label and candidate_label != parent_label:
                continue

            containment = bbox_intersection_over_min(candidate_box, parent_box)
            if containment < containment_threshold:
                continue

            if (candidate_area / parent_area) > child_area_ratio:
                continue

            if containment > best_containment:
                best_containment = containment
                parent_index = accepted_index

        if parent_index == -1:
            accepted.append(candidate)
            nested_counts[len(accepted) - 1] = 0
            continue

        if nested_counts.get(parent_index, 0) < max_nested_per_parent:
            accepted.append(candidate)
            nested_counts[parent_index] = nested_counts.get(parent_index, 0) + 1
            nested_counts[len(accepted) - 1] = 0

    accepted.sort(key=lambda item: float(item.get("quality_score", 0.0)), reverse=True)
    return accepted


def fuse_detection_candidates(candidates, image_area, limit=20, overlap_threshold=0.58, dedupe_layouts=True):
    if not candidates:
        return []

    ranked = []
    for candidate in candidates:
        item = dict(candidate)
        item["quality_score"] = score_detection_candidate(item, image_area)
        ranked.append(item)

    ranked.sort(key=lambda item: item["quality_score"], reverse=True)
    fused = []

    for candidate in ranked:
        best_index = -1
        best_iou = 0.0

        for index, existing in enumerate(fused):
            iou = bbox_iou(existing["bbox"], candidate["bbox"])
            if iou >= overlap_threshold and iou > best_iou:
                best_iou = iou
                best_index = index

        if best_index == -1:
            fused.append(candidate)
            continue

        existing = fused[best_index]
        weight_existing = max(1e-6, float(existing.get("quality_score", 0.0)))
        weight_candidate = max(1e-6, float(candidate.get("quality_score", 0.0)))

        better = existing if weight_existing >= weight_candidate else candidate
        merged = dict(better)
        merged["bbox"] = weighted_fuse_bbox(existing["bbox"], candidate["bbox"], weight_existing, weight_candidate)
        merged["quality_score"] = max(weight_existing, weight_candidate)

        if "confidence" in existing or "confidence" in candidate:
            merged["confidence"] = max(float(existing.get("confidence", 0.0)), float(candidate.get("confidence", 0.0)))

        source_a = existing.get("source", "")
        source_b = candidate.get("source", "")
        if source_a and source_b and source_a != source_b:
            merged["source"] = "hybrid"

        fused[best_index] = merged

    if dedupe_layouts:
        separated = []
        for candidate in fused:
            conflict_index = -1
            for index, existing in enumerate(separated):
                if is_near_duplicate_layout(existing["bbox"], candidate["bbox"]):
                    conflict_index = index
                    break

            if conflict_index == -1:
                separated.append(candidate)
                continue

            if candidate["quality_score"] > separated[conflict_index]["quality_score"]:
                separated[conflict_index] = candidate

        separated.sort(key=lambda item: item["quality_score"], reverse=True)
        return separated[:limit]

    fused.sort(key=lambda item: item["quality_score"], reverse=True)
    return fused[:limit]


def merge_detection_candidates(primary, secondary, limit=12, overlap_threshold=0.62):
    all_candidates = [dict(item) for item in primary] + [dict(item) for item in secondary]
    max_x = 0
    max_y = 0
    for item in all_candidates:
        bbox = item.get("bbox", {})
        max_x = max(max_x, int(bbox.get("x", 0)) + int(bbox.get("width", 0)))
        max_y = max(max_y, int(bbox.get("y", 0)) + int(bbox.get("height", 0)))

    image_area = max(1, max_x * max_y)
    merged = fuse_detection_candidates(all_candidates, image_area=image_area, limit=limit, overlap_threshold=overlap_threshold)

    for index, candidate in enumerate(merged, start=1):
        candidate["id"] = f"subject-{index}"

    return merged


def append_non_overlapping_candidates(base_candidates, extra_candidates, limit=10):
    merged = [dict(item) for item in base_candidates]

    for candidate in extra_candidates:
        overlaps = any(
            is_near_duplicate_layout(existing["bbox"], candidate["bbox"])
            or bbox_iou(existing["bbox"], candidate["bbox"]) >= 0.24
            for existing in merged
        )
        if overlaps:
            continue
        merged.append(dict(candidate))
        if len(merged) >= limit:
            break

    for index, candidate in enumerate(merged, start=1):
        candidate["id"] = f"subject-{index}"

    return merged[:limit]


def detect_color_saliency_regions(input_image, limit=3):
    image = ImageOps.exif_transpose(input_image).convert("RGB")
    width, height = image.size
    image_np = np.asarray(image)
    hsv_np = np.asarray(image.convert("HSV"), dtype=np.float32)

    saturation = hsv_np[:, :, 1] / 255.0
    value = hsv_np[:, :, 2] / 255.0
    grayscale = (0.299 * image_np[:, :, 0] + 0.587 * image_np[:, :, 1] + 0.114 * image_np[:, :, 2]) / 255.0

    grad_x = np.abs(np.gradient(grayscale, axis=1))
    grad_y = np.abs(np.gradient(grayscale, axis=0))
    gradient = grad_x + grad_y

    sat_threshold = max(0.35, float(np.percentile(saturation, 70)))
    grad_threshold = max(0.08, float(np.percentile(gradient, 72)))
    strong_sat_threshold = min(0.92, sat_threshold + 0.16)

    color_mask = np.logical_and(saturation >= sat_threshold, value >= 0.12)
    texture_mask = gradient >= grad_threshold
    combined = np.logical_or(
        np.logical_and(color_mask, texture_mask),
        np.logical_and(saturation >= strong_sat_threshold, value >= 0.18),
    )

    combined = ndimage.binary_opening(combined, iterations=1)
    combined = ndimage.binary_closing(combined, iterations=2)
    combined = ndimage.binary_fill_holes(combined)

    labels, component_count = ndimage.label(combined)
    if component_count == 0:
        return []

    image_area = max(1, width * height)
    components = []
    for label in range(1, component_count + 1):
        component_mask = labels == label
        area = int(component_mask.sum())
        area_ratio = area / image_area
        if area_ratio < 0.018:
            continue

        rows, cols = np.where(component_mask)
        min_row = int(rows.min())
        max_row = int(rows.max())
        min_col = int(cols.min())
        max_col = int(cols.max())
        box_width = max_col - min_col + 1
        box_height = max_row - min_row + 1

        min_side = max(26, int(min(width, height) * 0.05))
        if min(box_width, box_height) < min_side:
            continue

        contours = find_contours(component_mask.astype(np.uint8), 0.5)
        paths = []
        for contour in contours:
            if len(contour) < 24:
                continue
            points = [f"{col:.1f},{row:.1f}" for row, col in contour]
            if points:
                paths.append("M " + " L ".join(points) + " Z")
        if not paths:
            continue

        mask_image = Image.fromarray((component_mask.astype(np.uint8) * 255), mode="L")
        crop_box = (
            max(0, min_col),
            max(0, min_row),
            min(width, max_col + 1),
            min(height, max_row + 1),
        )
        crop_preview = image.crop(crop_box).resize((160, 160), Image.Resampling.LANCZOS)

        components.append({
            "label": "Color region",
            "confidence": 0.34,
            "source": "color",
            "bbox": {
                "x": crop_box[0],
                "y": crop_box[1],
                "width": max(1, crop_box[2] - crop_box[0]),
                "height": max(1, crop_box[3] - crop_box[1]),
            },
            "mask": image_to_data_url(mask_image, "PNG"),
            "thumbnail": image_to_data_url(crop_preview, "JPEG"),
            "paths": paths,
        })

    fused = fuse_detection_candidates(
        components,
        image_area=image_area,
        limit=limit,
        overlap_threshold=0.45,
    )

    for index, candidate in enumerate(fused, start=1):
        candidate["id"] = f"color-{index}"
        candidate["label"] = f"Color region {index}"

    return fused


def detect_candidate_regions(input_image):
    image = ImageOps.exif_transpose(input_image).convert("RGB")
    original_width, original_height = image.size

    max_dim = 900
    resize_ratio = min(1.0, max_dim / max(original_width, original_height))
    resized_width = max(1, int(original_width * resize_ratio))
    resized_height = max(1, int(original_height * resize_ratio))

    resized = image.resize((resized_width, resized_height), Image.Resampling.LANCZOS)
    image_np = np.asarray(resized)

    min_size = max(300, int((resized_width * resized_height) * 0.008))
    segments = felzenszwalb(image_np, scale=180, sigma=0.9, min_size=min_size)

    total_area = resized_width * resized_height
    candidates = []

    for prop in regionprops(segments + 1):
        area_ratio = prop.area / total_area
        min_row, min_col, max_row, max_col = prop.bbox
        box_width = max_col - min_col
        box_height = max_row - min_row

        if area_ratio < 0.014 or area_ratio > 0.7:
            continue

        if box_width < resized_width * 0.10 or box_height < resized_height * 0.10:
            continue

        mask = segments == (prop.label - 1)
        mask = ndimage.binary_closing(mask, iterations=2)
        mask = ndimage.binary_fill_holes(mask)
        mask = ndimage.binary_dilation(mask, iterations=1)

        contours = find_contours(mask.astype(np.uint8), 0.5)
        paths = []
        for contour in contours:
            if len(contour) < 24:
                continue

            points = []
            for row, col in contour:
                x = col / resize_ratio
                y = row / resize_ratio
                points.append(f"{x:.1f},{y:.1f}")

            if points:
                paths.append("M " + " L ".join(points) + " Z")

        mask_image_small = Image.fromarray((mask.astype(np.uint8) * 255), mode="L")
        mask_image = mask_image_small.resize((original_width, original_height), Image.Resampling.NEAREST)
        bbox = {
            "x": int(min_col / resize_ratio),
            "y": int(min_row / resize_ratio),
            "width": int(box_width / resize_ratio),
            "height": int(box_height / resize_ratio),
        }
        crop_box = (
            max(0, bbox["x"]),
            max(0, bbox["y"]),
            min(original_width, bbox["x"] + bbox["width"]),
            min(original_height, bbox["y"] + bbox["height"]),
        )
        crop_preview = image.crop(crop_box).resize((160, 160), Image.Resampling.LANCZOS)

        candidates.append({
            "bbox": bbox,
            "area": prop.area,
            "mask_small": mask,
            "mask": image_to_data_url(mask_image, "PNG"),
            "thumbnail": image_to_data_url(crop_preview, "JPEG"),
            "paths": paths
        })

    candidates.sort(key=lambda item: item["area"], reverse=True)

    deduped = []
    occupied_mask = np.zeros((resized_height, resized_width), dtype=bool)

    for candidate in candidates:
        candidate_mask = np.logical_and(candidate["mask_small"], np.logical_not(occupied_mask))
        candidate_area = int(candidate_mask.sum())

        if candidate_area < total_area * 0.012:
            continue

        contours = find_contours(candidate_mask.astype(np.uint8), 0.5)
        paths = []
        for contour in contours:
            if len(contour) < 24:
                continue
            points = []
            for row, col in contour:
                x = col / resize_ratio
                y = row / resize_ratio
                points.append(f"{x:.1f},{y:.1f}")
            if points:
                paths.append("M " + " L ".join(points) + " Z")

        if not paths:
            continue

        rows, cols = np.where(candidate_mask)
        min_row = int(rows.min() / resize_ratio)
        max_row = int(rows.max() / resize_ratio)
        min_col = int(cols.min() / resize_ratio)
        max_col = int(cols.max() / resize_ratio)

        mask_image_small = Image.fromarray((candidate_mask.astype(np.uint8) * 255), mode="L")
        mask_image = mask_image_small.resize((original_width, original_height), Image.Resampling.NEAREST)
        crop_box = (
            max(0, min_col),
            max(0, min_row),
            min(original_width, max_col),
            min(original_height, max_row),
        )
        crop_preview = image.crop(crop_box).resize((160, 160), Image.Resampling.LANCZOS)

        bbox_width = max_col - min_col
        bbox_height = max_row - min_row
        min_side_px = max(24, int(min(original_width, original_height) * 0.03))
        if min(bbox_width, bbox_height) < min_side_px:
            continue

        if (bbox_width * bbox_height) < (original_width * original_height * 0.004):
            continue

        candidate["mask_small"] = candidate_mask
        candidate["bbox"] = {
            "x": min_col,
            "y": min_row,
            "width": max(1, bbox_width),
            "height": max(1, bbox_height),
        }
        candidate["mask"] = image_to_data_url(mask_image, "PNG")
        candidate["thumbnail"] = image_to_data_url(crop_preview, "JPEG")
        candidate["paths"] = paths

        deduped.append(candidate)
        occupied_mask = np.logical_or(occupied_mask, candidate_mask)

        if len(deduped) >= 8:
            break

    for index, candidate in enumerate(deduped, start=1):
        candidate["id"] = f"region-{index}"
        candidate["label"] = f"Region {index}"
        candidate["source"] = "region"
        candidate.pop("area", None)
        candidate.pop("mask_small", None)

    return deduped


def build_sliding_positions(length, tile_size, stride):
    if length <= tile_size:
        return [0]

    positions = [0]
    while positions[-1] + tile_size < length:
        next_position = positions[-1] + stride
        if next_position + tile_size >= length:
            positions.append(max(0, length - tile_size))
            break
        positions.append(next_position)
    return sorted(set(positions))


def get_adaptive_yolo_params(width, height):
    max_dim = max(width, height)
    image_area = width * height

    conf = 0.18
    imgsz = 960
    if max_dim >= 1700 or image_area > 2_200_000:
        conf = 0.14
        imgsz = 1120
    elif max_dim <= 900:
        conf = 0.21
        imgsz = 960

    iou = 0.42 if min(width, height) < 600 else 0.45
    return {"conf": conf, "iou": iou, "imgsz": imgsz, "max_det": 24}


def predict_yolo_candidates(
    tile_image,
    reference_image,
    params,
    offset_x=0,
    offset_y=0,
    canvas_size=None,
    min_area_ratio=0.002,
    min_canvas_area_ratio=0.002,
    min_box_pixels=28,
    target_mode="all",
):
    tile_np = np.asarray(tile_image)
    tile_height, tile_width = tile_np.shape[:2]

    results = OBJECT_MODEL.predict(
        source=tile_np,
        verbose=False,
        imgsz=params["imgsz"],
        conf=params["conf"],
        iou=params["iou"],
        retina_masks=True,
        max_det=params["max_det"],
    )

    if not results:
        return []

    result = results[0]
    if result.masks is None or result.boxes is None:
        return []

    masks = result.masks.data.cpu().numpy()
    boxes = result.boxes.xyxy.cpu().numpy()
    classes = result.boxes.cls.cpu().numpy().astype(int)
    confidences = result.boxes.conf.cpu().numpy()

    canvas_width, canvas_height = canvas_size if canvas_size is not None else tile_image.size
    candidates = []

    for mask, box, class_id, confidence in zip(masks, boxes, classes, confidences):
        binary_mask = mask > 0.5
        if binary_mask.sum() < (tile_height * tile_width * min_area_ratio):
            continue

        contours = find_contours(binary_mask.astype(np.uint8), 0.5)
        paths = []
        for contour in contours:
            if len(contour) < 20:
                continue
            points = [f"{col + offset_x:.1f},{row + offset_y:.1f}" for row, col in contour]
            if points:
                paths.append("M " + " L ".join(points) + " Z")

        x1, y1, x2, y2 = [int(value) for value in box]
        crop_box = (
            max(0, min(canvas_width, offset_x + x1)),
            max(0, min(canvas_height, offset_y + y1)),
            max(0, min(canvas_width, offset_x + x2)),
            max(0, min(canvas_height, offset_y + y2)),
        )

        if crop_box[2] <= crop_box[0] or crop_box[3] <= crop_box[1]:
            continue

        if not paths:
            if target_mode != "object":
                continue
            bx1, by1, bx2, by2 = crop_box
            paths = [f"M {bx1:.1f},{by1:.1f} L {bx2:.1f},{by1:.1f} L {bx2:.1f},{by2:.1f} L {bx1:.1f},{by2:.1f} Z"]

        bbox_width = crop_box[2] - crop_box[0]
        bbox_height = crop_box[3] - crop_box[1]
        bbox_area_ratio = (bbox_width * bbox_height) / max(1, canvas_width * canvas_height)
        if bbox_area_ratio < min_canvas_area_ratio:
            continue
        if min(bbox_width, bbox_height) < min_box_pixels:
            continue

        full_mask = np.zeros((canvas_height, canvas_width), dtype=np.uint8)
        y_end = min(canvas_height, offset_y + binary_mask.shape[0])
        x_end = min(canvas_width, offset_x + binary_mask.shape[1])
        mask_height = max(0, y_end - offset_y)
        mask_width = max(0, x_end - offset_x)

        if mask_height == 0 or mask_width == 0:
            continue

        full_mask[offset_y:y_end, offset_x:x_end] = binary_mask[:mask_height, :mask_width].astype(np.uint8)
        mask_image = Image.fromarray((full_mask * 255).astype(np.uint8), mode="L")

        crop_preview = reference_image.crop(crop_box).resize((160, 160), Image.Resampling.LANCZOS)
        label = result.names.get(int(class_id), f"class-{class_id}")
        if is_unknown_detection_label(label):
            continue

        if target_mode == "person" and not is_person_label(label):
            continue
        if target_mode == "object" and is_person_label(label):
            continue

        adjusted_confidence = calibrate_class_confidence(label, confidence, target_mode=target_mode)
        if adjusted_confidence < get_class_keep_threshold(label, target_mode=target_mode):
            continue

        candidates.append({
            "label": format_detection_label(label),
            "confidence": float(adjusted_confidence),
            "source": "yolo",
            "bbox": {
                "x": crop_box[0],
                "y": crop_box[1],
                "width": max(1, crop_box[2] - crop_box[0]),
                "height": max(1, crop_box[3] - crop_box[1]),
            },
            "mask": image_to_data_url(mask_image, "PNG"),
            "thumbnail": image_to_data_url(crop_preview, "JPEG"),
            "paths": paths
        })

    return candidates


def detect_objects(input_image, target_mode="all"):
    image = ImageOps.exif_transpose(input_image).convert("RGB")

    if OBJECT_MODEL is None:
        raise RuntimeError("Object detection model is unavailable. Set DETECTION_WEIGHTS or ensure YOLO segmentation weights are accessible.")

    params = get_adaptive_yolo_params(image.width, image.height)
    if target_mode == "object":
        params["conf"] = max(0.08, params["conf"] - 0.07)
        params["max_det"] = max(48, params["max_det"])

    base_candidates = predict_yolo_candidates(
        tile_image=image,
        reference_image=image,
        params=params,
        offset_x=0,
        offset_y=0,
        canvas_size=image.size,
        min_area_ratio=0.0012 if target_mode == "object" else 0.0025,
        min_canvas_area_ratio=0.0011 if target_mode == "object" else 0.0022,
        min_box_pixels=16 if target_mode == "object" else 30,
        target_mode=target_mode,
    )

    tiled_candidates = []
    if max(image.width, image.height) >= 1100:
        tile_size = min(1024, max(760, params["imgsz"]))
        stride = int(tile_size * 0.7)
        x_positions = build_sliding_positions(image.width, tile_size, stride)
        y_positions = build_sliding_positions(image.height, tile_size, stride)

        tile_params = dict(params)
        tile_params["conf"] = max(0.07, params["conf"] * 0.82)

        max_tiles = 24 if target_mode == "object" else 10
        tile_count = 0
        for y in y_positions:
            for x in x_positions:
                if tile_count >= max_tiles:
                    break
                tile = image.crop((x, y, min(image.width, x + tile_size), min(image.height, y + tile_size)))
                tiled_candidates.extend(
                    predict_yolo_candidates(
                        tile_image=tile,
                        reference_image=image,
                        params=tile_params,
                        offset_x=x,
                        offset_y=y,
                        canvas_size=image.size,
                        min_area_ratio=0.0008 if target_mode == "object" else 0.0016,
                        min_canvas_area_ratio=0.0009 if target_mode == "object" else 0.0018,
                        min_box_pixels=14 if target_mode == "object" else 26,
                        target_mode=target_mode,
                    )
                )
                tile_count += 1
            if tile_count >= max_tiles:
                break

    combined = fuse_detection_candidates(
        base_candidates + tiled_candidates,
        image_area=image.width * image.height,
        limit=16,
        overlap_threshold=0.72,
        dedupe_layouts=False,
    )
    combined = prune_nested_layouts(
        combined,
        max_nested_per_parent=1,
        containment_threshold=0.9,
        child_area_ratio=0.58,
    )[:16]

    for index, candidate in enumerate(combined, start=1):
        candidate["id"] = f"object-{index}"

    return combined


def detect_open_vocab_objects(input_image, target_mode="object", detection_prompt=""):
    image = ImageOps.exif_transpose(input_image).convert("RGB")
    width, height = image.size
    labels = parse_open_vocab_labels(detection_prompt, target_mode)
    detector = load_open_vocab_pipeline()

    try:
        predictions = detector(
            image,
            candidate_labels=labels,
            threshold=0.16 if target_mode == "object" else 0.2,
        )
    except Exception as error:
        raise RuntimeError(f"Open-vocabulary detection failed: {error}") from error

    candidates = []
    for prediction in predictions:
        raw_label = str(prediction.get("label", "")).strip()
        if is_unknown_detection_label(raw_label):
            continue

        if target_mode == "person" and not is_person_like_label(raw_label):
            continue
        if target_mode == "object" and is_person_like_label(raw_label):
            continue

        box = prediction.get("box", {}) or {}
        x1 = int(round(float(box.get("xmin", 0))))
        y1 = int(round(float(box.get("ymin", 0))))
        x2 = int(round(float(box.get("xmax", 0))))
        y2 = int(round(float(box.get("ymax", 0))))

        x1 = max(0, min(width - 1, x1))
        y1 = max(0, min(height - 1, y1))
        x2 = max(0, min(width, x2))
        y2 = max(0, min(height, y2))
        if x2 <= x1 or y2 <= y1:
            continue

        box_width = x2 - x1
        box_height = y2 - y1
        if min(box_width, box_height) < 12:
            continue

        score = float(prediction.get("score", 0.0))
        adjusted_confidence = calibrate_class_confidence(raw_label, score, target_mode=target_mode)
        if adjusted_confidence < get_class_keep_threshold(raw_label, target_mode=target_mode):
            continue

        mask_image = Image.new("L", (width, height), 0)
        draw = ImageDraw.Draw(mask_image)
        draw.rectangle([x1, y1, x2, y2], fill=255)

        crop_preview = image.crop((x1, y1, x2, y2)).resize((160, 160), Image.Resampling.LANCZOS)
        path = f"M {x1:.1f},{y1:.1f} L {x2:.1f},{y1:.1f} L {x2:.1f},{y2:.1f} L {x1:.1f},{y2:.1f} Z"
        candidates.append({
            "label": format_detection_label(raw_label),
            "confidence": adjusted_confidence,
            "source": "open-vocab",
            "bbox": {
                "x": x1,
                "y": y1,
                "width": box_width,
                "height": box_height,
            },
            "mask": image_to_data_url(mask_image, "PNG"),
            "thumbnail": image_to_data_url(crop_preview, "JPEG"),
            "paths": [path],
        })

    combined = fuse_detection_candidates(
        candidates,
        image_area=max(1, width * height),
        limit=24 if target_mode == "object" else 16,
        overlap_threshold=0.68,
        dedupe_layouts=False,
    )
    combined = prune_nested_layouts(
        combined,
        max_nested_per_parent=2 if target_mode == "object" else 1,
        containment_threshold=0.92,
        child_area_ratio=0.62,
    )[:24 if target_mode == "object" else 16]

    for index, candidate in enumerate(combined, start=1):
        candidate["id"] = f"open-vocab-{index}"

    return combined


# ================= ROUTES =================

@app.route("/")
def index():
    return render_template('home.html')


@app.route("/remove-bg")
def remove_background():
    return render_template('remove-bg.html')


# ================= API REMOVE BG =================

@app.route("/remove-background", methods=["POST"])
def remove_background_image():

    if "image" not in request.files:
        return jsonify({"status": "error", "data": "Please upload an image"}), 400

    image_file = request.files["image"]

    if not validate_image(image_file):
        return jsonify({"status": "error", "data": "Only PNG or JPEG allowed"}), 400

    input_image = Image.open(image_file.stream)

    output = remove_background_safely(input_image)

    buffered = BytesIO()
    output.save(buffered, format="PNG")

    img_str = base64.b64encode(buffered.getvalue()).decode()

    return jsonify({
        "status": "success",
        "data": f"data:image/png;base64,{img_str}"
    })


@app.route("/detect-regions", methods=["POST"])
def detect_regions():
    return jsonify({
        "status": "error",
        "data": "Region detection is disabled. Use detector=yolo or detector=smart."
    }), 410


def parse_detection_request(default_detector="smart", default_target_mode="object"):
    if "image" not in request.files:
        return None, None, None, None, jsonify({"status": "error", "data": "Please upload an image"}), 400

    image_file = request.files["image"]

    if not validate_image(image_file):
        return None, None, None, None, jsonify({"status": "error", "data": "Only PNG or JPEG allowed"}), 400

    detector = "smart"

    target_mode = request.form.get("target_mode", default_target_mode).strip().lower()
    if target_mode not in {"all", "person", "object"}:
        return None, None, None, None, jsonify({"status": "error", "data": "target_mode must be person, object, or all"}), 400

    detection_prompt = ""

    input_image = Image.open(image_file.stream)
    return input_image, detector, target_mode, detection_prompt, None, None


def resolve_detection_candidates(input_image, detector, target_mode, detection_prompt=""):
    # Smart mode optimized for speed/stability: YOLO only.
    yolo_candidates = detect_objects(input_image, target_mode=target_mode)
    return yolo_candidates, "yolo", OBJECT_MODEL_NAME


@app.route("/detect-subjects", methods=["POST"])
def detect_subjects():
    input_image, detector, target_mode, detection_prompt, error_response, status_code = parse_detection_request(default_detector="smart")
    if error_response is not None:
        return error_response, status_code

    try:
        objects, used_detector, used_model = resolve_detection_candidates(
            input_image,
            detector,
            target_mode,
            detection_prompt=detection_prompt,
        )
    except RuntimeError as error:
        return jsonify({"status": "error", "data": str(error)}), 503

    return jsonify({
        "status": "success",
        "detector": used_detector,
        "target_mode": target_mode,
        "model": used_model,
        "objects": objects
    })


@app.route("/detect-objects", methods=["POST"])
def detect_objects_route():
    input_image, _, target_mode, detection_prompt, error_response, status_code = parse_detection_request(default_detector="smart")
    if error_response is not None:
        return error_response, status_code

    objects, used_detector, used_model = resolve_detection_candidates(
        input_image,
        "smart",
        target_mode,
        detection_prompt=detection_prompt,
    )

    return jsonify({
        "status": "success",
        "detector": used_detector,
        "target_mode": target_mode,
        "model": used_model,
        "objects": objects
    })


# ================= API GENERATE BACKGROUND =================

@app.route("/generate", methods=["POST"])
def generate_background():
    if not request.is_json:
        return jsonify({"status": "error", "data": "Use application/json"}), 415

    payload = request.get_json(silent=True) or {}
    prompt = str(payload.get("prompt", "")).strip()
    if not prompt:
        return jsonify({"status": "error", "data": "Prompt is required"}), 400

    width = clamp_int(payload.get("width"), 512, 1024, 1024)
    height = clamp_int(payload.get("height"), 512, 1024, 1024)
    num_inference_steps = clamp_int(payload.get("num_inference_steps"), 10, 50, 28)
    guidance_scale = clamp_float(payload.get("guidance_scale"), 1.0, 15.0, 6.5)
    negative_prompt = str(payload.get("negative_prompt", "")).strip() or None
    device = get_generation_device()
    width, height, num_inference_steps = enforce_safe_generation_limits(
        width,
        height,
        num_inference_steps,
        device,
        AI_BACKGROUND_MODEL_ID,
    )

    available_ram_gb = get_available_ram_gb()
    should_use_fallback = (
        device == "cpu"
        and model_looks_like_sdxl(AI_BACKGROUND_MODEL_ID)
        and available_ram_gb is not None
        and available_ram_gb < 12
    )

    local_error = None
    used_model = AI_BACKGROUND_MODEL_ID
    generated_image = None

    if not should_use_fallback:
        try:
            generated_image = generate_background_image(
                prompt=prompt,
                negative_prompt=negative_prompt,
                width=width,
                height=height,
                num_inference_steps=num_inference_steps,
                guidance_scale=guidance_scale,
            )
        except (ImportError, OSError, RuntimeError, ValueError) as error:
            local_error = error

    if generated_image is None and ENABLE_ONLINE_BG_FALLBACK:
        try:
            fallback_width = min(width, 896)
            fallback_height = min(height, 896)
            generated_image = generate_background_image_online(
                prompt=prompt,
                width=fallback_width,
                height=fallback_height,
            )
            used_model = "pollinations.ai (online fallback)"
        except Exception as fallback_error:
            if should_use_fallback:
                return jsonify({
                    "status": "error",
                    "data": (
                        f"Insufficient RAM for {AI_BACKGROUND_MODEL_ID} on CPU "
                        f"(available ~{available_ram_gb:.1f} GB), and online fallback failed: {fallback_error}"
                    )
                }), 503

            if local_error is not None:
                return jsonify({
                    "status": "error",
                    "data": f"Generate background failed locally ({local_error}) and online fallback failed ({fallback_error})"
                }), 503

            return jsonify({
                "status": "error",
                "data": f"Generate background failed: {fallback_error}"
            }), 503

    if generated_image is None:
        if should_use_fallback:
            return jsonify({
                "status": "error",
                "data": (
                    f"Insufficient RAM for {AI_BACKGROUND_MODEL_ID} on CPU "
                    f"(available ~{available_ram_gb:.1f} GB). "
                    "Use GPU, set FORCE_CPU=0, or choose a lighter BACKGROUND_MODEL_ID."
                )
            }), 503

        return jsonify({
            "status": "error",
            "data": f"Generate background failed: {local_error or 'unknown error'}"
        }), 503

    return jsonify({
        "status": "success",
        "model": used_model,
        "data": image_to_data_url(generated_image, "PNG")
    })


# ================= API ADD BACKGROUND =================

@app.route("/add-background", methods=["POST"])
def add_background():

    foreground_file = request.files.get("foreground") or request.files.get("image")
    background_file = request.files.get("background")

    if foreground_file is None or background_file is None:
        return jsonify({"status": "error", "data": "Upload image and background"}), 400

    image = Image.open(foreground_file.stream).convert("RGBA")
    background = Image.open(background_file.stream).convert("RGBA")

    background = background.resize(image.size)

    background.paste(image, (0, 0), image)

    buffered = BytesIO()
    background.save(buffered, format="PNG")

    img_str = base64.b64encode(buffered.getvalue()).decode()

    return jsonify({
        "status": "success",
        "data": f"data:image/png;base64,{img_str}"
    })


# ================= RUN SERVER =================

if __name__ == "__main__":
    app.run(debug=True)
