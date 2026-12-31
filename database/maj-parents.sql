-- A lancer une fois dans Neon (SQL Editor)
CREATE TABLE IF NOT EXISTS "parent_accounts" (
  "id" serial PRIMARY KEY NOT NULL,
  "phone" text NOT NULL UNIQUE,
  "pin_hash" text NOT NULL
);
