// Daily EventBridge call. Sends nothing unless EMAIL_CAMPAIGNS_ENABLED=true.
// The caller must present CRON_SECRET. A missing secret refuses the request.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { runEmailCampaigns } from "@/lib/campaign-runner";
import { cronRequestAuthorized, emailCampaignsEnabled } from "@/lib/campaign-schedule";
import { logError } from "@/lib/log";

export async function POST(request: NextRequest) {
  if (!cronRequestAuthorized(request.headers)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!emailCampaignsEnabled()) {
    return NextResponse.json({
      enabled: false,
      sent: 0,
      message: "Scheduled campaign email is off. Set EMAIL_CAMPAIGNS_ENABLED=true to turn it on.",
    });
  }
  try {
    const result = await runEmailCampaigns();
    return NextResponse.json({ enabled: true, ...result });
  } catch (err) {
    logError("email-campaigns.failed", err);
    return NextResponse.json({ error: "Campaign run failed." }, { status: 500 });
  }
}
