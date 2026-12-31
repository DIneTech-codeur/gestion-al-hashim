import * as administration from "@/app/api/admin/route";
import * as attendance from "@/app/api/attendance/route";
import * as boarding from "@/app/api/boarding/route";
import * as bootstrap from "@/app/api/bootstrap/route";
import * as communication from "@/app/api/communications/route";
import * as documents from "@/app/api/documents/route";
import * as equipment from "@/app/api/equipments/route";
import * as finance from "@/app/api/finances/route";
import * as training from "@/app/api/formations/route";
import * as learners from "@/app/api/learners/route";
import * as staff from "@/app/api/staff/route";
import { closeProfile } from "./profiles";
import { withTrial } from "./store";

export { isPersistent } from "./store";
export const isStandalone = true;

// Share the workflow handlers, without running an HTTP server or modifying
// window.fetch. The standalone build resolves their data layer to ./store.
type Methods = Partial<Record<"GET" | "POST" | "PATCH" | "DELETE", (r: Request) => Promise<Response>>>;
const actions: Record<string, Methods> = {
  "/api/admin": administration,
  "/api/attendance": attendance,
  "/api/boarding": boarding,
  "/api/bootstrap": bootstrap,
  "/api/communications": communication,
  "/api/documents": documents,
  "/api/equipments": equipment,
  "/api/finances": finance,
  "/api/formations": training,
  "/api/learners": learners,
  "/api/staff": staff,
  "/api/auth/logout": { POST: closeProfile },
};

export async function apiFetch(path: string, init?: RequestInit) {
  const url = new URL(path, "https://essai.invalid");
  const request = new Request(url, init);
  const handler = actions[url.pathname]?.[request.method as keyof Methods];
  if (!handler) throw new Error("Opération indisponible dans l’essai.");
  return withTrial(() => handler(request), url.pathname !== "/api/bootstrap");
}
