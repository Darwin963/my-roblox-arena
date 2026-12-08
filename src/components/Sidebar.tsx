"use client";

import { useState } from "react";
import type { UserInfo, ChatSummary } from "./App";
import { ArenaLogo, SidebarIcon } from "./App";

function groupChats(chats: ChatSummary[]) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const weekAgo = new Date(today.getTime() - 7 * 86400000);

  const groups: { label: string; items: ChatSummary[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "This Week", items: [] },
    { label: "Older", items: [] },
  ];

  for (const chat of chats) {
    const d = new Date(chat.updatedAt);
    if (d >= today) groups[0].items.push(chat);
    else if (d >= yesterday) groups[1].items.push(chat);
    else if (d >= weekAgo) groups[2].items.push(chat);
    else groups[3].items.push(chat);
  }

  return groups.filter((g) => g.items.length > 0);
}

export function Sidebar({
  user,
  chats,
  activeChatId,
  open,
  onToggle,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onLogout,
}: {
  user: UserInfo;
  chats: ChatSummary[];
  activeChatId: number | null;
  open: boolean;
  onToggle: () => void;
  onSelectChat: (id: number) => void;
  onNewChat: () => void;
  onDeleteChat: (id: number) => void;
  onLogout: () => void;
}) {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  if (!open) return null;

  const groups = groupChats(chats);

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-[#262626] bg-[#171717]">
      {/* Header */}
      <div className="flex h-12 items-center justify-between px-3">
        <div className="flex items-center gap-2">
          <ArenaLogo className="h-4 text-white" />
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggle}
            className="rounded-md p-1.5 text-neutral-400 transition hover:bg-[#262626] hover:text-white"
            title="Toggle sidebar"
          >
            <SidebarIcon />
          </button>
        </div>
      </div>

      {/* New Chat */}
      <div className="px-2 pb-1">
        <button
          onClick={onNewChat}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-300 transition hover:bg-[#262626] hover:text-white"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New Chat
        </button>
      </div>

      {/* Chat list */}
      <nav className="flex-1 overflow-y-auto px-2">
        {groups.map((group) => (
          <div key={group.label} className="mb-2">
            <p className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
              {group.label}
            </p>
            {group.items.map((chat) => (
              <div
                key={chat.id}
                className={`group relative flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                  chat.id === activeChatId
                    ? "bg-[#262626] text-white"
                    : "text-neutral-400 hover:bg-[#1f1f1f] hover:text-neutral-200"
                }`}
                onClick={() => onSelectChat(chat.id)}
                onMouseEnter={() => setHoveredId(chat.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <ChatIcon />
                <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                {hoveredId === chat.id && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onDeleteChat(chat.id); }}
                    className="shrink-0 rounded p-0.5 text-neutral-500 transition hover:text-red-400"
                    title="Delete chat"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </nav>

      {/* Studio status */}
      <div className="border-t border-[#262626] px-3 py-2">
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition hover:bg-[#262626]"
        >
          <span className={`inline-block h-2 w-2 rounded-full ${user.studioConnected ? "bg-green-500" : "bg-red-500"}`} />
          <span className="text-neutral-400">{user.studioConnected ? "Studio Connected" : "Studio Offline"}</span>
        </button>
      </div>

      {showSettings && (
        <div className="border-t border-[#262626] px-3 py-3 space-y-2">
          <p className="text-[11px] text-neutral-500">Bridge API Key (for plugin)</p>
          <div className="flex items-center gap-1">
            <code className="flex-1 truncate rounded bg-[#111] px-2 py-1 text-[10px] text-neutral-400">
              {user.bridgeApiKey}
            </code>
            <button
              onClick={() => navigator.clipboard.writeText(user.bridgeApiKey)}
              className="shrink-0 rounded bg-[#262626] px-2 py-1 text-[10px] text-neutral-300 transition hover:bg-[#333]"
            >
              Copy
            </button>
          </div>
          <a
            href="/api/studio/plugin"
            className="block w-full rounded-lg bg-[#262626] py-1.5 text-center text-xs text-neutral-300 transition hover:bg-[#333]"
          >
            Download Plugin .lua
          </a>
        </div>
      )}

      {/* User */}
      <div className="border-t border-[#262626] p-3">
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#262626] text-xs font-bold text-neutral-300">
              {user.name[0]?.toUpperCase()}
            </div>
            <span className="truncate text-sm text-neutral-300">{user.email}</span>
          </div>
          <button
            onClick={onLogout}
            className="rounded p-1 text-neutral-500 transition hover:text-red-400"
            title="Sign out"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}

function ChatIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="shrink-0 text-neutral-500">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  );
}
