// Transport de l’application Next.js. Le paquet d’essai a son propre point
// d’entrée et ne contient pas de connexion vers le serveur de l’établissement.
export const isStandalone = false;
export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, { ...init, cache: "no-store" });
}
export function isPersistent() {
  return true;
}
