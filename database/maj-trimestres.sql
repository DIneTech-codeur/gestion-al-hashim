-- A lancer une fois dans Neon (SQL Editor)
CREATE TABLE IF NOT EXISTS "bulletin_notes" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "year" text NOT NULL,
  "period" integer NOT NULL,
  "kind" text NOT NULL,
  "subject" text NOT NULL,
  "mark" real NOT NULL,
  UNIQUE ("learner_id", "year", "period", "kind", "subject")
);
