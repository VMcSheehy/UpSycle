import LegalPageLayout from "@/components/legal/LegalPageLayout";

export const metadata = { title: "Trade Terms — UpSycle Market" };

export default function TradeTermsPage() {
  return (
    <LegalPageLayout
      eyebrow="Legal"
      title="Trade Terms"
      effectiveDate="December 3, 2026"
      lastUpdated="December 3, 2026"
      disclaimer="This page is a placeholder. It is not the final trade terms and it is not legal advice. Sales-tax treatment of resale certificates still needs an adviser."
      toc={[{ id: "placeholder", label: "Placeholder" }]}
    >
      <section id="placeholder">
        <h2>1. Placeholder</h2>
        <p>
          Interior designers who join UpSycle Trade accept these trade terms together with the Terms
          &amp; Conditions and the Privacy Policy. Trade orders carry no buyer service fee once the
          account is verified. The buyer pays by card through Stripe Checkout before the order is
          placed. Net terms are not offered. Counsel will replace this text before launch.
        </p>
      </section>
    </LegalPageLayout>
  );
}
