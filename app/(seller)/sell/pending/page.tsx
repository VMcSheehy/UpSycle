import Link from "next/link";
import type { Metadata } from "next";

import ApplicantStatusCard from "@/components/applications/ApplicantStatusCard";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Application Under Review — UpSycle Market",
  description: "Your UpSycle Market seller application has been submitted and is under review.",
};

export default async function SellerPendingPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  const user = await getCurrentUser();
  const applications = user
    ? await prisma.marketplaceApplication.findMany({
        where: { sellerProfile: { userId: user.id } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10 text-center md:p-14">
      <div className="eyebrow justify-center before:hidden">Application Received</div>
      <h1 className="sec-title">
        Your shop is <em>under review</em>
      </h1>
      <p className="mx-auto mb-2 max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
        Thanks for applying to sell on UpSycle Market
        {email ? (
          <>
            {" "}
            with <span className="text-[var(--rg-light)]">{email}</span>
          </>
        ) : null}
        . Every seller account is hand-reviewed before it goes live.
      </p>
      <p className="mx-auto mb-10 max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
        Your application is <strong className="text-[var(--rg-light)]">under review</strong>.
        We&apos;ll email you once the review of your sample photos and website or social
        links is finished. Most applications are reviewed within a few business days.
        UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted.
      </p>
      {applications.length > 0 ? (
        <div className="mb-10 space-y-4 text-left">
          {applications.map((application) => (
            <ApplicantStatusCard key={application.id} application={application} />
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap justify-center gap-4">
        <Link href="/" className="btn-primary">
          Back to UpSycle Market
        </Link>
        <Link href="/browse" className="btn-secondary">
          Browse the Market
        </Link>
      </div>
    </div>
  );
}
