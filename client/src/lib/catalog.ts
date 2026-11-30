"use client";

import { createClient } from "@/utils/supabase/client";

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export type CatalogCategory =
  | "deskbot"
  | "keychain"
  | "cad_project"
  | "3d_model"
  | "enclosure";

export interface CatalogComponentItem {
  name: string;
  category: string;
  qty: number;
  spec?: string;
  pinout?: string;
}

export interface CatalogBuildStep {
  step: number;
  title: string;
  detail: string;
}

export interface CatalogProject {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: CatalogCategory | string;
  price_usd: number;
  difficulty: string;
  estimated_build_time: string;
  print_time: string;
  filament_grams: number;
  components: CatalogComponentItem[];
  cad_code: string;
  cad_language: string;
  firmware_code: string;
  firmware_language: string;
  wiring_notes: string;
  build_steps: CatalogBuildStep[];
  tags: string[];
  glb_url?: string | null;
  stl_url?: string | null;
  step_url?: string | null;
  thumbnail_url?: string | null;
  bundle_url?: string | null;
  file_size?: number;
  vertex_count?: number;
  face_count?: number;
  is_published: boolean;
  is_featured: boolean;
  author_id?: string;
  author_email?: string;
  created_at: string;
  updated_at?: string;
  source_backend?: "supabase" | "local";
}

export interface CatalogLoadResult {
  projects: CatalogProject[];
  backend: "supabase" | "local";
  supabaseConfigured: boolean;
  supabaseEmpty?: boolean;
  migrationNeeded?: boolean;
  errorMessage?: string;
}

export const CATEGORY_META: Record<
  string,
  { label: string; shortLabel: string; accentClass: string }
> = {
  deskbot: {
    label: "Deskbot Kit",
    shortLabel: "Deskbot",
    accentClass:
      "bg-[#00A2FF]/15 border-[#00A2FF]/40 text-[#0077CC] dark:text-[#5CC8FF]",
  },
  keychain: {
    label: "Keychain Kit",
    shortLabel: "Keychain",
    accentClass:
      "bg-fuchsia-400/15 border-fuchsia-400/40 text-fuchsia-700 dark:text-fuchsia-200",
  },
  cad_project: {
    label: "CAD Project",
    shortLabel: "CAD Project",
    accentClass:
      "bg-emerald-400/15 border-emerald-400/40 text-emerald-700 dark:text-emerald-300",
  },
  "3d_model": {
    label: "3D Model",
    shortLabel: "3D Model",
    accentClass:
      "bg-indigo-400/15 border-indigo-400/40 text-indigo-700 dark:text-indigo-200",
  },
  enclosure: {
    label: "Enclosure",
    shortLabel: "Enclosure",
    accentClass:
      "bg-amber-400/15 border-amber-400/40 text-amber-800 dark:text-amber-200",
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeRow(row: any, backend: "supabase" | "local"): CatalogProject {
  return {
    id: String(row.id),
    slug: String(row.slug || ""),
    title: String(row.title || "Untitled Project"),
    tagline: String(row.tagline || ""),
    description: String(row.description || ""),
    category: String(row.category || "deskbot"),
    price_usd: Number(row.price_usd ?? 0),
    difficulty: String(row.difficulty || "Beginner"),
    estimated_build_time: String(row.estimated_build_time || ""),
    print_time: String(row.print_time || ""),
    filament_grams: Number(row.filament_grams ?? 0),
    components: Array.isArray(row.components) ? row.components : [],
    cad_code: String(row.cad_code || ""),
    cad_language: String(row.cad_language || "python"),
    firmware_code: String(row.firmware_code || ""),
    firmware_language: String(row.firmware_language || "cpp"),
    wiring_notes: String(row.wiring_notes || ""),
    build_steps: Array.isArray(row.build_steps) ? row.build_steps : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    glb_url: row.glb_url || null,
    stl_url: row.stl_url || null,
    step_url: row.step_url || null,
    thumbnail_url: row.thumbnail_url || null,
    bundle_url:
      row.bundle_url ||
      (backend === "local"
        ? `/api/engine/catalog/projects/${row.id}/bundle.zip`
        : null),
    file_size: Number(row.file_size ?? 0),
    vertex_count: Number(row.vertex_count ?? 0),
    face_count: Number(row.face_count ?? 0),
    is_published: row.is_published !== false,
    is_featured: Boolean(row.is_featured),
    author_id: row.author_id ? String(row.author_id) : undefined,
    author_email: row.author_email || undefined,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
    source_backend: backend,
  };
}

async function fetchLocalCatalog(
  publishedOnly: boolean,
): Promise<CatalogProject[]> {
  try {
    const res = await fetch(
      `/api/engine/catalog/projects?published_only=${publishedOnly ? "true" : "false"}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((r) => normalizeRow(r, "local"));
  } catch {
    return [];
  }
}

export async function loadCatalogProjects(opts?: {
  publishedOnly?: boolean;
}): Promise<CatalogLoadResult> {
  const publishedOnly = opts?.publishedOnly ?? false;
  const supabaseConfigured = isSupabaseConfigured();

  if (supabaseConfigured) {
    try {
      const supabase = createClient();
      let query = supabase
        .from("catalog_projects")
        .select("*")
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false });

      if (publishedOnly) {
        query = query.eq("is_published", true);
      }

      const { data, error } = await query;

      if (error) {
        const msg = error.message || "";
        const missingTable =
          msg.includes("does not exist") ||
          msg.includes("schema cache") ||
          error.code === "42P01" ||
          error.code === "PGRST205";
        const localFallback = await fetchLocalCatalog(publishedOnly);
        return {
          projects: localFallback,
          backend: "local",
          supabaseConfigured: true,
          migrationNeeded: missingTable,
          errorMessage: missingTable
            ? "Supabase connected — run the catalog SQL migration to store cloud projects."
            : msg,
        };
      }

      if (data && data.length > 0) {
        return {
          projects: data.map((r) => normalizeRow(r, "supabase")),
          backend: "supabase",
          supabaseConfigured: true,
        };
      }

      const localFallback = await fetchLocalCatalog(publishedOnly);
      return {
        projects: localFallback,
        backend: "local",
        supabaseConfigured: true,
        supabaseEmpty: true,
      };
    } catch (err: unknown) {
      const localFallback = await fetchLocalCatalog(publishedOnly);
      return {
        projects: localFallback,
        backend: "local",
        supabaseConfigured: true,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Supabase fetch failed; showing local catalog.",
      };
    }
  }

  const localProjects = await fetchLocalCatalog(publishedOnly);
  return {
    projects: localProjects,
    backend: "local",
    supabaseConfigured: false,
  };
}
