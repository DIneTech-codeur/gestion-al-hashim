CREATE TABLE IF NOT EXISTS "quran_progress" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "date" text NOT NULL,
  "type" text NOT NULL,
  "surah" text NOT NULL,
  "verses" text NOT NULL DEFAULT '',
  "hizb" integer,
  "mention" text NOT NULL,
  "recorded_by" text NOT NULL
);
