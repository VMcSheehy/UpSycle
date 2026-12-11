import LegalPageLayout from "@/components/legal/LegalPageLayout";

export const metadata = { title: "Seller Agreement — UpSycle Market" };

export default function SellerAgreementPage() {
  return (
    <LegalPageLayout
      eyebrow="Legal"
      title="Seller Agreement"
      effectiveDate="December 3, 2026"
      lastUpdated="December 11, 2026"
      disclaimer="This page is a placeholder. It is not the final seller agreement and it is not legal advice. Counsel should review the original-work sentence before launch."
      toc={[{ id: "placeholder", label: "Placeholder" }]}
    >
      <section id="placeholder">
        <h2>1. Placeholder</h2>
        <p>
          Independent artists who apply to UpSycle Market accept this seller agreement together with the
          Terms &amp; Conditions and the Privacy Policy. Counsel will replace this text before launch.
          Your payout is the full price of the work. UpSycle keeps shipping, insurance, and the buyer
          service fee, and absorbs card processing fees from that fee. UpSycle Market accepts only
          original work created by the artist. AI-generated work is not permitted. A listing found to
          be AI-generated will be removed and may lead to account removal.
        </p>
      </section>
    </LegalPageLayout>
  );
}
