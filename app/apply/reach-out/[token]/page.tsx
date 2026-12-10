import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ReachOutForm from "@/components/applications/ReachOutForm";
import { prisma } from "@/lib/prisma";
import { appealDecision } from "@/lib/vetting";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reach out to Victoria — UpSycle Market",
};

export default async function ReachOutPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const application = await prisma.marketplaceApplication.findUnique({ where: { appealToken: token } });
  if (!application) notFound();

  const decision = appealDecision(application.status, Boolean(application.appealedAt));
  const already = !decision.ok && decision.reason === "already";

  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
      <div className="eyebrow">UpSycle Market</div>
      <h1 className="sec-title">Reach out to Victoria</h1>
      <p className="mb-8 max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
        {application.applicantName}, if you would like Victoria to look at this application again, send a short note and
        any links that help. She decides these personally. One message is enough.
      </p>
      {already || application.status === "APPEALED" ? (
        <div className="border border-[var(--border)] bg-[var(--charcoal)] p-8 text-center">
          <h2 className="font-serif text-3xl font-normal text-[var(--cream)]">Victoria has your message.</h2>
          <p className="mx-auto mt-4 max-w-lg text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
            Thank you. There is nothing more to send. You will hear from us by email.
          </p>
        </div>
      ) : decision.ok ? (
        <ReachOutForm token={token} applicantName={application.applicantName} />
      ) : (
        <p className="text-[var(--muted2)]">A reach-out opens after an application is not accepted.</p>
      )}
    </section>
  );
}
