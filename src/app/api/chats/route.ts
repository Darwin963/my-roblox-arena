import { db } from "@/db";
import { chats, messages } from "@/db/schema";
import { getSession } from "@/lib/session";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSession();
  if (!user) return Response.json({ ok: false }, { status: 401 });

  const rows = await db
    .select()
    .from(chats)
    .where(eq(chats.userId, user.id))
    .orderBy(desc(chats.updatedAt))
    .limit(100);

  return Response.json({ ok: true, chats: rows });
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user) return Response.json({ ok: false }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { title?: string; model?: string };

  const rows = await db
    .insert(chats)
    .values({
      userId: user.id,
      title: body.title || "New Chat",
      model: body.model || "coding-router-preview",
    })
    .returning();

  // Insert system prompt
  await db.insert(messages).values({
    chatId: rows[0].id,
    role: "system",
    content: `You are an expert Roblox game developer specializing in Luau scripting. You help users build Roblox games by generating scripts, explaining game mechanics, and solving scripting problems.

When the user asks you to create/build/make something for Roblox Studio:
1. Generate clean, well-commented Luau code
2. Wrap the code in a \`\`\`lua code block
3. Add a special directive line at the very end: <!-- STUDIO_SCRIPT name="ScriptName" type="Script|LocalScript|ModuleScript" container="ServerScriptService|StarterPlayerScripts|StarterGui|ReplicatedStorage|ServerStorage|Workspace" -->
4. Explain what the script does

You can respond in any language the user writes in. If they write in Arabic, respond in Arabic. If English, respond in English.

Always generate production-ready, safe Luau code using modern patterns (task.wait, task.spawn, pcall for DataStore calls, etc).`,
  });

  return Response.json({ ok: true, chat: rows[0] }, { status: 201 });
}
