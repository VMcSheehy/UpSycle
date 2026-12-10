import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AddToCartButton from "@/components/AddToCartButton";
import FreightQuoteForm from "@/components/product/FreightQuoteForm";
import ProductGallery from "@/components/ProductGallery";
import ProductQA from "@/components/ProductQA";
import SoldFallback, { type SoldWork } from "@/components/product/SoldFallback";
import ShareLink from "@/components/ShareLink";
import { getCurrentUser } from "@/lib/current-user";
import {
  formatPriceCents,
  formatWeightGrams,
  sellerDisplayName,
  stockLabel,
} from "@/lib/format";
import { listingSubscriptionSelect, sellerListingsArePublic, publicSellerWhere } from "@/lib/public-catalog";
import { listingAvailability } from "@/lib/sold-listing";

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
        select: { user: { select: { firstName: true, lastName: true, email: true } } },
      },
    },
  });
  if (!product) return { title: "Work — UpSycle Market" };
  const artist = sellerDisplayName(product.sellerProfile);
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

  const artist = sellerDisplayName(product.sellerProfile);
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
    const [fromArtist, similarRows] = await Promise.all([
      prisma.product.findMany({
        where: { sellerProfileId: product.sellerProfileId, id: { not: product.id }, inventoryCount: { gt: 0 } },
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
            where: { sellerProfileId: product.sellerProfileId, id: { not: product.id } },
            orderBy: { createdAt: "desc" },
            take: 8,
            select: relatedSelect,
          });

    return (
      <>
        <SoldFallback
          title={product.title}
          artistName={artist}
          artistHref={`/sellers/${product.sellerProfile.slug}`}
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
            <Link
              href={`/sellers/${product.sellerProfile.slug}`}
              className="mb-2 inline-block text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[var(--rg-core)] no-underline transition-colors hover:text-[var(--rg-light)] hover:underline"
            >
              {artist}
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
              <AddToCartButton productId={product.id} inventoryCount={product.inventoryCount} sold={false} />
            )}
          </div>
        </div>

        <ProductQA
          productId={product.id}
          questions={questions}
          canAsk={currentUser != null && !isOwningSeller}
          canAnswer={isOwningSeller}
        />
      </div>
    </section>
  );
}
