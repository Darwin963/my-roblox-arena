import { getSession } from "@/lib/session";
import { buildPluginSource } from "@/lib/plugin-source";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSession();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const forwarded = req.headers.get("x-forwarded-host");
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  let serverUrl: string;
  if (forwarded) {
    serverUrl = `${proto}://${forwarded}`;
  } else {
    try {
      serverUrl = new URL(req.url).origin;
    } catch {
      serverUrl = "http://localhost:3000";
    }
  }

  const source = buildPluginSource(serverUrl, user.bridgeApiKey);

  return new Response(source, {
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'attachment; filename="arena-bridge.lua"',
    },
  });
}
