"use client";

import { useCallback, useEffect, useState } from "react";
import { LoginScreen } from "./LoginScreen";
import { Sidebar } from "./Sidebar";
import { ChatView } from "./ChatView";

export type UserInfo = {
  id: number;
  email: string;
  name: string;
  bridgeApiKey: string;
  studioConnected: boolean;
};

export type ChatSummary = {
  id: number;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
};

export function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatList, setChatList] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = (await res.json()) as { ok: boolean; user: UserInfo };
        if (data.ok) setUser(data.user);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const fetchChats = useCallback(async () => {
    try {
      const res = await fetch("/api/chats");
      if (res.ok) {
        const data = (await res.json()) as { ok: boolean; chats: ChatSummary[] };
        if (data.ok) setChatList(data.chats);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { void fetchUser(); }, [fetchUser]);
  useEffect(() => { if (user) void fetchChats(); }, [user, fetchChats]);

  const handleLogin = (u: UserInfo) => {
    setUser(u);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setChatList([]);
    setActiveChatId(null);
  };

  const handleNewChat = async () => {
    const res = await fetch("/api/chats", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; chat: ChatSummary };
      if (data.ok) {
        await fetchChats();
        setActiveChatId(data.chat.id);
      }
    }
  };

  const handleDeleteChat = async (chatId: number) => {
    await fetch(`/api/chats/${chatId}`, { method: "DELETE" });
    if (activeChatId === chatId) setActiveChatId(null);
    await fetchChats();
  };

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <ArenaLogo className="h-8 opacity-40" />
          <p className="text-sm text-neutral-500">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-full w-full">
      <Sidebar
        user={user}
        chats={chatList}
        activeChatId={activeChatId}
        open={sidebarOpen}
        onToggle={() => setSidebarOpen((v) => !v)}
        onSelectChat={setActiveChatId}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onLogout={handleLogout}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        {activeChatId ? (
          <ChatView
            key={activeChatId}
            chatId={activeChatId}
            user={user}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            sidebarOpen={sidebarOpen}
            onChatUpdated={fetchChats}
          />
        ) : (
          <WelcomeScreen
            onNewChat={handleNewChat}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            sidebarOpen={sidebarOpen}
          />
        )}
      </main>
    </div>
  );
}

function WelcomeScreen({
  onNewChat,
  onToggleSidebar,
  sidebarOpen,
}: {
  onNewChat: () => void;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-[52px] items-center justify-between border-b border-[#262626] px-4">
        {!sidebarOpen && (
          <button onClick={onToggleSidebar} className="rounded-md p-1.5 text-neutral-400 transition hover:bg-[#262626] hover:text-white">
            <SidebarIcon />
          </button>
        )}
        <div />
        <div />
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4">
        <ArenaLogo className="h-10 text-white" />
        <h1 className="text-center text-3xl font-bold tracking-tight">
          Arena <span className="text-neutral-500">×</span> Roblox Studio
        </h1>
        <p className="max-w-md text-center text-sm text-neutral-400">
          Chat with any AI model through Arena and deploy Luau scripts
          directly into Roblox Studio. Start a new chat to begin.
        </p>
        <button
          onClick={onNewChat}
          className="mt-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-neutral-200"
        >
          New Chat
        </button>
      </div>
      <footer className="pb-4 text-center text-[11px] text-neutral-600">
        Made with love & dedication by <span className="font-semibold text-neutral-400">Z3tr</span> (Zaatar)
      </footer>
    </div>
  );
}

export function ArenaLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 93" fill="currentColor" className={className} aria-label="Arena">
      <path d="M379.993 93.4932C369.991 93.4932 362.49 86.96 362.49 76.5553C362.49 65.1826 367.967 58.7704 379.04 54.5359C384.16 52.6001 388.209 51.6323 391.662 49.5755C396.305 46.9138 397.496 44.1312 397.496 40.3806C397.496 33.8474 393.805 29.3709 387.613 29.3709C380.469 29.3709 378.445 32.6375 377.254 41.1065C376.897 43.7682 375.587 47.2768 370.944 47.2768C366.181 47.2768 364.276 44.3731 364.276 40.5016C364.276 31.5487 373.682 23.3217 388.685 23.3217C401.425 23.3217 409.76 29.7339 409.76 44.0102V79.9428C409.76 82.8465 410.951 84.1773 412.975 84.1773C415.118 84.1773 416.428 83.0885 417.738 81.6366L420 84.6613C418.571 87.323 415.237 93.1303 407.617 93.1303C401.902 93.1303 397.734 89.2587 397.139 82.9675C394.162 88.0489 389.042 93.4932 379.993 93.4932ZM374.992 73.8936C374.992 81.1527 379.636 84.9033 384.994 84.9033C390.709 84.9033 394.043 81.3947 397.139 76.3133V51.9952C396.186 53.2051 395.472 54.2939 392.971 55.8667C389.399 58.1655 388.566 58.4074 383.803 61.0691C377.969 64.3357 374.992 67.8443 374.992 73.8936Z" />
      <path d="M326.059 92.0345H298.078V87.6791C302.364 87.6791 304.388 87.6791 304.388 81.2668V43.2774C304.388 34.4455 304.269 33.9615 297.125 36.0183V31.6628L317.367 22.8309V34.8084C322.01 28.7592 328.559 23.3148 336.775 23.3148C348.205 23.3148 354.635 30.6949 354.635 42.6725V81.2668C354.635 87.6791 356.659 87.6791 361.303 87.6791V92.0345H333.084V87.6791C339.632 87.6791 341.657 87.6791 341.657 81.2668V44.4873C341.657 36.8652 338.204 32.9936 332.012 32.9936C326.059 32.9936 321.177 36.7442 317.367 41.8256V81.2668C317.367 87.6791 319.153 87.6791 326.059 87.6791V92.0345Z" />
      <path d="M269.905 93.1312C251.687 93.1312 241.686 78.008 241.686 59.8602C241.686 39.5347 252.878 23.5646 270.024 23.5646C285.146 23.5646 294.433 34.6952 294.433 53.9319H254.069C254.783 71.4748 262.046 82.8474 274.668 82.8474C282.526 82.8474 287.646 78.129 290.742 70.3859L295.147 72.4427C292.29 82.6055 285.503 93.1312 269.905 93.1312ZM268 29.1299C262.642 29.1299 255.14 33.4854 254.188 48.1246H281.216C280.502 36.389 275.501 29.1299 268 29.1299Z" />
      <path d="M226.756 92.0345H198.418V87.6791C202.704 87.6791 204.729 87.6791 204.729 81.2668V43.2774C204.729 34.4455 204.609 33.9615 197.465 36.0183V31.6628L217.707 22.8309V37.3491C221.517 30.211 227.352 23.3148 233.781 23.3148C238.901 23.3148 242.711 26.7024 242.711 32.3887C242.711 37.2281 240.092 40.0108 236.163 40.0108C231.043 40.0108 230.09 34.8084 226.875 34.8084C224.494 34.8084 221.041 40.6157 217.707 47.3909V81.2668C217.707 87.6791 219.493 87.6791 226.756 87.6791V92.0345Z" />
      <path d="M147.981 87.4411V92.0385H122.738V87.4411C126.191 87.4411 128.691 85.5053 131.311 77.7623L157.625 0.0896H164.531L191.083 77.7623C193.703 85.5053 196.084 87.4411 199.418 87.4411V92.0385H170.127V87.4411C176.676 87.4411 180.01 86.5942 177.033 77.7623L172.032 62.6391H143.932L140.956 71.713C136.907 84.2955 140.956 87.4411 147.981 87.4411ZM145.956 56.2268H169.889L157.744 20.0522L145.956 56.2268Z" />
    </svg>
  );
}

export function SidebarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}
