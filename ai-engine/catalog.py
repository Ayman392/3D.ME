"""
catalog.py - Storefront Catalog & Creator Upload Studio Router (/catalog/*).

Manages sellable DIY CAD projects, deskbots, enclosures, and 3D models stored locally
in ~/.3dme/catalog.db & ~/.3dme/catalog/<slug>/, including BOM components, CAD source,
firmware code, ZIP maker bundle export, CAD-project import, and Supabase migration SQL.
"""

import io
import json
import logging
import os
import re
import shutil
import sqlite3
import uuid
import zipfile
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
import trimesh
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response

logger = logging.getLogger("3dme.catalog")

router = APIRouter(prefix="/catalog", tags=["catalog"])

DOT_3DME_DIR = os.path.expanduser("~/.3dme")
CATALOG_FILES_DIR = os.path.join(DOT_3DME_DIR, "catalog")
CATALOG_DB_PATH = os.path.join(DOT_3DME_DIR, "catalog.db")
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(BASE_DIR)
MIGRATION_SQL_PATH = os.path.join(
    REPO_ROOT, "supabase", "migrations", "20261128000001_create_catalog_projects.sql"
)


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return s[:64] or f"project-{uuid.uuid4().hex[:8]}"


def _init_catalog_db() -> None:
    os.makedirs(CATALOG_FILES_DIR, exist_ok=True)
    with sqlite3.connect(CATALOG_DB_PATH, timeout=20.0) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA busy_timeout=10000;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS catalog_projects (
                id TEXT PRIMARY KEY,
                slug TEXT UNIQUE NOT NULL,
                title TEXT NOT NULL,
                tagline TEXT DEFAULT '',
                description TEXT DEFAULT '',
                category TEXT NOT NULL DEFAULT 'deskbot',
                price_usd REAL NOT NULL DEFAULT 0.0,
                difficulty TEXT NOT NULL DEFAULT 'Beginner',
                estimated_build_time TEXT DEFAULT '',
                print_time TEXT DEFAULT '',
                filament_grams INTEGER DEFAULT 0,
                components_json TEXT NOT NULL DEFAULT '[]',
                cad_code TEXT DEFAULT '',
                cad_language TEXT NOT NULL DEFAULT 'python',
                firmware_code TEXT DEFAULT '',
                firmware_language TEXT NOT NULL DEFAULT 'cpp',
                wiring_notes TEXT DEFAULT '',
                build_steps_json TEXT NOT NULL DEFAULT '[]',
                tags_json TEXT NOT NULL DEFAULT '[]',
                glb_filename TEXT,
                stl_filename TEXT,
                step_filename TEXT,
                thumbnail_filename TEXT,
                file_size INTEGER DEFAULT 0,
                vertex_count INTEGER DEFAULT 0,
                face_count INTEGER DEFAULT 0,
                is_published INTEGER NOT NULL DEFAULT 1,
                is_featured INTEGER NOT NULL DEFAULT 0,
                author_email TEXT DEFAULT 'studio@3dme.local',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )
        conn.commit()


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(CATALOG_DB_PATH, timeout=20.0)
    conn.execute("PRAGMA busy_timeout=10000;")
    conn.row_factory = sqlite3.Row
    return conn


def _parse_json_field(raw: Optional[str], default: Any) -> Any:
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default


def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    slug = d["slug"]
    d["components"] = _parse_json_field(d.pop("components_json", "[]"), [])
    d["build_steps"] = _parse_json_field(d.pop("build_steps_json", "[]"), [])
    d["tags"] = _parse_json_field(d.pop("tags_json", "[]"), [])
    d["is_published"] = bool(d.get("is_published", 1))
    d["is_featured"] = bool(d.get("is_featured", 0))

    pid = d["id"]
    for field, url_key in (
        ("glb_filename", "glb_url"),
        ("stl_filename", "stl_url"),
        ("step_filename", "step_url"),
        ("thumbnail_filename", "thumbnail_url"),
    ):
        fname = d.get(field)
        d[url_key] = f"/api/engine/catalog/projects/{pid}/files/{fname}" if fname else None

    d["bundle_url"] = f"/api/engine/catalog/projects/{pid}/bundle.zip"
    d["storage_slug"] = slug
    return d


def upsert_project_record(payload: Dict[str, Any]) -> Dict[str, Any]:
    _init_catalog_db()
    now_iso = datetime.now(timezone.utc).isoformat()
    slug = _slugify(payload.get("slug") or payload.get("title") or "")
    pid = payload.get("id") or f"cat_{uuid.uuid5(uuid.NAMESPACE_DNS, slug).hex[:12]}"

    with _get_conn() as conn:
        existing = conn.execute("SELECT id, created_at FROM catalog_projects WHERE slug = ? OR id = ?", (slug, pid)).fetchone()
        created_at = existing["created_at"] if existing else now_iso
        if existing:
            pid = existing["id"]

        conn.execute(
            """
            INSERT INTO catalog_projects (
                id, slug, title, tagline, description, category, price_usd, difficulty,
                estimated_build_time, print_time, filament_grams, components_json,
                cad_code, cad_language, firmware_code, firmware_language, wiring_notes,
                build_steps_json, tags_json, glb_filename, stl_filename, step_filename,
                thumbnail_filename, file_size, vertex_count, face_count,
                is_published, is_featured, author_email, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                title=excluded.title,
                tagline=excluded.tagline,
                description=excluded.description,
                category=excluded.category,
                price_usd=excluded.price_usd,
                difficulty=excluded.difficulty,
                estimated_build_time=excluded.estimated_build_time,
                print_time=excluded.print_time,
                filament_grams=excluded.filament_grams,
                components_json=excluded.components_json,
                cad_code=excluded.cad_code,
                cad_language=excluded.cad_language,
                firmware_code=excluded.firmware_code,
                firmware_language=excluded.firmware_language,
                wiring_notes=excluded.wiring_notes,
                build_steps_json=excluded.build_steps_json,
                tags_json=excluded.tags_json,
                glb_filename=COALESCE(excluded.glb_filename, catalog_projects.glb_filename),
                stl_filename=COALESCE(excluded.stl_filename, catalog_projects.stl_filename),
                step_filename=COALESCE(excluded.step_filename, catalog_projects.step_filename),
                thumbnail_filename=COALESCE(excluded.thumbnail_filename, catalog_projects.thumbnail_filename),
                file_size=COALESCE(NULLIF(excluded.file_size, 0), catalog_projects.file_size),
                vertex_count=COALESCE(NULLIF(excluded.vertex_count, 0), catalog_projects.vertex_count),
                face_count=COALESCE(NULLIF(excluded.face_count, 0), catalog_projects.face_count),
                is_published=excluded.is_published,
                is_featured=excluded.is_featured,
                author_email=COALESCE(excluded.author_email, catalog_projects.author_email),
                updated_at=excluded.updated_at
            """,
            (
                pid,
                slug,
                payload.get("title", "Untitled Project"),
                payload.get("tagline", ""),
                payload.get("description", ""),
                payload.get("category", "deskbot"),
                float(payload.get("price_usd") or 0.0),
                payload.get("difficulty", "Beginner"),
                payload.get("estimated_build_time", ""),
                payload.get("print_time", ""),
                int(payload.get("filament_grams") or 0),
                json.dumps(payload.get("components") or []),
                payload.get("cad_code", ""),
                payload.get("cad_language", "python"),
                payload.get("firmware_code", ""),
                payload.get("firmware_language", "cpp"),
                payload.get("wiring_notes", ""),
                json.dumps(payload.get("build_steps") or []),
                json.dumps(payload.get("tags") or []),
                os.path.basename(payload["glb_path"]) if payload.get("glb_path") else payload.get("glb_filename"),
                os.path.basename(payload["stl_path"]) if payload.get("stl_path") else payload.get("stl_filename"),
                os.path.basename(payload["step_path"]) if payload.get("step_path") else payload.get("step_filename"),
                os.path.basename(payload["thumbnail_path"]) if payload.get("thumbnail_path") else payload.get("thumbnail_filename"),
                int(payload.get("file_size") or 0),
                int(payload.get("vertex_count") or 0),
                int(payload.get("face_count") or 0),
                1 if payload.get("is_published", True) else 0,
                1 if payload.get("is_featured", False) else 0,
                payload.get("author_email", "studio@3dme.local"),
                created_at,
                now_iso,
            ),
        )
        conn.commit()
    return get_project_record(pid) or {}


def get_project_record(identifier: str) -> Optional[Dict[str, Any]]:
    _init_catalog_db()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM catalog_projects WHERE id = ? OR slug = ?",
            (identifier, identifier),
        ).fetchone()
    return _row_to_dict(row) if row else None


def _ensure_seeded_once() -> None:
    _init_catalog_db()
    with _get_conn() as conn:
        cnt = conn.execute("SELECT COUNT(*) FROM catalog_projects").fetchone()[0]
    if cnt == 0:
        import catalog_seed
        logger.info("Seeding initial sellable DIY CAD catalog (~/.3dme/catalog.db)...")
        catalog_seed.ensure_catalog_seeded(upsert_project_record)


def _extract_trimesh(file_path: str) -> trimesh.Trimesh:
    loaded = trimesh.load(file_path)
    if isinstance(loaded, trimesh.Scene):
        geoms = [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
        if not geoms:
            raise ValueError("Uploaded 3D file contains no mesh geometry.")
        return trimesh.util.concatenate(geoms) if len(geoms) > 1 else geoms[0]
    if isinstance(loaded, trimesh.Trimesh):
        return loaded
    raise ValueError("Unsupported 3D geometry format.")


def _render_thumbnail_from_mesh(mesh: trimesh.Trimesh, thumb_path: str) -> None:
    faces = mesh.faces
    if len(faces) > 2500:
        stride = max(1, len(faces) // 2500)
        faces = faces[::stride]
    verts_subset = mesh.vertices[faces]
    fig = plt.figure(figsize=(6.4, 4.0), facecolor="#071324")
    ax = fig.add_subplot(111, projection="3d")
    ax.set_facecolor("#071324")
    ax.axis("off")
    poly = Poly3DCollection(
        verts_subset, alpha=0.94, facecolor="#1E4B7A", edgecolor="#38BDF8", linewidths=0.35
    )
    ax.add_collection3d(poly)
    scale = mesh.vertices.flatten()
    ax.auto_scale_xyz(scale, scale, scale)
    ax.view_init(elev=26, azim=42)
    plt.savefig(thumb_path, bbox_inches="tight", pad_inches=0.06, dpi=110, facecolor="#071324")
    plt.close(fig)


@router.get("/migration-sql")
def get_migration_sql():
    if not os.path.exists(MIGRATION_SQL_PATH):
        raise HTTPException(status_code=404, detail="Supabase catalog migration file not found.")
    with open(MIGRATION_SQL_PATH, "r", encoding="utf-8") as f:
        sql = f.read()
    return {"sql": sql, "filename": os.path.basename(MIGRATION_SQL_PATH)}


@router.post("/seed")
def trigger_catalog_seed(force: bool = False):
    import catalog_seed

    _init_catalog_db()
    if not force:
        with _get_conn() as conn:
            cnt = conn.execute("SELECT COUNT(*) FROM catalog_projects").fetchone()[0]
        if cnt > 0:
            return {"status": "ok", "seeded": 0, "total": cnt, "message": "Catalog already populated."}

    seeded = catalog_seed.ensure_catalog_seeded(upsert_project_record)
    return {"status": "ok", "seeded": seeded}


@router.get("/projects")
def list_catalog_projects(
    category: Optional[str] = None,
    search: Optional[str] = None,
    published_only: bool = False,
):
    _ensure_seeded_once()
    with _get_conn() as conn:
        query = "SELECT * FROM catalog_projects WHERE 1=1"
        params: List[Any] = []
        if published_only:
            query += " AND is_published = 1"
        if category and category.lower() != "all":
            query += " AND lower(category) = ?"
            params.append(category.lower())
        query += " ORDER BY is_featured DESC, created_at DESC"
        rows = conn.execute(query, params).fetchall()

    items = [_row_to_dict(r) for r in rows]
    if search and search.strip():
        q = search.strip().lower()
        items = [
            p for p in items
            if q in p["title"].lower()
            or q in (p.get("tagline") or "").lower()
            or q in " ".join(p.get("tags") or []).lower()
            or any(q in (c.get("name") or "").lower() for c in p.get("components") or [])
        ]
    return items


@router.get("/projects/{identifier}")
def get_catalog_project(identifier: str):
    _ensure_seeded_once()
    proj = get_project_record(identifier)
    if not proj:
        raise HTTPException(status_code=404, detail=f"Catalog project '{identifier}' not found.")
    return proj


@router.post("/projects")
async def create_or_upload_catalog_project(
    title: str = Form(...),
    slug: Optional[str] = Form(None),
    tagline: str = Form(""),
    description: str = Form(""),
    category: str = Form("deskbot"),
    price_usd: float = Form(0.0),
    difficulty: str = Form("Beginner"),
    estimated_build_time: str = Form("45 mins"),
    print_time: str = Form("2h 30m"),
    filament_grams: int = Form(60),
    components_json: str = Form("[]"),
    cad_code: str = Form(""),
    cad_language: str = Form("python"),
    firmware_code: str = Form(""),
    firmware_language: str = Form("cpp"),
    wiring_notes: str = Form(""),
    build_steps_json: str = Form("[]"),
    tags_json: str = Form("[]"),
    is_published: bool = Form(True),
    is_featured: bool = Form(False),
    author_email: str = Form("studio@3dme.local"),
    source_cad_project_id: Optional[str] = Form(None),
    source_storage_model_id: Optional[str] = Form(None),
    glb_file: Optional[UploadFile] = File(None),
    stl_file: Optional[UploadFile] = File(None),
    step_file: Optional[UploadFile] = File(None),
    thumbnail_file: Optional[UploadFile] = File(None),
):
    _init_catalog_db()
    clean_slug = _slugify(slug or title)
    with _get_conn() as conn:
        exists = conn.execute("SELECT id FROM catalog_projects WHERE slug = ?", (clean_slug,)).fetchone()
        if exists:
            clean_slug = f"{clean_slug}-{uuid.uuid4().hex[:4]}"

    target_dir = os.path.join(CATALOG_FILES_DIR, clean_slug)
    os.makedirs(target_dir, exist_ok=True)

    saved_files: Dict[str, Optional[str]] = {
        "glb_path": None,
        "stl_path": None,
        "step_path": None,
        "thumbnail_path": None,
    }

    # Optional pre-import from existing CAD project directory
    if source_cad_project_id:
        import cad_project
        cad_dir = cad_project.get_project_dir(source_cad_project_id)
        for cand_glb in ("assembly.glb", "both.glb", "front_shell.glb", "part.glb", "assembled.glb", "head_front.glb"):
            p = os.path.join(cad_dir, cand_glb)
            if os.path.exists(p):
                shutil.copy2(p, os.path.join(target_dir, "model.glb"))
                saved_files["glb_path"] = os.path.join(target_dir, "model.glb")
                break
        for cand_stl in ("front_shell.stl", "part.stl", "base.stl"):
            p = os.path.join(cad_dir, cand_stl)
            if os.path.exists(p):
                shutil.copy2(p, os.path.join(target_dir, "model.stl"))
                saved_files["stl_path"] = os.path.join(target_dir, "model.stl")
                break
        for cand_step in ("front_shell.step", "part.step", "base.step"):
            p = os.path.join(cad_dir, cand_step)
            if os.path.exists(p):
                shutil.copy2(p, os.path.join(target_dir, "model.step"))
                saved_files["step_path"] = os.path.join(target_dir, "model.step")
                break
        thumb_src = os.path.join(cad_dir, "thumbnail.png")
        if os.path.exists(thumb_src):
            shutil.copy2(thumb_src, os.path.join(target_dir, "thumbnail.png"))
            saved_files["thumbnail_path"] = os.path.join(target_dir, "thumbnail.png")

    # Optional pre-import from ~/.3dme/models/ generated job
    if source_storage_model_id:
        import storage
        for ext, key in ((".glb", "glb_path"), (".stl", "stl_path")):
            src = os.path.join(storage.MODELS_DIR, f"{source_storage_model_id}{ext}")
            if not os.path.exists(src):
                src = os.path.join(BASE_DIR, "outputs", f"{source_storage_model_id}{ext}")
            if os.path.exists(src):
                dst = os.path.join(target_dir, f"model{ext}")
                shutil.copy2(src, dst)
                saved_files[key] = dst

    # Direct file uploads take precedence
    if glb_file and glb_file.filename:
        dst = os.path.join(target_dir, "model.glb")
        with open(dst, "wb") as f:
            f.write(await glb_file.read())
        saved_files["glb_path"] = dst

    if stl_file and stl_file.filename:
        dst = os.path.join(target_dir, "model.stl")
        with open(dst, "wb") as f:
            f.write(await stl_file.read())
        saved_files["stl_path"] = dst

    if step_file and step_file.filename:
        dst = os.path.join(target_dir, "model.step")
        with open(dst, "wb") as f:
            f.write(await step_file.read())
        saved_files["step_path"] = dst

    if thumbnail_file and thumbnail_file.filename:
        ext = os.path.splitext(thumbnail_file.filename)[1].lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp"):
            ext = ".png"
        dst = os.path.join(target_dir, f"thumbnail{ext}")
        with open(dst, "wb") as f:
            f.write(await thumbnail_file.read())
        saved_files["thumbnail_path"] = dst

    # Cross-convert STL <-> GLB if only one uploaded, or compile CAD code if neither uploaded
    file_size = 0
    vertex_count = 0
    face_count = 0

    if not saved_files["glb_path"] and saved_files["stl_path"]:
        m = _extract_trimesh(saved_files["stl_path"])
        m.visual.face_colors = [30, 58, 95, 255]
        glb_dst = os.path.join(target_dir, "model.glb")
        m.export(glb_dst)
        saved_files["glb_path"] = glb_dst

    if not saved_files["glb_path"] and cad_code.strip():
        try:
            import catalog_seed
            if "parts" in cad_code:
                compiled = catalog_seed.compile_cad_project_assets(cad_code, target_dir)
                saved_files.update({
                    "glb_path": compiled["glb_path"],
                    "stl_path": compiled["stl_path"],
                    "step_path": compiled["step_path"],
                    "thumbnail_path": saved_files["thumbnail_path"] or compiled["thumbnail_path"],
                })
        except Exception as cad_err:
            logger.warning(f"CAD compile notice for '{clean_slug}': {cad_err}")

    if saved_files["glb_path"] and os.path.exists(saved_files["glb_path"]):
        try:
            m = _extract_trimesh(saved_files["glb_path"])
            file_size = os.path.getsize(saved_files["glb_path"])
            vertex_count = int(len(m.vertices))
            face_count = int(len(m.faces))
            if not saved_files["stl_path"]:
                stl_dst = os.path.join(target_dir, "model.stl")
                m.export(stl_dst)
                saved_files["stl_path"] = stl_dst
            if not saved_files["thumbnail_path"]:
                thumb_dst = os.path.join(target_dir, "thumbnail.png")
                _render_thumbnail_from_mesh(m, thumb_dst)
                saved_files["thumbnail_path"] = thumb_dst
        except Exception as mesh_err:
            logger.warning(f"Mesh inspection notice for '{clean_slug}': {mesh_err}")

    payload: Dict[str, Any] = {
        "slug": clean_slug,
        "title": title.strip(),
        "tagline": tagline.strip(),
        "description": description.strip(),
        "category": category.strip().lower(),
        "price_usd": price_usd,
        "difficulty": difficulty,
        "estimated_build_time": estimated_build_time,
        "print_time": print_time,
        "filament_grams": filament_grams,
        "components": _parse_json_field(components_json, []),
        "cad_code": cad_code,
        "cad_language": cad_language,
        "firmware_code": firmware_code,
        "firmware_language": firmware_language,
        "wiring_notes": wiring_notes,
        "build_steps": _parse_json_field(build_steps_json, []),
        "tags": _parse_json_field(tags_json, []),
        "is_published": is_published,
        "is_featured": is_featured,
        "author_email": author_email,
        "file_size": file_size,
        "vertex_count": vertex_count,
        "face_count": face_count,
        **saved_files,
    }
    created = upsert_project_record(payload)
    return created


@router.put("/projects/{project_id}")
async def update_catalog_project(
    project_id: str,
    title: Optional[str] = Form(None),
    tagline: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    price_usd: Optional[float] = Form(None),
    difficulty: Optional[str] = Form(None),
    estimated_build_time: Optional[str] = Form(None),
    print_time: Optional[str] = Form(None),
    filament_grams: Optional[int] = Form(None),
    components_json: Optional[str] = Form(None),
    cad_code: Optional[str] = Form(None),
    cad_language: Optional[str] = Form(None),
    firmware_code: Optional[str] = Form(None),
    firmware_language: Optional[str] = Form(None),
    wiring_notes: Optional[str] = Form(None),
    build_steps_json: Optional[str] = Form(None),
    tags_json: Optional[str] = Form(None),
    is_published: Optional[bool] = Form(None),
    is_featured: Optional[bool] = Form(None),
    glb_file: Optional[UploadFile] = File(None),
    stl_file: Optional[UploadFile] = File(None),
    step_file: Optional[UploadFile] = File(None),
    thumbnail_file: Optional[UploadFile] = File(None),
):
    existing = get_project_record(project_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Project not found.")

    slug = existing["slug"]
    target_dir = os.path.join(CATALOG_FILES_DIR, slug)
    os.makedirs(target_dir, exist_ok=True)

    merged = dict(existing)
    for k, v in (
        ("title", title),
        ("tagline", tagline),
        ("description", description),
        ("category", category),
        ("price_usd", price_usd),
        ("difficulty", difficulty),
        ("estimated_build_time", estimated_build_time),
        ("print_time", print_time),
        ("filament_grams", filament_grams),
        ("cad_code", cad_code),
        ("cad_language", cad_language),
        ("firmware_code", firmware_code),
        ("firmware_language", firmware_language),
        ("wiring_notes", wiring_notes),
        ("is_published", is_published),
        ("is_featured", is_featured),
    ):
        if v is not None:
            merged[k] = v

    if components_json is not None:
        merged["components"] = _parse_json_field(components_json, [])
    if build_steps_json is not None:
        merged["build_steps"] = _parse_json_field(build_steps_json, [])
    if tags_json is not None:
        merged["tags"] = _parse_json_field(tags_json, [])

    if glb_file and glb_file.filename:
        dst = os.path.join(target_dir, "model.glb")
        with open(dst, "wb") as f:
            f.write(await glb_file.read())
        merged["glb_path"] = dst
        m = _extract_trimesh(dst)
        merged["file_size"] = os.path.getsize(dst)
        merged["vertex_count"] = int(len(m.vertices))
        merged["face_count"] = int(len(m.faces))
    if stl_file and stl_file.filename:
        dst = os.path.join(target_dir, "model.stl")
        with open(dst, "wb") as f:
            f.write(await stl_file.read())
        merged["stl_path"] = dst
    if step_file and step_file.filename:
        dst = os.path.join(target_dir, "model.step")
        with open(dst, "wb") as f:
            f.write(await step_file.read())
        merged["step_path"] = dst
    if thumbnail_file and thumbnail_file.filename:
        ext = os.path.splitext(thumbnail_file.filename)[1].lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp"):
            ext = ".png"
        dst = os.path.join(target_dir, f"thumbnail{ext}")
        with open(dst, "wb") as f:
            f.write(await thumbnail_file.read())
        merged["thumbnail_path"] = dst

    return upsert_project_record(merged)


@router.delete("/projects/{project_id}")
def delete_catalog_project(project_id: str):
    existing = get_project_record(project_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Project not found.")

    with _get_conn() as conn:
        conn.execute("DELETE FROM catalog_projects WHERE id = ?", (existing["id"],))
        conn.commit()

    pdir = os.path.join(CATALOG_FILES_DIR, existing["slug"])
    if os.path.exists(pdir):
        shutil.rmtree(pdir, ignore_errors=True)
    return {"status": "deleted", "id": existing["id"]}


@router.get("/projects/{project_id}/files/{filename}")
def get_catalog_file(project_id: str, filename: str):
    proj = get_project_record(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    safe_name = os.path.basename(filename)
    path = os.path.join(CATALOG_FILES_DIR, proj["slug"], safe_name)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail=f"Asset '{safe_name}' not found.")

    media = "application/octet-stream"
    if safe_name.endswith(".glb"):
        media = "model/gltf-binary"
    elif safe_name.endswith(".stl"):
        media = "model/stl"
    elif safe_name.endswith(".png"):
        media = "image/png"
    elif safe_name.endswith((".jpg", ".jpeg")):
        media = "image/jpeg"
    elif safe_name.endswith(".webp"):
        media = "image/webp"
    return FileResponse(path, media_type=media, filename=safe_name)


@router.get("/projects/{project_id}/bundle.zip")
def download_project_bundle(project_id: str):
    proj = get_project_record(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    pdir = os.path.join(CATALOG_FILES_DIR, proj["slug"])
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for fn, arc in (
            (proj.get("glb_filename"), f"cad/{proj['slug']}.glb"),
            (proj.get("stl_filename"), f"cad/{proj['slug']}.stl"),
            (proj.get("step_filename"), f"cad/{proj['slug']}.step"),
            (proj.get("thumbnail_filename"), f"preview/{proj.get('thumbnail_filename')}"),
        ):
            if fn:
                fp = os.path.join(pdir, fn)
                if os.path.exists(fp):
                    zf.write(fp, arc)

        if proj.get("cad_code"):
            ext = "scad" if proj.get("cad_language") == "openscad" else "py"
            zf.writestr(f"cad/design.{ext}", proj["cad_code"])

        if proj.get("firmware_code"):
            f_ext = "ino" if proj.get("firmware_language") == "cpp" else ("py" if proj.get("firmware_language") == "python" else "json")
            zf.writestr(f"firmware/main.{f_ext}", proj["firmware_code"])

        guide_lines = [
            f"# {proj['title']}",
            "",
            proj.get("tagline") or "",
            "",
            f"- **Category**: {proj['category']}",
            f"- **Difficulty**: {proj['difficulty']}",
            f"- **Print Time**: {proj.get('print_time') or 'N/A'} | **Filament**: {proj.get('filament_grams') or 0} g",
            "",
            "## Components (BOM)",
        ]
        for c in proj.get("components") or []:
            line = f"- **{c.get('qty', 1)}x {c.get('name', 'Component')}** ({c.get('category', 'Hardware')})"
            if c.get("spec"):
                line += f" — {c['spec']}"
            if c.get("pinout"):
                line += f" | Pinout: {c['pinout']}"
            guide_lines.append(line)

        if proj.get("wiring_notes"):
            guide_lines.extend(["", "## Wiring Pinout", "```text", proj["wiring_notes"], "```"])

        if proj.get("build_steps"):
            guide_lines.extend(["", "## Assembly & Build Steps"])
            for s in proj["build_steps"]:
                guide_lines.append(f"{s.get('step', '')}. **{s.get('title', '')}** — {s.get('detail', '')}")

        zf.writestr("README_BUILD_GUIDE.md", "\n".join(guide_lines))

    buf.seek(0)
    return Response(
        content=buf.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{proj["slug"]}-kit.zip"'},
    )


@router.get("/import-sources")
def list_importable_sources():
    """Lists existing CAD projects and generated 3D models ready to import into the Studio uploader."""
    import cad_project
    import storage

    cad_projs = cad_project.list_projects()
    gen_models = storage.list_jobs(status="completed", limit=25)
    return {"cad_projects": cad_projs, "generated_models": gen_models}
