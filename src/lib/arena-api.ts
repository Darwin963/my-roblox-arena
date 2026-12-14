const ARENA_BASE = "https://api.arena.ai/v1";

type ChatMessage = {
  role: string;
  content: string;
};

export async function streamChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(`${ARENA_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Arena API error ${res.status}: ${text}`);
  }

  if (!res.body) {
    throw new Error("No response body from Arena API");
  }

  return res.body;
}

export async function completeChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  opts: {
    temperature?: number;
    maxTokens?: number;
    json?: boolean;
  } = {},
): Promise<string> {
  const res = await fetch(`${ARENA_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: opts.temperature ?? 0.25,
      max_tokens: opts.maxTokens ?? 2200,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Arena API error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("Arena API returned an empty response");
  }

  return text;
}

export async function listModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(`${ARENA_BASE}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return ["coding-router-preview"];
    const data = (await res.json()) as { data?: Array<{ id: string }> };
    const models = (data.data ?? []).map((m) => m.id).filter(Boolean);
    return Array.from(new Set(["coding-router-preview", ...models]));
  } catch {
    return ["coding-router-preview"];
  }
}
