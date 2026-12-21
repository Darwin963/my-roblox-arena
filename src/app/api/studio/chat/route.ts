import { db } from "@/db";
import { users } from "@/db/schema";
import { completeChat } from "@/lib/arena-api";
import {
  buildStudioAgentMessages,
  extractJsonObject,
  normalizeAgentPayload,
} from "@/lib/studio-agent";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type RequestBody = {
  message?: string;
  model?: string;
  mode?: "chat" | "agent";
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  context?: {
    placeId?: string;
    placeName?: string;
    selection?: Array<{ name: string; className: string; path: string }>;
  };
};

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

  const body = (await req.json().catch(() => null)) as RequestBody | null;
  const message = (body?.message ?? "").trim();
  if (!message) {
    return Response.json({ ok: false, error: "Message is required." }, { status: 400 });
  }

  const model = (body?.model ?? "coding-router-preview").trim() || "coding-router-preview";

  await db
    .update(users)
    .set({ studioConnected: true, studioLastSeen: new Date() })
    .where(eq(users.id, user.id));

  const incomingHistory = (body?.history ?? []).filter(
    (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
  );

  const dedupedHistory =
    incomingHistory.length > 0 &&
    incomingHistory[incomingHistory.length - 1].role === "user" &&
    incomingHistory[incomingHistory.length - 1].content.trim() === message
      ? incomingHistory.slice(0, -1)
      : incomingHistory;

  const messages = buildStudioAgentMessages({
    message,
    model,
    placeId: body?.context?.placeId ?? null,
    placeName: body?.context?.placeName ?? null,
    selection: body?.context?.selection ?? [],
    history: dedupedHistory,
  });

  const chatOnly = body?.mode === "chat";
  if (chatOnly) {
    messages[0].content = "Answer in the user's language. Return JSON with assistantMessage containing the full answer and operations set to []. You cannot modify Studio in Chat mode.";
  }

  try {
    const raw = await completeChat(user.arenaApiKey, model, messages, {
      temperature: 0.2,
      maxTokens: 2600,
      json: true,
    });

    const payload = normalizeAgentPayload(extractJsonObject(raw));

    return Response.json({
      ok: true,
      model,
      assistantMessage: payload.assistantMessage,
      operations: chatOnly ? [] : payload.operations,
      appliedCount: chatOnly ? 0 : payload.operations.length,
    });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Unknown AI error";
    return Response.json({ ok: false, error: messageText }, { status: 500 });
  }
}
