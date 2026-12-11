import type { Metadata } from "next";

import { sampleAudienceEmails } from "@/lib/audience-email";
import { audienceEmailMaySend } from "@/lib/audience-mail";
import { UNSENT_EMAIL_PACKET } from "@/lib/email-packet";

export const metadata: Metadata = { title: "Welcome letter previews — UpSycle Market" };
export const dynamic = "force-dynamic";

export default function AudienceEmailPreviewPage() {
  const letters = sampleAudienceEmails("/brand/wordmark.webp");
  const live = audienceEmailMaySend();
  return (
    <div>
      <div className="eyebrow">Letters</div>
      <h1 className="admin-page-title">Welcome and approval letters</h1>
      <p className="mb-8 max-w-2xl text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">
        These samples are not sent. They would come from hello@upsyclemarket.com and are signed by Victoria McSheehy.
        Real delivery is {live ? "on" : "off"} until SES_PRODUCTION_ACCESS is true. Each letter shows only that audience&apos;s prices.
      </p>
      <div className="flex flex-col gap-10">
        <section className="mb-10">
          <h2 className="font-serif text-2xl text-[var(--cream)]">Approved letters not sent yet</h2>
          <p className="mt-2 max-w-2xl text-[0.85rem] font-light text-[var(--muted2)]">
            Packet v3 templates. They stay in the product as copy only. No trigger sends them, and
            campaign mail stays off until EMAIL_CAMPAIGNS_ENABLED is exactly true.
          </p>
          <ul className="mt-4 flex flex-col gap-2 text-[0.9rem] text-[var(--cream)]">
            {UNSENT_EMAIL_PACKET.map((letter) => (
              <li key={letter.id}>
                {letter.id}. {letter.subject}
              </li>
            ))}
          </ul>
        </section>
        {letters.map((letter) => (
          <section key={letter.id}>
            <h2 className="font-serif text-2xl text-[var(--cream)]">{letter.subject}</h2>
            <p className="mt-1 text-[0.85rem] text-[var(--muted2)]">{letter.preview}</p>
            <iframe title={letter.subject} srcDoc={letter.html} className="mt-4 h-[760px] w-full border border-[var(--border)] bg-white" />
          </section>
        ))}
      </div>
    </div>
  );
}
