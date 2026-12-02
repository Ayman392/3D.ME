"""
image3d_registry.py  (replacement for the module missing from the repo)

Registry of Image -> 3D backends used by app.py:

    * TripoSRProvider  - local TripoSR via TripoSRGenerator
    * SF3DProvider     - optional Stable Fast 3D HTTP microservice

The registry guarantees only one job runs at a time (shared execution lock,
the same lock the CAD routes use) and unloads the previously used model when
the caller switches models.
"""

import logging
import os
import threading
import time
import uuid
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger("meshforge.image3d")

IMAGE3D_TIMEOUT_SECONDS = 300  # 5 minutes
SUPPORTED_MODELS = ("triposr", "sf3d")

ProgressCallback = Callable[[int, str], None]


# --------------------------------------------------------------------------- #
# Errors
# --------------------------------------------------------------------------- #
class JobCancelledError(Exception):
    """The job was cancelled (client disconnect, cancel endpoint, timeout)."""


class JobTimeoutError(Exception):
    """The job could not start or finish within the allowed time."""


class ModelUnavailableError(Exception):
    """The requested backend cannot be used right now."""

    def __init__(self, message: str, status_code: int = 503, code: str = "model_unavailable"):
        super().__init__(message)
        self.status_code = status_code
        self.code = code


# --------------------------------------------------------------------------- #
# Config helpers
# --------------------------------------------------------------------------- #
def get_default_model_id() -> str:
    value = (os.environ.get("DEFAULT_IMAGE3D_MODEL") or "triposr").strip().lower()
    return value if value in SUPPORTED_MODELS else "triposr"


def get_sf3d_url() -> str:
    return (os.environ.get("SF3D_URL") or "http://127.0.0.1:8001").rstrip("/")


def _check_cancel(cancel_event: Optional[threading.Event]) -> None:
    if cancel_event is not None and cancel_event.is_set():
        raise JobCancelledError("Generation cancelled.")


# --------------------------------------------------------------------------- #
# Providers
# --------------------------------------------------------------------------- #
class BaseProvider:
    model_id = ""
    model_name = ""
    description = ""

    def health(self, is_busy: bool = False) -> Dict[str, Any]:
        raise NotImplementedError

    def info(self, is_busy: bool = False) -> Dict[str, Any]:
        h = self.health(is_busy=is_busy)
        return {
            "id": self.model_id,
            "name": self.model_name,
            "description": self.description,
            "status": h.get("status"),
            "available": h.get("status") == "available",
            "reason": h.get("reason"),
        }

    def unload(self) -> None:
        """Free memory held by this backend. Default: nothing to free."""

    def generate(
        self,
        image_bytes: bytes,
        options: Dict[str, Any],
        progress_callback: Optional[ProgressCallback],
        cancel_event: Optional[threading.Event],
    ) -> Dict[str, Any]:
        raise NotImplementedError


class TripoSRProvider(BaseProvider):
    model_id = "triposr"
    model_name = "TripoSR"
    description = "Local image-to-3D reconstruction (runs on your machine)."

    def __init__(self, generator, manager, outputs_dir: str):
        self.generator = generator
        self.manager = manager
        self.outputs_dir = outputs_dir
        os.makedirs(self.outputs_dir, exist_ok=True)

    def health(self, is_busy: bool = False) -> Dict[str, Any]:
        return {
            "status": "busy" if is_busy else "available",
            "reason": None,
            "device": getattr(self.manager, "device", "cpu"),
        }

    def info(self, is_busy: bool = False) -> Dict[str, Any]:
        data = super().info(is_busy=is_busy)
        # TripoSR is always selectable; a running job just makes it queue.
        data["available"] = True
        return data

    def unload(self) -> None:
        try:
            self.manager.model = None
            self.manager.release_memory()
        except Exception as exc:  # pragma: no cover - best effort
            logger.warning(f"TripoSR unload notice: {exc}")

    def generate(self, image_bytes, options, progress_callback, cancel_event):
        job_id = options.get("job_id") or str(uuid.uuid4())
        quality = options.get("quality") or "Standard"
        filename = options.get("filename") or "upload.png"
        ext = os.path.splitext(filename)[1].lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp"):
            ext = ".png"

        input_path = os.path.join(self.outputs_dir, f"input_{job_id}{ext}")
        with open(input_path, "wb") as fh:
            fh.write(image_bytes)

        def _progress(percent: int, message: str) -> None:
            # Raising here aborts the pipeline between its steps.
            _check_cancel(cancel_event)
            if progress_callback:
                progress_callback(percent, message)

        started = time.time()
        try:
            _check_cancel(cancel_event)
            result = self.generator.process(
                job_id=job_id,
                input_image_path=input_path,
                quality=quality,
                progress_callback=_progress,
            )
        finally:
            try:
                os.remove(input_path)
            except OSError:
                pass

        _check_cancel(cancel_event)
        glb_path = result["glb_path"]
        with open(glb_path, "rb") as fh:
            glb_bytes = fh.read()

        metadata = {
            "job_id": job_id,
            "model_id": self.model_id,
            "model_name": self.model_name,
            "glb_filename": result["glb_filename"],
            "glb_path": glb_path,
            "file_size": result.get("file_size", len(glb_bytes)),
            "vertex_count": result.get("vertex_count"),
            "face_count": result.get("face_count"),
            "generation_time": result.get("generation_time", round(time.time() - started, 2)),
            "device": result.get("device"),
            "quality": quality,
            "texture_resolution": options.get("texture_resolution", 1024),
            "remesh": options.get("remesh", "none"),
        }
        return {"glb_bytes": glb_bytes, "metadata": metadata}


class SF3DProvider(BaseProvider):
    """
    Stable Fast 3D lives in a separate microservice (SF3D_URL).
    Expected endpoints: GET /health and POST /generate (multipart `file`,
    returns GLB bytes). If the service is not running this backend reports
    itself as unavailable and TripoSR keeps working.
    """

    model_id = "sf3d"
    model_name = "SF3D"
    description = "Stable Fast 3D (optional separate service, needs Hugging Face access)."

    def __init__(self, outputs_dir: str):
        self.outputs_dir = outputs_dir
        os.makedirs(self.outputs_dir, exist_ok=True)

    def health(self, is_busy: bool = False) -> Dict[str, Any]:
        url = get_sf3d_url()
        try:
            import httpx

            resp = httpx.get(f"{url}/health", timeout=1.5)
            resp.raise_for_status()
            try:
                payload = resp.json()
            except Exception:
                payload = {}
            return {
                "status": "busy" if is_busy else "available",
                "reason": None,
                "device": payload.get("device"),
                "url": url,
            }
        except Exception as exc:
            return {
                "status": "unavailable",
                "reason": f"SF3D service not reachable at {url} ({type(exc).__name__})",
                "device": None,
                "url": url,
            }

    def generate(self, image_bytes, options, progress_callback, cancel_event):
        job_id = options.get("job_id") or str(uuid.uuid4())
        if self.health().get("status") == "unavailable":
            raise ModelUnavailableError(
                f"SF3D service is not running at {get_sf3d_url()}. Use TripoSR instead.",
                status_code=503,
                code="sf3d_unavailable",
            )
        import httpx

        _check_cancel(cancel_event)
        if progress_callback:
            progress_callback(20, "Sending image to SF3D service...")

        started = time.time()
        try:
            resp = httpx.post(
                f"{get_sf3d_url()}/generate",
                files={"file": (options.get("filename") or "upload.png", image_bytes)},
                data={
                    "texture_resolution": str(options.get("texture_resolution", 1024)),
                    "remesh": str(options.get("remesh", "none")),
                    "foreground_ratio": str(options.get("foreground_ratio", 0.85)),
                },
                timeout=IMAGE3D_TIMEOUT_SECONDS,
            )
        except httpx.TimeoutException as exc:
            raise JobTimeoutError("SF3D generation timed out.") from exc
        except httpx.HTTPError as exc:
            raise ModelUnavailableError(f"SF3D request failed: {exc}", code="sf3d_unavailable") from exc

        if resp.status_code >= 400:
            raise ModelUnavailableError(
                f"SF3D service returned HTTP {resp.status_code}.",
                status_code=502,
                code="sf3d_error",
            )

        _check_cancel(cancel_event)
        glb_bytes = resp.content
        glb_filename = f"{job_id}.glb"
        glb_path = os.path.join(self.outputs_dir, glb_filename)
        with open(glb_path, "wb") as fh:
            fh.write(glb_bytes)

        vertex_count = face_count = None
        try:
            import trimesh

            loaded = trimesh.load(glb_path)
            geoms = list(loaded.geometry.values()) if hasattr(loaded, "geometry") else [loaded]
            vertex_count = int(sum(len(g.vertices) for g in geoms))
            face_count = int(sum(len(g.faces) for g in geoms))
        except Exception as exc:
            logger.warning(f"SF3D mesh stats unavailable: {exc}")

        if progress_callback:
            progress_callback(100, "Completed!")

        metadata = {
            "job_id": job_id,
            "model_id": self.model_id,
            "model_name": self.model_name,
            "glb_filename": glb_filename,
            "glb_path": glb_path,
            "file_size": len(glb_bytes),
            "vertex_count": vertex_count,
            "face_count": face_count,
            "generation_time": round(time.time() - started, 2),
            "texture_resolution": options.get("texture_resolution", 1024),
            "remesh": options.get("remesh", "none"),
        }
        return {"glb_bytes": glb_bytes, "metadata": metadata}


# --------------------------------------------------------------------------- #
# Registry
# --------------------------------------------------------------------------- #
class Image3DModelRegistry:
    def __init__(self, execution_lock: Optional[threading.Lock] = None):
        self._providers: Dict[str, BaseProvider] = {}
        self._lock = execution_lock or threading.Lock()
        self._last_model_id: Optional[str] = None

    def register(self, provider: BaseProvider) -> None:
        self._providers[provider.model_id] = provider

    def get(self, model_id: str) -> BaseProvider:
        provider = self._providers.get((model_id or "").strip().lower())
        if provider is None:
            raise ModelUnavailableError(
                f"Unknown model '{model_id}'.", status_code=400, code="unknown_model"
            )
        return provider

    def is_busy(self) -> bool:
        return self._lock.locked()

    def list_models(self) -> List[Dict[str, Any]]:
        busy = self.is_busy()
        return [p.info(is_busy=busy) for p in self._providers.values()]

    def generate(
        self,
        image_bytes: bytes,
        options: Optional[Dict[str, Any]] = None,
        model_id: Optional[str] = None,
        progress_callback: Optional[ProgressCallback] = None,
        cancel_event: Optional[threading.Event] = None,
    ) -> Dict[str, Any]:
        options = dict(options or {})
        provider = self.get(model_id or get_default_model_id())

        # Wait for the execution slot (one heavy job at a time).
        deadline = time.time() + IMAGE3D_TIMEOUT_SECONDS
        while not self._lock.acquire(timeout=0.25):
            _check_cancel(cancel_event)
            if time.time() > deadline:
                raise JobTimeoutError("Timed out waiting for another job to finish.")

        try:
            _check_cancel(cancel_event)

            # Switching models: free the previous one first.
            if self._last_model_id and self._last_model_id != provider.model_id:
                previous = self._providers.get(self._last_model_id)
                if previous is not None:
                    logger.info(f"Unloading {previous.model_id} before running {provider.model_id}")
                    previous.unload()
            self._last_model_id = provider.model_id

            return provider.generate(image_bytes, options, progress_callback, cancel_event)
        finally:
            self._lock.release()
