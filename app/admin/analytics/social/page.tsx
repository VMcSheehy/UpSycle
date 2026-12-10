import { Prisma } from "@prisma/client";

import { formatPriceCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { aggregateSocialReport } from "@/lib/social-report";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Social — Admin — UpSycle Market",
};

export default async function SocialAnalyticsPage() {
  const [visits, orders, applications, signups] = await Promise.all([
    prisma.socialVisit.findMany({ select: { source: true, campaign: true } }),
    prisma.order.findMany({
      where: { attribution: { not: Prisma.DbNull } },
      select: { attribution: true, totalAmountCents: true },
    }),
    prisma.sellerProfile.findMany({
      where: { attribution: { not: Prisma.DbNull } },
      select: { attribution: true },
    }),
    prisma.user.findMany({
      where: { attribution: { not: Prisma.DbNull } },
      select: { attribution: true },
    }),
  ]);

  const rows = aggregateSocialReport({ visits, orders, applications, signups });
  const totals = rows.reduce(
    (sum, row) => ({
      visits: sum.visits + row.visits,
      orders: sum.orders + row.orders,
      revenueCents: sum.revenueCents + row.revenueCents,
      applications: sum.applications + row.applications,
      signups: sum.signups + row.signups,
    }),
    { visits: 0, orders: 0, revenueCents: 0, applications: 0, signups: 0 },
  );

  return (
    <section>
      <div className="eyebrow">Social</div>
      <h1 className="admin-page-title">Social report</h1>
      <p className="admin-page-sub">
        Visits, orders, revenue, and applications by source and campaign. Counts stay on UpSycle. No outside
        trackers.
      </p>
      {rows.length === 0 ? (
        <p className="text-[0.9rem] text-[#ECB7A9]">No social visits, orders, or applications yet.</p>
      ) : (
        <ul className="grid gap-3">
          <li className="border border-[#C78A6E] bg-[#000000] p-4 text-[#FFEBE4]">
            <div className="text-[0.62rem] uppercase tracking-[0.16em] text-[#C78A6E]">All sources</div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-[0.9rem] sm:grid-cols-5">
              <div>
                <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Visits</dt>
                <dd>{totals.visits}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Orders</dt>
                <dd>{totals.orders}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Revenue</dt>
                <dd>{formatPriceCents(totals.revenueCents)}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Applications</dt>
                <dd>{totals.applications}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Signups</dt>
                <dd>{totals.signups}</dd>
              </div>
            </dl>
          </li>
          {rows.map((row) => (
            <li key={`${row.source}-${row.campaign}`} className="border border-[#C78A6E] p-4 text-[#FFEBE4]">
              <div className="text-[0.72rem] uppercase tracking-[0.14em] text-[#C78A6E]">
                {row.source} · {row.campaign}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-[0.95rem]">
                <div>
                  <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Visits</dt>
                  <dd>{row.visits}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Orders</dt>
                  <dd>{row.orders}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Revenue</dt>
                  <dd>{formatPriceCents(row.revenueCents)}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Applications</dt>
                  <dd>{row.applications}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">Signups</dt>
                  <dd>{row.signups}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
