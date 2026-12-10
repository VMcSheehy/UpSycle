import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AddToCartButton from "@/components/AddToCartButton";
import ShippingEstimate from "@/components/product/ShippingEstimate";
import WhiteGloveQuoteForm from "@/components/product/WhiteGloveQuoteForm";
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
import { handlingLabel, isQuoteOnlyShipping } from "@/lib/shipping";
import { soldListingIsPublic } from "@/lib/sold-listing";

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

  const currentUser = await getCurrentUser();
  const isOwningSeller = currentUser?.id === product.sellerProfile.user.id;
  const quoteOnly = isQuoteOnlyShipping(product);
  const acceptedQuote = quoteOnly && currentUser
    ? await prisma.shippingQuoteRequest.findFirst({
        where: {
          productId: product.id,
          status: "QUOTED",
          OR: [{ buyerId: currentUser.id }, { buyerEmail: currentUser.email }],
        },
        orderBy: { quotedAt: "desc" },
      })
    : null;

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
            <div className="grad-text mb-6 font-serif text-[2rem] font-semibold">
              {formatPriceCents(product.priceCents)}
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
                {quoteOnly ? "White-glove quote" : "Carrier rate at checkout"}
              </dd>
              <dt className="text-[var(--muted)]">Handling</dt>
              <dd className="text-[var(--cream)]">{handlingLabel(product.handlingDays)}</dd>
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

            {quoteOnly ? (
              <>
                <WhiteGloveQuoteForm
                  productId={product.id}
                  handlingLabel={handlingLabel(product.handlingDays)}
                  quotedAmountCents={acceptedQuote?.quotedAmountCents ?? null}
                />
                {acceptedQuote ? (
                  <div className="mt-4">
                    <AddToCartButton productId={product.id} inventoryCount={product.inventoryCount} sold={sold} />
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <ShippingEstimate
                  productId={product.id}
                  handlingLabel={handlingLabel(product.handlingDays)}
                  carriers={product.allowedCarriers}
                  serviceLevel={product.serviceLevel === "EXPEDITED" ? "expedited" : "ground"}
                />
                <AddToCartButton productId={product.id} inventoryCount={product.inventoryCount} sold={sold} />
              </>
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
