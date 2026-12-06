-- 3D.me: columns used by the Studio page that the first migration did not create

-- The Studio page reads and writes these two columns.
ALTER TABLE public.generations ADD COLUMN IF NOT EXISTS prompt TEXT;
ALTER TABLE public.generations ADD COLUMN IF NOT EXISTS glb_path TEXT;

-- The Studio page inserts rows without a name, and name is NOT NULL.
-- A default keeps such inserts from failing. (The page should also send a name.)
ALTER TABLE public.generations ALTER COLUMN name SET DEFAULT 'Untitled model';

-- Let signed-in users replace their own model files (needed for upsert).
DROP POLICY IF EXISTS "Authenticated users can update their own models" ON storage.objects;
CREATE POLICY "Authenticated users can update their own models"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'models' AND
        (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'models' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );
