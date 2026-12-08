const ARENA_BASE = "https://api.arena.ai/v1";

export async function streamChat(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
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

export async function listModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(`${ARENA_BASE}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return ["coding-router-preview"];
    const data = (await res.json()) as { data?: Array<{ id: string }> };
    return (data.data ?? []).map((m) => m.id);
  } catch {
    return ["coding-router-preview"];
  }
}
