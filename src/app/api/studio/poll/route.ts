import { db } from "@/db";
import { studioJobs, users } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";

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

  const pending = await db
    .select()
    .from(studioJobs)
    .where(and(eq(studioJobs.userId, user.id), eq(studioJobs.status, "pending")))
    .orderBy(asc(studioJobs.id))
    .limit(1);

  if (pending.length === 0) {
    return Response.json({ ok: true, job: null });
  }

  const job = pending[0];
  await db.update(studioJobs).set({ status: "dispatched" }).where(eq(studioJobs.id, job.id));

  return Response.json({
    ok: true,
    job: {
      id: job.id,
      scriptName: job.scriptName,
      scriptType: job.scriptType,
      container: job.container,
      code: job.code,
    },
  });
}
