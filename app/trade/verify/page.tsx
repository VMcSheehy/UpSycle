import type { Metadata } from "next";
import Link from "next/link";

import TradeApplyForm from "@/components/trade/TradeApplyForm";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { tradeProIsComped } from "@/lib/trade-program";

export const metadata: Metadata = { title: "Trade verification — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function TradeVerifyPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
        <h1 className="sec-title">Trade verification</h1>
        <Link href="/signup?path=designer" className="btn-primary">Create a trade account</Link>
      </section>
    );
  }
  const profile = await prisma.tradeProfile.findUnique({ where: { userId: user.id } });
  if (!profile) {
    return (
      <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
        <div className="eyebrow">UpSycle Trade</div>
        <h1 className="sec-title">Verify your firm</h1>
        <TradeApplyForm />
      </section>
    );
  }
  const comped = tradeProIsComped(profile);
  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
      <div className="eyebrow">UpSycle Trade</div>
      <h1 className="sec-title">{profile.firmName}</h1>
      <p className="text-[var(--muted2)]">Status: {profile.approvalStatus.replaceAll("_", " ").toLowerCase()}.</p>
      {profile.approvalStatus === "APPROVED" ? (
        <p className="mt-4 text-[var(--muted2)]">
          Trade pricing is unlocked. {comped ? "Trade Pro is free for your founding year." : "Trade Pro is $795 a year."}
        </p>
      ) : (
        <p className="mt-4 text-[var(--muted2)]">We aim to review trade accounts within one business day.</p>
      )}
      {profile.reviewNote ? <p className="mt-4">{profile.reviewNote}</p> : null}
    </section>
  );
}
