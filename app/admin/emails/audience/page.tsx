import type { Metadata } from "next";

import { sampleAudienceEmails } from "@/lib/audience-email";
import { audienceEmailMaySend } from "@/lib/audience-mail";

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
