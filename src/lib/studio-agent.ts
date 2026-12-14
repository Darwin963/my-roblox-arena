type StudioRef = {
  name: string;
  className: string;
  path: string;
};

export type AgentOperation = {
  action?: "upsert" | "replaceSelection" | "run";
  scriptName: string;
  scriptType: "Script" | "LocalScript" | "ModuleScript";
  container:
    | "ServerScriptService"
    | "StarterPlayerScripts"
    | "StarterGui"
    | "ReplicatedStorage"
    | "ServerStorage"
    | "Workspace"
    | "Selection";
  code: string;
  summary?: string;
};

export type AgentPayload = {
  assistantMessage: string;
  operations: AgentOperation[];
};

export function buildStudioAgentMessages(input: {
  message: string;
  model: string;
  placeName?: string | null;
  placeId?: string | null;
  selection?: StudioRef[];
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}) {
  const selectionText = (input.selection ?? []).length
    ? input.selection!
        .slice(0, 12)
        .map((item) => `${item.path} (${item.className})`)
        .join("\n")
    : "No selection";

  const system = `You are Arena x Roblox Studio Agent.
You are operating INSIDE Roblox Studio and can directly create or update scripts in the user's place.

Your job:
- Understand the user's request.
- Decide what scripts are needed.
- Return JSON ONLY.
- Never return markdown fences.
- Never ask where to place scripts unless absolutely impossible.
- Infer the best script containers automatically.
- Reply in the same language as the user's latest message.
- Be concise, powerful, and production-ready.

Return this exact JSON shape:
{
  "assistantMessage": "short helpful reply in the user's language",
  "operations": [
    {
      "action": "upsert",
      "scriptName": "ScriptName",
      "scriptType": "Script",
      "container": "ServerScriptService",
      "summary": "what this script does",
      "code": "full Luau code here"
    }
  ]
}

Rules for operations:
- Use action "upsert" by default.
- Use container "Selection" if the user explicitly wants to modify the selected object.
- Always produce complete runnable Luau code.
- Use modern Luau patterns.
- Prefer small number of high-quality scripts.
- If no code is needed, return an empty operations array.
- If the user requests a big system, you may return multiple scripts.

Current Studio context:
Place name: ${input.placeName ?? "Unknown"}
Place ID: ${input.placeId ?? "Unknown"}
Selection:
${selectionText}`;

  const history = (input.history ?? []).slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  return [
    { role: "system", content: system },
    ...history,
    { role: "user", content: input.message },
  ];
}

export function extractJsonObject(raw: string) {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as AgentPayload;
  } catch {
    const first = trimmed.indexOf("{");
    const last = trimmed.lastIndexOf("}");
    if (first > -1 && last > first) {
      const sliced = trimmed.slice(first, last + 1);
      return JSON.parse(sliced) as AgentPayload;
    }
    throw new Error("The model did not return valid JSON.");
  }
}

export function normalizeAgentPayload(payload: AgentPayload): AgentPayload {
  const ops = Array.isArray(payload.operations) ? payload.operations : [];

  return {
    assistantMessage:
      typeof payload.assistantMessage === "string" && payload.assistantMessage.trim()
        ? payload.assistantMessage.trim()
        : ops.length > 0
          ? `Prepared ${ops.length} Studio update${ops.length > 1 ? "s" : ""}.`
          : "Done.",
    operations: ops
      .filter((op) => op && typeof op.code === "string" && typeof op.scriptName === "string")
      .map((op) => ({
        action:
          op.action === "replaceSelection" || op.action === "run" ? op.action : "upsert",
        scriptName: op.scriptName.trim() || "BridgeScript",
        scriptType:
          op.scriptType === "LocalScript" || op.scriptType === "ModuleScript"
            ? op.scriptType
            : "Script",
        container:
          [
            "ServerScriptService",
            "StarterPlayerScripts",
            "StarterGui",
            "ReplicatedStorage",
            "ServerStorage",
            "Workspace",
            "Selection",
          ].includes(op.container)
            ? op.container
            : "ServerScriptService",
        code: op.code.trim(),
        summary: typeof op.summary === "string" ? op.summary.trim() : "",
      })),
  };
}
