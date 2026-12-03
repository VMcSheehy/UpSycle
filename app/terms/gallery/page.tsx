import LegalPageLayout from "@/components/legal/LegalPageLayout";

export const metadata = { title: "Gallery Agreement — UpSycle Market" };

export default function GalleryAgreementPage() {
  return (
    <LegalPageLayout
      eyebrow="Legal"
      title="Gallery Agreement"
      effectiveDate="December 3, 2026"
      lastUpdated="December 3, 2026"
      disclaimer="This page is a placeholder. It is not the final gallery agreement and it is not legal advice."
      toc={[{ id: "placeholder", label: "Placeholder" }]}
    >
      <section id="placeholder">
        <h2>1. Placeholder</h2>
        <p>
          A gallery confirms it holds a consignment agreement with each artist it represents. Each artist
          is still reviewed individually. Payouts go to the gallery. Counsel will replace this text before launch.
        </p>
      </section>
    </LegalPageLayout>
  );
}
