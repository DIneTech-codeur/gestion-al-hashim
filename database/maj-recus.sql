-- Base déjà installée : sauvegarder, puis exécuter une fois.
CREATE TABLE IF NOT EXISTS "cancelled_receipts" (
  "id" serial PRIMARY KEY NOT NULL,
  "receipt_number" text NOT NULL UNIQUE,
  "learner_id" integer NOT NULL,
  "amount" integer NOT NULL,
  "reason" text NOT NULL,
  "cancelled_by" text NOT NULL,
  "cancelled_at" timestamp DEFAULT now() NOT NULL
);
-- Installation Docker uniquement :
-- GRANT SELECT, INSERT ON cancelled_receipts TO alhashim_web;
-- GRANT USAGE, SELECT ON SEQUENCE cancelled_receipts_id_seq TO alhashim_web;
