import { db } from "@/db";
import { users } from "@/db/schema";
import { setSession } from "@/lib/session";
import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    email?: string;
    arenaApiKey?: string;
  } | null;

  const email = (body?.email ?? "").trim().toLowerCase();
  const arenaApiKey = (body?.arenaApiKey ?? "").trim();

  if (!email || !arenaApiKey) {
    return Response.json({ ok: false, error: "Email and Arena API Key are required" }, { status: 400 });
  }

  // Validate key with Arena
  try {
    const res = await fetch("https://api.arena.ai/v1/models", {
      headers: { Authorization: `Bearer ${arenaApiKey}` },
    });
    if (!res.ok) {
      return Response.json({ ok: false, error: "Invalid Arena API Key" }, { status: 401 });
    }
  } catch {
    return Response.json({ ok: false, error: "Could not reach Arena API" }, { status: 502 });
  }

  // Find or create user
  let user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];

  if (user) {
    await db.update(users).set({ arenaApiKey }).where(eq(users.id, user.id));
    user = { ...user, arenaApiKey };
  } else {
    const rows = await db
      .insert(users)
      .values({
        email,
        name: email.split("@")[0],
        arenaApiKey,
        bridgeApiKey: `brk_${uuid().replace(/-/g, "")}`,
      })
      .returning();
    user = rows[0];
  }

  await setSession(user.id);

  return Response.json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name },
  });
}
