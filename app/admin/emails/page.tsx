import type { Metadata } from "next";

import { sampleCampaignPreviews } from "@/lib/campaign-email";
import { emailCampaignsEnabled } from "@/lib/campaign-schedule";
import { getSiteUrl } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "Email previews — UpSycle Market",
};

export const dynamic = "force-dynamic";

export default function AdminEmailsPage() {
  let siteUrl = "";
  try {
    siteUrl = getSiteUrl();
  } catch {
    siteUrl = "";
  }
  const logoUrl = siteUrl ? `${siteUrl}/brand/lockup.webp` : "/brand/lockup.webp";
  const previews = sampleCampaignPreviews(logoUrl, siteUrl || "https://upsyclemarket.com");
  const enabled = emailCampaignsEnabled();

  return (
    <div>
      <div className="eyebrow">Letters</div>
      <h1 className="sec-title">Email previews</h1>
      <p className="mb-8 max-w-2xl text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">
        These samples are not sent. They would come from hello@upsyclemarket.com. Scheduled sends are{" "}
        {enabled ? "on" : "off"} and stay off until you turn them on. Set EMAIL_CAMPAIGNS_ENABLED to true
        on the app, then let the daily cron call /api/cron/campaigns.
        The featured sample includes an Artist of the Week block so you can see the layout. The scheduled
        letter leaves that block out until an Artist of the Week record exists. It does not exist yet.
      </p>
      <div className="flex flex-col gap-10">
        {previews.map((preview) => (
          <section key={preview.id}>
            <h2 className="font-serif text-2xl text-[var(--cream)]">{preview.label}</h2>
            <p className="mt-1 text-[0.85rem] text-[var(--muted2)]">Subject: {preview.letter.subject}</p>
            <iframe
              title={preview.label}
              srcDoc={preview.letter.html}
              className="mt-4 h-[760px] w-full border border-[var(--border)] bg-[#000000]"
            />
          </section>
        ))}
      </div>
    </div>
  );
}
