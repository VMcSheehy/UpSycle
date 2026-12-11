import type { Metadata } from "next";
import { redirect } from "next/navigation";

import ApplicantStatusCard from "@/components/applications/ApplicantStatusCard";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your application — UpSycle Market",
};

export default async function ApplicantStatusPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/apply/status");

  const applications = await prisma.marketplaceApplication.findMany({
    where: {
      OR: [{ sellerProfile: { userId: user.id } }, { galleryProfile: { userId: user.id } }],
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
      <div className="eyebrow">Your application</div>
      <h1 className="sec-title">Where things stand</h1>
      {applications.length === 0 ? (
        <p className="text-[var(--muted2)]">There is no application on this account yet.</p>
      ) : (
        <div className="space-y-6">
          {applications.map((application) => (
            <ApplicantStatusCard key={application.id} application={application} />
          ))}
        </div>
      )}
    </section>
  );
}
