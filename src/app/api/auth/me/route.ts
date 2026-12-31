import { db } from "@/db";
import { centerSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ensureDatabaseInitialized } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseInitialized();
    const user = await getCurrentUser();
    const [settings] = await db.select().from(centerSettings).limit(1);

    return Response.json({
      authenticated: Boolean(user),
      user,
      center: settings
        ? {
            centerName: settings.centerName,
            shortName: settings.shortName,
            city: settings.city,
            country: settings.country,
            academicYear: settings.academicYear,
          }
        : null,
    });
  } catch (error) {
    console.error("Erreur /api/auth/me:", error);
    return Response.json({ authenticated: false, user: null }, { status: 500 });
  }
}
