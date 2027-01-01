-- A lancer une fois dans Neon (SQL Editor)
ALTER TABLE "center_settings" ADD COLUMN IF NOT EXISTS "reinscription_fee" integer NOT NULL DEFAULT 5000;
CREATE TABLE IF NOT EXISTS "bulletin_marks" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "year" text NOT NULL,
  "period" integer NOT NULL,
  "subject" text NOT NULL,
  "mark" real NOT NULL,
  UNIQUE ("learner_id", "year", "period", "subject")
);

-- Nouveaux tarifs
UPDATE "center_settings" SET "registration_fee" = 10000, "reinscription_fee" = 5000, "annual_tuition_fee" = 400000,
  "tranche1_amount" = 150000, "tranche2_amount" = 150000, "tranche3_amount" = 100000;
UPDATE "formations" SET "annual_fee" = 400000;
