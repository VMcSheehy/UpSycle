import type { Metadata } from "next";

import AddonCheckout from "@/components/galleries/AddonCheckout";
import { GALLERY_ADDONS } from "@/lib/gallery-addons";
import { formatTierPrice } from "@/lib/tiers";

export const metadata: Metadata = { title: "Gallery add-ons — UpSycle Market" };

export default function GalleryAddonsPage() {
  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
      <div className="eyebrow">Galleries</div>
      <h1 className="sec-title">Gallery add-ons</h1>
      <p className="mb-8 text-[var(--muted2)]">
        One price for every gallery. Founding discounts apply to the plan only. Purchases use Stripe test prices.
        Freight on the shipping desk stays buyer-paid.
      </p>
      <div className="space-y-4">
        {GALLERY_ADDONS.map((addon) => (
          <article key={addon.key} className="border border-[var(--border)] p-5">
            <h2 className="font-serif text-2xl">{addon.name}</h2>
            <p className="mt-2 text-sm text-[var(--muted2)]">{addon.description}</p>
            <p className="mt-3 text-[var(--rg-light)]">
              {formatTierPrice(addon.priceCents)} {addon.interval === "month" ? "a month" : `per ${addon.unit}`}
            </p>
            <AddonCheckout addonKey={addon.key} />
          </article>
        ))}
      </div>
    </section>
  );
}
