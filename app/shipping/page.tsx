import LegalPageLayout, { LegalSection, type LegalTocItem } from "@/components/legal/LegalPageLayout";

export const metadata = {
  title: "Shipping & Delivery Policy — UpSycle Market",
};

const toc: LegalTocItem[] = [
  { id: "overview", label: "Overview" },
  { id: "options", label: "Shipping & Delivery Options" },
  { id: "international", label: "Do You Deliver Internationally?" },
  { id: "delays", label: "What Happens if My Order Is Delayed?" },
  { id: "contact", label: "Contact Us About This Policy" },
];

export default function ShippingPolicyPage() {
  return (
    <LegalPageLayout
      eyebrow="UpSycle Market"
      title="Shipping & Delivery Policy"
      effectiveDate="August 25, 2026"
      lastUpdated="August 25, 2026"
      disclaimer={
        <>
          Listings on UpSycle Market are created and fulfilled by independent sellers. The buyer
          pays shipping. A listing shows handling time and an estimated carrier rate. Checkout shows
          the exact rate for each piece.
        </>
      }
      toc={toc}
    >
      <LegalSection id="overview" num="01" title="Overview">
        <p>
          Please carefully review our Shipping &amp; Delivery Policy when purchasing our products.
          This policy applies to any order you place with us.
        </p>
      </LegalSection>

      <LegalSection id="options" num="02" title="Shipping & Delivery Options">
        <h3>In-Store Pickup</h3>
        <p>
          Curbside pickup is available for large UpSycle furniture. Pickup scheduling is
          coordinated directly with the seller.
        </p>
        <p>
          We offer various shipping options. In some cases a third-party supplier may be managing
          our inventory and will be responsible for shipping your products.
        </p>
        <h3>Shipping Fees</h3>
        <p>
          The buyer pays the carrier rate. The seller sets the package, the allowed carriers (USPS,
          UPS, or FedEx), ground or expedited service, insurance, signature, and handling time in
          business days. Insurance, when required, uses the price of the work as the declared value.
          The listing shows an estimate and the handling time. Checkout shows the exact rate for
          each piece. There is no seller-paid or free-shipping option. If a seller wants shipping to
          feel included, they raise the price of the work.
        </p>
        <p>
          Parcel labels are bought by UpSycle so the shipment has tracking. A seller cannot mark a
          parcel shipped without that label. White-glove delivery, for a large or fragile work, skips
          live rates. The buyer requests a quote, the seller or UpSycle enters the amount, and the
          buyer pays it before the work ships. That shipment needs a carrier and a tracking number
          before it can be marked shipped. Payouts are released only after the carrier confirms
          delivery.
        </p>
        <p>
          All times and dates given for delivery of the products are given in good faith but are
          estimates only. Buyer is responsible for shipping charges.
        </p>
      </LegalSection>

      <LegalSection id="international" num="03" title="Do You Deliver Internationally?">
        <p>We do not offer international shipping.</p>
      </LegalSection>

      <LegalSection id="delays" num="04" title="What Happens if My Order Is Delayed?">
        <p>
          If delivery is delayed for any reason we will let you know as soon as possible and will
          advise you of a revised estimated date for delivery.
        </p>
      </LegalSection>

      <LegalSection id="contact" num="05" title="Contact Us About This Policy">
        <p>If you have any further questions or comments, you may contact us at:</p>
        <p>
          UpSycle Market LLC
          <br />
          3020 Alta Vista Dr.
          <br />
          Fallbrook, CA 92028
          <br />
          United States
          <br />
          Email: <a href="mailto:support@upsyclemarket.com">support@upsyclemarket.com</a>
          <br />
          Phone: (442) 419-0834
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
