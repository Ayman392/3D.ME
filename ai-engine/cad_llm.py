"""
cad_llm.py - Unified Server-Side Cloud LLM & Vision Router for 3d.me.

Supports:
- Google Gemini API (Google AI Studio Free Tier, multimodal image + text)
- Anthropic Claude API (optional when key supplied, multimodal image + text)

All API keys remain strictly server-side (~/.3dme/cad_llm.json or environment/.env);
status endpoints expose only boolean `*_configured` flags.
"""

import base64
import json
import logging
import mimetypes
import os
from typing import Any, Dict, List, Optional

import httpx

import cad_config

logger = logging.getLogger("3dme.cad.llm")

DOT_3DME_DIR = os.path.expanduser("~/.3dme")
LLM_CONFIG_PATH = os.path.join(DOT_3DME_DIR, "cad_llm.json")


def _read_dotenv_fallback() -> Dict[str, str]:
    """Reads .env / .env.local from repo root in case uvicorn was started without sourcing."""
    vals: Dict[str, str] = {}
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for fname in (".env", ".env.local"):
        p = os.path.join(repo_root, fname)
        if not os.path.exists(p):
            continue
        try:
            with open(p, "r", encoding="utf-8") as f:
                for line in f:
                    s = line.strip()
                    if not s or s.startswith("#") or "=" not in s:
                        continue
                    k, v = s.split("=", 1)
                    v_clean = v.strip().strip('"').strip("'")
                    if v_clean:
                        vals[k.strip()] = v_clean
        except Exception:
            pass
    return vals


def load_stored_config() -> Dict[str, Any]:
    cfg: Dict[str, Any] = {
        "provider": os.getenv("CAD_LLM_PROVIDER", "auto").strip().lower() or "auto",
        "gemini_model": os.getenv("GEMINI_MODEL", cad_config.DEFAULT_GEMINI_MODEL),
        "anthropic_model": os.getenv("ANTHROPIC_MODEL", cad_config.DEFAULT_ANTHROPIC_MODEL),
        "gemini_api_key": "",
        "anthropic_api_key": "",
    }
    if os.path.exists(LLM_CONFIG_PATH):
        try:
            with open(LLM_CONFIG_PATH, "r", encoding="utf-8") as f:
                saved = json.load(f)
            if isinstance(saved, dict):
                for k in cfg:
                    if saved.get(k):
                        cfg[k] = str(saved[k]).strip()
        except Exception as e:
            logger.warning(f"Could not read {LLM_CONFIG_PATH}: {e}")

    dotenv = _read_dotenv_fallback()
    if not cfg["gemini_api_key"]:
        cfg["gemini_api_key"] = (
            os.getenv("GEMINI_API_KEY")
            or os.getenv("GOOGLE_API_KEY")
            or dotenv.get("GEMINI_API_KEY")
            or dotenv.get("GOOGLE_API_KEY")
            or ""
        ).strip()
    if not cfg["anthropic_api_key"]:
        cfg["anthropic_api_key"] = (
            os.getenv("ANTHROPIC_API_KEY")
            or dotenv.get("ANTHROPIC_API_KEY")
            or ""
        ).strip()
    if cfg["provider"] not in ("auto", "gemini", "anthropic"):
        cfg["provider"] = "auto"
    if cfg["gemini_model"] in ("gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite", "gemini-3.8-flash", ""):
        cfg["gemini_model"] = cad_config.DEFAULT_GEMINI_MODEL
    elif cfg["gemini_model"] == "gemini-2.5-pro":
        cfg["gemini_model"] = "gemini-3.1-pro-preview"
    return cfg


def save_stored_config(updates: Dict[str, Any]) -> Dict[str, Any]:
    os.makedirs(DOT_3DME_DIR, exist_ok=True)
    current = load_stored_config()
    if "provider" in updates and updates["provider"] in ("auto", "gemini", "anthropic"):
        current["provider"] = updates["provider"]
    if updates.get("gemini_model"):
        current["gemini_model"] = str(updates["gemini_model"]).strip()
    if updates.get("anthropic_model"):
        current["anthropic_model"] = str(updates["anthropic_model"]).strip()
    if "gemini_api_key" in updates and updates["gemini_api_key"] is not None:
        val = str(updates["gemini_api_key"]).strip()
        if val == "__CLEAR__":
            current["gemini_api_key"] = ""
        elif val:
            current["gemini_api_key"] = val
    if "anthropic_api_key" in updates and updates["anthropic_api_key"] is not None:
        val = str(updates["anthropic_api_key"]).strip()
        if val == "__CLEAR__":
            current["anthropic_api_key"] = ""
        elif val:
            current["anthropic_api_key"] = val

    with open(LLM_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(current, f, indent=2)
    try:
        os.chmod(LLM_CONFIG_PATH, 0o600)
    except Exception:
        pass
    return get_llm_status()


def resolve_effective_provider(requested: Optional[str] = None, inline_api_key: Optional[str] = None) -> str:
    cfg = load_stored_config()
    req = (requested or cfg["provider"] or "auto").strip().lower()
    if req not in ("auto", "gemini", "anthropic"):
        req = "auto"
    if req == "auto":
        if cfg["gemini_api_key"] or inline_api_key:
            return "gemini"
        if cfg["anthropic_api_key"]:
            return "anthropic"
        raise RuntimeError(
            "No AI API key configured. Open CAD Settings -> Design Brain to paste your free Google AI Studio GEMINI_API_KEY."
        )
    if req == "gemini" and not (inline_api_key or cfg["gemini_api_key"]):
        raise RuntimeError(
            "Google Gemini is selected, but no GEMINI_API_KEY is configured. "
            "Open CAD Settings -> Design Brain to paste your free Google AI Studio key."
        )
    if req == "anthropic" and not (inline_api_key or cfg["anthropic_api_key"]):
        raise RuntimeError(
            "Anthropic Claude is selected, but no ANTHROPIC_API_KEY is configured. "
            "Open CAD Settings -> Design Brain to add your key."
        )
    return req if req in ("gemini", "anthropic") else "gemini"


def get_llm_status() -> Dict[str, Any]:
    cfg = load_stored_config()
    gemini_ok = bool(cfg["gemini_api_key"])
    anthropic_ok = bool(cfg["anthropic_api_key"])
    if cfg["provider"] == "auto":
        effective = "gemini" if gemini_ok else ("anthropic" if anthropic_ok else "unconfigured")
    else:
        effective = cfg["provider"]
    return {
        "provider": cfg["provider"],
        "effective_provider": effective,
        "gemini_configured": gemini_ok,
        "gemini_model": cfg["gemini_model"],
        "anthropic_configured": anthropic_ok,
        "anthropic_model": cfg["anthropic_model"],
    }


def _encode_image_inputs(image_paths: Optional[List[str]] = None, image_bytes_list: Optional[List[bytes]] = None) -> List[Dict[str, str]]:
    encoded: List[Dict[str, str]] = []
    for p in image_paths or []:
        if p and os.path.exists(p):
            mime, _ = mimetypes.guess_type(p)
            mime = mime or "image/jpeg"
            with open(p, "rb") as f:
                encoded.append({"mime": mime, "b64": base64.b64encode(f.read()).decode("utf-8")})
    for raw in image_bytes_list or []:
        if raw:
            encoded.append({"mime": "image/jpeg", "b64": base64.b64encode(raw).decode("utf-8")})
    return encoded


def _call_gemini(
    prompt: str,
    system_prompt: str,
    api_key: str,
    model_name: str,
    images: List[Dict[str, str]],
    json_mode: bool = False,
    timeout: float = 60.0,
) -> str:
    parts: List[Dict[str, Any]] = []
    for img in images:
        parts.append({"inlineData": {"mimeType": img["mime"], "data": img["b64"]}})
    parts.append({"text": prompt})

    gen_cfg: Dict[str, Any] = {"temperature": 0.15, "maxOutputTokens": 4096}
    if json_mode:
        gen_cfg["responseMimeType"] = "application/json"

    payload: Dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": gen_cfg,
    }

    candidates_models = [model_name]
    for fb in ("gemini-3-flash-preview", "gemini-flash-lite-latest", "gemini-3.8-flash", "gemini-flash-latest"):
        if fb not in candidates_models:
            candidates_models.append(fb)

    req_timeout = min(float(timeout), 30.0)
    with httpx.Client(timeout=req_timeout) as client:
        last_err = ""
        for cand_model in candidates_models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{cand_model}:generateContent"
            try:
                resp = client.post(
                    url,
                    headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                    json=payload,
                )
            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = f"{cand_model}: {type(net_err).__name__}"
                logger.warning(f"Gemini model '{cand_model}' timed out/errored ({net_err}), trying fallback...")
                continue

            if resp.status_code in (404, 429, 503):
                last_err = f"{cand_model} (HTTP {resp.status_code}): {resp.text[:180]}"
                logger.warning(f"Gemini model '{cand_model}' unavailable (HTTP {resp.status_code}), trying fallback...")
                continue
            if resp.status_code in (401, 403):
                raise RuntimeError("Gemini API key was rejected (HTTP 401/403). Verify GEMINI_API_KEY in CAD Settings.")
            if resp.status_code != 200:
                raise RuntimeError(f"Gemini API HTTP {resp.status_code}: {resp.text[:300]}")
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise RuntimeError("Gemini returned no candidates.")
            out_parts = (candidates[0].get("content") or {}).get("parts") or []
            text = "".join(str(p.get("text", "")) for p in out_parts).strip()
            if not text:
                raise RuntimeError("Gemini returned an empty response.")
            return text
        raise RuntimeError(f"All Gemini fallback models failed: {last_err}")


def _call_anthropic(
    prompt: str,
    system_prompt: str,
    api_key: str,
    model_name: str,
    images: List[Dict[str, str]],
    timeout: float = 60.0,
) -> str:
    content: List[Dict[str, Any]] = []
    for img in images:
        content.append({
            "type": "image",
            "source": {"type": "base64", "media_type": img["mime"], "data": img["b64"]},
        })
    content.append({"type": "text", "text": prompt})

    payload = {
        "model": model_name,
        "max_tokens": 4096,
        "temperature": 0.15,
        "system": system_prompt,
        "messages": [{"role": "user", "content": content}],
    }
    with httpx.Client(timeout=timeout) as client:
        resp = client.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "Content-Type": "application/json",
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
            },
            json=payload,
        )
        if resp.status_code in (401, 403):
            raise RuntimeError("Anthropic API key was rejected (HTTP 401/403). Check ANTHROPIC_API_KEY in CAD Settings.")
        if resp.status_code != 200:
            raise RuntimeError(f"Anthropic API HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json()
        blocks = data.get("content") or []
        text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()
        if not text:
            raise RuntimeError("Anthropic returned an empty response.")
        return text


def call_cad_llm(
    prompt: str,
    system_prompt: str,
    provider: Optional[str] = "auto",
    api_key: Optional[str] = None,
    model_name: Optional[str] = None,
    image_paths: Optional[List[str]] = None,
    image_bytes_list: Optional[List[bytes]] = None,
    json_mode: bool = False,
    keep_alive: Any = None,
    timeout: float = 75.0,
) -> str:
    """
    Unified text/vision completion call across Google Gemini (Free Tier) and Anthropic Claude.
    """
    cfg = load_stored_config()
    eff_provider = resolve_effective_provider(provider, inline_api_key=api_key)
    images = _encode_image_inputs(image_paths=image_paths, image_bytes_list=image_bytes_list)

    if eff_provider == "anthropic":
        key = (api_key or cfg["anthropic_api_key"]).strip()
        mdl = (model_name if model_name and "claude" in model_name else cfg["anthropic_model"]) or cad_config.DEFAULT_ANTHROPIC_MODEL
        return _call_anthropic(prompt, system_prompt, key, mdl, images, timeout=timeout)

    key = (api_key or cfg["gemini_api_key"]).strip()
    mdl = (model_name if model_name and "gemini" in model_name else cfg["gemini_model"]) or cad_config.DEFAULT_GEMINI_MODEL
    return _call_gemini(prompt, system_prompt, key, mdl, images, json_mode=json_mode, timeout=timeout)
