-- A lancer une fois dans Neon (SQL Editor)
CREATE TABLE IF NOT EXISTS "bulletin_info" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "year" text NOT NULL,
  "period" integer NOT NULL,
  "arabic_name" text NOT NULL DEFAULT '',
  "memorisation" text NOT NULL DEFAULT '',
  UNIQUE ("learner_id", "year", "period")
);
CREATE TABLE IF NOT EXISTS "seals" (
  "key" text PRIMARY KEY NOT NULL,
  "data" text NOT NULL
);
