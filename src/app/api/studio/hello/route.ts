import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const key = req.headers.get("x-bridge-key") ?? "";
  if (!key) return Response.json({ ok: false }, { status: 401 });

  const user = (await db.select().from(users).where(eq(users.bridgeApiKey, key)).limit(1))[0];
  if (!user) return Response.json({ ok: false }, { status: 401 });

  await db
    .update(users)
    .set({ studioConnected: true, studioLastSeen: new Date() })
    .where(eq(users.id, user.id));

  return Response.json({ ok: true, message: "Connected" });
}
