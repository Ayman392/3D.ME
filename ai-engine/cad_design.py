import json
import math
import os
import uuid
from typing import Dict, Any, List, Union, Optional, Tuple

import cad_library

def get_current_boards() -> Dict[str, Dict[str, Any]]:
    return cad_library.get_boards_dict()

class _BoardsProxy(dict):
    """Dynamically delegates to cad_library.get_boards_dict() while behaving as a dict."""
    def __getitem__(self, key):
        return get_current_boards()[key]
    def get(self, key, default=None):
        return get_current_boards().get(key, default)
    def __contains__(self, key):
        return key in get_current_boards()
    def keys(self):
        return get_current_boards().keys()
    def values(self):
        return get_current_boards().values()
    def items(self):
        return get_current_boards().items()
    def __iter__(self):
        return iter(get_current_boards())
    def __len__(self):
        return len(get_current_boards())
    def copy(self):
        return dict(get_current_boards())

BOARDS: Dict[str, Dict[str, Any]] = _BoardsProxy()

DEFAULT_PRINTER: Dict[str, Any] = {
    "bed": [220.0, 220.0, 250.0],
    "nozzle": 0.4,
}

def get_printer_config(path: Optional[str] = None) -> Dict[str, Any]:
    if path is None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "printer.json")
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return DEFAULT_PRINTER.copy()

def resolve(component: Union[str, Dict[str, Any]]) -> Dict[str, Any]:
    """Resolves component from library by lowercase name or validates custom dict."""
    boards = get_current_boards()
    aliases = {
        "3.4 inch display": "display_3_4in",
        "3.4in display": "display_3_4in",
        "3.4 display": "display_3_4in",
        "3.4\" display": "display_3_4in",
        "tft display": "display_3_4in",
        "esp32": "esp32_devkit",
        "battery": "battery_18650",
        "lipo": "battery_lipo",
        "usb-c": "usb_c_breakout",
        "usb c": "usb_c_breakout",
        "usbc": "usb_c_breakout",
        "oled": "oled_ssd1306",
    }
    if isinstance(component, str):
        key = component.strip().lower()
        mapped = aliases.get(key)
        if not mapped:
            for ak, av in aliases.items():
                if ak in key:
                    mapped = av
                    break
        search_key = mapped.lower() if mapped else key
        found_key = None
        for k in boards:
            if search_key == k or search_key in k or k in search_key:
                found_key = k
                break
        if found_key:
            data = boards[found_key].copy()
            data["key"] = found_key
            data["id"] = data.get("id") or f"comp_{found_key.replace(' ', '_').replace('.', '_')}"
            data["qty"] = 1
            return data
        raise ValueError(f"Unknown component '{component}'. Available: {list(boards.keys())}")
    elif isinstance(component, dict):
        if "size" not in component or not isinstance(component["size"], (list, tuple)) or len(component["size"]) != 3:
            raise ValueError("Custom component must have 'size': [L, W, H]")
        comp_id = component.get("id") or f"comp_{uuid.uuid4().hex[:6]}"
        return {
            "id": comp_id,
            "name": component.get("name", "Custom Component"),
            "size": [float(x) for x in component["size"]],
            "qty": int(component.get("qty", 1)),
            "holes": component.get("holes", []),
            "pilot": float(component.get("pilot", 2.1)),
            "screen": component.get("screen"),
            "ports": component.get("ports", []),
            "note": component.get("note", "verify with calipers" if "screen" in component or "servo" in component.get("name", "").lower() else None),
        }
    else:
        raise ValueError(f"Invalid component type: {type(component)}")

def get_presets(outer_l: float, outer_w: float, outer_h: float) -> Dict[str, Any]:
    """
    Computes parametric character appendage presets from body size:
    - cat ears: mirrored cones on top, base_d ~22% width, length ~35% height, tip_d ~15% base, tilt 8 deg outward.
    - stubby arms: mirrored tapered cones on left/right at mid height, base_d ~20% height, length ~30% width.
    - antenna: thin cylinder + ball on top.
    - feet: two cylinders/balls on bottom.
    """
    ear_base_d = round(outer_l * 0.22, 1)
    ear_length = round(outer_h * 0.35, 1)
    ear_tip_d = max(2.5, round(ear_base_d * 0.15, 1))

    arm_base_d = round(outer_h * 0.20, 1)
    arm_length = round(outer_l * 0.30, 1)
    arm_tip_d = max(3.0, round(arm_base_d * 0.60, 1))

    antenna_len = round(outer_h * 0.40, 1)

    foot_d = round(outer_w * 0.25, 1)

    return {
        "cat ears": {
            "id": "ears",
            "name": "Cat Ears",
            "type": "cone",
            "face": "top",
            "x": round(outer_l * 0.26, 1),
            "z": 0.0,
            "base_d": ear_base_d,
            "tip_d": ear_tip_d,
            "length": ear_length,
            "tilt_deg": 8.0,
            "mirror": True,
            "fillet": 1.0,
        },
        "stubby arms": {
            "id": "arms",
            "name": "Stubby Arms",
            "type": "cone",
            "face": "left",
            "x": 0.0,
            "z": 0.0,
            "base_d": arm_base_d,
            "tip_d": arm_tip_d,
            "length": arm_length,
            "tilt_deg": 0.0,
            "mirror": True,
            "fillet": 1.0,
        },
        "antenna": {
            "id": "antenna",
            "name": "Antenna",
            "type": "cylinder",
            "face": "top",
            "x": 0.0,
            "z": 0.0,
            "base_d": 3.0,
            "tip_d": 3.0,
            "length": antenna_len,
            "tilt_deg": 0.0,
            "mirror": False,
            "ball_tip": True,
            "ball_d": 8.0,
            "fillet": 0.5,
        },
        "feet": {
            "id": "feet",
            "name": "Feet",
            "type": "cylinder",
            "face": "bottom",
            "x": round(outer_l * 0.25, 1),
            "z": 0.0,
            "base_d": foot_d,
            "tip_d": foot_d,
            "length": 8.0,
            "tilt_deg": 0.0,
            "mirror": True,
            "fillet": 1.0,
        },
    }

def layout(
    components: List[Union[str, Dict[str, Any]]],
    clearance: float = 1.0,
    gap: float = 5.0,
    standoff: float = 4.0,
    headroom: float = 3.0,
    wall: float = 2.4,
    corner_radius: float = 12.0,
    split: str = "back",
) -> Dict[str, Any]:
    """
    Computes inner cavity dimensions, component placement, port cutouts, and auto-aligns screen windows.
    Default split is 'back' (front shell + back cover).
    """
    if not components:
        resolved = [resolve("esp32 devkit")]
    else:
        resolved = [resolve(c) for c in components]

    screens = [c for c in resolved if c.get("screen")]
    others = [c for c in resolved if not c.get("screen")]

    standoffs: List[Dict[str, Any]] = []
    windows: List[Dict[str, Any]] = []
    cutouts: List[Dict[str, Any]] = []

    if screens and others and split == "back":
        # Compact front-display + rear-electronics stack layout:
        # Display sits behind the front wall centered at (0, 0), boards/batteries stack cleanly behind it.
        max_disp_l = max(float(s["size"][0]) for s in screens)
        max_disp_panel_h = max(float(s["size"][1]) for s in screens)
        max_disp_t = max(float(s["size"][2]) for s in screens)

        max_other_l = max(float(o["size"][0]) for o in others)
        max_other_w = max(float(o["size"][1]) for o in others)
        sum_other_h = sum(float(o["size"][2]) for o in others) + max(0, len(others) - 1) * 3.0

        inner_l = max(55.0, max(max_disp_l, max_other_l) + 2.0 * clearance + 6.0)
        inner_w = max(35.0, max(max_disp_panel_h * 0.55, max_other_w) + 2.0 * clearance, max_disp_t + max_other_w + 8.0)
        inner_h = max(40.0, max_disp_panel_h + 8.0, standoff + sum_other_h + headroom)

        for s in screens:
            s["placed_center"] = [0.0, round(inner_w / 2.0 - float(s["size"][2]) / 2.0 - 1.0, 2), 0.0]
            scr = s["screen"]
            windows.append({
                "id": f"win_{s['id']}",
                "name": f"{s['name']} Screen Window",
                "face": "front",
                "shape": "rect",
                "w": float(scr.get("w", 22.0)),
                "h": float(scr.get("h", 11.0)),
                "x": round(float(scr.get("x", 0.0)), 2),
                "z": round(float(scr.get("z", 0.0)), 2),
                "corner_radius": 2.0,
            })

        cur_z = -inner_h / 2.0 + standoff
        for o in others:
            cz = cur_z + float(o["size"][2]) / 2.0
            o["placed_center"] = [0.0, round(-inner_w / 2.0 + float(o["size"][1]) / 2.0 + clearance, 2), round(cz, 2)]
            for hx, hy in o.get("holes", []):
                standoffs.append({
                    "x": round(hx, 2),
                    "y": round(hy, 2),
                    "hole_d": o.get("pilot", 2.1),
                    "height": standoff,
                })
            cur_z += float(o["size"][2]) + 3.0
    else:
        n = len(resolved)
        total_comp_l = sum(c["size"][0] * c.get("qty", 1) for c in resolved)
        total_gaps = (n - 1) * gap if n > 1 else 0.0
        inner_l = max(45.0, total_comp_l + total_gaps + 2.0 * clearance)
        inner_w = max(35.0, max(c["size"][1] for c in resolved) + 2.0 * clearance)
        inner_h = max(30.0, standoff + max(c["size"][2] for c in resolved) + headroom)

        current_x = -inner_l / 2.0 + clearance
        for comp in resolved:
            comp_l = comp["size"][0]
            center_x = current_x + comp_l / 2.0
            center_y = 0.0
            center_z = -inner_h / 2.0 + standoff + comp["size"][2] / 2.0

            comp["placed_center"] = [round(center_x, 2), round(center_y, 2), round(center_z, 2)]

            for hx, hy in comp.get("holes", []):
                standoffs.append({
                    "x": round(center_x + hx, 2),
                    "y": round(center_y + hy, 2),
                    "hole_d": comp.get("pilot", 2.1),
                    "height": standoff,
                })

            if comp.get("screen"):
                scr = comp["screen"]
                windows.append({
                    "id": f"win_{comp['id']}",
                    "name": f"{comp['name']} Screen Window",
                    "face": "front",
                    "shape": "rect",
                    "w": float(scr.get("w", 22.0)),
                    "h": float(scr.get("h", 11.0)),
                    "x": round(center_x + float(scr.get("x", 0.0)), 2),
                    "z": round(float(scr.get("z", 0.0)), 2),
                    "corner_radius": 2.0,
                })

            current_x += comp_l + gap

    # Auto-add connector/USB ports from resolved components (avoiding duplicate port faces/overlap)
    for comp in resolved:
        for idx, p in enumerate(comp.get("ports", [])):
            p_face = str(p.get("face", "left")).lower()
            pw = float(p.get("w", 9.4))
            ph = float(p.get("h", 3.6))
            wall_len = inner_l if p_face in ("front", "back", "top", "bottom") else inner_w
            wall_h = inner_w if p_face in ("top", "bottom") else inner_h
            max_px = max(0.0, wall_len / 2.0 - pw / 2.0 - 2.5)
            max_pz = max(0.0, wall_h / 2.0 - ph / 2.0 - 2.5)
            px = max(-max_px, min(max_px, float(p.get("x", 0.0))))
            pz = max(-max_pz, min(max_pz, float(p.get("z", 0.0))))
            # Keep USB-C/back ports only if face doesn't clash with front window
            if p_face == "front" and windows:
                p_face = "left"
            cutouts.append({
                "id": f"port_{comp['id']}_{idx}",
                "name": f"{comp['name']} Port",
                "face": p_face,
                "shape": "slot" if "usb" in comp.get("name", "").lower() else "rect",
                "x": round(px, 2),
                "z": round(pz, 2),
                "w": pw,
                "h": ph,
                "corner_radius": round(min(pw, ph) * 0.42, 2),
            })

    outer_l = inner_l + 2.0 * wall
    outer_w = inner_w + 2.0 * wall
    outer_h = inner_h + 2.0 * wall

    min_outer = min(outer_l, outer_w, outer_h)
    max_cr = round(min_outer * 0.40, 1)
    effective_cr = min(corner_radius, max_cr)

    return {
        "body": {
            "shape": "rounded_box",
            "corner_radius": effective_cr,
        },
        "inner": [round(inner_l, 2), round(inner_w, 2), round(inner_h, 2)],
        "wall": round(wall, 2),
        "corner_radius": effective_cr,
        "split": split,
        "components": resolved,
        "standoffs": standoffs,
        "windows": windows,
        "appendages": [],
        "cutouts": cutouts,
    }

def check(spec: Dict[str, Any], printer: Optional[Dict[str, Any]] = None) -> List[Dict[str, str]]:
    """
    Feasibility rules for enclosures, parts, and robot assemblies.
    """
    if spec.get("mode") == "robot":
        import cad_robot
        return cad_robot.check_robot(spec, printer)

    if printer is None:
        printer = get_printer_config()

    bed = printer.get("bed", [220.0, 220.0, 250.0])
    inner = spec.get("inner", [60.0, 40.0, 25.0])
    inner_l, inner_w, inner_h = float(inner[0]), float(inner[1]), float(inner[2])
    wall = float(spec.get("wall", 2.4))
    corner_radius = float(spec.get("corner_radius", spec.get("body", {}).get("corner_radius", 12.0)))
    split = spec.get("split", "back")

    outer_l = inner_l + 2.0 * wall
    outer_w = inner_w + 2.0 * wall
    outer_h = inner_h + 2.0 * wall

    issues: List[Dict[str, str]] = []

    # 1. Component Fit Check
    for comp in spec.get("components", []):
        c_size = comp.get("size", [0, 0, 0])
        c_name = comp.get("name", "Component")
        is_front_screen = bool(comp.get("screen")) and split == "back"
        if is_front_screen:
            # Front-mounted display stands in X-Z plane behind front wall (thickness along Y)
            req_l, req_w, req_h = float(c_size[0]), float(c_size[2]), float(c_size[1])
        else:
            req_l, req_w, req_h = float(c_size[0]), float(c_size[1]), float(c_size[2])
        if req_l > inner_l or req_w > inner_w or req_h > inner_h:
            issues.append({
                "level": "error",
                "msg": f"Component '{c_name}' ({c_size[0]:.1f}×{c_size[1]:.1f}×{c_size[2]:.1f} mm) does not fit inside inner cavity ({inner_l:.1f}×{inner_w:.1f}×{inner_h:.1f} mm)",
            })

    # 2. Wall Thickness Check
    if wall < 1.2:
        issues.append({
            "level": "error",
            "msg": f"Wall thickness {wall:.1f} mm is below the 1.2 mm minimum limit for structural integrity",
        })
    elif wall < 1.6:
        issues.append({
            "level": "warn",
            "msg": f"Wall thickness {wall:.1f} mm is thin; 2.0–2.4 mm recommended for rigid character shells",
        })

    # 3. Corner Radius / Geometry Check
    min_outer = min(outer_l, outer_w, outer_h)
    max_cr = min_outer * 0.40
    if corner_radius > max_cr + 0.1:
        issues.append({
            "level": "warn",
            "msg": f"Corner radius {corner_radius:.1f} mm exceeds 40% of body dimension ({max_cr:.1f} mm); clamped to prevent self-intersection",
        })

    # 4. Total Size & Bounding Box Check (including appendages)
    min_x = -outer_l / 2.0
    max_x = outer_l / 2.0
    min_y = 0.0 if split == "back" else -outer_w / 2.0
    max_y = outer_w if split == "back" else outer_w / 2.0
    min_z = -outer_h / 2.0
    max_z = outer_h / 2.0

    appendages = spec.get("appendages", [])
    for app in appendages:
        face = app.get("face", "top")
        length = float(app.get("length", 15.0))
        base_d = float(app.get("base_d", 10.0))
        app_x = float(app.get("x", 0.0))
        app_z = float(app.get("z", 0.0))
        is_mirror = bool(app.get("mirror", False))
        tilt = float(app.get("tilt_deg", 0.0))

        # Check total bounding envelope
        reach_x = abs(app_x) + length if face in ("left", "right") else abs(app_x) + base_d / 2.0
        reach_z = abs(app_z) + length if face in ("top", "bottom") else abs(app_z) + base_d / 2.0
        reach_y = outer_w + length if face in ("front", "back") else outer_w

        if reach_x > max_x:
            max_x = reach_x
            if is_mirror:
                min_x = -reach_x
        if reach_z > max_z:
            max_z = reach_z
        if face == "bottom":
            min_z = min(min_z, -outer_h / 2.0 - length)

    tot_l = max_x - min_x
    tot_w = max_y - min_y
    tot_h = max_z - min_z

    if tot_l > bed[0]:
        overshoot = tot_l - bed[0]
        issues.append({
            "level": "error",
            "msg": f"Total width {tot_l:.1f} mm exceeds printer bed ({bed[0]:.1f} mm) by {overshoot:.1f} mm on X axis",
        })
    if tot_w > bed[1]:
        overshoot = tot_w - bed[1]
        issues.append({
            "level": "error",
            "msg": f"Total depth {tot_w:.1f} mm exceeds printer bed ({bed[1]:.1f} mm) by {overshoot:.1f} mm on Y axis",
        })
    if tot_h > bed[2]:
        overshoot = tot_h - bed[2]
        issues.append({
            "level": "error",
            "msg": f"Total height {tot_h:.1f} mm exceeds printer bed ({bed[2]:.1f} mm) by {overshoot:.1f} mm on Z axis",
        })

    # 5. Window Checks
    windows = spec.get("windows", [])
    for idx, win in enumerate(windows):
        face = win.get("face", "front")
        w_shape = win.get("shape", "rect")
        win_w = float(win.get("w", win.get("d", 10.0)))
        win_h = float(win.get("h", win.get("d", 10.0)))
        win_x = float(win.get("x", 0.0))
        win_z = float(win.get("z", 0.0))
        win_id = win.get("id", f"win_{idx+1}")

        # Check proximity to body edges
        face_w = outer_w if face in ("left", "right") else outer_l
        face_h = outer_w if face in ("top", "bottom") else outer_h

        dist_left = (face_w / 2.0) - (abs(win_x) + win_w / 2.0)
        dist_top = (face_h / 2.0) - (abs(win_z) + win_h / 2.0)
        min_dist = min(dist_left, dist_top)

        if min_dist < 2.0:
            issues.append({
                "level": "error",
                "msg": f"Window '{win_id}' on {face} face is too close to body edge ({min_dist:.1f} mm < 2.0 mm clearance required)",
            })

    # 6. Appendage Checks (Overhangs, Tip diameter, Collisions)
    for idx, app in enumerate(appendages):
        app_id = app.get("id", f"app_{idx+1}")
        app_name = app.get("name", app_id)
        face = app.get("face", "top")
        tilt = float(app.get("tilt_deg", 0.0))
        tip_d = float(app.get("tip_d", app.get("base_d", 10.0)))
        base_d = float(app.get("base_d", 10.0))
        length = float(app.get("length", 15.0))
        app_x = float(app.get("x", 0.0))
        app_z = float(app.get("z", 0.0))

        # Tip diameter warning
        if tip_d < 1.5:
            issues.append({
                "level": "warn",
                "msg": f"Appendage '{app_name}' tip diameter ({tip_d:.1f} mm) is under 1.5 mm; may be delicate during FDM printing",
            })

        # Overhang angle check relative to vertical (+Z)
        if face in ("left", "right"):
            # Horizontal appendages have ~90° overhang from vertical
            eff_angle = 90.0 - abs(tilt)
            if eff_angle > 45.0:
                issues.append({
                    "level": "warn",
                    "msg": f"Appendage '{app_name}' overhang angle ({eff_angle:.0f}°) exceeds 45° from vertical; needs print supports (suggest printing shell on back cover face)",
                })
        elif face == "bottom":
            issues.append({
                "level": "warn",
                "msg": f"Appendage '{app_name}' on bottom face requires supports if printed upright",
            })
        elif face == "top":
            if abs(tilt) > 45.0:
                issues.append({
                    "level": "warn",
                    "msg": f"Appendage '{app_name}' tilt angle ({abs(tilt):.0f}°) exceeds 45° from vertical; needs supports",
                })

        # Collisions: Check if appendage overlaps with any window
        for win in windows:
            if win.get("face") == face:
                win_x = float(win.get("x", 0.0))
                win_z = float(win.get("z", 0.0))
                win_w = float(win.get("w", win.get("d", 10.0)))
                win_h = float(win.get("h", win.get("d", 10.0)))

                dx = abs(app_x - win_x)
                dz = abs(app_z - win_z)
                if dx < (base_d / 2.0 + win_w / 2.0) and dz < (base_d / 2.0 + win_h / 2.0):
                    issues.append({
                        "level": "error",
                        "msg": f"Appendage '{app_name}' collides with window '{win.get('id', 'win')}' on {face} face",
                    })

        # Collision with cavity: base position must stay on the solid wall
        if face == "top":
            wall_boundary_z = outer_h / 2.0 - wall
            if app_z < -wall_boundary_z:
                issues.append({
                    "level": "error",
                    "msg": f"Appendage '{app_name}' penetrates inner cavity",
                })

    # 7. Backward compatible cutouts check
    for idx, c in enumerate(spec.get("cutouts", [])):
        face = c.get("face", "front").lower()
        cx = float(c.get("x", 0.0))
        cz = float(c.get("z", 0.0))
        cw = float(c.get("w", 0.0))
        ch = float(c.get("h", 0.0))

        wall_len = inner_w if face in ("left", "right") else inner_l
        wall_h = inner_w if face in ("top", "bottom") else inner_h
        dist_left_corner = (wall_len / 2.0) + (cx - cw / 2.0)
        dist_right_corner = (wall_len / 2.0) - (cx + cw / 2.0)
        dist_bot_corner = (wall_h / 2.0) + (cz - ch / 2.0)
        dist_top_corner = (wall_h / 2.0) - (cz + ch / 2.0)
        min_corner_dist = min(dist_left_corner, dist_right_corner, dist_bot_corner, dist_top_corner)

        if min_corner_dist < 1.5:
            issues.append({
                "level": "error",
                "msg": f"Cutout #{idx+1} on {face} face is too close to cavity edge ({min_corner_dist:.1f} mm < 1.5 mm clearance)",
            })

    # 8. Height Warning
    if inner_h > 60.0:
        issues.append({
            "level": "warn",
            "msg": f"Inner height {inner_h:.1f} mm exceeds 60 mm; tall prints may be susceptible to bed adhesion warping",
        })

    # 9. Standard Info Notes
    issues.append({
        "level": "info",
        "msg": f"Split: {split.capitalize()} cover (0.2 mm fit tolerance). Recommended print orientation: flat on back cover face.",
    })

    return issues
