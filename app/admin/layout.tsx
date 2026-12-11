import Link from "next/link";
import type { ReactNode } from "react";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WAITING_STATUSES } from "@/lib/vetting";

// Every request under /admin runs this layout first — requireAdmin() is the
// actual security boundary (proxy.ts only does a coarse "are you logged in
// at all" check on the Edge runtime; it can't query Postgres for the ADMIN
// role). Logged-out visitors are redirected to /login; logged-in non-admins
// are bounced to the homepage.
export const dynamic = "force-dynamic";

const NAV_LINKS = [
  { href: "/admin/applications", label: "Applications" },
  { href: "/admin/sellers", label: "Sellers" },
  { href: "/admin/galleries", label: "Galleries" },
  { href: "/admin/trade", label: "Trade" },
  { href: "/admin/concierge", label: "Concierge" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/placement", label: "Placement" },
  { href: "/admin/emails", label: "Emails" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/emails/audience", label: "Letters" },
  { href: "/admin/homepage", label: "Homepage" },
  { href: "/admin/quotes", label: "Delivery quotes" },
  { href: "/admin/listings", label: "Listings" },
  { href: "/admin/shop-the-feed", label: "Shop the feed" },
  { href: "/admin/analytics/social", label: "Social" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const waiting = await prisma.marketplaceApplication.count({
    where: { status: { in: [...WAITING_STATUSES] } },
  });

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <div className="admin-label">Admin Panel</div>
          <div className="admin-site">UpSycle Market</div>
        </div>
        <ul className="admin-nav">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href}>
                {link.label}
                {link.href === "/admin/applications" ? <span className="admin-nav-badge">{waiting}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-8 px-6 text-[0.68rem] font-light text-[var(--muted)]">
          Signed in as
          <br />
          <span className="text-[var(--muted2)]">{admin.email}</span>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
