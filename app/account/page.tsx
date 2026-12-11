import Link from "next/link";
import { redirect } from "next/navigation";

import ApplicantStatusCard from "@/components/applications/ApplicantStatusCard";
import LogoutButton from "@/components/LogoutButton";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getIdToken } from "@/lib/session";
import { verifyIdToken } from "@/lib/verify-token";
import { resolveSellerAuth } from "@/lib/seller-auth";

export const dynamic = "force-dynamic";

// Minimal protected page — mostly a smoke test that the Cognito-backed
// session (middleware.ts + lib/session.ts + lib/verify-token.ts) actually
// gates access end-to-end. Real account/order management is out of scope
// for issues #6/#7.
export default async function AccountPage() {
  const idToken = await getIdToken();
  if (!idToken) {
    redirect("/login?redirectTo=/account");
  }

  let email: string | undefined;
  try {
    const claims = await verifyIdToken(idToken);
    email = typeof claims.email === "string" ? claims.email : undefined;
  } catch {
    redirect("/login?redirectTo=/account");
  }

  const sellerAuth = await resolveSellerAuth();
  const isApprovedSeller = sellerAuth.ok;
  const current = await getCurrentUser();
  const applications = current
    ? await prisma.marketplaceApplication.findMany({
        where: {
          OR: [{ sellerProfile: { userId: current.id } }, { galleryProfile: { userId: current.id } }],
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <section className="mx-auto max-w-2xl px-6 py-32">
      <div className="eyebrow">My Account</div>
      <h1 className="auth-title">Welcome back{email ? `, ${email}` : ""}</h1>
      <p className="auth-subtitle">You are signed in to UpSycle Market.</p>
      {applications.length > 0 ? (
        <div className="mb-8 space-y-4">
          {applications.map((application) => (
            <ApplicantStatusCard key={application.id} application={application} />
          ))}
        </div>
      ) : null}
      <div className="mb-4 flex flex-wrap gap-3">
        <Link href="/account/orders" className="btn-secondary">
          View Order History
        </Link>
        {isApprovedSeller && (
          <Link href="/sell/products" className="btn-primary">
            Go to Seller Dashboard
          </Link>
        )}
      </div>
      <div className="mb-8">
        <LogoutButton />
      </div>
    </section>
  );
}
