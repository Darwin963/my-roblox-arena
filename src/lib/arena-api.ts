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
    signal?: AbortSignal;
  } = {},
): Promise<string> {
  const request = (json: boolean) => fetch(`${ARENA_BASE}/chat/completions`, {
    method: "POST",
    signal: opts.signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: opts.temperature ?? 0.25,
      max_tokens: opts.maxTokens ?? 2200,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  let res = await request(!!opts.json);
  if (opts.json && [400, 422].includes(res.status)) {
    const reason = await res.text().catch(() => "");
    if (/response_format|json_object|json mode/i.test(reason)) res = await request(false);
  }
  if (!res.ok) throw new Error(`Arena API error ${res.status}`);

  const data = (await res.json()) as {
    choices?: Array<{ finish_reason?: string; message?: { content?: string } }>;
  };

  if (data.choices?.[0]?.finish_reason === "length") throw new Error("Incomplete answer");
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
