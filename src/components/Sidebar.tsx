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
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-[#262626] bg-[#171717] shadow-xl">
      <div className="flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <ArenaLogo className="h-4 text-white" />
        </div>
        <button onClick={onToggle} className="rounded-lg p-2 text-neutral-500 hover:bg-[#262626] hover:text-white transition">
          <SidebarIcon />
        </button>
      </div>

      <div className="px-3 pb-2 pt-1">
        <button
          onClick={onNewChat}
          className="flex w-full items-center gap-2.5 rounded-xl border border-[#262626] bg-transparent px-4 py-2.5 text-[13px] font-semibold text-neutral-200 transition-all hover:bg-[#262626] hover:border-neutral-700"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New Chat
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 scrollbar-hide">
        <div className="space-y-0.5 py-1">
          <SidebarItem icon={<LeaderboardIcon />} label="Leaderboard" />
          <SidebarItem icon={<SearchIcon />} label="Search" />
        </div>

        {groups.map((group) => (
          <div key={group.label} className="mt-5 first:mt-2">
            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-neutral-500/80">
              {group.label}
            </p>
            <div className="mt-1 space-y-0.5">
              {group.items.map((chat) => (
                <div
                  key={chat.id}
                  className={`group relative flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                    chat.id === activeChatId
                      ? "bg-[#262626] text-white"
                      : "text-neutral-400 hover:bg-[#1f1f1f] hover:text-neutral-200"
                  }`}
                  onClick={() => onSelectChat(chat.id)}
                  onMouseEnter={() => setHoveredId(chat.id)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  <span className="shrink-0 opacity-70">
                    {chat.title.toLowerCase().includes("roblox") ? <RobloxIcon /> : <ChatIcon />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                  {hoveredId === chat.id && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteChat(chat.id); }}
                      className="shrink-0 rounded-md p-1 text-neutral-600 hover:bg-neutral-800 hover:text-red-400 transition"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#262626] px-3 py-3">
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition hover:bg-[#262626]"
        >
          <div className="flex items-center gap-2.5">
            <span className={`h-2 w-2 rounded-full ${user.studioConnected ? "bg-green-500" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"}`} />
            <span className="text-neutral-300">{user.studioConnected ? "Studio Connected" : "Studio Offline"}</span>
          </div>
          <svg className={`h-3 w-3 text-neutral-600 transition-transform ${showSettings ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
        </button>
        {showSettings && (
          <div className="mt-2 space-y-2.5 rounded-xl bg-black/20 p-2.5">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">Bridge API Key</p>
              <div className="flex items-center gap-1.5">
                <code className="flex-1 truncate rounded-lg bg-black/40 px-2.5 py-1.5 text-[11px] font-mono text-neutral-400 border border-white/5">
                  {user.bridgeApiKey}
                </code>
                <button
                  onClick={() => navigator.clipboard.writeText(user.bridgeApiKey)}
                  className="rounded-lg bg-[#262626] p-1.5 text-neutral-400 transition hover:bg-[#333] hover:text-white"
                >
                  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
                </button>
              </div>
            </div>
            <a
              href="/api/studio/plugin"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-[11px] font-bold text-black transition hover:bg-neutral-200"
            >
              <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>
              Download Plugin
            </a>
          </div>
        )}
      </div>

      <div className="border-t border-[#262626] p-3">
        <div className="flex items-center justify-between rounded-xl bg-black/20 p-2 border border-white/5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#262626] text-[13px] font-bold text-white ring-1 ring-white/10">
              {user.name[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-neutral-200">{user.name}</p>
              <p className="truncate text-[11px] text-neutral-500">{user.email}</p>
            </div>
          </div>
          <button onClick={onLogout} className="rounded-lg p-2 text-neutral-500 hover:bg-[#262626] hover:text-red-400 transition" title="Sign out">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" /></svg>
          </button>
        </div>
      </div>
    </aside>
  );
}

function SidebarItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-neutral-400 transition hover:bg-[#1f1f1f] hover:text-neutral-200">
      <span className="opacity-60">{icon}</span>
      <span>{label}</span>
    </div>
  );
}

function ChatIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>; }
function RobloxIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.8 19.1l-13.9-3.2L8.1 2l13.9 3.2-3.2 13.9zM15 8.7l-4.2-1-1 4.2 4.2 1 1-4.2z" /></svg>; }
function LeaderboardIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20V10M18 20V4M6 20v-4" /></svg>; }
function SearchIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>; }
