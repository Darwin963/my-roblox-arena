import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSession();
  if (!user) {
    return Response.json({ ok: false }, { status: 401 });
  }
  return Response.json({
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      bridgeApiKey: user.bridgeApiKey,
      studioConnected: user.studioConnected,
    },
  });
}
