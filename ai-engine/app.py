import asyncio
import logging
import os
import threading
import uuid
from typing import Dict, Any, Optional
from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel, Field

from generator import TripoSRGenerator, GenerationError
from model import TripoSRModelManager
from image3d_registry import (
    Image3DModelRegistry,
    TripoSRProvider,
    SF3DProvider,
    JobCancelledError,
    JobTimeoutError,
    ModelUnavailableError,
    IMAGE3D_TIMEOUT_SECONDS,
    get_default_model_id,
    get_sf3d_url,
)
from cad import router as cad_router, cad_lock
import catalog
import trimesh
import scan_import
import text3d
import printprep
from router import classify_intent

# Logging setup
logging.basicConfig(
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    level=logging.INFO
)
logger = logging.getLogger("meshforge.api")

app = FastAPI(
    title="3d.me Local AI Engine",
    description="Local TripoSR 3D Generation Engine for Apple Silicon Mac",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(cad_router)
app.include_router(catalog.router)
app.include_router(text3d.router, prefix="/text3d", tags=["text3d"])

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUTS_DIR = os.path.join(BASE_DIR, "outputs")
os.makedirs(OUTPUTS_DIR, exist_ok=True)

generator = TripoSRGenerator(output_dir=OUTPUTS_DIR)
image3d_registry = Image3DModelRegistry(execution_lock=cad_lock)
image3d_registry.register(
    TripoSRProvider(generator=generator, manager=TripoSRModelManager(), outputs_dir=OUTPUTS_DIR)
)
image3d_registry.register(SF3DProvider(outputs_dir=OUTPUTS_DIR))

# Single worker executor ensures only ONE inference job runs at a time
executor = ThreadPoolExecutor(max_workers=1)

# In-memory job state store
jobs: Dict[str, Dict[str, Any]] = {}
jobs_lock = threading.Lock()
active_cancel_events: Dict[str, threading.Event] = {}

ALLOWED_MIME_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp"
}
MAX_FILE_SIZE = 25 * 1024 * 1024  # 25MB
SF3D_MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


@app.on_event("startup")
def _startup_check_sf3d():
    """Logs a helpful non-blocking warning if SF3D service is not reachable."""
    try:
        sf3d = image3d_registry.get("sf3d")
        info = sf3d.health(is_busy=False)
        status = info.get("status")
        if status != "available":
            logger.warning(
                f"SF3D model check: status='{status}' ({info.get('reason')}). "
                f"TripoSR remains fully operational."
            )
        else:
            logger.info(f"SF3D microservice detected at {get_sf3d_url()} (device={info.get('device')}).")
    except Exception as exc:
        logger.warning(f"SF3D startup check notice (non-blocking): {exc}")


class JobResponse(BaseModel):
    job_id: str
    status: str
    progress: int = 0
    message: Optional[str] = None
    model_id: Optional[str] = None
    model_name: Optional[str] = None
    glb_url: Optional[str] = None
    download_url: Optional[str] = None
    generation_time: Optional[float] = None
    file_size: Optional[int] = None
    vertex_count: Optional[int] = None
    face_count: Optional[int] = None
    error: Optional[str] = None

class ScaleRequest(BaseModel):
    model_id: str
    axis: Optional[str] = "x"  # "x", "y", or "z"
    target_length_mm: Optional[float] = None
    scale_factor: Optional[float] = None

class CleanupRequest(BaseModel):
    remove_floating: bool = False
    floating_threshold_pct: float = Field(default=5.0, ge=0.1, le=50.0)
    fill_holes: bool = False
    center_and_ground: bool = False
    decimate: bool = False
    target_triangles: Optional[int] = Field(default=None, ge=10)

class ClassifyRequest(BaseModel):
    prompt: Optional[str] = ""
    image_base64: Optional[str] = None
    image_path: Optional[str] = None

@app.post("/route/classify")
async def route_classify(req: ClassifyRequest):
    img_b64 = req.image_base64
    if not img_b64 and req.image_path and os.path.exists(req.image_path):
        import base64
        with open(req.image_path, "rb") as f:
            img_b64 = base64.b64encode(f.read()).decode("utf-8")
    result = classify_intent(prompt=req.prompt, image_b64=img_b64)
    return result

@app.get("/health")
def health():
    device = "cpu"
    try:
        manager = TripoSRModelManager()
        device = getattr(manager, "device", "cpu")
    except Exception as exc:
        logger.warning(f"TripoSRModelManager health check warning: {exc}")

    is_busy = False
    sf3d_info: Dict[str, Any] = {"status": "unavailable", "reason": "not checked"}
    try:
        is_busy = image3d_registry.is_busy()
        sf3d_info = image3d_registry.get("sf3d").health(is_busy=is_busy)
    except Exception as exc:
        logger.warning(f"SF3D health check warning: {exc}")
        sf3d_info = {"status": "unavailable", "reason": str(exc)}

    return {
        "status": "ok",
        "service": "3d.me AI Engine",
        "model": "stabilityai/TripoSR",
        "device": device,
        "mps_available": device == "mps",
        "ready": True,
        "busy": is_busy,
        "sf3d": sf3d_info,
    }


def _validate_image_upload(content: bytes, filename: Optional[str], content_type: Optional[str], model_id: str) -> None:
    ext = os.path.splitext(filename or "")[1].lower()
    allowed_exts = {".png", ".jpg", ".jpeg", ".webp"}
    ctype = (content_type or "").lower()
    if ctype and ctype not in ALLOWED_MIME_TYPES and ext not in allowed_exts:
        raise HTTPException(
            status_code=415 if model_id == "sf3d" else 400,
            detail=f"Unsupported image type '{content_type}'. Allowed formats: PNG, JPG, JPEG, WEBP.",
        )
    if ext and ext not in allowed_exts and ctype not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported image extension '{ext}'. Allowed formats: PNG, JPG, JPEG, WEBP.",
        )
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    limit = SF3D_MAX_FILE_SIZE if model_id == "sf3d" else MAX_FILE_SIZE
    limit_mb = 10 if model_id == "sf3d" else 25
    if len(content) > limit:
        raise HTTPException(
            status_code=413 if model_id == "sf3d" else 400,
            detail=f"Image size ({len(content) / (1024*1024):.1f}MB) exceeds the {limit_mb}MB limit.",
        )


def _persist_image3d_record(meta: Dict[str, Any], quality: str) -> None:
    try:
        import storage

        storage.save_job_record(
            job_id=meta["job_id"],
            name=f"{meta.get('model_name', 'Image3D')}: {meta['job_id'][:8]}",
            source_type="image",
            status="completed",
            quality=quality,
            glb_src_path=meta.get("glb_path") or os.path.join(OUTPUTS_DIR, meta["glb_filename"]),
            file_size=meta.get("file_size"),
            vertex_count=meta.get("vertex_count"),
            face_count=meta.get("face_count"),
            generation_time=meta.get("generation_time"),
            model_id=meta.get("model_id"),
            model_name=meta.get("model_name"),
        )
    except Exception as st_err:
        logger.warning(f"Storage persist error: {st_err}")


@app.get("/image-to-3d/models")
def list_image_to_3d_models():
    """Lists registered Image -> 3D backends, options, and live availability."""
    return {
        "models": image3d_registry.list_models(),
        "default_model": get_default_model_id(),
        "busy": image3d_registry.is_busy(),
    }


@app.post("/image-to-3d")
async def image_to_3d_generate(
    request: Request,
    file: UploadFile = File(...),
    model: Optional[str] = Form(None),
    quality: str = Form("Standard"),
    texture_resolution: int = Form(1024),
    remesh: str = Form("none"),
    foreground_ratio: float = Form(0.85),
    response_format: str = Form("json"),
):
    """
    Unified Image -> 3D endpoint backed by Image3DModelRegistry.
    Defaults to TripoSR when `model` is omitted, enforces single-job mutual
    exclusion & unloading between models, 5-minute timeout, and client-disconnect cancel.
    """
    selected_model = (model or get_default_model_id() or "triposr").strip().lower()
    if selected_model not in ("triposr", "sf3d"):
        raise HTTPException(
            status_code=400,
            detail=f"Unknown model '{selected_model}'. Supported models: triposr, sf3d.",
        )

    content = await file.read()
    _validate_image_upload(content, file.filename, file.content_type, selected_model)

    job_id = str(uuid.uuid4())
    cancel_event = threading.Event()
    options: Dict[str, Any] = {
        "job_id": job_id,
        "filename": file.filename or "upload.png",
        "quality": quality,
        "texture_resolution": texture_resolution,
        "remesh": remesh,
        "foreground_ratio": foreground_ratio,
    }

    with jobs_lock:
        active_cancel_events[job_id] = cancel_event
        jobs[job_id] = {
            "job_id": job_id,
            "status": "processing",
            "progress": 10,
            "message": f"Generating 3D mesh with {selected_model.upper()}...",
            "model_id": selected_model,
            "model_name": "SF3D" if selected_model == "sf3d" else "TripoSR",
            "glb_url": None,
            "download_url": None,
            "generation_time": None,
            "file_size": None,
            "vertex_count": None,
            "face_count": None,
            "error": None,
        }

    def update_progress(percent: int, msg: str):
        with jobs_lock:
            if job_id in jobs:
                jobs[job_id]["progress"] = percent
                jobs[job_id]["message"] = msg

    async def watch_disconnect():
        while not cancel_event.is_set():
            if await request.is_disconnected():
                logger.info(f"Client disconnected during /image-to-3d job {job_id}; cancelling.")
                cancel_event.set()
                break
            await asyncio.sleep(0.25)

    watcher = asyncio.create_task(watch_disconnect())
    try:
        result = await asyncio.wait_for(
            asyncio.to_thread(
                image3d_registry.generate,
                content,
                options,
                selected_model,
                update_progress,
                cancel_event,
            ),
            timeout=IMAGE3D_TIMEOUT_SECONDS,
        )
        meta = result["metadata"]
        quality_label = (
            f"{meta.get('texture_resolution', 1024)}px{' / Remesh' if meta.get('remesh') == 'triangle' else ''}"
            if selected_model == "sf3d"
            else quality
        )

        with jobs_lock:
            jobs[job_id].update({
                "status": "completed",
                "progress": 100,
                "message": "3D GLB model generated successfully",
                "model_id": meta["model_id"],
                "model_name": meta["model_name"],
                "glb_url": f"/outputs/{meta['glb_filename']}",
                "download_url": f"/download/{job_id}",
                "generation_time": meta["generation_time"],
                "file_size": meta["file_size"],
                "vertex_count": meta["vertex_count"],
                "face_count": meta["face_count"],
                "error": None,
            })

        _persist_image3d_record(meta, quality_label)

        accept_header = (request.headers.get("accept") or "").lower()
        if response_format.strip().lower() == "glb" or accept_header == "model/gltf-binary":
            return Response(
                content=result["glb_bytes"],
                media_type="model/gltf-binary",
                headers={
                    "Content-Disposition": f'attachment; filename="3dme-{job_id[:8]}.glb"',
                    "X-Job-Id": job_id,
                    "X-Model-Id": meta["model_id"],
                    "X-Generation-Time": str(meta["generation_time"]),
                },
            )

        return {
            "status": "completed",
            "job_id": job_id,
            "model": meta["model_id"],
            "model_id": meta["model_id"],
            "model_name": meta["model_name"],
            "glb_url": f"/outputs/{meta['glb_filename']}",
            "download_url": f"/download/{job_id}",
            "generation_time": meta["generation_time"],
            "file_size": meta["file_size"],
            "vertex_count": meta["vertex_count"],
            "face_count": meta["face_count"],
            "metadata": {k: v for k, v in meta.items() if k != "glb_path"},
        }
    except asyncio.TimeoutError:
        cancel_event.set()
        err_msg = "3D generation timed out after 5 minutes."
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": err_msg, "message": "Timed out."})
        raise HTTPException(status_code=504, detail={"code": "timeout", "message": err_msg})
    except JobCancelledError:
        err_msg = "3D generation cancelled."
        with jobs_lock:
            jobs[job_id].update({"status": "cancelled", "progress": 0, "error": err_msg, "message": "Cancelled."})
        raise HTTPException(status_code=499, detail={"code": "cancelled", "message": err_msg})
    except JobTimeoutError as te:
        cancel_event.set()
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": str(te), "message": "Timed out."})
        raise HTTPException(status_code=504, detail={"code": "timeout", "message": str(te)})
    except ModelUnavailableError as mue:
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": str(mue), "message": "Model unavailable."})
        raise HTTPException(status_code=mue.status_code, detail={"code": mue.code, "message": str(mue)})
    except MemoryError as me:
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": str(me), "message": "Out of memory."})
        raise HTTPException(status_code=507, detail={"code": "out_of_memory", "message": str(me)})
    except ValueError as ve:
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": str(ve), "message": "Invalid input."})
        raise HTTPException(status_code=400, detail={"code": "bad_request", "message": str(ve)})
    except GenerationError as ge:
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": str(ge), "message": "Generation failed."})
        raise HTTPException(status_code=422, detail={"code": "generation_error", "message": str(ge)})
    except Exception as e:
        logger.error(f"/image-to-3d job {job_id} unexpected error: {e}", exc_info=True)
        err_msg = f"3D mesh generation failed: {e}"
        with jobs_lock:
            jobs[job_id].update({"status": "failed", "progress": 0, "error": err_msg, "message": "Generation failed."})
        raise HTTPException(status_code=500, detail={"code": "internal_error", "message": err_msg})
    finally:
        watcher.cancel()
        with jobs_lock:
            active_cancel_events.pop(job_id, None)


def run_generation_task(
    job_id: str,
    image_bytes: bytes,
    filename: str,
    quality: str,
    model_id: str = "triposr",
    texture_resolution: int = 1024,
    remesh: str = "none",
    foreground_ratio: float = 0.85,
):
    logger.info(f"Starting job {job_id} with model={model_id}, quality={quality}")

    def update_progress(percent: int, msg: str):
        with jobs_lock:
            if job_id in jobs:
                jobs[job_id]["progress"] = percent
                jobs[job_id]["message"] = msg
                if percent < 100:
                    jobs[job_id]["status"] = "processing"

    cancel_event = active_cancel_events.get(job_id) or threading.Event()
    options = {
        "job_id": job_id,
        "filename": filename,
        "quality": quality,
        "texture_resolution": texture_resolution,
        "remesh": remesh,
        "foreground_ratio": foreground_ratio,
    }

    try:
        with jobs_lock:
            jobs[job_id]["status"] = "processing"
            jobs[job_id]["progress"] = 5
            jobs[job_id]["message"] = "Initializing generation pipeline..."

        result = image3d_registry.generate(
            image_bytes=image_bytes,
            options=options,
            model_id=model_id,
            progress_callback=update_progress,
            cancel_event=cancel_event,
        )
        meta = result["metadata"]

        with jobs_lock:
            jobs[job_id].update({
                "status": "completed",
                "progress": 100,
                "message": "3D GLB model generated successfully",
                "model_id": meta["model_id"],
                "model_name": meta["model_name"],
                "glb_url": f"/outputs/{meta['glb_filename']}",
                "download_url": f"/download/{job_id}",
                "generation_time": meta["generation_time"],
                "file_size": meta["file_size"],
                "vertex_count": meta["vertex_count"],
                "face_count": meta["face_count"],
                "error": None
            })

        _persist_image3d_record(meta, quality)
        logger.info(f"Job {job_id} ({meta['model_name']}) completed successfully in {meta['generation_time']}s")

    except JobCancelledError:
        with jobs_lock:
            jobs[job_id].update({
                "status": "cancelled",
                "progress": 0,
                "error": "Generation cancelled.",
                "message": "Cancelled."
            })
    except ModelUnavailableError as mue:
        with jobs_lock:
            jobs[job_id].update({
                "status": "failed",
                "progress": 0,
                "error": str(mue),
                "message": "Model unavailable."
            })
    except GenerationError as ge:
        logger.error(f"Job {job_id} failed with user-facing error: {ge}")
        with jobs_lock:
            jobs[job_id].update({
                "status": "failed",
                "progress": 0,
                "error": str(ge),
                "message": "Generation failed."
            })
    except Exception as e:
        logger.error(f"Job {job_id} unexpected failure: {e}", exc_info=True)
        with jobs_lock:
            jobs[job_id].update({
                "status": "failed",
                "progress": 0,
                "error": "An internal error occurred during 3D mesh generation. Please check the input image.",
                "message": "Generation failed."
            })
    finally:
        with jobs_lock:
            active_cancel_events.pop(job_id, None)

@app.post("/generate", response_model=JobResponse)
async def generate(
    file: UploadFile = File(...),
    quality: str = Form("Standard"),
    model: Optional[str] = Form(None),
    texture_resolution: int = Form(1024),
    remesh: str = Form("none"),
    foreground_ratio: float = Form(0.85),
):
    selected_model = (model or "triposr").strip().lower()
    if selected_model not in ("triposr", "sf3d"):
        raise HTTPException(status_code=400, detail=f"Unknown model '{selected_model}'.")

    content = await file.read()
    _validate_image_upload(content, file.filename, file.content_type, selected_model)

    job_id = str(uuid.uuid4())
    cancel_event = threading.Event()

    with jobs_lock:
        active_cancel_events[job_id] = cancel_event
        jobs[job_id] = {
            "job_id": job_id,
            "status": "queued",
            "progress": 0,
            "message": "Job queued for local processing...",
            "model_id": selected_model,
            "model_name": "SF3D" if selected_model == "sf3d" else "TripoSR",
            "glb_url": None,
            "download_url": None,
            "generation_time": None,
            "file_size": None,
            "vertex_count": None,
            "face_count": None,
            "error": None
        }

    # Dispatch to background thread pool (processed sequentially 1 at a time)
    executor.submit(
        run_generation_task,
        job_id,
        content,
        file.filename or "upload.png",
        quality,
        selected_model,
        texture_resolution,
        remesh,
        foreground_ratio,
    )

    return jobs[job_id]


@app.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str):
    with jobs_lock:
        ev = active_cancel_events.get(job_id)
        if ev is not None:
            ev.set()
            if job_id in jobs and jobs[job_id].get("status") in ("queued", "processing"):
                jobs[job_id]["status"] = "cancelled"
                jobs[job_id]["message"] = "Cancelling..."
            return {"status": "cancelling", "job_id": job_id}
        if job_id not in jobs:
            raise HTTPException(status_code=404, detail="Job not found")
        return {"status": jobs[job_id].get("status", "unknown"), "job_id": job_id}

@app.get("/jobs/{job_id}", response_model=JobResponse)
def get_job_status(job_id: str):
    with jobs_lock:
        if job_id not in jobs:
            raise HTTPException(status_code=404, detail="Job not found")
        return jobs[job_id]

@app.get("/download/{job_id}")
def download_model(job_id: str):
    with jobs_lock:
        job = jobs.get(job_id)
        if not job or job.get("status") != "completed":
            raise HTTPException(status_code=404, detail="Model not ready or job failed")
    
    glb_path = os.path.join(OUTPUTS_DIR, f"{job_id}.glb")
    if not os.path.exists(glb_path):
        raise HTTPException(status_code=404, detail="Model file not found on disk")
        
    return FileResponse(
        path=glb_path,
        media_type="model/gltf-binary",
        filename=f"3dme-{job_id[:8]}.glb"
    )

@app.get("/outputs/{filename}")
def get_output_file(filename: str):
    safe_filename = os.path.basename(filename)
    file_path = os.path.join(OUTPUTS_DIR, safe_filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    media_type = "model/gltf-binary"
    if safe_filename.endswith(".stl"):
        media_type = "model/stl"
    elif safe_filename.endswith(".obj"):
        media_type = "text/plain"
    elif safe_filename.endswith(".png"):
        media_type = "image/png"
    elif safe_filename.endswith(".jpg") or safe_filename.endswith(".jpeg"):
        media_type = "image/jpeg"
    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=safe_filename
    )

@app.get("/models/decimate/status")
def get_decimate_status():
    """Reports status and engine availability for mesh decimation."""
    return scan_import.get_decimation_status()

@app.post("/models/import")
async def import_scan_model(file: UploadFile = File(...)):
    """
    Imports a 3D scan or mesh file (.glb, .gltf, .obj, .stl; max 100 MB).
    Computes geometric stats, watertightness, loose components, and units suspicion.
    Stores the imported mesh in outputs/ as a GLB.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    content = await file.read()
    try:
        mesh = scan_import.load_and_validate_mesh(content, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to load scan mesh: {e}", exc_info=True)
        raise HTTPException(status_code=400, detail=f"Failed to parse 3D mesh: {e}")

    scan_id = f"scan_{uuid.uuid4().hex[:10]}"
    output_glb = os.path.join(OUTPUTS_DIR, f"{scan_id}.glb")
    orig_glb = os.path.join(OUTPUTS_DIR, f"{scan_id}_orig.glb")

    try:
        mesh.export(output_glb)
        mesh.export(orig_glb)
    except Exception as e:
        logger.error(f"Failed to export imported GLB: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to save imported model: {e}")

    stats = scan_import.compute_mesh_stats(mesh)
    units_suspected, suggested_factor, unit_hint = scan_import.detect_units(mesh)
    file_size = os.path.getsize(output_glb)

    with jobs_lock:
        jobs[scan_id] = {
            "job_id": scan_id,
            "status": "completed",
            "progress": 100,
            "message": f"Scan '{file.filename}' imported successfully",
            "glb_url": f"/outputs/{scan_id}.glb",
            "download_url": f"/outputs/{scan_id}.glb",
            "generation_time": 0.0,
            "file_size": file_size,
            "vertex_count": stats["vertices"],
            "face_count": stats["triangles"],
            "name": file.filename,
            "tag": "scan",
        }

    return {
        "status": "success",
        "id": scan_id,
        "job_id": scan_id,
        "name": file.filename,
        "tag": "scan",
        "glb_url": f"/outputs/{scan_id}.glb",
        "download_url": f"/outputs/{scan_id}.glb",
        "file_size": file_size,
        "stats": stats,
        "units_suspected": units_suspected,
        "suggested_scale_factor": suggested_factor,
        "unit_hint": unit_hint,
        "warning": "Scans are surface models. Use CAD mode for parts with exact holes and mating surfaces."
    }

@app.post("/models/{model_id}/cleanup")
def cleanup_model(model_id: str, req: CleanupRequest):
    """
    Applies cleanup tools (remove floating components, fill holes, center and ground, decimate)
    to a COPY of the model, keeping the original untouched.
    Exports GLB, STL, and OBJ formats.
    """
    safe_id = os.path.basename(model_id.replace(".glb", ""))
    orig_path = os.path.join(OUTPUTS_DIR, f"{safe_id}_orig.glb")
    if not os.path.exists(orig_path):
        orig_path = os.path.join(OUTPUTS_DIR, f"{safe_id}.glb")

    if not os.path.exists(orig_path):
        raise HTTPException(status_code=404, detail=f"Model '{safe_id}' not found.")

    try:
        orig_mesh = trimesh.load(orig_path, force="mesh")
        if isinstance(orig_mesh, trimesh.Scene):
            orig_mesh = trimesh.util.concatenate([g for g in orig_mesh.geometry.values() if isinstance(g, trimesh.Trimesh)])
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not load model geometry: {e}")

    before_stats = scan_import.compute_mesh_stats(orig_mesh)

    try:
        cleaned_mesh, logs = scan_import.apply_cleanup(
            original_mesh=orig_mesh,
            remove_floating=req.remove_floating,
            floating_threshold_pct=req.floating_threshold_pct,
            fill_holes=req.fill_holes,
            center_and_ground=req.center_and_ground,
            decimate=req.decimate,
            target_triangles=req.target_triangles
        )
    except Exception as e:
        logger.error(f"Cleanup processing failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Cleanup failed: {e}")

    cleaned_id = f"{safe_id}_cleaned"
    out_glb = os.path.join(OUTPUTS_DIR, f"{cleaned_id}.glb")
    out_stl = os.path.join(OUTPUTS_DIR, f"{cleaned_id}.stl")
    out_obj = os.path.join(OUTPUTS_DIR, f"{cleaned_id}.obj")

    try:
        cleaned_mesh.export(out_glb)
        cleaned_mesh.export(out_stl)
        cleaned_mesh.export(out_obj)
    except Exception as e:
        logger.error(f"Failed to export cleaned formats: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to export cleaned files: {e}")

    after_stats = scan_import.compute_mesh_stats(cleaned_mesh)
    file_size = os.path.getsize(out_glb)

    with jobs_lock:
        jobs[cleaned_id] = {
            "job_id": cleaned_id,
            "status": "completed",
            "progress": 100,
            "message": "Scan cleanup completed",
            "glb_url": f"/outputs/{cleaned_id}.glb",
            "download_url": f"/outputs/{cleaned_id}.glb",
            "generation_time": 0.0,
            "file_size": file_size,
            "vertex_count": after_stats["vertices"],
            "face_count": after_stats["triangles"],
            "name": f"{safe_id} (Cleaned)",
            "tag": "scan",
        }

    return {
        "status": "success",
        "original_id": safe_id,
        "cleaned_id": cleaned_id,
        "glb_url": f"/outputs/{cleaned_id}.glb",
        "stl_url": f"/outputs/{cleaned_id}.stl",
        "obj_url": f"/outputs/{cleaned_id}.obj",
        "download_url": f"/outputs/{cleaned_id}.glb",
        "file_size": file_size,
        "before_stats": before_stats,
        "after_stats": after_stats,
        "changes": logs,
        "warning": "Scans are surface models. Use CAD mode for parts with exact holes and mating surfaces."
    }

@app.post("/models/scale")
def scale_model(req: ScaleRequest):
    """
    Applies uniform trimesh scaling to a copy of a GLB model based on a measured real-world length
    along a specific axis (X, Y, or Z). Original model remains completely untouched.
    """
    import trimesh
    safe_id = os.path.basename(req.model_id.replace(".glb", ""))
    input_path = os.path.join(OUTPUTS_DIR, f"{safe_id}.glb")
    if not os.path.exists(input_path):
        raise HTTPException(status_code=404, detail=f"Model '{safe_id}.glb' not found.")

    try:
        scene_or_mesh = trimesh.load(input_path)
        extents = scene_or_mesh.extents

        if req.scale_factor is not None and req.scale_factor > 0:
            scale_factor = float(req.scale_factor)
            axis = "uniform"
            target_length = round(float(extents[0] * scale_factor), 2)
        else:
            if req.target_length_mm is None or req.target_length_mm <= 0:
                raise HTTPException(status_code=400, detail="Target length must be greater than 0 mm.")
            axis = (req.axis or "x").lower().strip()
            axis_idx = {"x": 0, "y": 1, "z": 2}.get(axis)
            if axis_idx is None:
                raise HTTPException(status_code=400, detail="Axis must be 'x', 'y', or 'z'.")
            curr_len = float(extents[axis_idx])
            if curr_len < 1e-6:
                raise HTTPException(status_code=400, detail="Current model extent along selected axis is near zero.")
            scale_factor = float(req.target_length_mm) / curr_len
            target_length = req.target_length_mm

        scaled_obj = scene_or_mesh.copy()
        scaled_obj.apply_scale(scale_factor)

        scaled_id = f"{safe_id}_scaled"
        output_path = os.path.join(OUTPUTS_DIR, f"{scaled_id}.glb")
        scaled_obj.export(output_path)

        new_extents = scaled_obj.extents
        dims = [round(float(new_extents[0]), 2), round(float(new_extents[1]), 2), round(float(new_extents[2]), 2)]

        return {
            "status": "success",
            "original_model_id": safe_id,
            "scaled_model_id": scaled_id,
            "scale_factor": round(scale_factor, 6),
            "axis": axis,
            "target_length_mm": target_length,
            "dimensions": {"length": dims[0], "width": dims[1], "height": dims[2]},
            "dimensions_list": dims,
            "glb_url": f"/outputs/{scaled_id}.glb",
            "download_url": f"/outputs/{scaled_id}.glb",
            "warning": "Generated from one photo. Shape is approximate. Not for mating surfaces."
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error scaling model {safe_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to scale model: {e}")


@app.post("/models/{model_id}/export-stl")
def export_model_stl(model_id: str):
    """Converts a generated GLB model into a binary STL for 3D printing."""
    import storage

    safe_id = os.path.basename(model_id.replace(".glb", "").replace(".stl", ""))
    input_path = os.path.join(OUTPUTS_DIR, f"{safe_id}.glb")
    if not os.path.exists(input_path):
        alt_path = os.path.join(storage.MODELS_DIR, f"{safe_id}.glb")
        if os.path.exists(alt_path):
            input_path = alt_path

    if not os.path.exists(input_path):
        raise HTTPException(status_code=404, detail=f"Model '{safe_id}.glb' not found.")

    try:
        loaded = trimesh.load(input_path)
        if isinstance(loaded, trimesh.Scene):
            geoms = [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
            if not geoms:
                raise HTTPException(status_code=400, detail="No mesh geometry found in GLB.")
            mesh = trimesh.util.concatenate(geoms)
        elif isinstance(loaded, trimesh.Trimesh):
            mesh = loaded
        else:
            raise HTTPException(status_code=400, detail="Unsupported mesh geometry for STL export.")

        stl_filename = f"{safe_id}.stl"
        stl_path = os.path.join(OUTPUTS_DIR, stl_filename)
        printprep.export_stl(mesh, stl_path)

        try:
            rec = storage.get_job_record(safe_id)
            if rec:
                storage.save_job_record(
                    job_id=safe_id,
                    name=rec.get("name"),
                    source_type=rec.get("source_type", "image"),
                    status="completed",
                    quality=rec.get("quality", "Standard"),
                    stl_src_path=stl_path,
                    model_id=rec.get("model_id"),
                    model_name=rec.get("model_name"),
                )
        except Exception as st_err:
            logger.debug(f"Optional storage STL update notice: {st_err}")

        return {
            "status": "success",
            "model_id": safe_id,
            "stl_filename": stl_filename,
            "stl_url": f"/outputs/{stl_filename}",
            "download_url": f"/outputs/{stl_filename}",
            "file_size": os.path.getsize(stl_path),
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error converting {safe_id} to STL: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to convert to STL: {e}")


# ==========================================
# Local Storage Endpoints (~/.3dme)
# ==========================================

@app.get("/storage/jobs")
def list_stored_jobs(status: Optional[str] = None):
    import storage
    return storage.list_jobs(status=status)

@app.get("/storage/models")
def list_stored_models():
    import storage
    return storage.list_jobs(status="completed")

@app.get("/storage/jobs/{job_id}")
def get_stored_job(job_id: str):
    import storage
    rec = storage.get_job_record(job_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Job not found in local storage")
    return rec

@app.delete("/storage/jobs/{job_id}")
def delete_stored_job(job_id: str):
    import storage
    success = storage.delete_job_record(job_id)
    if not success:
        raise HTTPException(status_code=404, detail="Job not found in local storage")
    return {"status": "success", "message": f"Job {job_id} deleted"}

@app.get("/storage/files/{filename}")
def get_stored_file(filename: str):
    import storage
    safe_fn = os.path.basename(filename)
    path = os.path.join(storage.MODELS_DIR, safe_fn)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail=f"File {safe_fn} not found in ~/.3dme/models/")
    media = "model/gltf-binary"
    if safe_fn.endswith(".stl"):
        media = "model/stl"
    elif safe_fn.endswith(".3mf"):
        media = "application/vnd.ms-package.3dmanufacturing-3dmodel+xml"
    return FileResponse(path, media_type=media, filename=safe_fn)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=False)