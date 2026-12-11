import Link from "next/link";
import { formatPriceCents, sellerDisplayName } from "@/lib/format";
import { soldListingIsPublic } from "@/lib/sold-listing";
import { priceTradeLine } from "@/lib/trade-pricing";
import { viewerSeesTradePrices } from "@/lib/trade-viewer";

export interface ProductCardData {
  id: string;
  title: string;
  priceCents: number;
  tradeDiscountEnabled?: boolean;
  tradeDiscountPercent?: number;
  inventoryCount: number;
  soldAt?: Date | string | null;
  photos: { url: string }[];
  sellerProfile: {
    user: { firstName: string | null; lastName: string | null; email: string };
  };
}

/** Product grid card — photo (or placeholder), title, price, seller. */
export default async function ProductCard({ product }: { product: ProductCardData }) {
  const showTrade = await viewerSeesTradePrices();
  const priced = priceTradeLine({
    listUnitPriceCents: product.priceCents,
    quantity: 1,
    tradeOrder: showTrade,
    tradeDiscountEnabled: product.tradeDiscountEnabled ?? false,
    tradeDiscountPercent: product.tradeDiscountPercent ?? 0,
  });
  const photo = product.photos[0];
  const soldAt = product.soldAt ? new Date(product.soldAt) : null;
  const sold = product.inventoryCount <= 0 && soldListingIsPublic(soldAt);

  return (
    <Link
      href={`/products/${product.id}`}
      className="group block bg-[var(--charcoal)] no-underline transition-colors hover:bg-[var(--panel)]"
    >
      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[var(--deep)]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- external/S3 photo URLs, no fixed domain to configure yet
          <img
            src={photo.url}
            alt={product.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="text-[0.6rem] uppercase tracking-[0.12em] text-[var(--muted)]">
            Photo Coming Soon
          </span>
        )}
        {sold && (
          <span className="absolute top-3 left-3 bg-[#C78A6E] px-2.5 py-1 text-[0.55rem] font-semibold uppercase tracking-[0.13em] text-[#000000]">
            Sold
          </span>
        )}
      </div>
      <div className="p-4">
        <div className="mb-1 text-[0.62rem] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
          {sellerDisplayName(product.sellerProfile)}
        </div>
        <div className="mb-1.5 font-serif text-[1.05rem] leading-tight text-[var(--cream)]">
          {product.title}
        </div>
        <div className="font-serif text-[1.1rem] font-semibold text-[#C78A6E]">
          {priced.tradeDiscountCents > 0 ? (
            <span className="mr-2 text-[0.85rem] font-normal text-[#D9A188] line-through">
              {formatPriceCents(product.priceCents)}
            </span>
          ) : null}
          {formatPriceCents(priced.unitPriceCents)}
          {priced.tradeDiscountCents > 0 ? (
            <div className="text-[0.62rem] font-medium uppercase tracking-[0.12em] text-[#ECB7A9]">Trade price</div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
