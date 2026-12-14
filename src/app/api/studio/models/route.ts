import { db } from "@/db";
import { users } from "@/db/schema";
import { listModels } from "@/lib/arena-api";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const key = req.headers.get("x-bridge-key") ?? "";
  if (!key) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const user = (await db.select().from(users).where(eq(users.bridgeApiKey, key)).limit(1))[0];
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!user.arenaApiKey) {
    return Response.json(
      { ok: false, error: "Arena API key is missing for this account." },
      { status: 400 },
    );
  }

  const models = await listModels(user.arenaApiKey);

  return Response.json({
    ok: true,
    defaultModel: "coding-router-preview",
    models: models.slice(0, 40),
  });
}
