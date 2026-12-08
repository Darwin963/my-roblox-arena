import { db } from "@/db";
import { studioJobs, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const key = req.headers.get("x-bridge-key") ?? "";
  if (!key) return Response.json({ ok: false }, { status: 401 });

  const user = (await db.select().from(users).where(eq(users.bridgeApiKey, key)).limit(1))[0];
  if (!user) return Response.json({ ok: false }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    jobId?: number;
    status?: string;
    message?: string;
    error?: string;
  };

  const jobId = Number(body.jobId);
  if (!jobId) return Response.json({ ok: false, error: "Missing jobId" }, { status: 400 });

  const status = body.status === "applied" ? "applied" : "failed";

  await db
    .update(studioJobs)
    .set({
      status,
      result: { message: body.message ?? null, error: body.error ?? null },
    })
    .where(and(eq(studioJobs.id, jobId), eq(studioJobs.userId, user.id)));

  return Response.json({ ok: true, status });
}
