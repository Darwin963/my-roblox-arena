"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UserInfo } from "./App";
import { SidebarIcon } from "./App";

type Msg = {
  id: number;
  role: "user" | "assistant" | "system";
  content: string;
  model?: string | null;
};

export function ChatView({
  chatId,
  user,
  onToggleSidebar,
  sidebarOpen,
  onChatUpdated,
}: {
  chatId: number;
  user: UserInfo;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
  onChatUpdated: () => void;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamContent, setStreamContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/chats/${chatId}`);
      if (res.ok) {
        const data = (await res.json()) as { ok: boolean; messages: Msg[] };
        if (data.ok) setMessages(data.messages);
      }
    } catch { /* ignore */ }
  }, [chatId]);

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  useEffect(() => { scrollToBottom(); }, [messages, streamContent]);

  const send = async () => {
    const content = input.trim();
    if (!content || streaming) return;

    const userMsg: Msg = { id: Date.now(), role: "user", content, model: null };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);
    setStreamContent("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      const res = await fetch(`/api/chats/${chatId}/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStreamContent(`Error: ${err.error ?? res.statusText}`);
        setStreaming(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) { setStreaming(false); return; }

      const decoder = new TextDecoder();
      let full = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const payload = line.slice(6).trim();
            if (payload === "[DONE]") continue;
            try {
              const parsed = JSON.parse(payload) as { content?: string; error?: string };
              if (parsed.content) {
                full += parsed.content;
                setStreamContent(full);
              }
              if (parsed.error) {
                full += `\n\nError: ${parsed.error}`;
                setStreamContent(full);
              }
            } catch { /* skip */ }
          }
        }
      }

      if (full) {
        setMessages((prev) => [...prev, { id: Date.now() + 1, role: "assistant", content: full, model: null }]);
        setStreamContent("");
      }

      onChatUpdated();
    } catch (err) {
      setStreamContent(`Error: ${err instanceof Error ? err.message : "Network error"}`);
    } finally {
      setStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const autoResize = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 200) + "px";
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[#262626] px-4">
        <div className="flex items-center gap-2">
          {!sidebarOpen && (
            <button onClick={onToggleSidebar} className="rounded-md p-1.5 text-neutral-400 transition hover:bg-[#262626] hover:text-white">
              <SidebarIcon />
            </button>
          )}
          <span className="text-sm text-neutral-400">
            {user.studioConnected ? (
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
                Studio Connected
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-neutral-600" />
                Studio Offline
              </span>
            )}
          </span>
        </div>
        <span className="rounded-md border border-[#333] bg-[#1a1a1a] px-2.5 py-1 text-xs text-neutral-500">
          Arena Router
        </span>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6">
          {messages.length === 0 && !streaming && (
            <div className="flex flex-col items-center gap-3 pt-20 text-center">
              <div className="rounded-xl bg-[#171717] p-4">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" className="text-neutral-500">
                  <path d="M9.5 2A2.5 2.5 0 0112 4.5v15a2.5 2.5 0 01-4.96.44 2.5 2.5 0 01-2.96-3.08 3 3 0 01.34-5.58 2.5 2.5 0 011.32-4.24 2.5 2.5 0 013.76.06Z" />
                  <path d="M14.5 2A2.5 2.5 0 0012 4.5v15a2.5 2.5 0 004.96.44 2.5 2.5 0 002.96-3.08 3 3 0 00-.34-5.58 2.5 2.5 0 00-1.32-4.24 2.5 2.5 0 00-3.76.06Z" />
                </svg>
              </div>
              <h2 className="text-lg font-semibold text-neutral-200">Arena × Roblox Studio</h2>
              <p className="max-w-md text-sm text-neutral-500">
                Ask me to build anything for Roblox. I&apos;ll generate the Luau scripts
                and send them directly to your Studio.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <MessageBubble key={msg.id} msg={msg} />
          ))}

          {streaming && streamContent && (
            <MessageBubble
              msg={{ id: -1, role: "assistant", content: streamContent }}
            />
          )}

          {streaming && !streamContent && (
            <div className="mb-4 flex gap-3 py-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1a1a1a]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-neutral-400">
                  <path d="M9.5 2A2.5 2.5 0 0112 4.5v15a2.5 2.5 0 01-4.96.44 2.5 2.5 0 01-2.96-3.08 3 3 0 01.34-5.58 2.5 2.5 0 011.32-4.24 2.5 2.5 0 013.76.06Z" />
                </svg>
              </div>
              <div className="flex items-center gap-1 pt-1.5">
                <span className="typing-dot inline-block h-2 w-2 rounded-full bg-neutral-500" />
                <span className="typing-dot inline-block h-2 w-2 rounded-full bg-neutral-500" />
                <span className="typing-dot inline-block h-2 w-2 rounded-full bg-neutral-500" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-[#262626] bg-[#0a0a0a] px-4 pb-4 pt-3">
        <div className="mx-auto max-w-3xl">
          <div className="relative rounded-xl border border-[#333] bg-[#171717] transition focus-within:border-neutral-500">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); autoResize(); }}
              onKeyDown={handleKeyDown}
              placeholder="Message Arena..."
              rows={1}
              className="w-full resize-none bg-transparent px-4 py-3 pr-12 text-sm text-white outline-none placeholder:text-neutral-600"
              style={{ maxHeight: "200px" }}
            />
            <button
              onClick={send}
              disabled={streaming || !input.trim()}
              className="absolute bottom-2.5 right-2.5 rounded-lg bg-white p-1.5 text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-neutral-600">
            Made with love &amp; dedication by <span className="font-semibold text-neutral-500">Z3tr</span> (Zaatar)
          </p>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ msg }: { msg: Msg }) {
  const isUser = msg.role === "user";

  return (
    <div className={`mb-4 flex gap-3 py-1 ${isUser ? "flex-row-reverse" : ""}`}>
      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${isUser ? "bg-[#262626]" : "bg-[#1a1a1a]"}`}>
        {isUser ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-neutral-400">
            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-neutral-400">
            <path d="M9.5 2A2.5 2.5 0 0112 4.5v15a2.5 2.5 0 01-4.96.44 2.5 2.5 0 01-2.96-3.08 3 3 0 01.34-5.58 2.5 2.5 0 011.32-4.24 2.5 2.5 0 013.76.06Z" />
          </svg>
        )}
      </div>
      <div className={`max-w-[85%] min-w-0 ${isUser ? "text-right" : ""}`}>
        <div
          className={`message-content inline-block rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-[#262626] text-white"
              : "text-neutral-200"
          }`}
          style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
        >
          <RenderContent content={msg.content} />
        </div>
      </div>
    </div>
  );
}

function RenderContent({ content }: { content: string }) {
  // Simple markdown-like rendering for code blocks
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const match = part.match(/^```(\w+)?\n?([\s\S]*?)```$/);
          if (match) {
            const lang = match[1] ?? "";
            const code = match[2] ?? "";
            return (
              <div key={i} className="my-2 overflow-hidden rounded-lg border border-[#2a2a2a]">
                <div className="flex items-center justify-between bg-[#1a1a1a] px-3 py-1.5">
                  <span className="text-[11px] text-neutral-500">{lang || "code"}</span>
                  <button
                    onClick={() => navigator.clipboard.writeText(code)}
                    className="text-[11px] text-neutral-500 transition hover:text-white"
                  >
                    Copy
                  </button>
                </div>
                <pre className="overflow-x-auto bg-[#111] p-3 text-[12px] leading-5 text-emerald-200/90">
                  <code>{code}</code>
                </pre>
              </div>
            );
          }
        }
        // Render <!-- STUDIO_SCRIPT --> directives as a small badge
        const cleaned = part.replace(
          /<!--\s*STUDIO_SCRIPT\s+name="([^"]+)"\s+type="([^"]+)"\s+container="([^"]+)"\s*-->/g,
          (_match, name: string, type: string, container: string) =>
            `\n📦 Sent to Studio: ${name} (${type}) → ${container}`,
        );
        return <span key={i}>{cleaned}</span>;
      })}
    </>
  );
}
