import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AddToCartButton from "@/components/AddToCartButton";
import ShippingEstimate from "@/components/product/ShippingEstimate";
import WhiteGloveQuoteForm from "@/components/product/WhiteGloveQuoteForm";
import ProductGallery from "@/components/ProductGallery";
import ProductQA from "@/components/ProductQA";
import SoldFallback, { type SoldWork } from "@/components/product/SoldFallback";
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
import { creditFromListing } from "@/lib/gallery-roster";
import { listingSubscriptionSelect, sellerListingsArePublic, publicSellerWhere } from "@/lib/public-catalog";
import { handlingLabel, isQuoteOnlyShipping } from "@/lib/shipping";
import { listingAvailability } from "@/lib/sold-listing";
import { priceTradeLine } from "@/lib/trade-pricing";
import { viewerSeesTradePrices } from "@/lib/trade-viewer";
import { personName } from "@/lib/messages/access";
import { listingScopeKey, routeListingThread } from "@/lib/messages/keys";
import { participantMessageSelect } from "@/lib/messages/threads";

// Always fetched live from the DB — no build-time prerender.
export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

const relatedSelect = {
  id: true,
  title: true,
  priceCents: true,
  photos: { orderBy: { position: "asc" as const }, take: 1, select: { url: true } },
};

function toSoldWork(product: { id: string; title: string; priceCents: number; photos: { url: string }[] }): SoldWork {
  return {
    id: product.id,
    title: product.title,
    priceCents: product.priceCents,
    imageUrl: product.photos[0]?.url ?? null,
  };
}

async function loadProduct(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: {
      category: {
        include: { parent: { select: { name: true, slug: true } } },
      },
      photos: { orderBy: { position: "asc" } },
      sellerProfile: {
        include: {
          subscription: { select: listingSubscriptionSelect },
          galleryShop: {
            select: { applicationStatus: true, billingStatus: true, galleryName: true, slug: true },
          },
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              addresses: { where: { isDefault: true }, take: 1, select: { city: true, state: true } },
            },
          },
        },
      },
      galleryArtist: {
        select: {
          id: true,
          name: true,
          slug: true,
          approvalStatus: true,
          galleryProfile: { select: { id: true, userId: true, galleryName: true, slug: true } },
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
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      title: true,
      priceCents: true,
      inventoryCount: true,
      photos: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
      sellerProfile: {
        select: {
          slug: true,
          user: { select: { firstName: true, lastName: true, email: true } },
          galleryShop: { select: { galleryName: true, slug: true } },
        },
      },
      galleryArtist: {
        select: {
          name: true,
          slug: true,
          approvalStatus: true,
          galleryProfile: { select: { galleryName: true, slug: true } },
        },
      },
    },
  });
  if (!product) return { title: "Work — UpSycle Market" };
  const artist = creditFromListing({
    sellerProfileId: "",
    sellerProfile: product.sellerProfile,
    galleryArtist: product.galleryArtist,
  }).creatorName;
  const title = `${product.title} — ${artist} — UpSycle Market`;
  const sold = product.inventoryCount <= 0 ? "Sold · " : "";
  const description = `${sold}${formatPriceCents(product.priceCents)} · ${artist}`;
  const image = product.photos[0]?.url;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: image ? [{ url: image, alt: product.title }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) notFound();

  const credit = creditFromListing({
    sellerProfileId: product.sellerProfileId,
    sellerProfile: product.sellerProfile,
    galleryArtist: product.galleryArtist,
  });
  const artist = credit.creatorName;
  const sellerIsPublic = sellerListingsArePublic(product.sellerProfile);
  const availability = listingAvailability({
    inventoryCount: product.inventoryCount,
    sellerIsPublic,
  });

  const currentUser = await getCurrentUser();
  const isOwningSeller = currentUser?.id === product.sellerProfile.user.id;
  const questions = product.questions.map((q) => ({
    id: q.id,
    questionText: q.questionText,
    askerFirstName: q.askedBy.firstName,
    answerText: q.answerText,
    answeredAt: q.answeredAt ? q.answeredAt.toISOString() : null,
  }));

  if (availability === "sold") {
    const moreWhere = product.galleryArtist
      ? { galleryArtistId: product.galleryArtist.id, id: { not: product.id }, inventoryCount: { gt: 0 } }
      : { sellerProfileId: product.sellerProfileId, id: { not: product.id }, inventoryCount: { gt: 0 } };
    const [fromArtist, similarRows] = await Promise.all([
      prisma.product.findMany({
        where: moreWhere,
        orderBy: { createdAt: "desc" },
        take: 8,
        select: relatedSelect,
      }),
      prisma.product.findMany({
        where: {
          categoryId: product.categoryId,
          id: { not: product.id },
          inventoryCount: { gt: 0 },
          sellerProfile: publicSellerWhere(),
        },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: relatedSelect,
      }),
    ]);
    const moreFromArtist =
      fromArtist.length > 0
        ? fromArtist
        : await prisma.product.findMany({
            where: product.galleryArtist
              ? { galleryArtistId: product.galleryArtist.id, id: { not: product.id } }
              : { sellerProfileId: product.sellerProfileId, id: { not: product.id } },
            orderBy: { createdAt: "desc" },
            take: 8,
            select: relatedSelect,
          });

    return (
      <>
        <SoldFallback
          title={product.title}
          artistName={artist}
          artistHref={credit.creatorHref ?? `/sellers/${product.sellerProfile.slug}`}
          representedByName={credit.representedByName}
          representedByHref={credit.representedByHref}
          priceCents={product.priceCents}
          imageUrl={product.photos[0]?.url ?? null}
          description={product.description}
          badge={product.inventoryCount <= 0 ? "Sold" : "Unavailable"}
          moreFromArtist={moreFromArtist.map(toSoldWork)}
          similar={similarRows.map(toSoldWork)}
        />
        <section className="bg-[#000000] px-5 pb-16 md:px-14">
          <div className="mx-auto max-w-xl">
            <ProductQA
              productId={product.id}
              questions={questions}
              canAsk={currentUser != null && !isOwningSeller}
              canAnswer={isOwningSeller}
            />
          </div>
        </section>
      </>
    );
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
  const route = routeListingThread({
    sellerUserId: product.sellerProfile.user.id,
    galleryUserId: product.galleryArtist?.galleryProfile.userId ?? null,
    galleryProfileId: product.galleryArtist?.galleryProfile.id ?? null,
  });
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
          <ProductGallery photos={product.photos} title={product.title} />

          <div>
            <div className="mb-2">
              {credit.creatorHref ? (
                <Link
                  href={credit.creatorHref}
                  className="inline-block text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[#C78A6E] no-underline transition-colors hover:text-[#ECB7A9] hover:underline"
                >
                  {artist}
                </Link>
              ) : (
                <span className="inline-block text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[#C78A6E]">
                  {artist}
                </span>
              )}
              {credit.representedByName && credit.representedByHref ? (
                <p className="mt-1 text-[0.85rem] text-[#D9A188]">
                  Represented by{" "}
                  <Link
                    href={credit.representedByHref}
                    className="text-[#C78A6E] no-underline hover:text-[#FFFFFF] hover:underline"
                  >
                    {credit.representedByName}
                  </Link>
                </p>
              ) : null}
            </div>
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
                    <AddToCartButton productId={product.id} inventoryCount={product.inventoryCount} sold={false} />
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
                <AddToCartButton productId={product.id} inventoryCount={product.inventoryCount} sold={false} />
              </>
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
              : `A private note to ${credit.askGoesToGallery ? credit.creatorName : sellerDisplayName(product.sellerProfile)}.`}{" "}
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
          questions={questions}
          canAsk={currentUser != null && !isOwningSeller && !isCounterparty}
          canAnswer={isOwningSeller}
        />
      </div>
    </section>
  );
}
