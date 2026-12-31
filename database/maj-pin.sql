-- A lancer une fois dans Neon (SQL Editor)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pin_hash" text;
CREATE UNIQUE INDEX IF NOT EXISTS "users_pin_hash_unique" ON "users" ("pin_hash");
