import Link from "next/link";
import type { Metadata } from "next";

import { prisma } from "@/lib/prisma";
import { APPLICATION_TABS, applicationChip, applicationTab, type PipelineStatus } from "@/lib/vetting";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Applications — Admin — UpSycle Market",
};

function stamp(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function ExternalLink({ href, label }: { href: string | null; label: string }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="app-text-link">
      {label}
    </a>
  );
}

export default async function AdminApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const selected = applicationTab(tab);
  const [applications, grouped] = await Promise.all([
    prisma.marketplaceApplication.findMany({
      where: { status: { in: [...selected.statuses] } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.marketplaceApplication.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);
  const countFor = (statuses: readonly PipelineStatus[]) =>
    grouped
      .filter((row) => statuses.includes(row.status))
      .reduce((sum, row) => sum + row._count._all, 0);

  return (
    <section>
      <div className="eyebrow">Applications</div>
      <h1 className="admin-page-title">Application queue</h1>
      <p className="admin-page-sub">
        Artist and gallery applications, with Vivian&apos;s check and your decision.
      </p>
      <div className="app-tabs" role="tablist">
        {APPLICATION_TABS.map((item) => (
          <Link
            key={item.id}
            href={`/admin/applications?tab=${item.id}`}
            className={item.id === selected.id ? "app-tab app-tab-active" : "app-tab"}
            role="tab"
            aria-selected={item.id === selected.id}
          >
            {item.label}
            <span className="app-tab-count">{countFor(item.statuses)}</span>
          </Link>
        ))}
      </div>
      {applications.length === 0 ? (
        <p className="text-[0.85rem] font-light text-[var(--muted2)]">Nothing in this group.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Discipline</th>
                <th>Links</th>
                <th>Submitted</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((application) => {
                const chip = applicationChip(application.status);
                return (
                  <tr key={application.id}>
                    <td>
                      <Link href={`/admin/applications/${application.id}`} className="app-text-link">
                        {application.applicantName}
                      </Link>
                      <div className="text-[0.68rem] uppercase tracking-[0.08em] text-[var(--muted)]">
                        {application.kind === "GALLERY" ? "Gallery" : "Artist"}
                      </div>
                    </td>
                    <td>{application.discipline ?? "—"}</td>
                    <td>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <ExternalLink href={application.websiteUrl} label="Website" />
                        <ExternalLink href={application.instagramUrl} label="Instagram" />
                        <ExternalLink href={application.portfolioUrl} label="Portfolio" />
                        {!application.websiteUrl && !application.instagramUrl && !application.portfolioUrl ? "—" : null}
                      </div>
                    </td>
                    <td>{stamp(application.createdAt)}</td>
                    <td>
                      <span className={chip.className}>{chip.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
