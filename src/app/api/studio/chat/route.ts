import { db } from "@/db";
import { users } from "@/db/schema";
import { completeChat } from "@/lib/arena-api";
import {
  buildStudioAgentMessages,
  extractJsonObject,
  normalizeAgentPayload,
} from "@/lib/studio-agent";
import { eq } from "drizzle-orm";

export const maxDuration = 90;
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
  try {
    return await handle(req);
  } catch {
    return Response.json({ ok: false, error: "Studio service unavailable. Try again shortly." }, { status: 503 });
  }
}

async function handle(req: Request) {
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

  const incomingHistory = (Array.isArray(body?.history) ? body.history : []).filter(
    (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
  );

  const dedupedHistory =
    incomingHistory.length > 0 &&
    incomingHistory[incomingHistory.length - 1].role === "user" &&
    incomingHistory[incomingHistory.length - 1].content.trim() === message
      ? incomingHistory.slice(0, -1)
      : incomingHistory;

  const messages = buildStudioAgentMessages({
    message: message.replace(/^Explain only\. Include the answer in assistantMessage and return no operations\. /, ""),
    model,
    placeId: body?.context?.placeId ?? null,
    placeName: body?.context?.placeName ?? null,
    selection: Array.isArray(body?.context?.selection) ? body.context.selection.filter(Boolean) : [],
    history: dedupedHistory,
  });

  const chatOnly = body?.mode === "chat";
  if (chatOnly) {
    messages[0].content = "Answer in the user's language in plain text. You cannot edit Studio in chat mode.";
  } else {
    messages[0].content += "\nFor large builds implement a compact first stage with reusable functions. Target under 3000 tokens. Never truncate code. Explain what remains. Generated scripts run on Play.";
  }

  function reply(assistantMessage: string, operations: ReturnType<typeof normalizeAgentPayload>["operations"] = []) {
    return Response.json({ ok: true, model, assistantMessage, operations, appliedCount: operations.length });
  }

  try {
    const raw = await completeChat(user.arenaApiKey, model, messages, {
      temperature: 0.2, maxTokens: chatOnly ? 3000 : 6000, json: !chatOnly,
      signal: AbortSignal.timeout(72000),
    });
    if (chatOnly) return reply(raw);
    try {
      const result = extractJsonObject(raw);
      if (!result || !Array.isArray(result.operations)) throw new Error("Invalid response");
      const payload = normalizeAgentPayload(result);
      return reply(payload.assistantMessage, payload.operations);
    } catch {
      if (!raw.includes("{") && !raw.includes("```")) return reply(raw + "\n\nNo scripts applied.");
      return reply("Arena returned incomplete code. No edits applied. Try one smaller step or switch models.");
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    const status = Number(detail.match(/^Arena API error (\d+)/)?.[1]);
    if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) {
      return Response.json({ ok: false, error: "Arena timed out. Try a smaller task or a faster model." }, { status: 504 });
    }
    const reason = status === 429 ? "Arena rate limit reached. Wait before retrying."
      : status === 401 || status === 403 ? "Arena rejected the AI key. Sign in again on the website."
      : status === 402 ? "Check the balance of your Arena account."
      : [400,404,422].includes(status) ? "Model rejected the request. Switch models or shorten the prompt."
      : detail === "Incomplete answer" ? "Response too long. Request a smaller step. Nothing was applied."
      : "Arena did not return a usable answer. Retry or change models.";
    return Response.json({ ok: false, error: reason }, { status: status === 429 ? 429 : 502 });
  }
}
