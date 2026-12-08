import { db } from "@/db";
import { chats, messages, studioJobs } from "@/db/schema";
import { getSession } from "@/lib/session";
import { streamChat } from "@/lib/arena-api";
import { and, asc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user) return Response.json({ ok: false }, { status: 401 });
  if (!user.arenaApiKey) {
    return Response.json({ ok: false, error: "No Arena API key configured" }, { status: 400 });
  }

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

  const body = (await req.json().catch(() => ({}))) as { content?: string };
  const userContent = (body.content ?? "").trim();
  if (userContent.length < 1) {
    return Response.json({ ok: false, error: "Message is empty" }, { status: 400 });
  }

  // Insert user message
  await db.insert(messages).values({ chatId, role: "user", content: userContent });

  // Update title if first user message
  const allMsgs = await db
    .select()
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.id));

  const userMsgs = allMsgs.filter((m) => m.role === "user");
  if (userMsgs.length === 1) {
    const title = userContent.slice(0, 60) + (userContent.length > 60 ? "..." : "");
    await db.update(chats).set({ title }).where(eq(chats.id, chatId));
  }

  // Build messages array for Arena API
  const apiMessages = allMsgs.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Enhanced System Instruction for direct studio authority
  if (apiMessages[0].role === "system") {
    apiMessages[0].content += `\n\nCRITICAL: You have DIRECT AUTHORITY over the user's Roblox Studio. 
Whenever code is needed:
1. Always output Luau code in blocks.
2. ALWAYS include the <!-- STUDIO_SCRIPT ... --> directive.
3. If the user asks to "build" or "make" a system, generate all necessary scripts.
4. You can update existing scripts by using the same name.
5. Be concise but extremely effective. 
6. Use the latest Luau features.`;
  }

  // Stream response from Arena
  try {
    const arenaStream = await streamChat(user.arenaApiKey, chat.model, apiMessages);

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let fullContent = "";

    const readable = new ReadableStream({
      async start(controller) {
        const reader = arenaStream.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                const data = line.slice(6).trim();
                if (data === "[DONE]") continue;
                try {
                  const parsed = JSON.parse(data) as {
                    choices?: Array<{ delta?: { content?: string } }>;
                  };
                  const content = parsed.choices?.[0]?.delta?.content;
                  if (content) {
                    fullContent += content;
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
                  }
                } catch {
                  // skip unparseable chunks
                }
              }
            }
          }

          // Save assistant message
          const inserted = await db
            .insert(messages)
            .values({ chatId, role: "assistant", content: fullContent, model: chat.model })
            .returning();

          await db.update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, chatId));

          // Extract studio scripts from response
          const scriptRegex = /```lua\n([\s\S]*?)```[\s\S]*?<!--\s*STUDIO_SCRIPT\s+name="([^"]+)"\s+type="([^"]+)"\s+container="([^"]+)"\s*-->/g;
          let match;
          while ((match = scriptRegex.exec(fullContent)) !== null) {
            await db.insert(studioJobs).values({
              userId: user.id,
              chatId,
              messageId: inserted[0].id,
              scriptName: match[2],
              scriptType: match[3],
              container: match[4],
              code: match[1].trim(),
              status: "pending",
            });
          }

          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : "Stream error";
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "API error";
    return Response.json({ ok: false, error: errMsg }, { status: 502 });
  }
}
