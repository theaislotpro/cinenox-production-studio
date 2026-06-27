#!/usr/bin/env python3
import argparse
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
from datetime import datetime
from pathlib import Path


MODEL_SPECS = {
    "chat": {
        "display_name": "Dowan Mini",
        "version": "1.0.0",
        "hf_repo": "Qwen/Qwen2.5-1.5B-Instruct-GGUF",
        "gguf_file": "qwen2.5-1.5b-instruct-q4_k_m.gguf",
        "size_label": "1.1 GB",
    },
    "chat-pro": {
        "display_name": "Dowan Pro",
        "version": "1.0.0",
        "hf_repo": "Qwen/Qwen3-4B-GGUF",
        "gguf_file": "Qwen3-4B-Q4_K_M.gguf",
        "size_label": "2.8 GB",
    },
    "chat-max": {
        "display_name": "Dowan Max",
        "version": "future",
        "size_label": "Future Model",
        "available": False,
    },
    "scene": {
        "display_name": "RealDepth Scene AI",
        "version": "1.0.0",
        "weight_file": "transnetv2-pytorch-weights.pth",
        "size_label": "96 MB",
    },
    "subtitle": {
        "display_name": "RealDepth Subtitle AI",
        "version": "1.0.0",
        "hf_repo": "openai/whisper-large-v3-turbo",
        "size_label": "1.6 GB",
    },
    "audio": {
        "display_name": "RealDepth Audio AI",
        "version": "1.0.0",
        "demucs_model": "htdemucs_ft",
        "size_label": "410 MB",
    },
    "director": {
        "display_name": "RealDepth Edit Director AI",
        "version": "1.0.0",
        "hf_repo": "Qwen/Qwen3-8B-GGUF",
        "gguf_file": "Qwen3-8B-Q4_K_M.gguf",
        "size_label": "4.7 GB",
    },
    "background": {
        "display_name": "RealDepth Background AI",
        "version": "1.0.0",
        "session_model": "u2net",
        "size_label": "~180 MB + runtime",
    },
}

TASK_TO_MODEL = {
    "sceneDetect": "scene",
    "subtitleGenerate": "subtitle",
    "dialogueCleanup": "audio",
    "voiceIsolation": "audio",
    "musicSeparation": "audio",
    "directorSuggest": "director",
    "autoRoughCut": "director",
    "backgroundReplace": "background",
}


def emit(payload):
    sys.stdout.write(json.dumps(payload, ensure_ascii=True) + "\n")
    sys.stdout.flush()


def emit_status(message_type, **kwargs):
    emit({"type": message_type, **kwargs})


def fail(message):
    emit({"type": "result", "result": {"error": str(message)}})
    sys.exit(1)


def run_command(args, cwd=None, env=None):
    process = subprocess.Popen(
        args,
        cwd=cwd,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    lines = []
    assert process.stdout is not None
    for line in process.stdout:
        clean = line.rstrip()
        lines.append(clean)
        if clean:
            emit_status("progress", status="running", message=clean)
    return_code = process.wait()
    output = "\n".join(lines)
    if return_code != 0:
        raise RuntimeError(output or f"Command failed: {' '.join(args)}")
    return output


def ensure_dir(target):
    Path(target).mkdir(parents=True, exist_ok=True)
    return Path(target)


def read_json(path, fallback=None):
    target = Path(path)
    if not target.exists():
      return fallback
    try:
        return json.loads(target.read_text("utf8"))
    except Exception:
        return fallback


def write_json(path, payload):
    Path(path).write_text(json.dumps(payload, indent=2), "utf8")


def manifest_path(model_root, model_id):
    return Path(model_root) / model_id / "manifest.json"


def model_path(model_root, model_id):
    return Path(model_root) / model_id


def update_manifest(model_root, model_id, updates):
    target = manifest_path(model_root, model_id)
    current = read_json(target, {}) or {}
    current.update(updates)
    write_json(target, current)


def ensure_package_installed(args):
    packages = args
    emit_status("progress", status="running", message="Optimizing AI runtime components")
    run_command([sys.executable, "-m", "pip", "install", "--upgrade", *packages])


def download_with_python(url, destination):
    import urllib.request

    ensure_dir(Path(destination).parent)
    with urllib.request.urlopen(url) as response, open(destination, "wb") as handle:
        block_size = 1024 * 1024
        total = int(response.headers.get("Content-Length", "0") or 0)
        downloaded = 0
        while True:
            chunk = response.read(block_size)
            if not chunk:
                break
            handle.write(chunk)
            downloaded += len(chunk)
            if total:
                progress = int((downloaded / total) * 100)
                emit_status("progress", status="downloading", progress=progress, message=f"Downloading {Path(destination).name}")


def resolve_transnet_weight_url():
    import urllib.request

    api_url = "https://api.github.com/repos/nagadomi/nunif/releases/latest"
    with urllib.request.urlopen(api_url) as response:
        payload = json.loads(response.read().decode("utf8"))
    for asset in payload.get("assets", []):
        if asset.get("name") == MODEL_SPECS["scene"]["weight_file"]:
            return asset.get("browser_download_url")
    raise RuntimeError("Unable to locate the official TransNetV2 PyTorch weights download.")


def ensure_scene_model(model_root):
    ensure_package_installed([
        "--extra-index-url",
        "https://download.pytorch.org/whl/cpu",
        "torch",
        "numpy",
        "opencv-python-headless",
        "transnetv2-pytorch",
    ])
    model_dir = ensure_dir(model_path(model_root, "scene"))
    weight_file = model_dir / MODEL_SPECS["scene"]["weight_file"]
    if not weight_file.exists() or weight_file.stat().st_size == 0:
        download_with_python(resolve_transnet_weight_url(), weight_file)
    update_manifest(model_root, "scene", {
        "installed": True,
        "verified": True,
        "status": "Installed",
        "version": MODEL_SPECS["scene"]["version"],
        "weightFile": str(weight_file),
        "installedAt": datetime.utcnow().isoformat() + "Z",
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "error": "",
    })


def ensure_subtitle_model(model_root):
    ensure_package_installed([
        "--extra-index-url",
        "https://download.pytorch.org/whl/cpu",
        "torch",
        "transformers",
        "accelerate",
        "sentencepiece",
        "librosa",
        "soundfile",
        "speechbrain",
        "scikit-learn",
        "scipy",
        "huggingface_hub",
    ])
    from huggingface_hub import snapshot_download

    model_dir = ensure_dir(model_path(model_root, "subtitle"))
    snapshot_dir = model_dir / "snapshot"
    snapshot_download(
        repo_id=MODEL_SPECS["subtitle"]["hf_repo"],
        local_dir=str(snapshot_dir),
        local_dir_use_symlinks=False,
    )
    update_manifest(model_root, "subtitle", {
        "installed": True,
        "verified": True,
        "status": "Installed",
        "version": MODEL_SPECS["subtitle"]["version"],
        "snapshotDir": str(snapshot_dir),
        "installedAt": datetime.utcnow().isoformat() + "Z",
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "error": "",
    })


def ensure_audio_model(model_root, task_root):
    ensure_package_installed([
        "--extra-index-url",
        "https://download.pytorch.org/whl/cpu",
        "torch",
        "demucs",
        "soundfile",
        "numpy",
    ])
    model_dir = ensure_dir(model_path(model_root, "audio"))
    sample_dir = ensure_dir(Path(task_root) / "bootstrap")
    sample_path = sample_dir / "silence.wav"
    if not sample_path.exists():
        run_command([
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-t",
            "1",
            "-y",
            str(sample_path),
        ])
    demucs_home = model_dir / "cache"
    env = {**os.environ, "DEMUCS_CACHE": str(demucs_home), "TORCH_HOME": str(demucs_home)}
    try:
        run_command([
            sys.executable,
            "-m",
            "demucs",
            "--two-stems",
            "vocals",
            "-n",
            MODEL_SPECS["audio"]["demucs_model"],
            str(sample_path),
        ], env=env)
    except Exception:
        # The sample run is only to warm weights.
        pass
    update_manifest(model_root, "audio", {
        "installed": True,
        "verified": True,
        "status": "Installed",
        "version": MODEL_SPECS["audio"]["version"],
        "cacheDir": str(demucs_home),
        "installedAt": datetime.utcnow().isoformat() + "Z",
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "error": "",
    })


def ensure_director_model(model_root):
    ensure_package_installed([
        "llama-cpp-python",
        "huggingface_hub",
    ])
    from huggingface_hub import hf_hub_download, list_repo_files

    model_dir = ensure_dir(model_path(model_root, "director"))
    repo_files = list_repo_files(MODEL_SPECS["director"]["hf_repo"])
    preferred = next((name for name in repo_files if name.endswith("Q4_K_M.gguf")), None)
    fallback = next((name for name in repo_files if name.lower().endswith(".gguf") and "q4" in name.lower()), None)
    filename = preferred or fallback or MODEL_SPECS["director"]["gguf_file"]
    gguf_file = hf_hub_download(
        repo_id=MODEL_SPECS["director"]["hf_repo"],
        filename=filename,
        local_dir=str(model_dir),
        local_dir_use_symlinks=False,
    )
    update_manifest(model_root, "director", {
        "installed": True,
        "verified": True,
        "status": "Installed",
        "version": MODEL_SPECS["director"]["version"],
        "ggufFile": str(gguf_file),
        "installedAt": datetime.utcnow().isoformat() + "Z",
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "error": "",
    })


def ensure_background_model(model_root):
    ensure_package_installed([
        "rembg",
        "onnxruntime",
        "pillow",
        "numpy",
    ])
    from rembg import new_session

    model_dir = ensure_dir(model_path(model_root, "background"))
    session_model = MODEL_SPECS["background"]["session_model"]
    session = new_session(session_model)
    update_manifest(model_root, "background", {
        "installed": True,
        "verified": True,
        "status": "Installed",
        "version": MODEL_SPECS["background"]["version"],
        "sessionModel": session_model,
        "provider": str(getattr(session, "__class__", type(session)).__name__),
        "installedAt": datetime.utcnow().isoformat() + "Z",
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "error": "",
        "runtimeDir": str(model_dir),
    })


def ensure_chat_model(model_root, model_id="chat"):
    ensure_package_installed([
        "llama-cpp-python",
        "huggingface_hub",
    ])
    from huggingface_hub import hf_hub_download, list_repo_files

    spec = MODEL_SPECS[model_id]
    if not spec.get("available", True):
        raise RuntimeError(f"{spec['display_name']} is reserved for a future model release.")
    model_dir = ensure_dir(model_path(model_root, model_id))
    repo_files = list_repo_files(spec["hf_repo"])
    preferred = next((
        name for name in repo_files
        if name.lower().endswith(".gguf") and "q4_k_m" in name.lower()
    ), None)
    fallback = next((
        name for name in repo_files
        if name.lower().endswith(".gguf") and "q4" in name.lower()
    ), None)
    filename = preferred or fallback or spec["gguf_file"]
    gguf_file = hf_hub_download(
        repo_id=spec["hf_repo"],
        filename=filename,
        local_dir=str(model_dir),
        local_dir_use_symlinks=False,
    )
    update_manifest(model_root, model_id, {
        "installed": True,
        "verified": True,
        "status": "Installed",
        "version": spec["version"],
        "ggufFile": str(gguf_file),
        "installedAt": datetime.utcnow().isoformat() + "Z",
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "error": "",
    })


def ensure_model(model_root, task_root, model_id):
    if model_id in ("chat", "chat-pro"):
        ensure_chat_model(model_root, model_id)
    elif model_id == "scene":
        ensure_scene_model(model_root)
    elif model_id == "subtitle":
        ensure_subtitle_model(model_root)
    elif model_id == "audio":
        ensure_audio_model(model_root, task_root)
    elif model_id == "director":
        ensure_director_model(model_root)
    elif model_id == "background":
        ensure_background_model(model_root)
    else:
        raise RuntimeError("Unknown model")


def verify_model(model_root, model_id):
    target = read_json(manifest_path(model_root, model_id), {}) or {}
    installed = bool(target.get("installed"))
    update_manifest(model_root, model_id, {
        "verified": installed,
        "lastVerifiedAt": datetime.utcnow().isoformat() + "Z",
        "status": "Installed" if installed else "Not Installed",
    })


def remove_model(model_root, model_id):
    target = model_path(model_root, model_id)
    if target.exists():
        shutil.rmtree(target, ignore_errors=True)


def ffprobe_json(input_path):
    output = subprocess.check_output([
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "stream=index,codec_type,avg_frame_rate,r_frame_rate,width,height,pix_fmt:format=duration",
        "-of",
        "json",
        str(input_path),
    ], text=True)
    return json.loads(output or "{}")


def frame_rate_from_probe(probe):
    streams = probe.get("streams") or []
    for stream in streams:
        if stream.get("codec_type") != "video":
            continue
        for key in ("avg_frame_rate", "r_frame_rate"):
            raw = str(stream.get(key) or "")
            if "/" in raw:
                num, den = raw.split("/", 1)
                try:
                    num_value = float(num)
                    den_value = float(den)
                    if den_value:
                        return num_value / den_value
                except Exception:
                    continue
            try:
                value = float(raw)
                if value > 0:
                    return value
            except Exception:
                continue
    return 24.0


def video_stream_from_probe(probe):
    for stream in probe.get("streams") or []:
        if stream.get("codec_type") == "video":
            return stream
    return {}


def media_dimensions_from_probe(probe):
    stream = video_stream_from_probe(probe)
    width = int(stream.get("width") or 0)
    height = int(stream.get("height") or 0)
    if width <= 0 or height <= 0:
        raise RuntimeError("Unable to resolve input dimensions.")
    return width, height


def safe_stem(value):
    return re.sub(r"[^a-zA-Z0-9._-]+", "_", Path(value).stem)


def is_image_input(input_path):
    return Path(input_path).suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}


def hex_to_rgb(color):
    clean = str(color or "").strip().lstrip("#")
    if len(clean) == 3:
        clean = "".join(ch * 2 for ch in clean)
    if len(clean) != 6 or not re.fullmatch(r"[0-9a-fA-F]{6}", clean):
        return (22, 163, 74)
    return tuple(int(clean[index:index + 2], 16) for index in (0, 2, 4))


def mode_to_extension(mode):
    if mode == "transparent":
        return ".mov"
    if mode == "mask-sequence":
        return ".zip"
    return ".mp4"


def copy_or_scale_image(source_path, destination_path, size):
    from PIL import Image

    width, height = size
    with Image.open(source_path).convert("RGBA") as image:
        scale = max(width / max(1, image.width), height / max(1, image.height))
        resized = image.resize((max(1, int(round(image.width * scale))), max(1, int(round(image.height * scale)))), Image.LANCZOS)
        left = max(0, (resized.width - width) // 2)
        top = max(0, (resized.height - height) // 2)
        fitted = resized.crop((left, top, left + width, top + height))
        fitted.save(destination_path)


def emit_frame_progress(index, total, start=30, end=88, message="Processing frames"):
    if total <= 0:
        progress = end
    else:
        progress = start + int(((index + 1) / total) * max(1, end - start))
    emit_status("task", status="running", progress=min(99, progress), message=f"{message} ({index + 1}/{max(1, total)})")


def prepare_video_background_frames(background_source_path, output_dir, fps, frame_count, size):
    width, height = size
    run_command([
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-stream_loop",
        "-1",
        "-i",
        str(background_source_path),
        "-vf",
        f"fps={fps},scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}",
        "-frames:v",
        str(frame_count),
        str(Path(output_dir) / "bg_%06d.png"),
    ])
    return sorted(Path(output_dir).glob("bg_*.png"))


def composite_background_frame(source_frame_path, background_mode, output_frame_path, mask_frame_path, options, session):
    from PIL import Image, ImageFilter
    from rembg import remove

    source_path = Path(source_frame_path)
    output_path = Path(output_frame_path)
    mask_path = Path(mask_frame_path)

    source_image = Image.open(source_path).convert("RGBA")
    width, height = source_image.size
    alpha_png = remove(
        source_path.read_bytes(),
        session=session,
        force_return_bytes=True,
        alpha_matting=True,
        alpha_matting_foreground_threshold=235,
        alpha_matting_background_threshold=15,
        alpha_matting_erode_size=4,
    )
    foreground = Image.open(io.BytesIO(alpha_png)).convert("RGBA")
    alpha = foreground.getchannel("A")

    feather = max(0.0, min(1.0, float(options.get("feather") or 0)))
    if feather > 0:
        alpha = alpha.filter(ImageFilter.GaussianBlur(radius=max(0.6, feather * 7.5)))
        foreground.putalpha(alpha)

    mask_path.parent.mkdir(parents=True, exist_ok=True)
    alpha.save(mask_path)

    if background_mode == "transparent":
        composite = foreground
    elif background_mode == "blur":
        radius = max(4, int(round(8 + feather * 20)))
        background = source_image.filter(ImageFilter.GaussianBlur(radius=radius))
        composite = Image.alpha_composite(background, foreground)
    elif background_mode == "color":
        background = Image.new("RGBA", (width, height), hex_to_rgb(options.get("backgroundColor")) + (255,))
        composite = Image.alpha_composite(background, foreground)
    elif background_mode == "image":
        background = Image.open(options["backgroundFramePath"]).convert("RGBA")
        composite = Image.alpha_composite(background, foreground)
    elif background_mode == "video":
        background = Image.open(options["backgroundFramePath"]).convert("RGBA")
        composite = Image.alpha_composite(background, foreground)
    else:
        raise RuntimeError(f"Unsupported background mode: {background_mode}")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    composite.save(output_path)


def run_background_replace(model_root, task_root, payload):
    from rembg import new_session
    from PIL import Image

    input_path = payload.get("inputPath")
    if not input_path or not Path(input_path).exists():
        raise RuntimeError("Background replace input is missing.")

    options = payload.get("options") or {}
    apply_to = str(options.get("applyTo") or "entire-clip")
    background_mode = str(options.get("backgroundMode") or "transparent").strip().lower()
    background_source_path = str(options.get("backgroundSourcePath") or "").strip()
    prompt = str(options.get("prompt") or "").strip()
    selected_model = str(options.get("segmentationModel") or "RMBG").strip() or "RMBG"
    quality = str(options.get("quality") or "balanced").strip() or "balanced"
    manifest = read_json(manifest_path(model_root, "background"), {}) or {}
    session_model = manifest.get("sessionModel") or MODEL_SPECS["background"]["session_model"]
    session = new_session(session_model)

    task_id = f"bg_{safe_stem(input_path)}_{int(datetime.utcnow().timestamp())}"
    job_root = ensure_dir(Path(task_root) / "background" / task_id)
    source_dir = ensure_dir(job_root / "source")
    output_dir = ensure_dir(job_root / "output")
    mask_dir = ensure_dir(job_root / "masks")
    background_dir = ensure_dir(job_root / "background")
    preview_dir = ensure_dir(job_root / "preview")

    emit_status("task", status="running", progress=6, message="Preparing background replacement")

    if is_image_input(input_path):
        with Image.open(input_path) as image:
            fps = 1.0
            width, height = image.size
        source_frame_path = source_dir / "frame_000001.png"
        Image.open(input_path).convert("RGBA").save(source_frame_path)
        total_frames = 1
        frame_paths = [source_frame_path]
        start_frame = 0
        end_frame = 0
        duration_seconds = 0
    else:
        probe = ffprobe_json(input_path)
        fps = frame_rate_from_probe(probe)
        width, height = media_dimensions_from_probe(probe)
        duration_seconds = float((probe.get("format") or {}).get("duration") or 0)
        source_total_frames = max(1, int(round(duration_seconds * fps))) if duration_seconds > 0 else 1
        timeline_start_frame = max(0, int(options.get("startFrame") or 0))
        timeline_end_frame = max(timeline_start_frame, int(options.get("endFrame") or max(0, source_total_frames - 1)))
        requested_start = max(0, int(options.get("sourceStartFrame") if options.get("sourceStartFrame") is not None else timeline_start_frame))
        requested_end = max(requested_start, int(options.get("sourceEndFrame") if options.get("sourceEndFrame") is not None else max(0, source_total_frames - 1)))
        if apply_to == "current-frame":
            requested_end = requested_start
        elif apply_to == "selected-range":
            requested_end = max(requested_start, requested_end)
        else:
            requested_start = 0
            requested_end = max(0, source_total_frames - 1)
        start_frame = requested_start
        end_frame = requested_end
        timeline_result_start_frame = timeline_start_frame
        timeline_result_end_frame = timeline_end_frame
        total_frames = max(1, (end_frame - start_frame) + 1)

        emit_status("task", status="running", progress=14, message="Extracting source frames")
        run_command([
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(input_path),
            "-vf",
            f"trim=start_frame={start_frame}:end_frame={end_frame + 1},setpts=PTS-STARTPTS",
            "-vsync",
            "0",
            str(source_dir / "frame_%06d.png"),
        ])
        frame_paths = sorted(source_dir.glob("frame_*.png"))
        if not frame_paths:
            raise RuntimeError("No frames were extracted for background replacement.")

    if background_mode in {"image", "video"} and not background_source_path:
        raise RuntimeError("Background source path is required for image or video replacement.")

    background_frame_paths = []
    if background_mode == "image":
        target_frame = background_dir / "bg_000001.png"
        copy_or_scale_image(background_source_path, target_frame, (width, height))
        background_frame_paths = [target_frame]
    elif background_mode == "video":
        emit_status("task", status="running", progress=20, message="Preparing replacement background video")
        background_frame_paths = prepare_video_background_frames(background_source_path, background_dir, fps, len(frame_paths), (width, height))
        if not background_frame_paths:
            raise RuntimeError("Background video frames could not be prepared.")

    emit_status("task", status="running", progress=28, message="Running foreground segmentation")
    for index, frame_path in enumerate(frame_paths):
        background_frame_path = ""
        if background_mode == "image":
            background_frame_path = str(background_frame_paths[0])
        elif background_mode == "video":
            background_frame_path = str(background_frame_paths[min(index, len(background_frame_paths) - 1)])
        composite_background_frame(
            frame_path,
            background_mode,
            output_dir / f"frame_{index + 1:06d}.png",
            mask_dir / f"mask_{index + 1:06d}.png",
            {
                "feather": options.get("feather", 0.18),
                "backgroundColor": options.get("backgroundColor", "#16a34a"),
                "backgroundFramePath": background_frame_path,
            },
            session,
        )
        emit_frame_progress(index, len(frame_paths), message="Segmenting and compositing")

    preview_frame_path = preview_dir / "preview.png"
    shutil.copy2(output_dir / "frame_000001.png", preview_frame_path)

    emit_status("task", status="running", progress=90, message="Encoding background replacement output")
    output_extension = mode_to_extension(background_mode)
    output_path = job_root / f"{safe_stem(input_path)}_background_replace{output_extension}"

    if is_image_input(input_path):
        shutil.copy2(output_dir / "frame_000001.png", output_path.with_suffix(".png"))
        primary_output = output_path.with_suffix(".png")
    elif background_mode == "transparent":
        run_command([
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-framerate",
            str(fps),
            "-i",
            str(output_dir / "frame_%06d.png"),
            "-i",
            str(input_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a?",
            "-c:v",
            "prores_ks",
            "-profile:v",
            "4444",
            "-pix_fmt",
            "yuva444p10le",
            "-c:a",
            "copy",
            str(output_path),
        ])
        primary_output = output_path
    else:
        run_command([
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-framerate",
            str(fps),
            "-i",
            str(output_dir / "frame_%06d.png"),
            "-i",
            str(input_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a?",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "16" if quality == "high" else "20",
            "-preset",
            "slow" if quality == "high" else "medium",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            str(output_path),
        ])
        primary_output = output_path

    mask_archive = shutil.make_archive(str(job_root / "mask_sequence"), "zip", root_dir=str(mask_dir))
    emit_status("task", status="running", progress=100, message="Background replacement complete")
    return {
        "taskId": task_id,
        "mode": background_mode,
        "model": selected_model,
        "route": str(payload.get("route") or "local"),
        "quality": quality,
        "prompt": prompt,
        "inputPath": str(input_path),
        "outputPath": str(primary_output),
        "previewPath": str(preview_frame_path),
        "maskPath": str(mask_archive),
        "maskSequenceDir": str(mask_dir),
        "frameRate": fps,
        "width": width,
        "height": height,
        "startFrame": int(locals().get("timeline_result_start_frame", start_frame)),
        "endFrame": int(locals().get("timeline_result_end_frame", end_frame)),
        "backgroundSourcePath": background_source_path,
        "backgroundColor": str(options.get("backgroundColor") or "#16a34a"),
        "supportsAlpha": background_mode == "transparent",
        "outputs": [str(primary_output), str(mask_archive), str(preview_frame_path)],
    }


def run_scene_detection(model_root, payload):
    from transnetv2_pytorch import TransNetV2
    import torch

    input_path = payload.get("inputPath")
    if not input_path or not Path(input_path).exists():
        raise RuntimeError("Scene detection input is missing.")

    manifest = read_json(manifest_path(model_root, "scene"), {}) or {}
    weight_path = manifest.get("weightFile")
    if not weight_path or not Path(weight_path).exists():
        raise RuntimeError("Scene model weights are missing.")

    emit_status("task", status="running", progress=5, message="Loading RealDepth Scene AI")
    model = TransNetV2()
    state_dict = torch.load(weight_path, map_location="cpu")
    model.load_state_dict(state_dict)

    emit_status("task", status="running", progress=30, message="Analyzing scene boundaries")
    scenes = model.detect_scenes(str(input_path))
    probe = ffprobe_json(input_path)
    fps = frame_rate_from_probe(probe)
    formatted = []
    markers = []
    for index, scene in enumerate(scenes):
        start_frame = int(scene[0])
        end_frame = int(scene[1])
        start_seconds = start_frame / fps
        end_seconds = end_frame / fps
        formatted.append({
            "shotId": index + 1,
            "startFrame": start_frame,
            "endFrame": end_frame,
            "startSeconds": round(start_seconds, 3),
            "endSeconds": round(end_seconds, 3),
        })
        if index > 0:
            markers.append({
                "frame": start_frame,
                "seconds": round(start_seconds, 3),
                "message": f"Scene {index + 1}",
            })

    emit_status("task", status="running", progress=100, message="Scene detection complete")
    return {
        "scenes": formatted,
        "markers": markers,
        "frameRate": fps,
        "durationSeconds": float((probe.get("format") or {}).get("duration") or 0),
    }


def format_srt_time(seconds):
    total_ms = max(0, int(round(float(seconds or 0) * 1000)))
    hours = total_ms // 3600000
    minutes = (total_ms % 3600000) // 60000
    secs = (total_ms % 60000) // 1000
    millis = total_ms % 1000
    return f"{hours:02}:{minutes:02}:{secs:02},{millis:03}"


def diarize_segments(audio_path, segments):
    try:
        import librosa
        import numpy as np
        import torch
        from scipy.spatial.distance import pdist
        from sklearn.cluster import AgglomerativeClustering
        from speechbrain.inference.speaker import EncoderClassifier

        if not segments:
            return []

        signal, sample_rate = librosa.load(audio_path, sr=16000, mono=True)
        classifier = EncoderClassifier.from_hparams(
            source="speechbrain/spkrec-ecapa-voxceleb",
            savedir=str(Path(audio_path).parent / ".speechbrain"),
        )
        embeddings = []
        usable_segments = []

        for segment in segments:
            start = max(0, int(segment["start"] * sample_rate))
            end = min(len(signal), int(segment["end"] * sample_rate))
            if end - start < sample_rate // 2:
                continue
            chunk = torch.tensor(signal[start:end]).unsqueeze(0)
            embedding = classifier.encode_batch(chunk)
            embeddings.append(np.array(embedding.squeeze().detach().cpu()))
            usable_segments.append(segment)

        if len(usable_segments) <= 1:
            return [{"speaker": "Speaker 1", **segment} for segment in segments]

        cluster_count = max(1, min(4, int(round(len(usable_segments) / 4))))
        clustering = AgglomerativeClustering(
            n_clusters=cluster_count,
            metric="cosine",
            linkage="average",
        )
        labels = clustering.fit_predict(np.stack(embeddings))
        mapping = {}
        for index, segment in enumerate(usable_segments):
            mapping[(segment["start"], segment["end"], segment["text"])] = f"Speaker {int(labels[index]) + 1}"
        return [
            {
                "speaker": mapping.get((segment["start"], segment["end"], segment["text"]), "Speaker 1"),
                **segment,
            }
            for segment in segments
        ]
    except Exception:
        return [{"speaker": "Speaker 1", **segment} for segment in segments]


def run_subtitle_generation(model_root, task_root, payload):
    import librosa
    from transformers import pipeline

    input_path = payload.get("inputPath")
    if not input_path or not Path(input_path).exists():
        raise RuntimeError("Subtitle input is missing.")

    manifest = read_json(manifest_path(model_root, "subtitle"), {}) or {}
    snapshot_dir = manifest.get("snapshotDir")
    if not snapshot_dir or not Path(snapshot_dir).exists():
        raise RuntimeError("Subtitle model is missing.")

    output_dir = ensure_dir(Path(task_root) / "subtitles")
    output_stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", Path(input_path).stem)
    wav_path = output_dir / f"{output_stem}.wav"
    subtitle_path = output_dir / f"{output_stem}.srt"

    emit_status("task", status="running", progress=10, message="Preparing audio for transcription")
    run_command([
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        str(input_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        str(wav_path),
    ])

    emit_status("task", status="running", progress=35, message="Running speech-to-text")
    recognizer = pipeline(
        "automatic-speech-recognition",
        model=str(snapshot_dir),
        chunk_length_s=30,
        return_timestamps=True,
    )
    transcript = recognizer(str(wav_path), generate_kwargs={"task": "transcribe"})
    chunks = transcript.get("chunks") or []
    segments = []
    for chunk in chunks:
        timestamp = chunk.get("timestamp") or (0, 0)
        start = float(timestamp[0] or 0)
        end = float(timestamp[1] or start)
        text = str(chunk.get("text") or "").strip()
        if not text:
            continue
        segments.append({
            "start": round(start, 3),
            "end": round(end, 3),
            "text": text,
        })

    emit_status("task", status="running", progress=70, message="Detecting speakers")
    speaker_segments = diarize_segments(str(wav_path), segments)

    srt_lines = []
    for index, segment in enumerate(speaker_segments, start=1):
        srt_lines.append(str(index))
        srt_lines.append(f"{format_srt_time(segment['start'])} --> {format_srt_time(segment['end'])}")
        prefix = f"{segment['speaker']}: " if segment.get("speaker") else ""
        srt_lines.append(prefix + segment["text"])
        srt_lines.append("")
    subtitle_path.write_text("\n".join(srt_lines).strip() + "\n", "utf8")
    emit_status("task", status="running", progress=100, message="Subtitles generated")
    return {
        "subtitlePath": str(subtitle_path),
        "segments": speaker_segments,
        "text": str(transcript.get("text") or "").strip(),
        "language": payload.get("language") or "auto",
    }


def demucs_output_dir(task_root, input_path, suffix):
    safe = re.sub(r"[^a-zA-Z0-9._-]+", "_", Path(input_path).stem)
    return ensure_dir(Path(task_root) / "audio" / f"{safe}_{suffix}")


def run_audio_ai(model_root, task_root, payload):
    input_path = payload.get("inputPath")
    task_type = payload.get("taskType")
    if not input_path or not Path(input_path).exists():
        raise RuntimeError("Audio input is missing.")

    manifest = read_json(manifest_path(model_root, "audio"), {}) or {}
    cache_dir = manifest.get("cacheDir") or str(model_path(model_root, "audio") / "cache")
    env = {**os.environ, "DEMUCS_CACHE": cache_dir, "TORCH_HOME": cache_dir}
    output_dir = demucs_output_dir(task_root, input_path, task_type)

    emit_status("task", status="running", progress=12, message="Separating audio stems")
    run_command([
        sys.executable,
        "-m",
        "demucs",
        "--out",
        str(output_dir),
        "-n",
        MODEL_SPECS["audio"]["demucs_model"],
        str(input_path),
    ], env=env)

    model_folder = output_dir / MODEL_SPECS["audio"]["demucs_model"] / Path(input_path).stem
    vocals = model_folder / "vocals.wav"
    drums = model_folder / "drums.wav"
    bass = model_folder / "bass.wav"
    other = model_folder / "other.wav"
    accompaniment = model_folder / "no_vocals.wav"

    if task_type == "musicSeparation":
        emit_status("task", status="running", progress=100, message="Music stems ready")
        return {
            "outputs": [str(item) for item in [vocals, drums, bass, other, accompaniment] if item.exists()],
            "primaryOutput": str(vocals if vocals.exists() else accompaniment),
        }

    if not vocals.exists():
        raise RuntimeError("Voice stem could not be created.")

    if task_type == "voiceIsolation":
        emit_status("task", status="running", progress=100, message="Voice isolation complete")
        return {
            "outputs": [str(vocals)],
            "primaryOutput": str(vocals),
        }

    cleaned = model_folder / "dialogue_clean.wav"
    emit_status("task", status="running", progress=72, message="Cleaning dialogue")
    run_command([
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        str(vocals),
        "-af",
        "highpass=f=90,lowpass=f=12000,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11",
        str(cleaned),
    ])
    emit_status("task", status="running", progress=100, message="Dialogue cleanup complete")
    return {
        "outputs": [str(cleaned)],
        "primaryOutput": str(cleaned),
    }


def compact_project_summary(project):
    timeline = project.get("timeline") or {}
    tracks = timeline.get("tracks") or []
    clips = []
    for track in tracks:
        for clip in track.get("clips") or []:
            clips.append({
                "id": clip.get("id"),
                "assetId": clip.get("assetId"),
                "name": clip.get("name"),
                "trackId": track.get("id"),
                "type": clip.get("type"),
                "startFrame": clip.get("startFrame"),
                "durationFrames": clip.get("durationFrames"),
            })
    assets = []
    for asset in (project.get("globalMediaPool") or {}).get("assets", []):
        assets.append({
            "id": asset.get("id"),
            "name": asset.get("name"),
            "kind": asset.get("kind"),
            "durationFrames": asset.get("durationFrames"),
            "category": asset.get("category"),
        })
    return {
        "projectName": project.get("name"),
        "timelineName": timeline.get("name"),
        "frameRate": timeline.get("frameRate") or (project.get("settings") or {}).get("frameRate") or 24,
        "assets": assets,
        "clips": clips,
        "markers": timeline.get("markers") or [],
    }


def parse_json_from_text(text):
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if not match:
        raise RuntimeError("Director model did not return JSON.")
    return json.loads(match.group(0))


def heuristic_director_response(project):
    media_assets = [asset for asset in (project.get("globalMediaPool") or {}).get("assets", []) if asset.get("kind") in ("video", "raw")]
    selected = sorted(media_assets, key=lambda item: float(item.get("durationFrames") or 0), reverse=True)[:4]
    markers = []
    frame = 0
    for index, asset in enumerate(selected, start=1):
        markers.append({"frame": frame, "message": f"AI Select {index}: {asset.get('name')}"})
        frame += int(min(int(asset.get("durationFrames") or 120), 240))
    return {
        "summary": "Fallback rough cut created from the longest available takes.",
        "best_take_asset_ids": [asset.get("id") for asset in selected],
        "rough_cut_asset_ids": [asset.get("id") for asset in selected],
        "timeline_plan": [{"assetId": asset.get("id"), "reason": "Longer take"} for asset in selected],
        "suggested_markers": markers,
        "notes": ["LLM result unavailable, using heuristic take selection."],
    }


def run_director_ai(model_root, payload):
    project = payload.get("project") or {}
    manifest = read_json(manifest_path(model_root, "director"), {}) or {}
    gguf_file = manifest.get("ggufFile")
    if not gguf_file or not Path(gguf_file).exists():
        raise RuntimeError("Director model file is missing.")

    summary = compact_project_summary(project)
    prompt = textwrap.dedent(
        f"""
        You are a professional film editor. Analyze this CutX project summary and return strict JSON only.
        Required schema:
        {{
          "summary": "short summary",
          "best_take_asset_ids": ["asset ids"],
          "rough_cut_asset_ids": ["asset ids in order"],
          "timeline_plan": [{{"assetId":"...", "reason":"..."}}],
          "suggested_markers": [{{"frame":123, "message":"..."}}],
          "notes": ["note 1", "note 2"]
        }}
        Project summary:
        {json.dumps(summary, indent=2)}
        """
    ).strip()

    try:
        from llama_cpp import Llama

        emit_status("task", status="running", progress=18, message="Loading RealDepth Edit Director AI")
        llm = Llama(
            model_path=str(gguf_file),
            n_ctx=4096,
            n_threads=max(2, os.cpu_count() or 4),
            verbose=False,
        )
        emit_status("task", status="running", progress=42, message="Reviewing timeline context")
        response = llm.create_chat_completion(
            messages=[
                {"role": "system", "content": "Return valid JSON only."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
        )
        content = response["choices"][0]["message"]["content"]
        result = parse_json_from_text(content)
    except Exception as error:
        emit_status("task", status="running", progress=60, message=f"Director model fallback: {error}")
        result = heuristic_director_response(project)

    emit_status("task", status="running", progress=100, message="Timeline suggestions ready")
    return result


def run_chat_ai(model_root, payload):
    model_id = payload.get("modelId") or "chat"
    if model_id not in ("chat", "chat-pro"):
        model_id = "chat"
    model_spec = MODEL_SPECS[model_id]
    manifest = read_json(manifest_path(model_root, model_id), {}) or {}
    gguf_file = manifest.get("ggufFile")
    if not gguf_file or not Path(gguf_file).exists():
        raise RuntimeError(f"{model_spec['display_name']} model file is missing.")

    messages = payload.get("messages") or []
    context = payload.get("context") or {}
    detected_language = context.get("detectedLanguage") or {}
    language_name = detected_language.get("name") or "the user's language"
    language_rule = (
        "Always reply in the same language used by the user. "
        f"The host detected {language_name}; use that language unless the user explicitly requests another one. "
        "Supported languages: Tamil, English, Hindi, Urdu, Kannada, Telugu, Malayalam, Arabic, "
        "French, German, Spanish, Japanese, Chinese, and Korean. "
        "For romanized Tamil, reply in natural Tamil unless the user asks for transliteration."
    )
    system_prompt = textwrap.dedent(
        f"""
        You are Dowan AI, the software assistant inside CiNENOX Production Studio 26.
        Active model: {model_spec['display_name']}.
        {language_rule}
        Behave as an editing, timeline, project, research, voice, and production assistant.
        Analyze the supplied project, timeline, media pool, selected clip, selected track, playback,
        proxy, render queue, and export context before answering software questions.
        Give the answer directly inside chat. Never tell the user to search Google or open a web page.
        For multi-step requests, break the work into a short task list, handle it in order, and clearly
        mark completed items and the next actionable item. Do not return a plan when the requested
        software action can be completed from the supplied project context.
        When liveWebResearch is true, read and synthesize that supplied research into one human answer.
        Mention sources only when the user explicitly asks for them.
        If the answer requires current or external information and liveWebResearch is not supplied,
        reply with exactly [[NEEDS_WEB]] so the host can perform web intelligence.
        Be accurate, concise, practical, and action-oriented. Do not invent project state.
        Project context:
        {json.dumps(context, ensure_ascii=False, indent=2)}
        """
    ).strip()
    chat_messages = [{"role": "system", "content": system_prompt}]
    for item in messages[-12:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        chat_messages.append({"role": role, "content": str(item.get("content") or "")[:6000]})

    from llama_cpp import Llama

    emit_status("chat", status="loading", progress=18, message=f"Loading {model_spec['display_name']}")
    llm = Llama(
        model_path=str(gguf_file),
        n_ctx=3072,
        n_threads=max(2, min(8, os.cpu_count() or 4)),
        n_gpu_layers=0,
        use_mmap=True,
        use_mlock=False,
        verbose=False,
    )
    emit_status("chat", status="running", progress=55, message="Thinking")
    response = llm.create_chat_completion(
        messages=chat_messages,
        temperature=0.35,
        top_p=0.9,
        max_tokens=640,
    )
    content = response["choices"][0]["message"]["content"].strip()
    script_patterns = {
        "ta": r"[\u0B80-\u0BFF]",
        "hi": r"[\u0900-\u097F]",
        "ur": r"[\u0600-\u06FF]",
        "kn": r"[\u0C80-\u0CFF]",
        "te": r"[\u0C00-\u0C7F]",
        "ml": r"[\u0D00-\u0D7F]",
        "ar": r"[\u0600-\u06FF]",
        "ja": r"[\u3040-\u30FF\u4E00-\u9FFF]",
        "zh": r"[\u4E00-\u9FFF]",
        "ko": r"[\uAC00-\uD7AF]",
    }
    language_code = detected_language.get("code") or ""
    required_script = script_patterns.get(language_code)
    if content != "[[NEEDS_WEB]]" and required_script and not re.search(required_script, content):
        correction = llm.create_chat_completion(
            messages=[
                {
                    "role": "system",
                    "content": (
                        f"Translate the supplied answer into natural {language_name}. "
                        "Use the native writing script. Preserve meaning and formatting. "
                        "Return only the translated answer."
                    ),
                },
                {"role": "user", "content": content},
            ],
            temperature=0.15,
            top_p=0.85,
            max_tokens=640,
        )
        corrected_content = correction["choices"][0]["message"]["content"].strip()
        if re.search(required_script, corrected_content):
            content = corrected_content
    emit_status("chat", status="complete", progress=100, message="Response ready")
    del llm
    return {"answer": content, "model": model_spec["display_name"], "source": "local"}


def transcribe_voice(model_root, payload):
    input_path = payload.get("inputPath")
    if not input_path or not Path(input_path).exists():
        raise RuntimeError("Voice recording is missing.")
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        ensure_package_installed(["faster-whisper"])
        from faster_whisper import WhisperModel

    model_size = str(payload.get("whisperModel") or "tiny").lower()
    if model_size not in ("tiny", "base"):
        model_size = "tiny"
    display_name = "Whisper Base" if model_size == "base" else "Whisper Tiny"
    voice_root = ensure_dir(Path(model_root) / f"voice-{model_size}")
    emit_status("voice", status="loading", progress=20, message=f"Loading {display_name}")
    model = WhisperModel(model_size, device="cpu", compute_type="int8", download_root=str(voice_root))
    emit_status("voice", status="running", progress=55, message="Transcribing voice")
    segments, info = model.transcribe(str(input_path), beam_size=3, vad_filter=True)
    text = " ".join(segment.text.strip() for segment in segments if segment.text.strip()).strip()
    emit_status("voice", status="complete", progress=100, message="Voice transcription ready")
    return {"text": text, "language": getattr(info, "language", "") or ""}


def run_task(model_root, task_root, payload):
    task_type = payload.get("taskType")
    model_id = TASK_TO_MODEL.get(task_type)
    if not model_id:
        raise RuntimeError("Unknown task type.")

    if task_type == "sceneDetect":
        return run_scene_detection(model_root, payload)
    if task_type == "subtitleGenerate":
        return run_subtitle_generation(model_root, task_root, payload)
    if task_type in ("dialogueCleanup", "voiceIsolation", "musicSeparation"):
        return run_audio_ai(model_root, task_root, payload)
    if task_type == "backgroundReplace":
        return run_background_replace(model_root, task_root, payload)
    if task_type in ("directorSuggest", "autoRoughCut"):
        return run_director_ai(model_root, payload)
    raise RuntimeError("Unsupported task type.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action")
    parser.add_argument("--model-root", required=True)
    parser.add_argument("--task-root", required=True)
    parser.add_argument("--payload", default="{}")
    options = parser.parse_args()

    model_root = options.model_root
    task_root = options.task_root
    payload = json.loads(options.payload or "{}")

    try:
        ensure_dir(model_root)
        ensure_dir(task_root)

        if options.action == "install-model":
            model_id = payload.get("modelId")
            emit_status("model", status="installing", modelId=model_id, progress=4, message=f"Optimizing {MODEL_SPECS[model_id]['display_name']}")
            ensure_model(model_root, task_root, model_id)
            emit({"type": "result", "result": {"modelId": model_id}})
            return

        if options.action == "verify-model":
            model_id = payload.get("modelId")
            verify_model(model_root, model_id)
            emit({"type": "result", "result": {"modelId": model_id}})
            return

        if options.action == "update-model":
            model_id = payload.get("modelId")
            remove_model(model_root, model_id)
            ensure_model(model_root, task_root, model_id)
            emit({"type": "result", "result": {"modelId": model_id}})
            return

        if options.action == "remove-model":
            model_id = payload.get("modelId")
            remove_model(model_root, model_id)
            emit({"type": "result", "result": {"modelId": model_id}})
            return

        if options.action == "run-task":
            result = run_task(model_root, task_root, payload)
            emit({"type": "result", "result": {"result": result}})
            return

        if options.action == "chat":
            result = run_chat_ai(model_root, payload)
            emit({"type": "result", "result": result})
            return

        if options.action == "transcribe-voice":
            result = transcribe_voice(model_root, payload)
            emit({"type": "result", "result": result})
            return

        raise RuntimeError("Unknown RealDepth action.")
    except Exception as error:
        fail(error)


if __name__ == "__main__":
    main()
