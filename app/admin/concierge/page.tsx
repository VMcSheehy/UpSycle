import type { Metadata } from "next";

import ConciergeAdmin, { type ConciergeProjectView } from "@/components/admin/ConciergeAdmin";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Concierge — Admin — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function AdminConciergePage() {
  const [accounts, projects] = await Promise.all([
    prisma.tradeProfile.findMany({
      where: { approvalStatus: "APPROVED" },
      orderBy: { firmName: "asc" },
      select: { id: true, firmName: true, user: { select: { email: true } } },
    }),
    prisma.conciergeProject.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        tradeProfile: { select: { firmName: true, user: { select: { email: true } } } },
        orders: {
          select: {
            totalAmountCents: true,
            conciergeFeeCents: true,
            items: { select: { unitPriceCents: true, quantity: true, commissionCents: true } },
          },
        },
      },
    }),
  ]);

  const views: ConciergeProjectView[] = projects.map((project) => ({
    id: project.id,
    name: project.name,
    projectType: project.projectType,
    status: project.status,
    firmName: project.tradeProfile.firmName,
    email: project.tradeProfile.user.email,
    orderCount: project.orders.length,
    buyerPaidCents: project.orders.reduce((sum, order) => sum + order.totalAmountCents, 0),
    conciergeFeeCents: project.orders.reduce((sum, order) => sum + order.conciergeFeeCents, 0),
    sellerNetCents: project.orders.reduce(
      (sum, order) =>
        sum +
        order.items.reduce((lineSum, item) => lineSum + item.unitPriceCents * item.quantity - item.commissionCents, 0),
      0,
    ),
  }));

  return (
    <section>
      <div className="eyebrow">Trade</div>
      <h1 className="admin-page-title">Concierge projects</h1>
      <ConciergeAdmin
        accounts={accounts.map((account) => ({
          id: account.id,
          firmName: account.firmName,
          email: account.user.email,
        }))}
        projects={views}
      />
    </section>
  );
}
