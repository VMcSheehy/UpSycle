import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AddToCartButton from "@/components/AddToCartButton";
import FreightQuoteForm from "@/components/product/FreightQuoteForm";
import ProductGallery from "@/components/ProductGallery";
import ProductQA from "@/components/ProductQA";
import ShareLink from "@/components/ShareLink";
import { MessageComposer } from "@/components/messages/MessageComposer";
import { MessageTranscript } from "@/components/messages/MessageTranscript";
import { TradeLabel } from "@/components/messages/TradeLabel";
import { getCurrentUser } from "@/lib/current-user";
import {
  formatPriceCents,
  formatWeightGrams,
  sellerDisplayName,
  stockLabel,
} from "@/lib/format";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import { soldListingIsPublic } from "@/lib/sold-listing";
import { personName } from "@/lib/messages/access";
import { listingScopeKey, routeListingThread } from "@/lib/messages/keys";
import { participantMessageSelect } from "@/lib/messages/threads";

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
      galleryArtist: {
        select: {
          galleryProfile: { select: { id: true, userId: true, galleryName: true } },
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
  const route = routeListingThread({
    sellerUserId: product.sellerProfile.user.id,
    galleryUserId: product.galleryArtist?.galleryProfile.userId ?? null,
    galleryProfileId: product.galleryArtist?.galleryProfile.id ?? null,
  });
  const isOwningSeller = currentUser?.id === product.sellerProfile.user.id;
  const isCounterparty = currentUser?.id === route.counterpartyUserId;
  const canCompose = Boolean(currentUser) && !isCounterparty && !isOwningSeller;
  const listingThread =
    currentUser && !isCounterparty
      ? await prisma.messageThread.findUnique({
          where: { scopeKey: listingScopeKey(product.id, currentUser.id) },
          include: {
            buyer: { select: { id: true, firstName: true, lastName: true } },
            counterparty: { select: { id: true, firstName: true, lastName: true } },
            messages: { orderBy: { createdAt: "asc" }, select: participantMessageSelect },
          },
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

        <section id="ask-the-artist" className="mt-16 border-t border-[var(--border)] pt-10">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-[1.4rem] text-[var(--cream)]">
              {route.routedToGallery ? "Ask the gallery" : "Ask the artist"}
            </h2>
            {listingThread?.tradeMember ? <TradeLabel /> : null}
          </div>
          <p className="mb-6 max-w-2xl text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">
            {route.routedToGallery
              ? `Notes about this work go to ${product.galleryArtist?.galleryProfile.galleryName ?? "the gallery"}.`
              : `A private note to ${sellerDisplayName(product.sellerProfile)}.`}{" "}
            Until the work is acquired, contact details stay on UpSycle.
          </p>
          {listingThread ? (
            <MessageTranscript
              messages={listingThread.messages}
              viewerId={currentUser?.id ?? null}
              names={{
                [listingThread.buyer.id]: personName(listingThread.buyer),
                [listingThread.counterparty.id]: personName(listingThread.counterparty),
              }}
            />
          ) : null}
          {currentUser && canCompose ? (
            <MessageComposer
              endpoint="/api/messages/threads"
              extra={{ productId: product.id }}
              label={route.routedToGallery ? "Note to the gallery" : "Note to the artist"}
              placeholder="Ask about the work, the scale, or a commission."
            />
          ) : currentUser && (isCounterparty || isOwningSeller) ? (
            <p className="text-[0.88rem] font-light text-[var(--muted2)]">
              Notes about this work arrive in your <Link className="text-[var(--rg-light)]" href="/inbox">inbox</Link>.
            </p>
          ) : (
            <a href={`/login?redirectTo=${encodeURIComponent(`/products/${product.id}`)}`} className="text-[0.78rem] uppercase tracking-[0.14em] text-[var(--rg-light)]">
              Sign in to ask
            </a>
          )}
        </section>

        <ProductQA
          productId={product.id}
          questions={product.questions.map((q) => ({
            id: q.id,
            questionText: q.questionText,
            askerFirstName: q.askedBy.firstName,
            answerText: q.answerText,
            answeredAt: q.answeredAt ? q.answeredAt.toISOString() : null,
          }))}
          canAsk={currentUser != null && !isOwningSeller && !isCounterparty}
          canAnswer={isOwningSeller}
        />
      </div>
    </section>
  );
}
