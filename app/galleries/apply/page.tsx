import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import GalleryApplyForm from "@/components/galleries/GalleryApplyForm";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Gallery application — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function GalleryApplyPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
        <h1 className="sec-title">Apply as a gallery</h1>
        <p className="mb-6 text-[var(--muted2)]">Create a gallery account first. You do not need a collector address.</p>
        <Link href="/signup?path=gallery" className="btn-primary">Create a gallery account</Link>
      </section>
    );
  }
  const existing = await prisma.galleryProfile.findUnique({ where: { userId: user.id } });
  if (existing) redirect("/galleries/pending");
  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
      <div className="eyebrow">Gallery</div>
      <h1 className="sec-title">Gallery application</h1>
      <p className="mb-8 text-[var(--muted2)]">Gallery plans only. Each artist on the roster is reviewed on their own. UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted.</p>
      <GalleryApplyForm />
    </section>
  );
}
