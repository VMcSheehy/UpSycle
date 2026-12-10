import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AddToCartButton from "@/components/AddToCartButton";
import FreightQuoteForm from "@/components/product/FreightQuoteForm";
import ProductGallery from "@/components/ProductGallery";
import ProductQA from "@/components/ProductQA";
import ShareLink from "@/components/ShareLink";
import { getCurrentUser } from "@/lib/current-user";
import {
  formatPriceCents,
  formatWeightGrams,
  sellerDisplayName,
  stockLabel,
} from "@/lib/format";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import { soldListingIsPublic } from "@/lib/sold-listing";
import { priceTradeLine } from "@/lib/trade-pricing";
import { viewerSeesTradePrices } from "@/lib/trade-viewer";

// Always fetched live from the DB — no build-time prerender.
export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: {
        include: { parent: { select: { name: true, slug: true } } },
      },
      photos: { orderBy: { position: "asc" } },
      sellerProfile: {
        include: {
          subscription: { select: listingSubscriptionSelect },
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              // Only city/state — never line1/line2 — this is the buyer-facing
              // "approximate location," not the seller's full address.
              addresses: { where: { isDefault: true }, take: 1, select: { city: true, state: true } },
            },
          },
        },
      },
      questions: {
        orderBy: { createdAt: "desc" },
        include: {
          askedBy: { select: { firstName: true } },
        },
      },
    },
  });

  const sold = product ? soldListingIsPublic(product.soldAt) : false;
  if (
    !product ||
    !sellerListingsArePublic(product.sellerProfile) ||
    (product.inventoryCount <= 0 && !sold)
  ) {
    notFound();
  }

  const stock = stockLabel(product.inventoryCount);
  const location = product.sellerProfile.user.addresses[0];
  const showTrade = await viewerSeesTradePrices();
  const priced = priceTradeLine({
    listUnitPriceCents: product.priceCents,
    quantity: 1,
    tradeOrder: showTrade,
    tradeDiscountEnabled: product.tradeDiscountEnabled,
    tradeDiscountPercent: product.tradeDiscountPercent,
  });

  const currentUser = await getCurrentUser();
  const isOwningSeller = currentUser?.id === product.sellerProfile.user.id;

  return (
    <section className="px-6 py-28 md:px-14">
      <div className="sec-max">
        <nav
          aria-label="Breadcrumb"
          className="mb-8 flex flex-wrap items-center gap-2 text-[0.68rem] uppercase tracking-[0.12em]"
        >
          <Link href="/browse" className="text-[#D9A188] no-underline transition-colors hover:text-[#FFFFFF]">
            Browse
          </Link>
          {product.category.parent && (
            <>
              <span className="text-[#D9A188]">/</span>
              <Link
                href={`/browse/${product.category.parent.slug}`}
                className="text-[#D9A188] no-underline transition-colors hover:text-[#FFFFFF]"
              >
                {product.category.parent.name}
              </Link>
            </>
          )}
          <span className="text-[#D9A188]">/</span>
          <Link
            href={
              product.category.parent
                ? `/browse/${product.category.parent.slug}/${product.category.slug}`
                : `/browse/${product.category.slug}`
            }
            className="text-[#FFFFFF] no-underline transition-colors hover:text-[#ECB7A9]"
          >
            {product.category.name}
          </Link>
        </nav>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          {/* ═══ PHOTOS ═══ */}
          <ProductGallery photos={product.photos} title={product.title} />

          {/* ═══ DETAILS ═══ */}
          <div>
            <Link
              href={`/sellers/${product.sellerProfile.slug}`}
              className="mb-2 inline-block text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[var(--rg-core)] no-underline transition-colors hover:text-[var(--rg-light)] hover:underline"
            >
              {sellerDisplayName(product.sellerProfile)}
            </Link>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
              <h1 className="font-serif text-[clamp(1.8rem,3vw,2.6rem)] font-normal leading-tight text-[var(--cream)]">
                {product.title}
              </h1>
              <ShareLink title={product.title} path={`/products/${product.id}`} />
            </div>
            <div className="mb-6 font-serif text-[2rem] font-semibold text-[#C78A6E]">
              {priced.tradeDiscountCents > 0 ? (
                <span className="mr-3 text-[1.2rem] font-normal text-[#D9A188] line-through">
                  {formatPriceCents(product.priceCents)}
                </span>
              ) : null}
              {formatPriceCents(priced.unitPriceCents)}
              {priced.tradeDiscountCents > 0 ? (
                <div className="mt-1 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-[#ECB7A9]">
                  Trade price · {product.tradeDiscountPercent}% off the list price
                </div>
              ) : null}
            </div>

            <span
              className={`mb-6 inline-block px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.13em] ${
                stock.tone === "out"
                  ? "bg-[var(--panel2)] text-[var(--muted2)]"
                  : stock.tone === "low"
                    ? "border border-[var(--rg-core)] text-[var(--rg-light)]"
                    : "text-[var(--success)]"
              }`}
            >
              {stock.label}
            </span>

            <p className="mb-8 whitespace-pre-line text-[0.92rem] font-light leading-relaxed text-[var(--muted2)]">
              {product.description}
            </p>

            <dl className="mb-8 grid grid-cols-2 gap-y-3 border-t border-[var(--border)] pt-6 text-[0.85rem]">
              <dt className="text-[var(--muted)]">Shipping</dt>
              <dd className="text-[var(--cream)]">
                {product.needsFreightQuote
                  ? "Quoted on request"
                  : product.parcelLengthTenths
                    ? "Calculated at checkout"
                    : formatPriceCents(product.shippingCostCents)}
              </dd>
              {location && (
                <>
                  <dt className="text-[var(--muted)]">Location</dt>
                  <dd className="text-[var(--cream)]">
                    {location.city}, {location.state}
                  </dd>
                </>
              )}
              {product.offersLocalPickup && (
                <>
                  <dt className="text-[var(--muted)]">Local Pickup</dt>
                  <dd className="text-[var(--success)]">Available</dd>
                </>
              )}
              {product.dimensions && (
                <>
                  <dt className="text-[var(--muted)]">Dimensions</dt>
                  <dd className="text-[var(--cream)]">{product.dimensions}</dd>
                </>
              )}
              {product.weightGrams != null && (
                <>
                  <dt className="text-[var(--muted)]">Weight</dt>
                  <dd className="text-[var(--cream)]">{formatWeightGrams(product.weightGrams)}</dd>
                </>
              )}
            </dl>

            {product.needsFreightQuote ? (
              <FreightQuoteForm productId={product.id} />
            ) : (
              <AddToCartButton productId={product.id} inventoryCount={product.inventoryCount} sold={sold} />
            )}
          </div>
        </div>

        <ProductQA
          productId={product.id}
          questions={product.questions.map((q) => ({
            id: q.id,
            questionText: q.questionText,
            askerFirstName: q.askedBy.firstName,
            answerText: q.answerText,
            answeredAt: q.answeredAt ? q.answeredAt.toISOString() : null,
          }))}
          canAsk={currentUser != null && !isOwningSeller}
          canAnswer={isOwningSeller}
        />
      </div>
    </section>
  );
}
