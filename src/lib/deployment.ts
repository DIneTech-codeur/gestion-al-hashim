// Reserved for the preconfigured local development database. This mode is
// never selected for a remote deployment or an explicitly configured server.
export function isLocalWorkshop() {
  const url = process.env.DATABASE_URL;
  if (!url || process.env.VERCEL || process.env.SESSION_SECRET || process.env.ALHASHIM_ADMIN_PASSWORD || process.env.ALHASHIM_ADMIN_EMAIL) return false;
  const { hostname, pathname } = new URL(url);
  return ["127.0.0.1", "localhost", "[::1]"].includes(hostname) && pathname === "/app_db";
}

export function currentAcademicYear() {
  const today = new Date();
  const year = today.getFullYear() - (today.getMonth() < 8 ? 1 : 0);
  return `${year}-${year + 1}`;
}
