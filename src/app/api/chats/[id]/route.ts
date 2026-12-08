import { db } from "@/db";
import { chats, messages } from "@/db/schema";
import { getSession } from "@/lib/session";
import { and, asc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user) return Response.json({ ok: false }, { status: 401 });

  const { id } = await ctx.params;
  const chatId = Number(id);

  const chat = (
    await db
      .select()
      .from(chats)
      .where(and(eq(chats.id, chatId), eq(chats.userId, user.id)))
      .limit(1)
  )[0];

  if (!chat) return Response.json({ ok: false }, { status: 404 });

  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.id));

  return Response.json({
    ok: true,
    chat,
    messages: msgs.filter((m) => m.role !== "system"),
  });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user) return Response.json({ ok: false }, { status: 401 });

  const { id } = await ctx.params;
  const chatId = Number(id);

  await db
    .delete(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, user.id)));

  return Response.json({ ok: true });
}
