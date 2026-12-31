// Dialect adapter for the single-file trial only. The Next.js application
// continues to use the original pg-core column builders and PostgreSQL.
import { integer } from "drizzle-orm/sqlite-core";
export { sqliteTable as pgTable, integer, text, real as doublePrecision } from "drizzle-orm/sqlite-core";
export const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });
export const boolean = (name: string) => integer(name, { mode: "boolean" });
export const serial = (name: string) => ({
  primaryKey: () => integer(name).primaryKey({ autoIncrement: true }),
});
