-- A lancer une fois dans Neon (SQL Editor)
ALTER TABLE "formations" ADD COLUMN IF NOT EXISTS "subjects" text NOT NULL DEFAULT '';
ALTER TABLE "learners" ADD COLUMN IF NOT EXISTS "subjects" text NOT NULL DEFAULT '';
