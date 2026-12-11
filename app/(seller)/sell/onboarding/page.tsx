import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import ConnectPayoutButton from "@/components/connect/ConnectPayoutButton";
import TradeDisclosurePanel from "@/components/seller/TradeDisclosurePanel";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { sellerListingsArePublic } from "@/lib/public-catalog";

export const metadata: Metadata = { title: "Build your storefront — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function SellerOnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=%2Fsell%2Fonboarding");
  const seller = await prisma.sellerProfile.findUnique({
    where: { userId: user.id },
    include: {
      subscription: { select: { status: true, delinquentSince: true } },
      _count: { select: { products: true } },
    },
  });
  if (!seller) redirect("/sell/signup");
  const live = sellerListingsArePublic(seller);
  const steps = [
    { label: "Your story", done: Boolean(seller.story?.trim()), href: "/sell/profile" },
    { label: "Your work", done: seller._count.products > 0, href: "/sell/products/new" },
    { label: "Your plan", done: Boolean(seller.subscription), href: "/sell/billing" },
    { label: "Your payouts", done: seller.payoutsEnabled, href: "" },
  ];
  return (
    <section>
      <div className="eyebrow">Storefront</div>
      <h1 className="sec-title">Build your storefront</h1>
      <TradeDisclosurePanel acknowledged={Boolean(seller.tradeDisclosureAcknowledgedAt)} />
      <p className="mb-8 max-w-xl text-[var(--muted2)]">
        You can save your progress and return with this same link. The shop is published only after payouts are verified.
        {live ? " Your shop is live." : " Your shop is not public yet."}
      </p>
      <ol className="mb-10 space-y-4">
        {steps.map((step, index) => (
          <li key={step.label} className="border border-[var(--border)] p-4">
            <span className="text-[var(--rg-core)]">{index + 1}. </span>
            {step.href ? <Link href={step.href} className="underline">{step.label}</Link> : step.label}
            <span className="ml-3 text-sm text-[var(--muted2)]">{step.done ? "Done" : "Still open"}</span>
          </li>
        ))}
      </ol>
      {seller.approvalStatus === "APPROVED" ? <ConnectPayoutButton /> : <p>Payout setup opens after approval.</p>}
    </section>
  );
}
