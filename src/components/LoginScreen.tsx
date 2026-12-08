"use client";

import { useState } from "react";
import { ArenaLogo } from "./App";
import type { UserInfo } from "./App";

export function LoginScreen({ onLogin }: { onLogin: (user: UserInfo) => void }) {
  const [email, setEmail] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !apiKey.trim()) {
      setError("Please fill in both fields");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), arenaApiKey: apiKey.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; user?: UserInfo };
      if (!data.ok) {
        setError(data.error ?? "Login failed");
      } else if (data.user) {
        // Refetch full user to get bridgeApiKey
        const meRes = await fetch("/api/auth/me");
        const meData = (await meRes.json()) as { ok: boolean; user: UserInfo };
        if (meData.ok) onLogin(meData.user);
        else setError("Session error");
      }
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0a0a0a]">
      <div className="w-full max-w-sm space-y-6 px-6">
        <div className="flex flex-col items-center gap-3">
          <ArenaLogo className="h-8 text-white" />
          <p className="text-sm text-neutral-400">Sign in with your Arena API Key</p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-neutral-500">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#333] bg-[#171717] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-neutral-500"
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-500">Arena API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste your key from arena.ai"
              className="w-full rounded-lg border border-[#333] bg-[#171717] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-neutral-500"
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </div>
        </div>

        {error && <p className="text-center text-xs text-red-400">{error}</p>}

        <button
          onClick={submit}
          disabled={busy}
          className="w-full rounded-xl bg-white py-2.5 text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          {busy ? "Validating..." : "Sign In"}
        </button>

        <p className="text-center text-[11px] text-neutral-600">
          Get your API key at{" "}
          <a href="https://platform.arena.ai/keys" target="_blank" rel="noreferrer" className="text-neutral-400 underline hover:text-white">
            platform.arena.ai/keys
          </a>
        </p>
      </div>
    </div>
  );
}
