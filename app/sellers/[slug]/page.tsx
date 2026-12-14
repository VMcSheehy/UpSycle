import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ProductCard from "@/components/ProductCard";
import ViewAllLink from "@/components/ViewAllLink";
import ShareLink from "@/components/ShareLink";
import { formatPriceCents, sellerDisplayName } from "@/lib/format";
import { publicStockWhere } from "@/lib/sold-listing";
import { worksOnArtistPage } from "@/lib/tiers";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";

// Always fetched live from the DB — no build-time prerender.
export const dynamic = "force-dynamic";

interface SellerPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const seller = await prisma.sellerProfile.findUnique({
    where: { slug },
    select: {
      story: true,
      galleryShop: { select: { galleryName: true, slug: true } },
      user: { select: { firstName: true, lastName: true, email: true } },
      products: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { title: true, priceCents: true, photos: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
      },
    },
  });
  if (!seller) return { title: "Artist — UpSycle Market" };
  const name = seller.galleryShop?.galleryName ?? sellerDisplayName(seller);
  const title = `${name} — UpSycle Market`;
  const piece = seller.products[0];
  const description = seller.story?.slice(0, 180) || (piece ? `${piece.title} · ${formatPriceCents(piece.priceCents)}` : `Shop ${name} on UpSycle Market`);
  const image = piece?.photos[0]?.url;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: image ? [{ url: image, alt: name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function SellerStorefrontPage({ params, searchParams }: SellerPageProps) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);

  const sellerProfile = await prisma.sellerProfile.findUnique({
    where: { slug },
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
      subscription: { select: listingSubscriptionSelect },
      galleryShop: { select: { slug: true, galleryName: true, applicationStatus: true, billingStatus: true } },
    },
  });

  if (sellerProfile?.galleryShop) {
    redirect(`/galleries/${sellerProfile.galleryShop.slug}`);
  }

  if (!sellerProfile || !sellerListingsArePublic(sellerProfile)) {
    notFound();
  }

  const where = { sellerProfileId: sellerProfile.id, ...publicStockWhere() };

  const [products, totalCount] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: 0,
      take: worksOnArtistPage(sellerProfile.tier),
      include: {
        photos: { orderBy: { position: "asc" }, take: 1 },
        galleryArtist: {
          select: {
            name: true,
            slug: true,
            approvalStatus: true,
            galleryProfile: { select: { galleryName: true, slug: true } },
          },
        },
        sellerProfile: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true } },
            galleryShop: { select: { galleryName: true, slug: true } },
          },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const totalPages = 1;
  const pageHref = (targetPage: number) => `/sellers/${slug}?page=${targetPage}`;
  const name = sellerDisplayName(sellerProfile);

  return (
    <section className="px-6 py-28 md:px-14">
      <div className="sec-max">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Artist</div>
            <h2 className="sec-title mb-0">
              Shop <em>{name}</em>
            </h2>
          </div>
          <ShareLink title={`Shop ${name} on UpSycle Market`} path={`/sellers/${slug}`} />
        </div>
        {sellerProfile.story && (
          <p className="mt-4 max-w-2xl text-[0.9rem] font-light leading-loose whitespace-pre-line text-[var(--muted2)]">
            {sellerProfile.story}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[0.85rem] font-light text-[#ECB7A9]">
            {totalCount} {totalCount === 1 ? "listing" : "listings"}
            {products.length < totalCount ? ` · showing ${products.length}` : ""}
          </p>
          <ViewAllLink href={`/sellers/${slug}/works`} label="View all works" />
        </div>

        <div className="mt-10">
          {products.length === 0 ? (
            <p className="text-[0.9rem] font-light text-[var(--muted2)]">
              This artist doesn&apos;t have any active listings right now.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-px bg-[var(--border)] sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-4">
                  {page > 1 ? (
                    <Link href={pageHref(page - 1)} className="btn-secondary">
                      Previous
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="text-[0.7rem] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Page {page} of {totalPages}
                  </span>
                  {page < totalPages && (
                    <Link href={pageHref(page + 1)} className="btn-secondary">
                      Next
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
