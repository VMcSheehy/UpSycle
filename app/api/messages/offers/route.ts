import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { dollarsToCents } from "@/lib/format";
import { createCommissionOffer } from "@/lib/messages/commission";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  let payload: { threadId?: unknown; title?: unknown; description?: unknown; deposit?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (typeof payload.threadId !== "string" || typeof payload.title !== "string" || typeof payload.description !== "string") {
    return NextResponse.json({ error: "A title, a description, and a deposit are required." }, { status: 400 });
  }
  const depositCents =
    typeof payload.deposit === "number" ? Math.round(payload.deposit) : dollarsToCents(String(payload.deposit ?? ""));
  const result = await createCommissionOffer({
    threadId: payload.threadId,
    artistUserId: user.id,
    title: payload.title,
    description: payload.description,
    depositCents,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ url: result.url });
}
