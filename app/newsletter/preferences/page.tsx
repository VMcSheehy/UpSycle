import type { Metadata } from "next";

import { findEmailPreference } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Email preferences — UpSycle Market",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function NewsletterPreferencesPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const preference = token ? await findEmailPreference(token) : null;

  return (
    <section className="px-6 py-28 md:px-14">
      <div className="sec-max max-w-xl">
        <div className="eyebrow">Letters</div>
        <h1 className="sec-title">Email preferences</h1>
        {!preference ? (
          <p className="text-[0.95rem] font-light leading-relaxed text-[var(--muted2)]">
            This link is not valid. Use the link from the letter you received.
          </p>
        ) : (
          <>
            <p className="text-[0.95rem] font-light leading-relaxed text-[var(--muted2)]">
              {preference.kind === "newsletter"
                ? preference.optedIn
                  ? `${preference.email} receives the weekly letter of featured artists.`
                  : `${preference.email} does not receive the weekly letter.`
                : preference.optedIn
                  ? `${preference.email} receives the add-on selection letter for your shop.`
                  : `${preference.email} does not receive the add-on selection letter.`}
            </p>
            <form action="/api/newsletter/preferences" method="post" className="mt-8">
              <input type="hidden" name="token" value={preference.token} />
              <input type="hidden" name="op" value={preference.optedIn ? "out" : "in"} />
              <button type="submit" className="btn-primary">
                {preference.optedIn ? "Unsubscribe" : "Receive these letters again"}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
