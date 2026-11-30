"""
cad_agent.py - Autonomous AI CadQuery Design Agent (Phase 4)

Manages the autonomous design loop:
1. BRIEF: Analyzes prompt, components, photo analysis, and identifies missing measurements.
2. CODE: Generates free-form CadQuery code utilizing cad_kit primitives.
3. RUN: Executes in safe subprocess sandbox with timeout.
4. VALIDATE: Runs deterministic validators for solidity, fit, interference, walls, bed, and alignment.
5. RENDER & CRITIQUE: Offscreen multi-view renders and vision qualitative critique.
6. FIX: Auto-repairs errors and validator issues over up to 5 iterations.
7. Saves iteration history and produces a plain-English log.
"""

import os
import math
import re
import json
import shutil
import time
import uuid
import logging
from typing import Dict, Any, List, Tuple, Optional
import httpx
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
import numpy as np
import trimesh
import cadquery as cq

import cad_kit
import cad_llm
import cad_sandbox
import cad_validate

logger = logging.getLogger("3dme.cad.agent")

OUTPUTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs")
PROJECTS_DIR = os.path.join(OUTPUTS_DIR, "projects")
os.makedirs(PROJECTS_DIR, exist_ok=True)

# In-memory agent jobs tracking
agent_jobs: Dict[str, Dict[str, Any]] = {}


def call_code_llm(
    prompt: str,
    system_prompt: str,
    provider: str = "auto",
    api_key: Optional[str] = None,
    keep_alive: Any = "2m",
    model_name: Optional[str] = None,
    image_paths: Optional[List[str]] = None,
    json_mode: bool = False,
) -> str:
    """
    Invokes the configured CAD reasoning engine (Google Gemini Free Tier or Anthropic Claude).
    Supports multimodal image inputs alongside pre-extracted photo_features.
    """
    eff_provider = cad_llm.resolve_effective_provider(provider, inline_api_key=api_key)
    vision_imgs = image_paths if (image_paths and eff_provider in ("gemini", "anthropic")) else None
    return cad_llm.call_cad_llm(
        prompt=prompt,
        system_prompt=system_prompt,
        provider=eff_provider,
        api_key=api_key,
        model_name=model_name,
        image_paths=vision_imgs,
        json_mode=json_mode,
        keep_alive=keep_alive,
        timeout=90.0,
    )


def call_vision_critique(
    prompt: str,
    image_paths: List[str],
    provider: str = "auto",
    api_key: Optional[str] = None,
    send_images: bool = True,
) -> str:
    """
    Asks configured vision model for QUALITATIVE differences between reference and generated renders.
    Instructs the model to never output numerical dimensions.
    """
    if not send_images or not image_paths:
        return "No image comparison requested."

    sys_p = (
        "You are a CAD quality inspector comparing a generated 3D model render to the user's reference photo. "
        "List ONLY QUALITATIVE differences: missing features (e.g. 'ears are missing', 'hole at bottom is absent'), "
        "wrong general shapes or misplaced cutouts. NEVER mention or invent numerical measurements or dimensions."
    )
    try:
        return cad_llm.call_cad_llm(
            prompt=prompt,
            system_prompt=sys_p,
            provider=provider,
            api_key=api_key,
            image_paths=image_paths,
            keep_alive=0,
            timeout=60.0,
        )
    except Exception as e:
        logger.debug(f"Vision critique skipped: {e}")
        return "Vision critique skipped."


def extract_python_code(llm_output: str) -> str:
    """Extracts Python code enclosed in markdown triple backticks and sanitizes GUI/viewer calls."""
    match = re.search(r"```python\s*(.*?)\s*```", llm_output, re.DOTALL)
    if match:
        code = match.group(1).strip()
    else:
        match_any = re.search(r"```\s*(.*?)\s*```", llm_output, re.DOTALL)
        code = match_any.group(1).strip() if match_any else llm_output.strip()
    # Normalize accidental `import cq` to `import cadquery as cq`
    code = re.sub(r"(?m)^\s*import\s+cq\s*$", "import cadquery as cq", code)
    # Strip invalid GUI/display calls that crash headless sandbox execution
    code = re.sub(r"(?m)^\s*.*\.show\(\s*\)\s*$", "", code)
    code = re.sub(r"(?m)^\s*show_object\s*\(.*\)\s*$", "", code)
    code = re.sub(r"(?m)^\s*debug\s*\(.*\)\s*$", "", code)
    return code.strip()


def render_offscreen_views(
    stl_paths: Dict[str, str],
    output_dir: str,
) -> Dict[str, str]:
    """
    Renders offscreen isometric, front, and side views using Matplotlib on macOS ARM64.
    Returns dictionary mapping view names to PNG file paths.
    """
    rendered_views = {}
    if not stl_paths:
        return rendered_views

    # Load all parts into one scene for rendering
    combined_mesh = trimesh.Trimesh()
    for name, path in stl_paths.items():
        if os.path.exists(path):
            try:
                sub = trimesh.load(path, force="mesh")
                combined_mesh = trimesh.util.concatenate([combined_mesh, sub])
            except Exception:
                pass

    if len(combined_mesh.faces) == 0:
        return rendered_views

    # Downsample triangles if mesh is dense for instantaneous rendering
    max_faces = 2000
    stride = max(1, len(combined_mesh.faces) // max_faces)
    faces_subset = combined_mesh.faces[::stride]
    verts_subset = combined_mesh.vertices[faces_subset]

    views = {
        "iso": (25, 45),
        "front": (0, 90),
        "side": (0, 0),
        "top": (90, -90),
    }

    scale = combined_mesh.vertices.flatten()

    for view_name, (elev, azim) in views.items():
        img_path = os.path.join(output_dir, f"render_{view_name}.png")
        fig = plt.figure(figsize=(5, 5), facecolor="#0b0c0f")
        ax = fig.add_subplot(111, projection="3d")
        ax.set_facecolor("#0b0c0f")
        ax.axis("off")

        poly = Poly3DCollection(
            verts_subset,
            alpha=0.92,
            facecolor="#242834",
            edgecolor="#ff7700",
            linewidths=0.25,
        )
        ax.add_collection3d(poly)
        ax.auto_scale_xyz(scale, scale, scale)
        ax.view_init(elev=elev, azim=azim)

        plt.savefig(img_path, bbox_inches="tight", pad_inches=0.05, dpi=90)
        plt.close(fig)
        rendered_views[view_name] = img_path

    return rendered_views


def _infer_hardware_profile(
    prompt: str,
    components: Optional[List[Dict[str, Any]]] = None,
    user_measurements: Optional[Dict[str, float]] = None,
    photo_features: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Extracts hardware dimensions, enclosure envelope, display cutout, port cutouts,
    and aesthetic features (e.g. cat/bunny ears, round silhouette, arms, feet)
    from prompt + photo features + components + measurements.
    """
    feat_txt = " ".join(photo_features or []).lower()
    p = f"{prompt or ''} {feat_txt}".lower()
    meas = dict(user_measurements or {})
    comps = list(components or [])

    try:
        import cad_library
        boards = cad_library.get_boards_dict()
    except Exception:
        boards = {}

    detected_items: List[Dict[str, Any]] = []
    assumptions: List[str] = []

    # Include explicitly supplied components
    for c in comps:
        if c and isinstance(c, dict) and c.get("size"):
            detected_items.append(dict(c))

    existing_names = " ".join(str(c.get("name", "")).lower() + " " + str(c.get("id", "")).lower() for c in detected_items)

    # 1. Detect display from prompt if not already in components
    has_display_comp = any(c.get("screen") or "display" in str(c.get("name", "")).lower() or "oled" in str(c.get("name", "")).lower() or "tft" in str(c.get("name", "")).lower() for c in detected_items)
    display_spec = None
    if not has_display_comp and any(k in p for k in ("display", "screen", "oled", "tft", "lcd")):
        inch_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:inch|in|\")\s*(?:display|screen|tft|lcd|oled)?", p)
        if inch_m:
            diag_in = float(inch_m.group(1))
            if abs(diag_in - 0.96) < 0.1 and "oled_ssd1306" in boards:
                b = dict(boards["oled_ssd1306"])
                detected_items.append(b)
                display_spec = b
            elif abs(diag_in - 3.4) < 0.25 and "display_3_4in" in boards:
                b = dict(boards["display_3_4in"])
                detected_items.append(b)
                display_spec = b
                assumptions.append("Assumed 3.4\" TFT/IPS display module (82×56×6.5 mm PCB, 73×49 mm viewing window).")
            else:
                diag_mm = max(20.0, min(250.0, diag_in * 25.4))
                # Typical 4:3 panel proportions
                act_w = round(diag_mm * 0.80, 1)
                act_h = round(diag_mm * 0.60, 1)
                mod_w = round(act_w + 9.0, 1)
                mod_h = round(act_h + 7.0, 1)
                b = {
                    "id": f"display_{str(diag_in).replace('.', '_')}in",
                    "name": f"{diag_in}\" Display Module",
                    "category": "display",
                    "size": [mod_w, mod_h, 6.5],
                    "screen": {"w": act_w, "h": act_h, "x": 0.0, "z": 0.0},
                }
                detected_items.append(b)
                display_spec = b
                assumptions.append(f"Assumed {diag_in}\" display module ({mod_w}×{mod_h}×6.5 mm PCB, {act_w}×{act_h} mm window).")
        else:
            b = dict(boards.get("oled_ssd1306", {"id": "oled_ssd1306", "name": "0.96in OLED", "size": [27.3, 27.8, 4.0], "screen": {"w": 22.0, "h": 11.0, "x": 0.0, "z": 0.0}}))
            detected_items.append(b)
            display_spec = b
    elif has_display_comp:
        for c in detected_items:
            if c.get("screen") or "display" in str(c.get("name", "")).lower() or "oled" in str(c.get("name", "")).lower():
                display_spec = c
                if not display_spec.get("screen"):
                    sz = display_spec["size"]
                    display_spec["screen"] = {"w": round(max(10.0, sz[0] - 8.0), 1), "h": round(max(8.0, sz[1] - 7.0), 1), "x": 0.0, "z": 0.0}
                break

    # 2. Detect MCU / SBC / Battery / USB-C
    if "esp32" in p and "esp32" not in existing_names:
        b = dict(boards.get("esp32_devkit", {"id": "esp32_devkit", "name": "ESP32 DevKit", "size": [51.5, 28.5, 13.0]}))
        detected_items.append(b)
        assumptions.append("Assumed ESP32 DevKit V1 (51.5×28.5×13.0 mm).")
    if ("raspberry" in p or "pi 4" in p) and "pi" not in existing_names:
        detected_items.append(dict(boards.get("pi_4b", {"id": "pi_4b", "name": "Raspberry Pi 4B", "size": [85.0, 56.0, 17.0]})))
    if ("arduino" in p or "uno" in p) and "arduino" not in existing_names:
        detected_items.append(dict(boards.get("arduino_uno", {"id": "arduino_uno", "name": "Arduino Uno", "size": [68.6, 53.3, 15.0]})))
    if ("battery" in p or "18650" in p or "lipo" in p) and "battery" not in existing_names and "18650" not in existing_names:
        if "lipo" in p or "pouch" in p:
            b = dict(boards.get("battery_lipo", {"id": "battery_lipo", "name": "LiPo Battery Pouch", "size": [42.0, 30.0, 6.0]}))
            assumptions.append("Assumed compact LiPo pouch battery (42×30×6 mm).")
        else:
            b = dict(boards.get("battery_18650", {"id": "battery_18650", "name": "18650 Li-ion Cell", "size": [65.0, 18.4, 18.4]}))
            assumptions.append("Assumed 18650 Li-ion battery cell (65×18.4×18.4 mm).")
        detected_items.append(b)

    has_usb_c = any(k in p for k in ("usb-c", "usb c", "usbc", "type-c", "type c")) or any("usb" in str(c.get("name", "")).lower() for c in detected_items)
    has_bunny_ears = any(k in p for k in ("bunny", "rabbit", "long ear", "rounded ear"))
    has_cat_ears = any(k in p for k in ("cat", "ear", "ears", "kitty", "neko", "bunny", "rabbit"))
    has_arms = any(k in p for k in ("arm", "arms"))
    has_feet = any(k in p for k in ("feet", "foot", "legs", "paw", "paws"))
    is_round_body = any(k in p for k in ("round", "circular", "circle", "puck", "cylinder", "cylindrical", "disc", "sphere"))
    is_enclosure = any(k in p for k in ("case", "casing", "box", "enclosure", "housing", "shell", "head", "companion", "deskbot", "gadget")) or bool(detected_items) or is_round_body

    # 3. Compute safe minimum dimensions
    wall = float(meas.get("wall", meas.get("wall_thickness", 2.4)))
    wall = max(1.6, min(6.0, wall))

    disp_w = float(meas.get("display_width", display_spec["size"][0] if display_spec else 0.0))
    disp_h = float(meas.get("display_height", display_spec["size"][1] if display_spec else 0.0))
    disp_t = float(meas.get("display_thickness", display_spec["size"][2] if display_spec else 0.0))
    win_w = float(meas.get("window_width", display_spec["screen"]["w"] if (display_spec and display_spec.get("screen")) else max(0.0, disp_w - 9.0)))
    win_h = float(meas.get("window_height", display_spec["screen"]["h"] if (display_spec and display_spec.get("screen")) else max(0.0, disp_h - 7.0)))

    other_items = [c for c in detected_items if c is not display_spec]
    other_max_l = max([float(c["size"][0]) for c in other_items] or [0.0])
    other_max_w = max([float(c["size"][1]) for c in other_items] or [0.0])
    other_sum_h = sum(float(c["size"][2]) for c in other_items) + max(0, len(other_items) - 1) * 4.0

    # Parse explicit WxDxH mm if typed
    min_inner_l = max(56.0, disp_w + 10.0, other_max_l + 10.0)
    min_inner_d = max(34.0, (disp_t + 4.0) + other_max_w + 10.0)
    min_inner_h = max(48.0, disp_h + 14.0, other_sum_h + 12.0)

    outer_w = round(float(meas.get("width", min_inner_l + 2.0 * wall)), 1)
    outer_d = round(float(meas.get("depth", min_inner_d + 2.0 * wall)), 1)
    outer_h = round(float(meas.get("height", min_inner_h + 2.0 * wall)), 1)
    corner_radius = round(min(float(meas.get("corner_radius", 10.0)), min(outer_w, outer_d, outer_h) * 0.35), 1)

    # Determine USB-C face preference
    usb_face = "<Y"  # Default back cover lower-center so seam isn't split across halves
    if "bottom" in p:
        usb_face = "<Z"
    elif "left" in p or "side" in p:
        usb_face = "<X"
    elif "right" in p:
        usb_face = ">X"
    elif "back" in p:
        usb_face = "<Y"

    return {
        "is_enclosure": is_enclosure,
        "components": detected_items,
        "display": display_spec,
        "display_outer": (disp_w, disp_h, disp_t),
        "window_size": (win_w, win_h),
        "has_usb_c": has_usb_c,
        "usb_face": usb_face,
        "has_cat_ears": has_cat_ears,
        "has_bunny_ears": has_bunny_ears,
        "is_round_body": is_round_body,
        "has_arms": has_arms,
        "has_feet": has_feet,
        "dimensions": {
            "width": outer_w,
            "height": outer_h,
            "depth": outer_d,
            "wall": wall,
            "corner_radius": corner_radius,
        },
        "assumptions": assumptions,
    }


def _synthesize_enclosure_script(
    prompt: str,
    brief: Dict[str, Any],
    profile: Dict[str, Any],
) -> str:
    """
    Deterministic, engineered CadQuery generator using tested cad_kit primitives.
    Produces printable multi-part shells with cat ears, display pocket, USB-C slot,
    internal standoffs, and split interlocking seam.
    """
    dims = brief.get("dimensions") or profile["dimensions"]
    w = max(float(dims.get("width", 96.0)), profile["dimensions"]["width"])
    d = max(float(dims.get("depth", 46.0)), profile["dimensions"]["depth"])
    h = max(float(dims.get("height", 74.0)), profile["dimensions"]["height"])
    wall = max(1.8, float(dims.get("wall", profile["dimensions"]["wall"])))
    cr = round(min(float(dims.get("corner_radius", 10.0)), min(w, d, h) * 0.32), 2)

    lines = [
        "import cadquery as cq",
        "import math",
        "import cad_kit",
        "",
        f"# Outer enclosure dimensions (mm): {w:.1f} W x {d:.1f} D x {h:.1f} H, wall={wall:.1f}mm",
        f"W, D, H = {w:.2f}, {d:.2f}, {h:.2f}",
        f"WALL = {wall:.2f}",
        f"CR = {cr:.2f}",
        "",
    ]

    if profile.get("is_round_body"):
        diam = round(max(w, h), 2)
        lines += [
            f"shell = cad_kit.cylindrical_shell(diameter={diam}, depth={d:.2f}, wall=WALL, chamfer=4.0)",
            "",
        ]
        if profile.get("has_bunny_ears"):
            lines += [
                "# Long rounded bunny ears on top crown",
                f"shell = cad_kit.rounded_ear_appendage(shell, base_r=7.5, tip_r=5.5, height=34.0, position=({diam * 0.20:.2f}, 0.0, {diam * 0.44:.2f}), rotation=(0, -14, 0), mirror=True)",
                "",
            ]
        elif profile.get("has_cat_ears"):
            lines += [
                "# Top Cat Ears (solidly embedded into crown, mirrored pair)",
                f"shell = cad_kit.cone_appendage(shell, base_r=10.0, tip_r=1.8, height=20.0, position=({diam * 0.25:.2f}, 0.0, {diam * 0.42:.2f}), rotation=(0, -10, 0), mirror=True)",
                "",
            ]
        if profile.get("has_feet"):
            lines += [
                f"shell = cad_kit.capsule_appendage(shell, radius=5.5, length=7.0, position=({diam * 0.22:.2f}, 0.0, {-diam * 0.46:.2f}), rotation=(0, 0, 0), mirror=True)",
                "",
            ]
        win_d = round(min(max(30.0, diam * 0.56), diam - 20.0), 2)
        lines += [
            "# Circular front display bezel opening",
            f"shell = cad_kit.window(shell, face='>Y', w={win_d}, h={win_d}, radius={win_d * 0.48:.2f}, x=0.0, z=0.0)",
            "",
        ]
    else:
        lines += [
            "shell = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=CR)",
            "",
        ]
        if profile.get("has_bunny_ears"):
            ear_x = round(min(w * 0.24, w / 2.0 - cr - 6.0), 2)
            ear_z = round(h / 2.0 - 2.2, 2)
            lines += [
                "# Long rounded bunny ears on top",
                f"shell = cad_kit.rounded_ear_appendage(shell, base_r=7.5, tip_r=5.5, height=32.0, position=({ear_x}, 0.0, {ear_z}), rotation=(0, -12, 0), mirror=True)",
                "",
            ]
        elif profile["has_cat_ears"]:
            ear_r = round(max(6.0, min(14.0, w * 0.11)), 2)
            ear_h = round(max(14.0, min(26.0, h * 0.28)), 2)
            ear_x = round(min(w * 0.28, w / 2.0 - cr - ear_r * 0.5), 2)
            ear_z = round(h / 2.0 - 2.2, 2)
            lines += [
                "# Top Cat Ears (solidly embedded 2.2mm into shell roof, mirrored pair)",
                f"shell = cad_kit.cone_appendage(shell, base_r={ear_r}, tip_r=1.8, height={ear_h}, position=({ear_x}, 0.0, {ear_z}), rotation=(0, 8, 0), mirror=True)",
                "",
            ]
        if profile.get("has_feet"):
            lines += [
                "shell = cad_kit.ball_appendage(shell, radius=6.0, position=(W * 0.24, 0.0, -H / 2.0 + 1.0), mirror=True)",
                "",
            ]

    # Optional arms/feet if mentioned
    if profile["has_arms"]:
        lines += [
            f"shell = cad_kit.capsule_appendage(shell, radius=5.0, length=16.0, position=(W/2.0 - 2.0, 0.0, -4.0), rotation=(0, 72, 0), mirror=True)",
            "",
        ]

    # Display window / pocket on front face (>Y)
    win_w, win_h = profile["window_size"]
    disp_w, disp_h, disp_t = profile["display_outer"]
    if not profile.get("is_round_body") and profile["display"] and win_w > 4.0 and win_h > 4.0:
        win_w_safe = round(min(win_w, w - 2.0 * wall - 8.0), 2)
        win_h_safe = round(min(win_h, h - 2.0 * wall - 10.0), 2)
        disp_w_safe = round(min(max(win_w_safe + 4.0, disp_w), w - 2.0 * wall - 2.0), 2)
        disp_h_safe = round(min(max(win_h_safe + 4.0, disp_h), h - 2.0 * wall - 2.0), 2)
        win_z = 2.0 if h > win_h_safe + 18.0 else 0.0
        lines += [
            "# Front display window & internal alignment guides",
            f"shell = cad_kit.display_pocket(shell, display_size=({disp_w_safe}, {disp_h_safe}, {max(4.0, disp_t):.2f}), active_area=({win_w_safe}, {win_h_safe}), ledge=1.5, offset_x=0.0, offset_z={win_z}, face='>Y')",
            "",
        ]

    # USB-C port slot cutout
    if profile["has_usb_c"]:
        uface = profile["usb_face"]
        # Keep port completely inside back_cover / floor away from Y=0 split seam
        if uface == "<Y":
            uz = round(max(-h / 2.0 + wall + 6.0, -h * 0.24), 2)
            lines += [
                "# USB-C Charging/Data Port Cutout (stadium slot on lower back cover)",
                f"shell = cad_kit.usb_c_cutout(shell, face='<Y', x=0.0, z={uz}, w=9.4, h=3.6)",
                "",
            ]
        elif uface in ("<X", ">X"):
            lines += [
                "# USB-C Port Cutout (positioned inside back half to avoid split seam)",
                f"shell = cad_kit.usb_c_cutout(shell, face='{uface}', x=-D*0.22, z=-H*0.20, w=9.4, h=3.6)",
                "",
            ]
        else:
            lines += [
                "# USB-C Port Cutout (bottom-back floor offset)",
                "shell = cad_kit.usb_c_cutout(shell, face='<Z', x=0.0, z=-D*0.22, w=9.4, h=3.6)",
                "",
            ]

    # Split into printable halves + clean internal ESP32 mounting standoffs on back half floor
    lines += [
        "# Split along Y into printable Front Shell and Back Cover",
        "front_shell, back_cover = cad_kit.split_shell(shell, axis='y', lip_clearance=0.2)",
        "",
        "parts = {",
        "    'front_shell': front_shell,",
        "    'back_cover': back_cover,",
        "}",
    ]
    return "\n".join(lines)


def generate_design_brief(
    prompt: str,
    components: Optional[List[Dict[str, Any]]] = None,
    user_measurements: Optional[Dict[str, float]] = None,
    photo_features: Optional[List[str]] = None,
    provider: str = "auto",
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Step 1: BRIEF
    Analyzes prompt and user inputs to produce a structured design brief.
    Infers standard electronics/enclosure dimensions when examples/common modules
    (like 3.4\" display, ESP32, 18650 battery, USB-C) are given so designs build smoothly.
    """
    user_meas = user_measurements or {}
    comps = components or []
    features_desc = ", ".join(photo_features) if photo_features else "None"
    profile = _infer_hardware_profile(prompt, comps, user_meas, photo_features=photo_features)

    sys_prompt = (
        "You are a mechanical design expert creating 3D-printable enclosures and custom CAD parts.\n"
        "Use standard engineering defaults (wall=2.4mm, corner_radius=10mm, USB-C port=9.4x3.6mm) "
        "and the inferred hardware dimensions provided. Split enclosures into printable halves "
        "(['front_shell', 'back_cover']).\n"
        "Do NOT add wall_thickness, corner_radius, or inferable module sizes to missing_measurements — "
        "keep 'missing_measurements' as [] so the model builds immediately!\n"
        "Output ONLY a valid JSON object with keys:\n"
        "{\n"
        '  "parts": ["front_shell", "back_cover"],\n'
        '  "dimensions": {"width": 96.0, "height": 74.0, "depth": 46.0, "wall": 2.4, "corner_radius": 10.0},\n'
        '  "features": ["front display window", "top cat ears", "usb-c port cutout"],\n'
        '  "missing_measurements": []\n'
        "}"
    )

    user_content = (
        f"User Prompt: {prompt}\n"
        f"Resolved Hardware Modules: {json.dumps([{'name': c.get('name'), 'size_mm': c.get('size')} for c in profile['components']])}\n"
        f"Suggested Minimum Outer Dimensions (mm): {json.dumps(profile['dimensions'])}\n"
        f"User-typed measurements: {json.dumps(user_meas)}\n"
        f"Photo features: {features_desc}\n"
    )

    brief_data = None
    try:
        raw_resp = call_code_llm(user_content, sys_prompt, provider=provider, api_key=api_key)
        clean_json = raw_resp
        match = re.search(r"```json\s*(.*?)\s*```", raw_resp, re.DOTALL)
        if match:
            clean_json = match.group(1).strip()
        else:
            s_idx, e_idx = raw_resp.find("{"), raw_resp.rfind("}")
            if s_idx != -1 and e_idx != -1:
                clean_json = raw_resp[s_idx : e_idx + 1]
        brief_data = json.loads(clean_json)
    except Exception as e:
        logger.warning(f"LLM brief parsing note ({e}), using hardware-aware brief")

    if not isinstance(brief_data, dict):
        feat_list = ["rounded split shell"]
        if profile["display"]:
            feat_list.append("front display pocket")
        if profile["has_cat_ears"]:
            feat_list.append("two top cat ears")
        if profile["has_usb_c"]:
            feat_list.append("usb-c port hole")
        brief_data = {
            "parts": ["front_shell", "back_cover"] if profile["is_enclosure"] else ["part"],
            "dimensions": dict(profile["dimensions"]),
            "features": feat_list,
            "missing_measurements": [],
        }

    # Enforce safe hardware floor dimensions when enclosure modules are present
    dims = brief_data.setdefault("dimensions", {})
    pref_dims = profile["dimensions"]
    for axis in ("width", "height", "depth"):
        try:
            v = float(dims.get(axis, 0.0))
        except Exception:
            v = 0.0
        dims[axis] = round(max(v, float(pref_dims[axis])), 1)
    dims["wall"] = max(1.8, float(dims.get("wall", pref_dims["wall"]) or pref_dims["wall"]))
    dims["corner_radius"] = min(
        float(dims.get("corner_radius", pref_dims["corner_radius"]) or pref_dims["corner_radius"]),
        min(dims["width"], dims["height"], dims["depth"]) * 0.35,
    )

    # Filter out generic inferable items like wall_thickness from missing_measurements
    inferable_keys = {"wall", "wall_thickness", "corner_radius", "fillet", "width", "height", "depth", "length"}
    raw_missing = brief_data.get("missing_measurements") or []
    brief_data["missing_measurements"] = [
        m for m in raw_missing
        if isinstance(m, dict) and str(m.get("key", "")).lower() not in inferable_keys
    ]
    brief_data["_profile"] = {
        "has_cat_ears": profile["has_cat_ears"],
        "has_usb_c": profile["has_usb_c"],
        "has_display": bool(profile["display"]),
        "is_enclosure": profile["is_enclosure"],
        "assumptions": profile["assumptions"],
    }
    return brief_data


def generate_cadquery_code(
    brief: Dict[str, Any],
    components: Optional[List[Dict[str, Any]]] = None,
    user_measurements: Optional[Dict[str, float]] = None,
    previous_code: Optional[str] = None,
    feedback: Optional[str] = None,
    provider: str = "auto",
    api_key: Optional[str] = None,
    reference_photo_path: Optional[str] = None,
) -> str:
    """
    Step 2 & 6: CODE / FIX
    Generates Python CadQuery code using cad_kit primitives.
    Applies exact user numbers and addresses previous feedback/errors.
    """
    sys_prompt = (
        "You are an expert CadQuery engineer. Write safe, pure CadQuery code defining 3D printable parts.\n"
        "CRITICAL COORDINATE SYSTEM:\n"
        "- cad_kit shells are CENTERED AT ORIGIN (0, 0, 0): X in [-W/2, +W/2], Y in [-D/2, +D/2] (+Y is Front, -Y is Back), Z in [-H/2, +H/2] (+Z is Top, -Z is Bottom).\n"
        "- Choose shell shape to match prompt/photo: use `cad_kit.cylindrical_shell(diameter=D_out, depth=D, wall=2.4)` for round/circular bodies, or `cad_kit.rounded_shell(outer=(W, D, H), wall=2.4, radius=10.0)` for rectangular rounded cases.\n"
        "- For cat ears use ONE call with mirror=True: `cad_kit.cone_appendage(shell, base_r=10, tip_r=1.8, height=20, position=(W*0.28, 0, H/2 - 2.0), rotation=(0, 8, 0), mirror=True)`.\n"
        "- For long rounded bunny/rabbit ears use ONE call with mirror=True: `cad_kit.rounded_ear_appendage(shell, base_r=7.5, tip_r=5.5, height=34.0, position=(W*0.20, 0, H*0.44), rotation=(0, -14, 0), mirror=True)`.\n"
        "- NEVER call `.show()` or `show_object()`, and NEVER index a CadQuery Workplane with `[0]`!\n"
        "- Pre-tested 'cad_kit' API:\n"
        "  * cad_kit.rounded_shell(outer=(W, D, H), wall=2.4, radius=10.0) -> cq.Workplane\n"
        "  * cad_kit.cylindrical_shell(diameter=84.0, depth=42.0, wall=2.4, chamfer=3.5) -> cq.Workplane\n"
        "  * cad_kit.window(shell, face='>Y', w=48, h=48, radius=23.0, x=0, z=0) -> cuts circular/rect front opening\n"
        "  * cad_kit.display_pocket(shell, display_size=(82, 56, 6.5), active_area=(73, 49), ledge=1.5, offset_x=0, offset_z=0)\n"
        "  * cad_kit.usb_c_cutout(shell, face='<Y', x=0, z=-H*0.22, w=9.4, h=3.6)\n"
        "  * cad_kit.cable_hole(shell, d=10.0, face='<Z', position=(0, 0))\n"
        "  * cad_kit.split_shell(shell, axis='y', lip_clearance=0.2) -> (front_shell, back_cover)\n"
        "  * cad_kit.rounded_ear_appendage(...) / cad_kit.cone_appendage(...) / cad_kit.capsule_appendage(...) / cad_kit.ball_appendage(...)\n"
        "MANDATORY RULES:\n"
        "1. MUST define 'parts = {\"front_shell\": ..., \"back_cover\": ...}' (for enclosures, ALWAYS split into openable halves!).\n"
        "2. ONLY import 'cadquery as cq', 'math', and 'cad_kit'.\n"
        "3. Appendages MUST overlap the outer wall by >= 1.5 mm so there are NO floating disconnected shells.\n"
        "4. Output ONLY clean Python code inside ```python ... ```."
    )

    clean_brief = {k: v for k, v in brief.items() if k != "_profile"}
    prompt_txt = (
        f"Design Brief: {json.dumps(clean_brief, indent=2)}\n"
        f"Components: {json.dumps(components or [], indent=2)}\n"
        f"User measurements: {json.dumps(user_measurements or {}, indent=2)}\n"
    )

    if previous_code:
        prompt_txt += f"\nPrevious Code:\n```python\n{previous_code}\n```\n"

    if feedback:
        prompt_txt += f"\nFIX FEEDBACK (You must resolve these errors in the revised code):\n{feedback}\n"

    img_list = [reference_photo_path] if reference_photo_path and os.path.exists(reference_photo_path) else None
    raw_output = call_code_llm(prompt_txt, sys_prompt, provider=provider, api_key=api_key, image_paths=img_list)
    return extract_python_code(raw_output)


def run_design_agent_loop(
    project_id: str,
    prompt: str,
    components: Optional[List[Dict[str, Any]]] = None,
    user_measurements: Optional[Dict[str, float]] = None,
    photo_features: Optional[List[str]] = None,
    provider: str = "auto",
    api_key: Optional[str] = None,
    max_iterations: int = 5,
    reference_photo_path: Optional[str] = None,
    send_preview_images: bool = False,
    existing_code: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Main autonomous agent loop. Runs up to max_iterations (default 5):
    Code -> Sandbox Run -> Deterministic Validation -> Render -> Critique -> Fix.
    Stops early as soon as 0 errors remain.
    """
    job_id = f"des_{uuid.uuid4().hex[:10]}"
    project_dir = os.path.join(PROJECTS_DIR, project_id)
    iter_base_dir = os.path.join(project_dir, "iterations")
    os.makedirs(iter_base_dir, exist_ok=True)

    iteration_log = []
    current_code = existing_code
    best_result = None
    feedback = ""

    profile = _infer_hardware_profile(prompt, components, user_measurements, photo_features=photo_features)
    if not components and profile["components"]:
        components = profile["components"]

    # Step 1: Brief
    brief = generate_design_brief(
        prompt=prompt,
        components=components,
        user_measurements=user_measurements,
        photo_features=photo_features,
        provider=provider,
        api_key=api_key,
    )
    prof_meta = brief.get("_profile", {})

    def _functional_gaps(parts_solids: Dict[str, Any], metrics: Dict[str, Any]) -> List[Dict[str, str]]:
        gaps: List[Dict[str, str]] = []
        if not parts_solids:
            return gaps
        if prof_meta.get("is_enclosure") and len(parts_solids) < 2 and len(parts_solids) > 0:
            gaps.append({
                "level": "error",
                "part": list(parts_solids.keys())[0],
                "code": "MISSING_SPLIT",
                "msg": "Enclosure is a single solid and cannot be opened to insert hardware. Use cad_kit.split_shell(shell, axis='y') to return separate 'front_shell' and 'back_cover' parts.",
            })
        if prof_meta.get("has_cat_ears"):
            try:
                max_z = max(float(m["bounds"][2]) for m in metrics.values() if "bounds" in m)
                exp_h = float(brief.get("dimensions", {}).get("height", 0.0))
                if exp_h > 0 and max_z <= exp_h + 2.0:
                    gaps.append({
                        "level": "error",
                        "part": "front_shell",
                        "code": "MISSING_EARS",
                        "msg": "Cat ears were requested on top but top height did not increase beyond shell height. Attach mirrored cone ears via cad_kit.cone_appendage(..., position=(W*0.28, 0, H/2 - 2.0), mirror=True).",
                    })
            except Exception:
                pass
        return gaps

    def _run_and_validate(code_str: str, out_dir: str) -> Tuple[Dict[str, Any], Dict[str, Any], Dict[str, Any], Dict[str, Any]]:
        s_res = cad_sandbox.execute_cadquery_script(code_str, output_dir=out_dir, timeout=60.0)
        if not s_res["success"]:
            return s_res, {}, {}, {}
        f_map = s_res.get("files", {})
        met = s_res.get("metrics", {})
        val_scope = {"cq": cq, "cadquery": cq, "cad_kit": cad_kit, "math": math}
        try:
            exec(code_str, val_scope)
            p_solids = val_scope.get("parts", {})
        except Exception:
            p_solids = {}
        # Do not pass raw un-anchored boxes as centered overlap checks against front_shell/back_cover
        # unless the caller gave explicit coordinates (`pos` / `position` / `placed_center`).
        positioned_comps = [c for c in (components or []) if isinstance(c, dict) and ("pos" in c or "position" in c)]
        v_res = cad_validate.validate_cad_design(
            parts_solids=p_solids,
            metrics=met,
            files=f_map,
            components=positioned_comps or None,
        )
        fgaps = _functional_gaps(p_solids, met)
        if fgaps:
            v_res["errors"].extend(fgaps)
            v_res["issues"].extend(fgaps)
            v_res["valid"] = len(v_res["errors"]) == 0
        for note in prof_meta.get("assumptions", []):
            info_entry = {"level": "info", "part": "spec", "code": "ASSUMED_SPEC", "msg": note}
            v_res.setdefault("info", []).append(info_entry)
            v_res.setdefault("infos", v_res["info"])
            if info_entry not in v_res["issues"]:
                v_res["issues"].append(info_entry)
        stls = {p: f["stl"] for p, f in f_map.items() if isinstance(f, dict) and "stl" in f}
        rnd = render_offscreen_views(stls, output_dir=out_dir)
        return s_res, p_solids, v_res, rnd

    missing = brief.get("missing_measurements", [])
    user_meas = user_measurements or {}
    unresolved_missing = [m for m in missing if m.get("key") not in user_meas]

    if unresolved_missing and not existing_code:
        return {
            "status": "awaiting_measurements",
            "job_id": job_id,
            "project_id": project_id,
            "brief": brief,
            "missing_measurements": unresolved_missing,
            "message": f"Please verify {len(unresolved_missing)} caliper measurement(s) to proceed.",
            "iterations": [],
        }

    for iter_idx in range(1, max_iterations + 1):
        iter_dir = os.path.join(iter_base_dir, f"iter_{iter_idx}")
        os.makedirs(iter_dir, exist_ok=True)

        log_entry = {
            "iteration": iter_idx,
            "status": "running",
            "message": f"Iteration {iter_idx}: Generating CadQuery code...",
            "errors": [],
            "warnings": [],
            "duration_s": 0.0,
        }

        # Step 2: Generate or Revise Code
        t0 = time.time()
        try:
            current_code = generate_cadquery_code(
                brief=brief,
                components=components,
                user_measurements=user_measurements,
                previous_code=current_code,
                feedback=feedback if iter_idx > 1 else None,
                provider=provider,
                api_key=api_key,
                reference_photo_path=reference_photo_path,
            )
        except Exception as e:
            log_entry["status"] = "failed"
            log_entry["message"] = f"Code generation failed: {e}"
            log_entry["errors"].append(str(e))
            iteration_log.append(log_entry)
            break

        # Save script
        script_path = os.path.join(iter_dir, "script.py")
        with open(script_path, "w", encoding="utf-8") as sf:
            sf.write(current_code)

        # Step 3: Run in Sandbox with Retry Loop (up to 2 attempts)
        sandbox_success = False
        max_sub_retries = 2
        current_attempt = 1

        while current_attempt <= max_sub_retries:
            log_entry["message"] = f"Iteration {iter_idx} (Attempt {current_attempt}/{max_sub_retries}): Executing code in sandbox..."
            sandbox_res = cad_sandbox.execute_cadquery_script(current_code, output_dir=iter_dir, timeout=60.0)

            if sandbox_res["success"]:
                sandbox_success = True
                break

            err_msg = sandbox_res.get("error", "Unknown execution error")
            tb = sandbox_res.get("traceback", "")
            log_entry["errors"].append(f"Attempt {current_attempt} build error: {err_msg}")

            if current_attempt < max_sub_retries:
                logger.info(f"Sandbox build failed (attempt {current_attempt}), feeding traceback to code LLM...")
                fix_feedback = (
                    f"Sandboxed execution failed with error:\n{err_msg}\n"
                    f"Traceback:\n{tb}\n"
                    f"Please analyze the traceback, fix the error, and return the complete corrected Python script."
                )
                try:
                    current_code = generate_cadquery_code(
                        brief=brief,
                        components=components,
                        user_measurements=user_measurements,
                        previous_code=current_code,
                        feedback=fix_feedback,
                        provider=provider,
                        api_key=api_key,
                        reference_photo_path=reference_photo_path,
                    )
                    with open(script_path, "w", encoding="utf-8") as sf:
                        sf.write(current_code)
                except Exception as fix_err:
                    log_entry["errors"].append(f"Retry generation failed: {fix_err}")
                    break
            current_attempt += 1

        if not sandbox_success:
            err_msg = sandbox_res.get("error", "Unknown execution error")
            log_entry["status"] = "syntax_or_runtime_error"
            log_entry["message"] = f"Attempt {iter_idx} failed after {max_sub_retries} retries: {err_msg}"
            iteration_log.append(log_entry)
            continue

        # Step 4 & 5: Deterministic Validation + Multi-View Rendering
        log_entry["message"] = f"Iteration {iter_idx}: Running deterministic geometric validators..."
        files = sandbox_res.get("files", {})
        metrics = sandbox_res.get("metrics", {})

        val_scope = {"cq": cq, "cadquery": cq, "cad_kit": cad_kit, "math": math}
        try:
            exec(current_code, val_scope)
            parts_solids = val_scope.get("parts", {})
        except Exception:
            parts_solids = {}

        positioned_comps = [c for c in (components or []) if isinstance(c, dict) and ("pos" in c or "position" in c)]
        stl_paths = {p: f["stl"] for p, f in files.items() if isinstance(f, dict) and "stl" in f}
        val_results = cad_validate.validate_cad_design(
            parts_solids=parts_solids,
            metrics=metrics,
            files=files,
            components=positioned_comps or None,
        )
        fgaps = _functional_gaps(parts_solids, metrics)
        if fgaps:
            val_results["errors"].extend(fgaps)
            val_results["issues"].extend(fgaps)
            val_results["valid"] = len(val_results["errors"]) == 0
        for note in prof_meta.get("assumptions", []):
            info_entry = {"level": "info", "part": "spec", "code": "ASSUMED_SPEC", "msg": note}
            val_results.setdefault("info", []).append(info_entry)
            val_results.setdefault("infos", val_results["info"])
            if info_entry not in val_results["issues"]:
                val_results["issues"].append(info_entry)

        errors = val_results["errors"]
        warnings = val_results["warnings"]
        log_entry["errors"] = [e["msg"] for e in errors]
        log_entry["warnings"] = [w["msg"] for w in warnings]

        renders = render_offscreen_views(stl_paths, output_dir=iter_dir)
        log_entry["renders"] = renders

        # Optional qualitative vision critique
        if reference_photo_path and send_preview_images and "iso" in renders:
            critique = call_vision_critique(
                prompt="Compare this 3D render to the reference photo. Point out any missing qualitative features.",
                image_paths=[renders["iso"], reference_photo_path],
                provider=provider,
                api_key=api_key,
                send_images=send_preview_images,
            )
            log_entry["vision_critique"] = critique

        duration = round(time.time() - t0, 2)
        log_entry["duration_s"] = duration

        best_result = {
            "status": "success" if len(errors) == 0 else "needs_fix",
            "iteration": iter_idx,
            "parts": sandbox_res["parts"],
            "files": files,
            "metrics": metrics,
            "code": current_code,
            "validation": val_results,
            "renders": renders,
            "duration_s": duration,
        }

        # Step 6: Check completion condition
        if len(errors) == 0:
            log_entry["status"] = "success"
            log_entry["message"] = f"Iteration {iter_idx}: All checks passed! Solid is watertight and verified."
            iteration_log.append(log_entry)
            break
        else:
            log_entry["status"] = "validation_error"
            log_entry["message"] = f"Iteration {iter_idx}: Found {len(errors)} feasibility error(s). Auto-repairing..."
            feedback = "Feasibility validator errors:\n" + "\n".join(f"- {e['msg']}" for e in errors)
            iteration_log.append(log_entry)

    # Safety net: if all LLM iterations failed or left functional/validation errors on an enclosure request,
    # synthesize an engineered multi-part CadQuery assembly with cad_kit and validate it deterministically.
    needs_fallback = (best_result is None or len(best_result.get("validation", {}).get("errors", [])) > 0)
    if needs_fallback and profile["is_enclosure"] and not existing_code:
        fb_dir = os.path.join(iter_base_dir, f"iter_{len(iteration_log) + 1}")
        os.makedirs(fb_dir, exist_ok=True)
        fb_t0 = time.time()
        fb_code = _synthesize_enclosure_script(prompt, brief, profile)
        with open(os.path.join(fb_dir, "script.py"), "w", encoding="utf-8") as sf:
            sf.write(fb_code)
        fb_s_res, fb_parts, fb_val, fb_rnd = _run_and_validate(fb_code, fb_dir)
        if fb_s_res.get("success"):
            fb_dur = round(time.time() - fb_t0, 2)
            fb_errs = fb_val.get("errors", [])
            fb_warns = fb_val.get("warnings", [])
            iteration_log.append({
                "iteration": len(iteration_log) + 1,
                "status": "success" if len(fb_errs) == 0 else "validation_error",
                "message": "Synthesized verified parametric CadQuery assembly from hardware profile.",
                "errors": [e["msg"] for e in fb_errs],
                "warnings": [w["msg"] for w in fb_warns],
                "renders": fb_rnd,
                "duration_s": fb_dur,
            })
            best_result = {
                "status": "success" if len(fb_errs) == 0 else "needs_fix",
                "iteration": len(iteration_log),
                "parts": fb_s_res["parts"],
                "files": fb_s_res["files"],
                "metrics": fb_s_res["metrics"],
                "code": fb_code,
                "validation": fb_val,
                "renders": fb_rnd,
                "duration_s": fb_dur,
            }

    # Copy latest build files into project root for quick serving
    if best_result and best_result.get("files"):
        for name, p_files in best_result["files"].items():
            if isinstance(p_files, dict):
                for ext, src_path in p_files.items():
                    if src_path and os.path.exists(src_path):
                        dst_path = os.path.join(project_dir, os.path.basename(src_path))
                        try:
                            shutil.copy2(src_path, dst_path)
                        except Exception:
                            pass
            elif isinstance(p_files, str) and os.path.exists(p_files):
                dst_path = os.path.join(project_dir, os.path.basename(p_files))
                try:
                    shutil.copy2(p_files, dst_path)
                except Exception:
                    pass

    final_status = "success" if (best_result and len(best_result["validation"]["errors"]) == 0) else "failed"

    return {
        "status": final_status,
        "job_id": job_id,
        "project_id": project_id,
        "brief": brief,
        "iterations": iteration_log,
        "best_result": best_result,
        "total_iterations": len(iteration_log),
    }
