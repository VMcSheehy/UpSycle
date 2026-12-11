import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Join UpSycle Market",
  description: "Choose how you join UpSycle Market. Each path keeps its own next step.",
};

const PATHS = [
  {
    href: "/signup?path=artist",
    plans: "/sell",
    eyebrow: "Independent Artist",
    title: "Sell your own work",
    body: "Apply with your studio, five photographs, and the artist plans. The work must be your own. AI-generated work is not permitted. Galleries and trade pricing stay on their own pages.",
  },
  {
    href: "/signup?path=gallery",
    plans: "/galleries",
    eyebrow: "Gallery",
    title: "Bring your roster",
    body: "One gallery subscription, then each artist is reviewed on their own. The roster must be original work. AI-generated work is not permitted.",
  },
  {
    href: "/signup?path=designer",
    plans: "/trade",
    eyebrow: "Interior Designer",
    title: "Join UpSycle Trade",
    body: "Verify your firm for trade pricing and a named concierge. Seller and gallery plans are not part of this path.",
  },
  {
    href: "/signup?path=collector",
    plans: null,
    eyebrow: "Collector",
    title: "Shop the collection",
    body: "Create an account to follow original work. You will see shipping and the buyer service fee at checkout.",
  },
] as const;

export default function JoinPage() {
  return (
    <section className="px-6 pt-36 pb-24 md:px-14">
      <div className="sec-max">
        <div className="eyebrow">Join</div>
        <h1 className="sec-title">Choose your path</h1>
        <p className="mb-12 max-w-2xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          UpSycle Market is a curated house for jewelry, painting, photography, glass, and woodworking.
          Pick the account that matches you. Each path continues on its own.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          {PATHS.map((path) => (
            <article key={path.href} className="border border-[var(--border)] bg-[var(--charcoal)] p-8">
              <div className="eyebrow">{path.eyebrow}</div>
              <h2 className="mb-3 font-serif text-3xl font-normal text-[var(--cream)]">{path.title}</h2>
              <p className="mb-6 text-[0.92rem] font-light leading-relaxed text-[var(--muted2)]">{path.body}</p>
              <div className="flex flex-wrap gap-3">
                <Link href={path.href} className="btn-primary">Continue</Link>
                {path.plans ? <Link href={path.plans} className="btn-secondary">View this path</Link> : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
