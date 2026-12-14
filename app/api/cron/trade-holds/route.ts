// Releases Trade Pro card holds that are still open after 7 days.
// The caller must present CRON_SECRET, the same way the campaign cron does.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { cronRequestAuthorized } from "@/lib/campaign-schedule";
import { logError } from "@/lib/log";
import { releaseExpiredTradeHolds } from "@/lib/trade-hold";

export async function POST(request: NextRequest) {
  if (!cronRequestAuthorized(request.headers)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    const released = await releaseExpiredTradeHolds();
    return NextResponse.json({ released });
  } catch (err) {
    logError("trade-hold.release-expired", err);
    return NextResponse.json({ error: "Could not release expired card holds." }, { status: 500 });
  }
}
