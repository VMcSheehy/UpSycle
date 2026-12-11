import Link from "next/link";

import { applicantDashboardStatus, applicationChip, type PipelineStatus } from "@/lib/vetting";

export interface ApplicantStatusView {
  id: string;
  applicantName: string;
  kind: "ARTIST" | "GALLERY";
  status: PipelineStatus;
  appealedAt: Date | null;
  appealToken: string;
}

export default function ApplicantStatusCard({ application }: { application: ApplicantStatusView }) {
  const facing = applicantDashboardStatus(application.status, Boolean(application.appealedAt));
  const chip = applicationChip(application.status);
  return (
    <article className="border border-[var(--border)] bg-[var(--charcoal)] p-6 text-left">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow before:hidden">{application.kind === "GALLERY" ? "Gallery" : "Artist"}</div>
          <h2 className="font-serif text-2xl font-normal text-[var(--cream)]">{application.applicantName}</h2>
        </div>
        <span className={chip.className}>{facing.label}</span>
      </div>
      <p className="text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
        {facing.label === "Under review"
          ? "Your application is with the review. We will email you when there is a decision."
          : facing.label === "Approved"
            ? "You are approved. The storefront letter has the link to finish your shop and payouts."
            : facing.label === "Reach-out received"
              ? "Victoria has your message and will decide personally."
              : "This application was not accepted for the current roster."}
      </p>
      {facing.reachOut ? (
        <p className="mt-4">
          <Link href={`/apply/reach-out/${application.appealToken}`} className="btn-secondary">
            Reach out to Victoria
          </Link>
        </p>
      ) : null}
    </article>
  );
}
