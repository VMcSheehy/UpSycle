import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import ApplicationDecisionButtons from "@/components/admin/ApplicationDecisionButtons";
import { prisma } from "@/lib/prisma";
import { presignVettingPhotoUrl } from "@/lib/s3";
import { applicationChip, normalizeFindings, vettingRuleLabel, vivianRecommendation } from "@/lib/vetting";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Application — Admin — UpSycle Market",
};

function when(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

function External({ href }: { href: string | null }) {
  if (!href) return <>—</>;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="app-text-link">
      {href}
    </a>
  );
}

export default async function AdminApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const application = await prisma.marketplaceApplication.findUnique({
    where: { id },
    include: {
      events: { orderBy: { createdAt: "asc" } },
      sellerProfile: {
        include: {
          user: { select: { email: true, firstName: true, lastName: true } },
          samplePhotos: { orderBy: { createdAt: "asc" } },
        },
      },
      galleryProfile: {
        include: {
          user: { select: { email: true } },
          samplePhotos: { orderBy: { createdAt: "asc" } },
        },
      },
    },
  });
  if (!application) notFound();

  const photos = application.sellerProfile?.samplePhotos ?? application.galleryProfile?.samplePhotos ?? [];
  const photoUrls = new Map(
    await Promise.all(
      photos.map(async (photo) => {
        try {
          return [photo.id, await presignVettingPhotoUrl(photo.url)] as const;
        } catch {
          return [photo.id, photo.url] as const;
        }
      }),
    ),
  );
  const findings = normalizeFindings(application.findings) ?? [];
  const chip = applicationChip(application.status);
  const recommendation = vivianRecommendation(application.verdict, application.confidence);
  const story = application.sellerProfile?.story ?? application.galleryProfile?.story ?? null;

  return (
    <section>
      <p className="mb-4">
        <Link href="/admin/applications" className="app-text-link">
          Back to the queue
        </Link>
      </p>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow">{application.kind === "GALLERY" ? "Gallery" : "Artist"}</div>
          <h1 className="admin-page-title">{application.applicantName}</h1>
          <p className="admin-page-sub mb-0">{application.email}</p>
        </div>
        <span className={chip.className}>{chip.label}</span>
      </div>

      <div className="admin-review-card">
        <h2 className="mb-4 font-serif text-[1.3rem] font-normal text-[var(--cream)]">Application</h2>
        <dl className="admin-review-grid">
          <div className="admin-review-field">
            <dt>Discipline</dt>
            <dd>{application.discipline ?? "—"}</dd>
          </div>
          <div className="admin-review-field">
            <dt>Submitted</dt>
            <dd>{when(application.createdAt)}</dd>
          </div>
          <div className="admin-review-field">
            <dt>Original work</dt>
            <dd>{application.originalWorkAttested ? "Attested. Not AI-generated." : "Not attested."}</dd>
          </div>
          <div className="admin-review-field">
            <dt>Website</dt>
            <dd>
              <External href={application.websiteUrl} />
            </dd>
          </div>
          <div className="admin-review-field">
            <dt>Instagram</dt>
            <dd>
              <External href={application.instagramUrl} />
            </dd>
          </div>
          <div className="admin-review-field">
            <dt>Portfolio</dt>
            <dd>
              <External href={application.portfolioUrl} />
            </dd>
          </div>
          {application.galleryProfile ? (
            <div className="admin-review-field">
              <dt>Plan</dt>
              <dd>
                {application.galleryProfile.plan} · {application.galleryProfile.city}, {application.galleryProfile.state}
              </dd>
            </div>
          ) : null}
          {application.sellerProfile?.exhibitions ? (
            <div className="admin-review-field">
              <dt>Shows and press</dt>
              <dd>{application.sellerProfile.exhibitions}</dd>
            </div>
          ) : null}
        </dl>
        {story ? <p className="mt-4 text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">{story}</p> : null}
        {photos.length > 0 ? (
          <div className="admin-photo-grid mt-4">
            {photos.map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element -- presigned review photos
              <img key={photo.id} src={photoUrls.get(photo.id) ?? photo.url} alt="Sample work" />
            ))}
          </div>
        ) : null}
        {application.appealMessage ? (
          <div className="mt-6">
            <h3 className="form-label">Reach-out</h3>
            <p className="text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">{application.appealMessage}</p>
            {application.appealedAt ? <p className="mt-2 text-[0.75rem] text-[var(--muted)]">{when(application.appealedAt)}</p> : null}
            {application.appealLinks.length > 0 ? (
              <ul className="mt-2 list-none">
                {application.appealLinks.map((link) => (
                  <li key={link}>
                    <External href={link} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="admin-review-card">
        <h2 className="mb-4 font-serif text-[1.3rem] font-normal text-[var(--cream)]">Vivian&apos;s check</h2>
        {application.checkedAt ? (
          <>
            {recommendation ? <p className="mb-4 text-[0.95rem] text-[var(--cream)]">{recommendation}</p> : null}
            <dl className="admin-review-grid">
              <div className="admin-review-field">
                <dt>Confidence</dt>
                <dd>{application.confidence === "HIGH" ? "High" : application.confidence === "LOW" ? "Low" : "Medium"}</dd>
              </div>
              <div className="admin-review-field">
                <dt>Checked</dt>
                <dd>
                  {application.checkedBy ?? "Vivian"} · {when(application.checkedAt)}
                </dd>
              </div>
              <div className="admin-review-field">
                <dt>Rule that failed</dt>
                <dd>
                  {application.rulesFailed.length > 0
                    ? application.rulesFailed.map((rule) => vettingRuleLabel(rule)).join(", ")
                    : "None"}
                </dd>
              </div>
            </dl>
            {application.summary ? (
              <p className="mt-4 text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">{application.summary}</p>
            ) : null}
            {findings.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {findings.map((finding) => (
                  <li key={`${finding.rule}-${finding.detail}`} className="text-[0.85rem] text-[var(--muted2)]">
                    <span className="text-[var(--cream)]">{finding.rule}.</span> {finding.detail}
                    {finding.url ? (
                      <>
                        {" "}
                        <External href={finding.url} />
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-4">
              <div className="form-label">Links checked</div>
              <ul className="list-none text-[0.85rem]">
                <li>
                  Website: <External href={application.websiteUrl} />
                </li>
                <li>
                  Instagram: <External href={application.instagramUrl} />
                </li>
                <li>
                  Portfolio: <External href={application.portfolioUrl} />
                </li>
              </ul>
            </div>
          </>
        ) : (
          <p className="text-[0.9rem] font-light text-[var(--muted2)]">Vivian has not finished this check.</p>
        )}
      </div>

      <div className="admin-review-card">
        <h2 className="mb-4 font-serif text-[1.3rem] font-normal text-[var(--cream)]">Your decision</h2>
        <ApplicationDecisionButtons applicationId={application.id} />
      </div>

      <div className="admin-review-card">
        <h2 className="mb-4 font-serif text-[1.3rem] font-normal text-[var(--cream)]">Record</h2>
        <ul className="space-y-3">
          {application.events.map((event) => (
            <li key={event.id} className="text-[0.82rem] text-[var(--muted2)]">
              <span className="text-[var(--cream)]">{event.action}</span>
              {" · "}
              {event.actor}
              {" · "}
              {when(event.createdAt)}
              {event.note ? <span className="mt-1 block">{event.note}</span> : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
