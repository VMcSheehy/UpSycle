import Link from "next/link";

export const metadata = { title: "Gallery application received — UpSycle Market" };

export default function GalleryPendingPage() {
  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24 text-center">
      <div className="eyebrow">Application received</div>
      <h1 className="sec-title">Your gallery is under review</h1>
      <p className="mx-auto mb-8 max-w-xl text-[var(--muted2)]">
        We look at the gallery, the website, and the representative works. Each artist is reviewed individually after the gallery is approved.
      </p>
      <Link href="/" className="btn-primary">Back to UpSycle Market</Link>
    </section>
  );
}
