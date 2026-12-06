-- 3D.me: catalog_projects table (ready-made project kits) with Row Level Security
-- Columns match the CatalogProject type in the client catalog loader.

CREATE TABLE IF NOT EXISTS public.catalog_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'deskbot',
    price_usd NUMERIC(8, 2) NOT NULL DEFAULT 0,
    difficulty TEXT NOT NULL DEFAULT 'Beginner',
    estimated_build_time TEXT NOT NULL DEFAULT '',
    print_time TEXT NOT NULL DEFAULT '',
    filament_grams NUMERIC(8, 1) NOT NULL DEFAULT 0,
    components JSONB NOT NULL DEFAULT '[]'::jsonb,
    cad_code TEXT NOT NULL DEFAULT '',
    cad_language TEXT NOT NULL DEFAULT 'python',
    firmware_code TEXT NOT NULL DEFAULT '',
    firmware_language TEXT NOT NULL DEFAULT 'cpp',
    wiring_notes TEXT NOT NULL DEFAULT '',
    build_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    tags TEXT[] NOT NULL DEFAULT '{}',
    glb_url TEXT,
    stl_url TEXT,
    step_url TEXT,
    thumbnail_url TEXT,
    bundle_url TEXT,
    file_size BIGINT NOT NULL DEFAULT 0,
    vertex_count INTEGER NOT NULL DEFAULT 0,
    face_count INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT false,
    is_featured BOOLEAN NOT NULL DEFAULT false,
    author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    author_email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The catalog page sorts by is_featured, then created_at
CREATE INDEX IF NOT EXISTS idx_catalog_projects_listing
    ON public.catalog_projects(is_published, is_featured DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_catalog_projects_author
    ON public.catalog_projects(author_id);

-- Keep updated_at current
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_catalog_projects_updated_at ON public.catalog_projects;
CREATE TRIGGER trg_catalog_projects_updated_at
    BEFORE UPDATE ON public.catalog_projects
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security
ALTER TABLE public.catalog_projects ENABLE ROW LEVEL SECURITY;

-- Everyone signed in can read published projects. Authors can also read their own drafts.
DROP POLICY IF EXISTS "Read published or own catalog projects" ON public.catalog_projects;
CREATE POLICY "Read published or own catalog projects"
    ON public.catalog_projects
    FOR SELECT
    TO authenticated
    USING (is_published = true OR author_id = auth.uid());

-- Authors can add, change and delete only their own projects.
DROP POLICY IF EXISTS "Authors can insert their own catalog projects" ON public.catalog_projects;
CREATE POLICY "Authors can insert their own catalog projects"
    ON public.catalog_projects
    FOR INSERT
    TO authenticated
    WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS "Authors can update their own catalog projects" ON public.catalog_projects;
CREATE POLICY "Authors can update their own catalog projects"
    ON public.catalog_projects
    FOR UPDATE
    TO authenticated
    USING (author_id = auth.uid())
    WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS "Authors can delete their own catalog projects" ON public.catalog_projects;
CREATE POLICY "Authors can delete their own catalog projects"
    ON public.catalog_projects
    FOR DELETE
    TO authenticated
    USING (author_id = auth.uid());

-- Note: rows seeded with the service role key (for example the starter kits)
-- bypass these policies, so they can be inserted with author_id NULL.
