import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SellerSignupForm from "@/components/seller/SellerSignupForm";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { resolveSellerAuth } from "@/lib/seller-auth";
import type { AddressInput } from "@/lib/validation/sellerSignup";
import { isSellerTierId, parseBillingInterval, sellerApplyHref } from "@/lib/tiers";

export const metadata: Metadata = {
  title: "Sell on UpSycle Market — Seller Signup",
  description:
    "Apply to open a shop on UpSycle Market. Every seller is hand-vetted before their shop goes live. AI-generated work is not permitted.",
};

// Always fetched live — branches on the current session (see below).
export const dynamic = "force-dynamic";

export default async function SellerSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; interval?: string }>;
}) {
  const { plan, interval } = await searchParams;
  const initialTier = isSellerTierId(plan) ? plan : undefined;
  const initialInterval = parseBillingInterval(interval) ?? "month";
  const auth = await resolveSellerAuth();

  // Approved sellers pick a plan and start Checkout from billing, not the application.
  if (auth.ok) {
    redirect("/sell/billing");
  }

  // Already applied (pending) or previously suspended — has a SellerProfile
  // already, re-submitting would violate its one-per-user uniqueness.
  if (auth.failure.kind === "not-approved") {
    redirect("/sell/pending");
  }

  // Sample photos are stored under the signed-in user's id. A visitor who
  // is not signed in creates a buyer account first, then comes back.
  if (auth.failure.kind === "unauthenticated") {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10 text-center md:p-14">
        <div className="eyebrow justify-center before:hidden">Open a Shop</div>
        <h1 className="sec-title">
          Sign in to <em>apply</em>
        </h1>
        <p className="mx-auto mb-8 max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          Create a free account and sign in before you apply. Your sample photos are saved to your
          account so our team can review them in private.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link href="/signup?path=artist" className="btn-primary">
            Create an artist account
          </Link>
          <Link href={`/login?redirectTo=${encodeURIComponent(sellerApplyHref(initialTier, initialInterval))}`} className="btn-secondary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  // Logged in (as a buyer, most likely) but no SellerProfile yet: skip
  // asking for a new email/password and attach seller-hood to this same
  // account instead — see app/api/sellers/signup/route.ts. Multi-role
  // accounts are an explicit part of the User/UserRole design (see
  // prisma/schema.prisma), just not previously wired up on this form.
  let existingAccount: { email: string; defaultAddress?: AddressInput } | undefined;
  if (auth.failure.kind === "no-seller-profile") {
    const user = await getCurrentUser();
    if (user) {
      const defaultAddress = await prisma.address.findFirst({
        where: { userId: user.id, isDefault: true },
        select: { line1: true, line2: true, city: true, state: true, postalCode: true, country: true },
      });
      existingAccount = {
        email: user.email,
        defaultAddress: defaultAddress
          ? {
              line1: defaultAddress.line1,
              line2: defaultAddress.line2 ?? undefined,
              city: defaultAddress.city,
              state: defaultAddress.state,
              postalCode: defaultAddress.postalCode,
              country: defaultAddress.country,
            }
          : undefined,
      };
    }
  }

  return (
    <div>
      <div className="mb-10 text-center">
        <div className="eyebrow justify-center before:hidden">Open a Shop</div>
        <h1 className="sec-title">
          Apply to <em>sell your work</em>
        </h1>
        <p className="mx-auto max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          UpSycle Market hand-vets every seller. Tell us about your work below — your account
          will be created in a pending state until an admin reviews your application.
          UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted.
        </p>
      </div>
      <SellerSignupForm existingAccount={existingAccount} initialTier={initialTier} initialInterval={initialInterval} />
    </div>
  );
}
