import type { Metadata } from "next";

import ReviewActionButtons from "@/components/admin/ReviewActionButtons";
import { GrantFoundingButton } from "@/components/admin/GrantFoundingButton";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Trade — Admin — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function AdminTradePage() {
  const profiles = await prisma.tradeProfile.findMany({
    orderBy: { createdAt: "asc" },
    include: { user: { select: { email: true, firstName: true } } },
  });
  return (
    <section>
      <div className="eyebrow">Trade</div>
      <h1 className="admin-page-title">Designer verification</h1>
      <div className="space-y-6">
        {profiles.map((profile) => (
          <article key={profile.id} className="border border-[var(--border)] p-5">
            <h2 className="font-serif text-2xl">{profile.firmName}</h2>
            <p className="text-sm text-[var(--muted2)]">
              {profile.user.email} · {profile.approvalStatus}
              {profile.foundingDesigner ? " · Founding" : ""}
            </p>
            <ReviewActionButtons endpoint={`/api/admin/trade/${profile.id}`} />
            <GrantFoundingButton id={profile.id} />
          </article>
        ))}
        {profiles.length === 0 ? <p>No trade applications yet.</p> : null}
      </div>
    </section>
  );
}
