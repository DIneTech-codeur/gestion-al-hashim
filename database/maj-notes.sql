-- A lancer une fois dans Neon (SQL Editor)
CREATE TABLE IF NOT EXISTS "learner_notes" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "date" text NOT NULL,
  "category" text NOT NULL,
  "content" text NOT NULL,
  "visible_to_parent" boolean NOT NULL DEFAULT false,
  "recorded_by" text NOT NULL
);
