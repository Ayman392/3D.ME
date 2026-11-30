import os
import math
from typing import Dict, Any, Tuple, List, Optional
import cadquery as cq
import trimesh

def build(spec: Dict[str, Any]) -> Tuple[cq.Workplane, Optional[cq.Workplane]]:
    """
    Builds character-style or standard enclosure: front shell + back cover (or base + lid),
    single replacement parts (bracket, plate, spacer, etc.), or character robot assemblies.
    """
    if spec.get("mode") == "robot":
        import cad_robot_build
        solids = cad_robot_build.build_robot_assembly_solids(spec)
        return solids.get("head_front"), solids.get("head_back")

    if spec.get("mode") == "part" or spec.get("part_type"):
        import cad_parts
        part = cad_parts.build_part(spec)
        return part, None

    inner = spec.get("inner", [60.0, 40.0, 25.0])
    inner_l, inner_w, inner_h = float(inner[0]), float(inner[1]), float(inner[2])
    wall = float(spec.get("wall", 2.4))
    
    # Corner radius with 40% clamp rule
    raw_cr = float(spec.get("corner_radius", spec.get("body", {}).get("corner_radius", 12.0)))
    outer_l = inner_l + 2.0 * wall
    outer_w = inner_w + 2.0 * wall
    outer_h = inner_h + 2.0 * wall
    min_outer = min(outer_l, outer_w, outer_h)
    corner_radius = min(raw_cr, min_outer * 0.40)

    split = spec.get("split", "back").lower()
    windows = spec.get("windows", [])
    appendages = spec.get("appendages", [])
    standoffs = spec.get("standoffs", [])
    cutouts = spec.get("cutouts", [])

    if split == "top":
        # Backward-compatible open box + top lid
        return _build_top_split(inner_l, inner_w, inner_h, wall, corner_radius, standoffs, cutouts, windows, appendages)
    else:
        # Default character-style front shell + back cover
        return _build_back_split(inner_l, inner_w, inner_h, wall, corner_radius, standoffs, cutouts, windows, appendages)

def _make_face_cutter(
    face: str,
    shape: str,
    w: float,
    h: float,
    x: float,
    z: float,
    corner_radius: float,
    outer_l: float,
    outer_w: float,
    outer_h: float,
    wall: float,
    split: str = "back",
) -> Tuple[str, cq.Workplane]:
    """Builds an aligned boolean cutter solid on any of the 6 enclosure faces."""
    f = (face or "front").lower().strip()
    s = (shape or "rect").lower().strip()
    thick = max(8.0, wall * 6.0)
    yc = outer_w / 2.0 if split == "back" else 0.0
    zc = 0.0 if split == "back" else outer_h / 2.0
    y_front = outer_w if split == "back" else outer_w / 2.0
    y_back = 0.0 if split == "back" else -outer_w / 2.0
    z_top = outer_h / 2.0 if split == "back" else outer_h
    z_bot = -outer_h / 2.0 if split == "back" else 0.0

    # Auto-round USB-style slots slightly while preserving rectangular cut bounds
    cr = float(corner_radius or 0.0)
    if s in ("slot", "usb_c", "pill") and cr <= 0.0:
        cr = min(w, h) * 0.45

    if f in ("front", "back"):
        y_pos = y_front if f == "front" else y_back
        if s == "round":
            cutter = (
                cq.Workplane("XY")
                .transformed(rotate=(90, 0, 0))
                .circle(max(0.5, w / 2.0))
                .extrude(thick, both=True)
                .translate((x, y_pos, zc + z))
            )
        else:
            cutter = cq.Workplane("XY").box(w, thick, h).translate((x, y_pos, zc + z))
            if cr > 0.25:
                safe_cr = min(cr, min(w, h) / 2.0 - 0.08)
                if safe_cr > 0.2:
                    cutter = cutter.edges("|Y").fillet(safe_cr)
        return f, cutter

    if f in ("left", "right"):
        x_pos = -outer_l / 2.0 if f == "left" else outer_l / 2.0
        if s == "round":
            cutter = (
                cq.Workplane("YZ")
                .circle(max(0.5, w / 2.0))
                .extrude(thick, both=True)
                .translate((x_pos, yc + x, zc + z))
            )
        else:
            cutter = cq.Workplane("XY").box(thick, w, h).translate((x_pos, yc + x, zc + z))
            if cr > 0.25:
                safe_cr = min(cr, min(w, h) / 2.0 - 0.08)
                if safe_cr > 0.2:
                    cutter = cutter.edges("|X").fillet(safe_cr)
        return f, cutter

    # Top or bottom
    z_pos = z_top if f == "top" else z_bot
    if s == "round":
        cutter = (
            cq.Workplane("XY")
            .circle(max(0.5, w / 2.0))
            .extrude(thick, both=True)
            .translate((x, yc + z, z_pos))
        )
    else:
        cutter = cq.Workplane("XY").box(w, h, thick).translate((x, yc + z, z_pos))
        if cr > 0.25:
            safe_cr = min(cr, min(w, h) / 2.0 - 0.08)
            if safe_cr > 0.2:
                cutter = cutter.edges("|Z").fillet(safe_cr)
    return f, cutter


def _build_appendage_solid(
    app: Dict[str, Any],
    outer_l: float,
    outer_w: float,
    outer_h: float,
    split: str = "back",
) -> List[cq.Workplane]:
    """Builds oriented appendage solids ready to union cleanly with the outer shell."""
    app_type = app.get("type", "cone").lower()
    face = app.get("face", "top").lower()
    base_d = float(app.get("base_d", 10.0))
    tip_d = float(app.get("tip_d", base_d))
    length = float(app.get("length", 15.0))
    tilt = float(app.get("tilt_deg", 0.0))
    app_x = float(app.get("x", 0.0))
    app_z = float(app.get("z", 0.0))
    app_y = float(app.get("y", 0.0))
    mirror = bool(app.get("mirror", False))
    ball_tip = bool(app.get("ball_tip", False))
    ball_d = float(app.get("ball_d", 8.0))

    yc = outer_w / 2.0 if split == "back" else 0.0
    z_top = outer_h / 2.0 if split == "back" else outer_h
    z_bot = -outer_h / 2.0 if split == "back" else 0.0
    zc = 0.0 if split == "back" else outer_h / 2.0
    y_front = outer_w if split == "back" else outer_w / 2.0
    y_back = 0.0 if split == "back" else -outer_w / 2.0

    results: List[cq.Workplane] = []
    signs = [-1, 1] if mirror else [1]
    embed = 1.2
    for s in signs:
        if app_type == "cone":
            r1 = max(0.5, base_d / 2.0)
            r2 = max(0.2, tip_d / 2.0)
            prim = cq.Solid.makeCone(r1, r2, max(1.0, length + embed))
        elif app_type == "cylinder":
            r = max(0.5, base_d / 2.0)
            prim = cq.Solid.makeCylinder(r, max(1.0, length + embed))
            if ball_tip:
                ball = cq.Solid.makeSphere(ball_d / 2.0).translate((0, 0, max(1.0, length + embed)))
                prim = prim.fuse(ball)
        elif app_type == "ball":
            prim = cq.Solid.makeSphere(max(0.5, base_d / 2.0))
        elif app_type == "capsule":
            r = max(0.5, base_d / 2.0)
            cyl_len = max(0.5, length + embed - base_d)
            prim = cq.Solid.makeCylinder(r, cyl_len)
            cap = cq.Solid.makeSphere(r).translate((0, 0, cyl_len))
            prim = prim.fuse(cap)
        else:
            prim = cq.Solid.makeCone(base_d / 2.0, max(0.5, tip_d / 2.0), length + embed)

        if face == "top":
            if tilt != 0.0:
                prim = prim.rotate((0, 0, 0), (0, 1, 0), s * tilt)
            prim = prim.translate((s * app_x, yc + app_y, z_top - embed))
        elif face in ("left", "right"):
            side_sign = -1 if face == "left" else 1
            cur_sign = s * side_sign
            prim = prim.rotate((0, 0, 0), (0, 1, 0), cur_sign * 90.0)
            if tilt != 0.0:
                prim = prim.rotate((0, 0, 0), (0, 1, 0), tilt)
            prim = prim.translate((cur_sign * (outer_l / 2.0 - embed), yc + app_y, zc + app_z))
        elif face == "bottom":
            prim = prim.rotate((0, 0, 0), (1, 0, 0), 180.0)
            if tilt != 0.0:
                prim = prim.rotate((0, 0, 0), (0, 1, 0), s * tilt)
            prim = prim.translate((s * app_x, yc + app_y, z_bot + embed))
        elif face == "front":
            prim = prim.rotate((0, 0, 0), (1, 0, 0), -90.0)
            prim = prim.translate((s * app_x, y_front - embed, zc + app_z))
        elif face == "back":
            prim = prim.rotate((0, 0, 0), (1, 0, 0), 90.0)
            prim = prim.translate((s * app_x, y_back + embed, zc + app_z))
        else:
            prim = prim.translate((s * app_x, yc + app_y, z_top - embed))

        results.append(cq.Workplane().add(prim))
    return results


def _build_back_split(
    inner_l: float,
    inner_w: float,
    inner_h: float,
    wall: float,
    corner_radius: float,
    standoffs: List[Dict[str, Any]],
    cutouts: List[Dict[str, Any]],
    windows: List[Dict[str, Any]],
    appendages: List[Dict[str, Any]],
) -> Tuple[cq.Workplane, cq.Workplane]:
    outer_l = inner_l + 2.0 * wall
    outer_w = inner_w + 2.0 * wall
    outer_h = inner_h + 2.0 * wall

    # 1. Main outer body solid in consistent global coordinates:
    # X: [-outer_l/2, outer_l/2], Y: [0, outer_w], Z: [-outer_h/2, outer_h/2]
    body = cq.Workplane("XY").box(outer_l, outer_w, outer_h).translate((0.0, outer_w / 2.0, 0.0))
    safe_cr = min(corner_radius, min(outer_l, outer_w, outer_h) * 0.40)
    if safe_cr > 0.5:
        body = body.edges("|Y").fillet(safe_cr)
        if safe_cr >= 4.0:
            try:
                body = body.edges(">Y").fillet(min(6.0, safe_cr / 2.0))
            except Exception:
                pass

    # 2. Appendages (fused cleanly onto outer solid before cavity is cut)
    for app in appendages:
        for prim_wp in _build_appendage_solid(app, outer_l, outer_w, outer_h, split="back"):
            try:
                body = body.union(prim_wp)
            except Exception:
                pass

    # 3. Cut inner cavity open from back (Y = 0) up to Y = outer_w - wall
    cav_y_len = max(2.0, outer_w - wall + 1.0)
    cavity = cq.Workplane("XY").box(inner_l, cav_y_len, inner_h).translate((0.0, cav_y_len / 2.0 - 1.0, 0.0))
    inner_r = min(max(1.0, safe_cr - wall), min(inner_l, inner_h) * 0.40)
    if inner_r > 0.5:
        try:
            cavity = cavity.edges("|Y").fillet(inner_r)
        except Exception:
            pass
    shell = body.cut(cavity)

    # 3b. Internal bottom-floor standoffs (when fitting cleanly in cavity)
    for s in standoffs:
        sx = float(s.get("x", 0.0))
        sy_off = float(s.get("y", 0.0))
        sh = min(float(s.get("height", 4.0)), max(1.0, inner_h - 4.0))
        hd = float(s.get("hole_d", 2.1))
        if sh > 0.5 and abs(sx) < inner_l / 2.0 - 3.5 and abs(sy_off) < inner_w / 2.0 - 3.5:
            sy = outer_w / 2.0 + sy_off
            sz_base = -inner_h / 2.0
            try:
                post = cq.Workplane("XY").workplane(offset=sz_base).circle(2.8).extrude(sh).translate((sx, sy, 0.0))
                shell = shell.union(post)
                if hd > 0.4:
                    hole = cq.Workplane("XY").workplane(offset=sz_base - 0.1).circle(hd / 2.0).extrude(sh + 0.5).translate((sx, sy, 0.0))
                    shell = shell.cut(hole)
            except Exception:
                pass

    # 4. Build Back Cover (Y in [0, wall] + hollow perimeter 2mm snap lip Y in [wall, wall + 2.0])
    cover_plate = cq.Workplane("XY").box(outer_l, wall, outer_h).translate((0.0, wall / 2.0, 0.0))
    if safe_cr > 0.5:
        try:
            cover_plate = cover_plate.edges("|Y").fillet(safe_cr)
        except Exception:
            pass

    lip_l = max(2.0, inner_l - 0.4)
    lip_h = max(2.0, inner_h - 0.4)
    lip_r = min(max(0.5, inner_r - 0.2), min(lip_l, lip_h) * 0.35)
    lip_outer = cq.Workplane("XY").box(lip_l, 2.0, lip_h).translate((0.0, wall + 1.0, 0.0))
    if lip_r > 0.5:
        try:
            lip_outer = lip_outer.edges("|Y").fillet(lip_r)
        except Exception:
            pass
    rim_w = min(2.4, max(1.4, wall * 0.75))
    if lip_l > rim_w * 2.5 and lip_h > rim_w * 2.5:
        lip_in_l = lip_l - 2.0 * rim_w
        lip_in_h = lip_h - 2.0 * rim_w
        lip_inner = cq.Workplane("XY").box(lip_in_l, 2.6, lip_in_h).translate((0.0, wall + 1.0, 0.0))
        lip_in_r = max(0.3, lip_r - rim_w)
        if lip_in_r > 0.4:
            try:
                lip_inner = lip_inner.edges("|Y").fillet(min(lip_in_r, min(lip_in_l, lip_in_h) * 0.35))
            except Exception:
                pass
        lip = lip_outer.cut(lip_inner)
    else:
        lip = lip_outer
    back_cover = cover_plate.union(lip)

    # 5. Cut Windows and Port Cutouts across all 6 faces
    for win in windows:
        face, cutter = _make_face_cutter(
            face=win.get("face", "front"),
            shape=win.get("shape", "rect"),
            w=float(win.get("w", win.get("d", 10.0))),
            h=float(win.get("h", win.get("d", 10.0))),
            x=float(win.get("x", 0.0)),
            z=float(win.get("z", 0.0)),
            corner_radius=float(win.get("corner_radius", 0.0)),
            outer_l=outer_l,
            outer_w=outer_w,
            outer_h=outer_h,
            wall=wall,
            split="back",
        )
        if face == "back":
            back_cover = back_cover.cut(cutter)
        else:
            shell = shell.cut(cutter)

    for c in cutouts:
        face, cutter = _make_face_cutter(
            face=c.get("face", "back"),
            shape=c.get("shape", "slot"),
            w=float(c.get("w", 9.4)),
            h=float(c.get("h", 3.6)),
            x=float(c.get("x", 0.0)),
            z=float(c.get("z", 0.0)),
            corner_radius=float(c.get("corner_radius", 1.5)),
            outer_l=outer_l,
            outer_w=outer_w,
            outer_h=outer_h,
            wall=wall,
            split="back",
        )
        if face == "back":
            back_cover = back_cover.cut(cutter)
        else:
            shell = shell.cut(cutter)

    return shell, back_cover

def _build_top_split(
    inner_l: float,
    inner_w: float,
    inner_h: float,
    wall: float,
    corner_radius: float,
    standoffs: List[Dict[str, Any]],
    cutouts: List[Dict[str, Any]],
    windows: List[Dict[str, Any]],
    appendages: List[Dict[str, Any]],
) -> Tuple[cq.Workplane, cq.Workplane]:
    outer_l = inner_l + 2.0 * wall
    outer_w = inner_w + 2.0 * wall
    outer_h = inner_h + wall

    base = cq.Workplane("XY").box(outer_l, outer_w, outer_h, centered=(True, True, False))
    safe_cr = min(corner_radius, min(outer_l, outer_w) / 2.0 - 0.2)
    if safe_cr > 0.0:
        base = base.edges("|Z").fillet(safe_cr)

    # Appendages on base (or top lid)
    lid_plate = cq.Workplane("XY").box(outer_l, outer_w, wall, centered=(True, True, False))
    if safe_cr > 0.0:
        lid_plate = lid_plate.edges("|Z").fillet(safe_cr)
    lip_l = max(1.0, inner_l - 0.4)
    lip_w = max(1.0, inner_w - 0.4)
    lip = cq.Workplane("XY").box(lip_l, lip_w, 2.0, centered=(True, True, False)).translate((0.0, 0.0, -2.0))
    lid = lid_plate.union(lip)

    for app in appendages:
        app_face = str(app.get("face", "top")).lower()
        for prim_wp in _build_appendage_solid(app, outer_l, outer_w, outer_h, split="top"):
            try:
                if app_face == "top":
                    # Place on top surface of lid
                    shifted = prim_wp.translate((0.0, 0.0, wall - outer_h))
                    lid = lid.union(shifted)
                else:
                    base = base.union(prim_wp)
            except Exception:
                pass

    cavity = (
        cq.Workplane("XY")
        .box(inner_l, inner_w, inner_h + 2.0, centered=(True, True, False))
        .translate((0.0, 0.0, wall))
    )
    base = base.cut(cavity)

    # Standoffs
    for s in standoffs:
        sx = float(s.get("x", 0.0))
        sy = float(s.get("y", 0.0))
        sh = float(s.get("height", 4.0))
        hd = float(s.get("hole_d", 2.1))
        if sh > 0.0:
            post = cq.Workplane("XY").workplane(offset=wall).circle(3.0).extrude(sh).translate((sx, sy, 0.0))
            base = base.union(post)
            if hd > 0.0:
                hole = cq.Workplane("XY").workplane(offset=wall).circle(hd / 2.0).extrude(sh + 0.1).translate((sx, sy, 0.0))
                base = base.cut(hole)

    # Windows & Cutouts
    for win in windows:
        face, cutter = _make_face_cutter(
            face=win.get("face", "front"),
            shape=win.get("shape", "rect"),
            w=float(win.get("w", win.get("d", 10.0))),
            h=float(win.get("h", win.get("d", 10.0))),
            x=float(win.get("x", 0.0)),
            z=float(win.get("z", 0.0)),
            corner_radius=float(win.get("corner_radius", 0.0)),
            outer_l=outer_l,
            outer_w=outer_w,
            outer_h=outer_h,
            wall=wall,
            split="top",
        )
        if face == "top":
            lid = lid.cut(cutter.translate((0.0, 0.0, -outer_h)))
        else:
            base = base.cut(cutter)

    for c in cutouts:
        face, cutter = _make_face_cutter(
            face=c.get("face", "front"),
            shape=c.get("shape", "slot"),
            w=float(c.get("w", 9.4)),
            h=float(c.get("h", 3.6)),
            x=float(c.get("x", 0.0)),
            z=float(c.get("z", 0.0)),
            corner_radius=float(c.get("corner_radius", 1.5)),
            outer_l=outer_l,
            outer_w=outer_w,
            outer_h=outer_h,
            wall=wall,
            split="top",
        )
        if face == "top":
            lid = lid.cut(cutter.translate((0.0, 0.0, -outer_h)))
        else:
            base = base.cut(cutter)

    return base, lid

def export_all(
    base: cq.Workplane,
    lid: cq.Workplane,
    out_dir: str,
    inner_h: float = 25.0,
    wall: float = 2.4,
    spec: Optional[Dict[str, Any]] = None,
) -> Dict[str, str]:
    """
    Exports front shell and back cover to STEP, STL, and GLB.
    Also produces an assembled GLB view with ghost components.
    """
    os.makedirs(out_dir, exist_ok=True)

    if spec and spec.get("mode") == "robot":
        import cad_robot_build
        return cad_robot_build.export_robot_spec(spec, out_dir)

    if lid is None:
        import shutil
        part_step = os.path.join(out_dir, "part.step")
        part_stl = os.path.join(out_dir, "part.stl")
        part_glb = os.path.join(out_dir, "part.glb")
        both_glb = os.path.join(out_dir, "both.glb")

        cq.exporters.export(base, part_step, cq.exporters.ExportTypes.STEP)
        cq.exporters.export(base, part_stl, cq.exporters.ExportTypes.STL, tolerance=0.005, angularTolerance=0.02)

        m = trimesh.load(part_stl)
        m.visual.face_colors = [255, 119, 0, 255]  # Accent orange
        m.export(part_glb)
        m.export(both_glb)

        # Mirror aliases for universal client compatibility
        for prefix in ["shell", "front_shell", "base", "cover", "back_cover", "lid"]:
            shutil.copyfile(part_step, os.path.join(out_dir, f"{prefix}.step"))
            shutil.copyfile(part_stl, os.path.join(out_dir, f"{prefix}.stl"))
            shutil.copyfile(part_glb, os.path.join(out_dir, f"{prefix}.glb"))

        return {
            "part_step": part_step,
            "part_stl": part_stl,
            "part_glb": part_glb,
            "shell_step": os.path.join(out_dir, "front_shell.step"),
            "shell_stl": os.path.join(out_dir, "front_shell.stl"),
            "shell_glb": os.path.join(out_dir, "front_shell.glb"),
            "cover_step": os.path.join(out_dir, "back_cover.step"),
            "cover_stl": os.path.join(out_dir, "back_cover.stl"),
            "cover_glb": os.path.join(out_dir, "back_cover.glb"),
            "both_glb": both_glb,
            "base_step": os.path.join(out_dir, "base.step"),
            "base_stl": os.path.join(out_dir, "base.stl"),
            "base_glb": os.path.join(out_dir, "base.glb"),
            "lid_step": os.path.join(out_dir, "lid.step"),
            "lid_stl": os.path.join(out_dir, "lid.stl"),
            "lid_glb": os.path.join(out_dir, "lid.glb"),
        }

    base_step = os.path.join(out_dir, "base.step")
    base_stl = os.path.join(out_dir, "base.stl")
    base_glb = os.path.join(out_dir, "base.glb")

    lid_step = os.path.join(out_dir, "lid.step")
    lid_stl = os.path.join(out_dir, "lid.stl")
    lid_glb = os.path.join(out_dir, "lid.glb")

    both_glb = os.path.join(out_dir, "both.glb")
    ghost_glb = os.path.join(out_dir, "ghost.glb")

    # Front shell & back cover alias filenames
    shell_step = os.path.join(out_dir, "front_shell.step")
    shell_stl = os.path.join(out_dir, "front_shell.stl")
    shell_glb = os.path.join(out_dir, "front_shell.glb")

    cover_step = os.path.join(out_dir, "back_cover.step")
    cover_stl = os.path.join(out_dir, "back_cover.stl")
    cover_glb = os.path.join(out_dir, "back_cover.glb")

    # Export OpenCASCADE STEP & STL
    cq.exporters.export(base, base_step, cq.exporters.ExportTypes.STEP)
    cq.exporters.export(base, base_stl, cq.exporters.ExportTypes.STL, tolerance=0.02, angularTolerance=0.1)

    cq.exporters.export(lid, lid_step, cq.exporters.ExportTypes.STEP)
    cq.exporters.export(lid, lid_stl, cq.exporters.ExportTypes.STL, tolerance=0.02, angularTolerance=0.1)

    # Convert to GLB via trimesh
    m_base = trimesh.load(base_stl)
    m_base.visual.face_colors = [42, 46, 61, 255]  # Graphite 750
    m_base.export(base_glb)

    m_lid = trimesh.load(lid_stl)
    m_lid.visual.face_colors = [55, 62, 80, 255]
    m_lid.export(lid_glb)

    # Copy / save named aliases
    import shutil
    shutil.copyfile(base_step, shell_step)
    shutil.copyfile(base_stl, shell_stl)
    shutil.copyfile(base_glb, shell_glb)

    shutil.copyfile(lid_step, cover_step)
    shutil.copyfile(lid_stl, cover_stl)
    shutil.copyfile(lid_glb, cover_glb)

    # Build assembled scene + Ghost components
    split = spec.get("split", "back") if spec else "back"
    inner_w = float(spec.get("inner", [60, 40, 25])[1]) if spec else 40.0
    outer_w = inner_w + 2.0 * wall
    scene_geoms = [m_base]

    m_lid_assembled = trimesh.load(lid_stl)
    m_lid_assembled.visual.face_colors = [55, 62, 80, 255]

    if split == "top":
        m_lid_assembled.apply_translation([0.0, 0.0, inner_h + wall])
    else:
        # For back cover, positioned at back opening (Y=0)
        # Lip is at Y=wall..wall+2, plate at Y=0..wall
        pass

    scene_geoms.append(m_lid_assembled)

    # Ghost Components
    ghost_meshes = []
    if spec and spec.get("components"):
        for comp in spec["components"]:
            size = comp.get("size", [20, 20, 10])
            placed = comp.get("placed_center", [0, 0, 0])
            if comp.get("screen") and split == "back":
                extents = [size[0], size[2], size[1]]
                g_y = outer_w - wall - float(size[2]) / 2.0 - 0.5
                pos = [placed[0], g_y, placed[2]]
            else:
                extents = size
                g_y = outer_w / 2.0 if split == "back" else placed[1]
                pos = [placed[0], g_y, placed[2]]
            gbox = trimesh.creation.box(extents=extents)
            gbox.apply_translation(pos)
            # Cyan translucent color for ghost component
            gbox.visual.face_colors = [0, 210, 255, 170]
            ghost_meshes.append(gbox)
            scene_geoms.append(gbox)

    if ghost_meshes:
        ghost_scene = trimesh.Scene(ghost_meshes)
        ghost_scene.export(ghost_glb)

    scene = trimesh.Scene(scene_geoms)
    scene.export(both_glb)

    return {
        "base_step": base_step,
        "base_stl": base_stl,
        "base_glb": base_glb,
        "lid_step": lid_step,
        "lid_stl": lid_stl,
        "lid_glb": lid_glb,
        "shell_step": shell_step,
        "shell_stl": shell_stl,
        "shell_glb": shell_glb,
        "cover_step": cover_step,
        "cover_stl": cover_stl,
        "cover_glb": cover_glb,
        "both_glb": both_glb,
        "ghost_glb": ghost_glb,
    }
