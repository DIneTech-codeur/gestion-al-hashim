import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { sql } from "drizzle-orm";

// The static builder embeds the SQLite engine and Drizzle-generated DDL.
// No database files, session keys, or server environment variables are bundled.
declare const TRIAL_ENGINE: string;
declare const TRIAL_SCHEMA: string[];
const storageKey = "alhashim.local-trial.v1";
let engine: Promise<SqlJsStatic> | undefined;
let connection: Database | undefined;
let snapshot: string | null = null;
let persistent = true;
let queue = Promise.resolve();
export let db: SQLJsDatabase;
export const isPersistent = () => persistent;

function bytes(base64: string) {
  const input = atob(base64);
  const result = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) result[i] = input.charCodeAt(i);
  return result;
}

function encode(data: Uint8Array) {
  let parts = "";
  for (let i = 0; i < data.length; i += 8192) {
    parts += String.fromCharCode(...data.subarray(i, i + 8192));
  }
  return btoa(parts);
}

async function open() {
  engine ??= initSqlJs({ wasmBinary: bytes(TRIAL_ENGINE).buffer });
  const SQL = await engine;
  let source = snapshot;
  if (persistent) {
    try { source = localStorage.getItem(storageKey); }
    catch { persistent = false; }
  }
  if (connection && source === snapshot) return;
  connection?.close();
  connection = new SQL.Database(source ? bytes(source) : undefined);
  snapshot = source;
  db = drizzle(connection);
  if (!source) {
    db.transaction(tx => {
      for (const ddl of TRIAL_SCHEMA) tx.run(sql.raw(ddl));
    });
  }
}

function save() {
  if (!connection || !persistent) return;
  const next = encode(connection.export());
  try {
    localStorage.setItem(storageKey, next);
    snapshot = next;
  } catch {
    // A blocked browser store must not prevent trying the app. If storage fills
    // up, keep the working database in memory and display a warning for export.
    persistent = false;
  }
}

// A trial mutation, its audit record and the resulting snapshot form one
// operation. A failed handler rolls back instead of saving a partial change.
export function withTrial<T>(fn: () => Promise<T>, write: boolean): Promise<T> {
  const run = async () => {
    await open();
    db.run(sql`PRAGMA foreign_keys = ON`);
    db.run(sql`BEGIN`);
    let value: T;
    try {
      value = await fn();
      if (value instanceof Response && !value.ok) {
        db.run(sql`ROLLBACK`);
        return value;
      }
      db.run(sql`COMMIT`);
    } catch (e) {
      db.run(sql`ROLLBACK`);
      throw e;
    }
    if (write || !snapshot) save();
    return value;
  };
  const pending = queue.then(async () => {
    if (navigator.locks) return await navigator.locks.request(storageKey, run);
    return await run();
  });
  queue = pending.then(() => undefined, () => undefined);
  return pending;
}
