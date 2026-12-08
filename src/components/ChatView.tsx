"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UserInfo } from "./App";
import { SidebarIcon } from "./App";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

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
      el.style.height = Math.min(el.scrollHeight, 400) + "px";
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0a0a0a]">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#262626] px-4">
        <div className="flex items-center gap-2">
          {!sidebarOpen && (
            <button onClick={onToggleSidebar} className="rounded-lg p-2 text-neutral-500 hover:bg-[#262626] hover:text-white transition">
              <SidebarIcon />
            </button>
          )}
          <div className="flex items-center gap-3">
             <div className="flex items-center gap-2 rounded-full border border-[#262626] bg-[#111] px-3 py-1.5 transition hover:border-[#444]">
                <span className={`h-1.5 w-1.5 rounded-full ${user.studioConnected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" : "bg-neutral-600"}`} />
                <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  {user.studioConnected ? "Studio Linked" : "Studio Offline"}
                </span>
             </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
           <button className="flex items-center gap-2 rounded-xl border border-[#262626] bg-[#111] px-3 py-1.5 text-xs font-bold text-neutral-400 hover:border-[#444] transition">
              <span className="h-1 w-1 rounded-full bg-blue-500" />
              Arena Router
           </button>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-hide">
        <div className="mx-auto max-w-3xl px-4 py-8">
          {messages.length === 0 && !streaming && (
            <div className="flex flex-col items-center gap-6 pt-32 text-center">
              <div className="relative">
                <div className="absolute inset-0 animate-pulse bg-blue-500/20 blur-3xl rounded-full" />
                <div className="relative rounded-3xl border border-white/5 bg-[#111] p-6 shadow-2xl">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                    <path d="M18.8 19.1l-13.9-3.2L8.1 2l13.9 3.2-3.2 13.9zM15 8.7l-4.2-1-1 4.2 4.2 1 1-4.2z" />
                  </svg>
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-white">Arena × Roblox</h2>
                <p className="max-w-xs text-sm leading-relaxed text-neutral-500 font-medium">
                  Direct authority over Studio. 
                  Generate systems, models, and UI instantly.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-8">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))}

            {streaming && streamContent && (
              <MessageBubble
                msg={{ id: -1, role: "assistant", content: streamContent }}
              />
            )}

            {streaming && !streamContent && (
              <div className="flex gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111] border border-white/5">
                   <div className="h-4 w-4 bg-white/10 rounded-full animate-pulse" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-neutral-600" />
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-neutral-600" />
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-neutral-600" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 pb-8 pt-2">
        <div className="mx-auto max-w-3xl">
          <div className="group relative overflow-hidden rounded-[28px] border border-[#262626] bg-[#171717] shadow-[0_32px_48px_-12px_rgba(0,0,0,0.5)] transition-all focus-within:border-[#444] focus-within:ring-1 focus-within:ring-white/5">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); autoResize(); }}
              onKeyDown={handleKeyDown}
              placeholder="Deploy a system to Roblox..."
              rows={1}
              className="w-full resize-none bg-transparent px-6 py-5 pb-16 text-[15px] font-medium text-white outline-none placeholder:text-neutral-600"
              style={{ maxHeight: "400px" }}
            />
            
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
               <div className="flex items-center gap-2">
                  <button className="flex h-9 w-9 items-center justify-center rounded-2xl text-neutral-500 hover:bg-[#262626] hover:text-white transition border border-transparent hover:border-white/5" title="Add files">
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
                  </button>
                  <div className="h-5 w-px bg-[#262626] mx-1" />
                  <button className="flex items-center gap-2.5 rounded-2xl border border-blue-500/10 bg-blue-500/5 px-4 py-2 text-[11px] font-black text-blue-400 hover:bg-blue-500/10 transition">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
                    AGENT MODE
                  </button>
               </div>

               <div className="flex items-center gap-3">
                  <button
                    onClick={send}
                    disabled={streaming || !input.trim()}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-xl transition-all hover:scale-110 active:scale-95 disabled:opacity-10 disabled:grayscale disabled:hover:scale-100"
                  >
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  </button>
               </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-6 opacity-30 transition hover:opacity-100 duration-500">
             <span className="text-[10px] font-black text-neutral-600 uppercase tracking-[0.2em]">Build with Love by Z3tr</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ msg }: { msg: Msg }) {
  const isUser = msg.role === "user";

  return (
    <div className={`flex gap-5 animate-in fade-in slide-in-from-bottom-2 duration-700 ${isUser ? "flex-row-reverse" : ""}`}>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all ${isUser ? "bg-[#262626] border-white/5" : "bg-[#111] border-white/5 shadow-lg shadow-black/40"}`}>
        {isUser ? (
          <div className="text-[14px] font-black text-neutral-400">U</div>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white">
            <path d="M18.8 19.1l-13.9-3.2L8.1 2l13.9 3.2-3.2 13.9zM15 8.7l-4.2-1-1 4.2 4.2 1 1-4.2z" />
          </svg>
        )}
      </div>
      <div className={`max-w-[85%] min-w-0 ${isUser ? "text-right" : ""}`}>
        <div
          className={`message-content inline-block rounded-3xl px-6 py-4 text-[14.5px] leading-7 shadow-sm border ${
            isUser
              ? "bg-[#262626] text-white border-white/5"
              : "bg-transparent text-neutral-200 border-transparent px-0 pt-1 shadow-none"
          }`}
        >
          <RenderContent content={msg.content} />
        </div>
      </div>
    </div>
  );
}

function RenderContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => <p className="mb-4 last:mb-0">{children}</p>,
        ul: ({ children }) => <ul className="mb-4 list-disc pl-6 space-y-1">{children}</ul>,
        ol: ({ children }) => <ol className="mb-4 list-decimal pl-6 space-y-1">{children}</ol>,
        li: ({ children }) => <li className="">{children}</li>,
        h1: ({ children }) => <h1 className="mb-4 mt-6 text-2xl font-black text-white">{children}</h1>,
        h2: ({ children }) => <h2 className="mb-3 mt-5 text-xl font-black text-white">{children}</h2>,
        h3: ({ children }) => <h3 className="mb-2 mt-4 text-lg font-bold text-white">{children}</h3>,
        blockquote: ({ children }) => <div className="border-l-4 border-blue-500 bg-blue-500/5 px-6 py-4 my-6 rounded-2xl italic text-blue-100/80 shadow-inner">{children}</div>,
        code({ inline, className, children, ...props }: any) {
          const match = /language-(\w+)/.exec(className || "");
          const lang = match ? match[1] : "";
          const codeStr = String(children).replace(/\n$/, "");
          
          if (!inline && match) {
            return (
              <div className="my-6 overflow-hidden rounded-[24px] border border-[#262626] bg-[#050505] shadow-2xl group/code">
                <div className="flex items-center justify-between border-b border-[#262626] bg-[#0a0a0a] px-6 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em]">{lang || "source"}</span>
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(codeStr)}
                    className="flex items-center gap-2 text-[10px] font-black text-neutral-500 hover:text-white transition uppercase tracking-widest"
                  >
                    <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
                    Copy
                  </button>
                </div>
                <pre className="overflow-x-auto p-6 text-[13px] leading-7 text-emerald-400/90 font-mono scrollbar-hide">
                  <code className={className} {...props}>
                    {children}
                  </code>
                </pre>
              </div>
            );
          }
          return (
            <code className="rounded-lg bg-[#2a2a2a] px-2 py-1 text-[0.85em] font-bold text-blue-300" {...props}>
              {children}
            </code>
          );
        },
      }}
    >
      {content.replace(
        /<!--\s*STUDIO_SCRIPT\s+name="([^"]+)"\s+type="([^"]+)"\s+container="([^"]+)"\s*-->/g,
        (_match, name: string, type: string, container: string) =>
          `\n\n> 📦 **Arena Agent Authority:** Successfully deployed \`${name}\` (${type}) into your Studio \`${container}\``,
      )}
    </ReactMarkdown>
  );
}
