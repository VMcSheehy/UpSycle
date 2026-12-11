import Link from "next/link";

import ApplicantStatusCard from "@/components/applications/ApplicantStatusCard";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Gallery application received — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function GalleryPendingPage() {
  const user = await getCurrentUser();
  const applications = user
    ? await prisma.marketplaceApplication.findMany({
        where: { galleryProfile: { userId: user.id } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24 text-center">
      <div className="eyebrow">Application received</div>
      <h1 className="sec-title">Your gallery is under review</h1>
      <p className="mx-auto mb-8 max-w-xl text-[var(--muted2)]">
        We look at the gallery, the website, and the representative works. Each artist is reviewed individually after the gallery is approved.
        UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted.
      </p>
      {applications.length > 0 ? (
        <div className="mb-8 space-y-4 text-left">
          {applications.map((application) => (
            <ApplicantStatusCard key={application.id} application={application} />
          ))}
        </div>
      ) : null}
      <Link href="/apply/status" className="btn-secondary mr-3">See your application</Link>
      <Link href="/" className="btn-primary">Back to UpSycle Market</Link>
    </section>
  );
}
