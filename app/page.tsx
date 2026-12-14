import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCategoryTree } from "@/lib/categories";
import { getActivePlacementPeriod, resolveFeaturedProduct } from "@/lib/placement";
import { publicArtistShopWhere, publiclyListedProductWhere } from "@/lib/public-catalog";
import { publicStockWhere } from "@/lib/sold-listing";
import {
  homepagePlacement,
  monthKeyFromDate,
  weeksInMonth,
} from "@/lib/top-artist-rotation";
import { planIncludedHomeWeeks } from "@/lib/included-highlight";
import ProductCard from "@/components/ProductCard";
import ViewAllLink from "@/components/ViewAllLink";
import { productCardInclude } from "@/lib/browse";
import { PREVIEW_COUNT } from "@/lib/listing-page";
import { SELLER_TIER_OPTIONS, SELLER_TIER_VISIBILITY_COPY } from "@/lib/seller-tiers";
import { buyerFeeRangeLabel, buyerFeeScheduleSentence, BUYER_FEE_MINIMUM_CENTS } from "@/lib/buyer-fee";
import { formatPriceCents } from "@/lib/format";

// Featured products below are fetched live from the DB, so this page can't
// be statically generated at build time (no DATABASE_URL available then).
export const dynamic = "force-dynamic";

const trustItems = [
  "No factory goods. Ever.",
  "No AI-generated work",
  "Strict no-resellers policy",
  "Every piece one-of-a-kind",
  "100% independent artists",
  "Renewed for the Earth",
];

const categoryBlurbs: Record<string, string> = {
  jewelry: "Necklaces, earrings, bracelets & more — reclaimed metals and stones shaped by hand.",
  "home-goods": "Wood, glass, and painting for the home.",
  furniture: "Dressers, tables, chairs & more — given a second life by hand.",
};

const howItWorksCards = [
  {
    num: "01",
    type: "For Buyers",
    title: "Discover Work You'll Treasure",
    desc: "Browse a curated fine-art marketplace. Each work carries the artist's name, and when it is gone, it is gone.",
    feeAmount: buyerFeeRangeLabel(),
    feeLabel: `buyer service fee on the item subtotal · ${formatPriceCents(BUYER_FEE_MINIMUM_CENTS)} minimum · shipping is separate`,
  },
  {
    num: "02",
    type: "For Artists",
    title: "Your Work, Your Platform",
    desc: "List your work in a space built specifically for makers. No competing with factory goods. No getting lost in a catalog of millions.",
    feeAmount: "Plan",
    feeLabel: "flat monthly plan · prices are on the Sell page for artists",
  },
  {
    num: "03",
    type: "Payments",
    title: "Simple, Transparent Pricing",
    desc: `No hidden fees. ${buyerFeeScheduleSentence()} Artists pay a flat monthly plan. Prices are on the Sell page.`,
    feeAmount: "Stripe",
    feeLabel: "secure processing · fast payouts",
  },
];

const artistValues = [
  "Every listing is work made by the artist. Resale is not allowed. AI-generated work is not permitted.",
  "Each artist receives a featured profile with their story, practice, and creative vision front and center",
  "A monthly subscription — makers keep more of every sale with no per-transaction commissions",
  "Our founder personally travels to discover makers — city by city, market by market, studio by studio",
];

const artistFeatures = [
  {
    label: "Curation",
    title: "Every Artist Is Chosen",
    desc: "No open enrollment. Makers are reviewed and approved — quality and authenticity always come first.",
  },
  {
    label: "Community",
    title: "No Resellers. Ever.",
    desc: "Every piece is created by the person selling it. AI-generated work is not permitted.",
  },
  {
    label: "Storytelling",
    title: "The Work Deserves Context",
    desc: "Buyers don't just see the object — they learn the maker's story, materials, and creative process.",
  },
  {
    label: "Sustainability",
    title: "Renewed for the Earth",
    desc: "Every sale is a vote for circularity — materials given second lives, waste transformed into beauty.",
  },
];

const storyVignettes = [
  {
    loc: "New Mexico",
    discipline: "Jeweler",
    desc: "Reclaimed silver and stones pulled from the high desert earth — work so precise and alive with culture that wearing one feels like carrying a piece of the land itself.",
  },
  {
    loc: "Seattle, WA",
    discipline: "Glass artist",
    desc: "Salvaged glass transformed into vessels of breathtaking color and form — each one shaped by breath and fire into something that could never be replicated twice.",
  },
  {
    loc: "Connecticut",
    discipline: "Ceramic artist",
    desc: "Forgotten clay traditions pulled forward by hand — functional pieces of such quiet beauty that you instinctively reach out to hold them.",
  },
];

type ResolvedProduct = NonNullable<Awaited<ReturnType<typeof resolveFeaturedProduct>>>;

export default async function Home() {
  const [activePeriod, categoryTree] = await Promise.all([
    getActivePlacementPeriod(),
    getCategoryTree(),
  ]);

  let featuredProducts: ResolvedProduct[] = [];
  let highlightedProducts: ResolvedProduct[] = [];

  if (activePeriod) {
    const winners = await prisma.lotteryWinner.findMany({
      where: { periodId: activePeriod.id, pageType: "HOME", categoryId: null },
      orderBy: { rank: "asc" },
    });
    const resolvedWinners = await Promise.all(
      winners.map((w) => resolveFeaturedProduct(w.sellerProfileId, w.featuredProductId)),
    );
    featuredProducts = resolvedWinners.filter((p): p is ResolvedProduct => p !== null);

    const slots = await prisma.featuredSlotPurchase.findMany({
      where: { periodId: activePeriod.id, pageType: "HOME", categoryId: null },
      orderBy: { slotNumber: "asc" },
    });
    const resolvedSlots = await Promise.all(
      slots.map((s) => resolveFeaturedProduct(s.sellerProfileId, s.featuredProductId)),
    );
    highlightedProducts = resolvedSlots.filter((p): p is ResolvedProduct => p !== null);
  } else {
    featuredProducts = await prisma.product.findMany({
      where: { ...publicStockWhere(), ...publiclyListedProductWhere() },
      orderBy: { createdAt: "desc" },
      take: 6,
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
            subscription: { select: { status: true, delinquentSince: true } },
            galleryShop: { select: { galleryName: true, slug: true } },
          },
        },
      },
    });
  }

  const now = new Date();
  const { weekIndex, weekCount } = weeksInMonth(now);
  const monthKey = monthKeyFromDate(now);
  const [topArtists, weekOverrides, homeClaims] = await Promise.all([
    prisma.sellerProfile.findMany({
      where: { tier: "TIER_1", ...publicArtistShopWhere(now) },
      select: { id: true },
    }),
    prisma.homepageCuration.findMany({
      where: { kind: "TOP_ARTIST_WEEK", active: true, monthKey, weekIndex },
      orderBy: { position: "asc" },
    }),
    prisma.placementBooking.findMany({
      where: { term: "INCLUDED", pageType: "HOME", monthKey },
      select: { sellerProfileId: true, weekIndex: true },
    }),
  ]);
  const automaticWeek =
    planIncludedHomeWeeks(
      topArtists,
      weekCount,
      homeClaims.flatMap((claim) =>
        claim.weekIndex === null ? [] : [{ sellerId: claim.sellerProfileId, weekIndex: claim.weekIndex }],
      ),
    ).weeks[weekIndex] ?? [];
  const scheduled = weekOverrides.some((row) => row.sellerProfileId)
    ? weekOverrides.flatMap((row) => (row.sellerProfileId ? [{ id: row.sellerProfileId }] : []))
    : automaticWeek;
  const placement = homepagePlacement({
    scheduled,
    paid: highlightedProducts.map((product) => ({ id: product.sellerProfileId })),
  });
  const rotationProducts = (
    await Promise.all(
      placement.rotation.map((artist) =>
        prisma.product.findFirst({
          where: { sellerProfileId: artist.id, ...publicStockWhere(now) },
          orderBy: { createdAt: "desc" },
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
                subscription: { select: { status: true, delinquentSince: true } },
                galleryShop: { select: { galleryName: true, slug: true } },
              },
            },
          },
        }),
      ),
    )
  ).filter((product): product is NonNullable<typeof product> => product !== null);
  if (rotationProducts[0]) {
    featuredProducts = [
      rotationProducts[0],
      ...featuredProducts.filter((product) => product.id !== rotationProducts[0]?.id),
    ];
  }
  const paidIds = new Set(placement.paid.map((artist) => artist.id));
  const highlightedPreview = highlightedProducts
    .filter((product) => paidIds.has(product.sellerProfileId))
    .slice(0, PREVIEW_COUNT);
  const topArtistPreview = (rotationProducts.length > 0 ? rotationProducts : featuredProducts).slice(0, PREVIEW_COUNT);
  const soldCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [formPreviews, soldPreview, artistPreview, galleryPreviews] = await Promise.all([
    Promise.all(
      categoryTree.map(async (category) => ({
        ...category,
        products: await prisma.product.findMany({
          where: {
            AND: [publiclyListedProductWhere(now), publicStockWhere(now), { category: { slug: category.slug } }],
          },
          orderBy: { createdAt: "desc" },
          take: PREVIEW_COUNT,
          include: productCardInclude,
        }),
      })),
    ),
    prisma.product.findMany({
      where: {
        AND: [publiclyListedProductWhere(now), { inventoryCount: 0, soldAt: { gt: soldCutoff } }],
      },
      orderBy: { soldAt: "desc" },
      take: PREVIEW_COUNT,
      include: productCardInclude,
    }),
    prisma.sellerProfile.findMany({
      where: publicArtistShopWhere(now),
      orderBy: [{ searchRankWeight: "desc" }, { slug: "asc" }],
      take: PREVIEW_COUNT,
      select: {
        id: true,
        slug: true,
        tier: true,
        user: { select: { firstName: true, lastName: true, email: true } },
      },
    }),
    prisma.galleryProfile.findMany({
      where: { applicationStatus: "APPROVED" },
      orderBy: { galleryName: "asc" },
      include: { artists: { orderBy: { name: "asc" }, take: PREVIEW_COUNT } },
    }),
  ]);
  const artistOfTheWeek = topArtistPreview[0];

  return (
    <>
      {/* ═══ HERO ═══ */}
      <section
        className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 pt-24 pb-16 text-center"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 40%, rgba(181,98,42,0.09) 0%, transparent 65%), var(--black)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(200,132,90,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(200,132,90,0.035) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
          aria-hidden="true"
        />

        <div className="relative z-[2] flex flex-col items-center">
          {featuredProducts[0]?.photos[0] ? (
            // eslint-disable-next-line @next/next/no-img-element -- listing photos are stored on the shop CDN
            <img
              src={featuredProducts[0].photos[0].url}
              alt={featuredProducts[0].title}
              className="mb-8 h-[62vh] w-[min(92vw,920px)] object-cover"
            />
          ) : (
            <div className="mb-8 flex h-[48vh] w-[min(92vw,920px)] items-end bg-[#000000] p-8">
              <p className="font-serif text-4xl text-[#FFEBE4]">Artwork leads the room.</p>
            </div>
          )}
          <p className="mb-4 text-[0.84rem] font-light tracking-[0.08em] text-[#FFEBE4]">
            A curated fine-art marketplace
          </p>
          <p className="mb-12 text-[0.65rem] font-medium tracking-[0.22em] uppercase text-[#C78A6E]">
            Jewelry · Painting · Photography · Glass · Woodworking
          </p>

          <div className="mb-16 flex flex-wrap justify-center gap-3.5">
            <Link href="/browse" className="btn-primary">
              Explore the Market
            </Link>
            <Link href="/sell" className="btn-secondary">
              Sell Your Work
            </Link>
          </div>

          <div className="flex flex-col items-center gap-2 text-[0.6rem] tracking-[0.18em] uppercase text-[var(--muted)]">
            <div
              className="h-11 w-px"
              style={{
                background: "linear-gradient(to bottom, var(--rg-core), transparent)",
              }}
            />
            <span>Discover</span>
          </div>
        </div>
      </section>

      <section className="bg-[#000000] px-6 py-16 md:px-14">
        <div className="sec-max">
          <div className="mb-6 text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Art forms</div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              ["Jewelry", "/browse/jewelry"],
              ["Painting", "/browse/painting"],
              ["Photography", "/browse/photography"],
              ["Glass", "/browse/glass"],
              ["Woodworking", "/browse/woodworking"],
            ].map(([name, href]) => (
              <Link key={name} href={href} className="border border-[#C78A6E] bg-[#000000] px-4 py-8 text-center text-[#FFEBE4] no-underline">
                {name}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-[#FFEBE4] px-6 py-10 text-[#000000] md:px-14">
        <div className="sec-max flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[0.65rem] uppercase tracking-[0.18em]">Launch date coming soon</p>
            <p className="font-serif text-3xl">upsyclemarket.com</p>
          </div>
          <Link href="/trade" className="bg-[#000000] px-5 py-3 text-[0.68rem] uppercase tracking-[0.16em] text-[#FFEBE4] no-underline">
            Trade for designers
          </Link>
        </div>
      </section>

      {/* ═══ HOW WE ARE DIFFERENT ═══ */}
      <section className="bg-[var(--charcoal)] px-6 py-24 md:px-14">
        <div className="sec-max mx-auto max-w-[820px] text-center">
          <div className="eyebrow mx-auto justify-center">How We Are Different</div>
          <h2 className="sec-title">
            A platform independent <em>artists</em> have always deserved
            <br className="hidden md:block" /> and never had
          </h2>
          <p className="mb-14 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            Jewelers, painters, photographers, glass artists, and woodworkers. UpSycle is a curated
            fine-art marketplace for work made by the artist.
          </p>

          <div className="mx-auto mb-14 h-px w-16 bg-[var(--border)]" />

          <div className="eyebrow mx-auto justify-center" style={{ color: "var(--rg-light)" }}>
            Our Commitment
          </div>
          <h3 className="mb-5 font-serif text-[clamp(1.5rem,2.4vw,2.1rem)] font-normal leading-tight text-[var(--cream)]">
            To give <span className="grad-text">ONLY</span> independent artists a stage the world
            can actually see
          </h3>
          <p className="mb-5 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            Woodworkers. Jewelers. Painters. Photographers. Glass artists. The finest
            independent artists deserve more than a weekend audience. UpSycle Market hand-picks the
            artists and showcases them to buyers worldwide &mdash; a permanent home beyond the
            local market, built exclusively for true artistry.
          </p>
          <p className="text-[0.97rem] font-medium leading-loose text-[var(--cream)]">
            All artists will be vetted; there will be NO commercial or resale products. AI-generated work is not permitted.
          </p>
        </div>
      </section>

      {/* ═══ TRUST STRIP ═══ */}
      <div className="flex flex-wrap items-center justify-center gap-11 border-y border-[var(--border)] bg-[var(--deep)] px-6 py-5 md:px-14">
        {trustItems.map((item) => (
          <div
            key={item}
            className="flex items-center gap-2.5 text-[0.67rem] font-medium tracking-[0.13em] uppercase text-[var(--muted2)]"
          >
            <span className="h-1 w-1 shrink-0 rounded-full bg-[var(--rg-core)]" />
            {item}
          </div>
        ))}
      </div>

      {/* ═══ FEATURED PRODUCTS ═══ */}
      {topArtistPreview.length > 0 && (
        <section className="bg-[#000000] px-6 py-24 md:px-14">
          <div className="sec-max">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">This week</p>
                <h2 className="sec-title mb-0 text-[#FFEBE4]">
                  Top <em>Artists</em>
                </h2>
              </div>
              <ViewAllLink href="/top-artists" />
            </div>
            <div className="grid grid-cols-1 gap-px bg-[#C78A6E] sm:grid-cols-2 lg:grid-cols-4">
              {topArtistPreview.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {artistOfTheWeek && (
        <section className="bg-[#000000] px-6 pb-8 md:px-14">
          <div className="sec-max flex flex-wrap items-end justify-between gap-4 border border-[#C78A6E] p-6">
            <div>
              <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Artist of the Week</p>
              <h2 className="mt-2 font-serif text-3xl text-[#FFEBE4]">{artistOfTheWeek.title}</h2>
            </div>
            <ViewAllLink href="/artist-of-the-week" />
          </div>
        </section>
      )}

      {highlightedPreview.length > 0 && (
        <section className="bg-[#000000] px-6 py-24 md:px-14">
          <div className="sec-max">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Promoted this week</p>
                <h2 className="sec-title mb-0 text-[#FFEBE4]">
                  Highlighted <em>works</em>
                </h2>
              </div>
              <ViewAllLink href="/highlighted" />
            </div>
            <div className="grid grid-cols-1 gap-px bg-[#C78A6E] sm:grid-cols-2 lg:grid-cols-4">
              {highlightedPreview.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {formPreviews.map((form) =>
        form.products.length > 0 ? (
          <section key={form.slug} className="bg-[#000000] px-6 py-16 md:px-14">
            <div className="sec-max">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-serif text-4xl text-[#FFEBE4]">{form.name}</h2>
                <ViewAllLink href={`/browse/${form.slug}`} />
              </div>
              <div className="grid grid-cols-1 gap-px bg-[#C78A6E] sm:grid-cols-2 lg:grid-cols-4">
                {form.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          </section>
        ) : null,
      )}

      {soldPreview.length > 0 && (
        <section className="bg-[#000000] px-6 py-16 md:px-14">
          <div className="sec-max">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Still on view</p>
                <h2 className="font-serif text-4xl text-[#FFEBE4]">Recently sold</h2>
              </div>
              <ViewAllLink href="/sold" />
            </div>
            <div className="grid grid-cols-1 gap-px bg-[#C78A6E] sm:grid-cols-2 lg:grid-cols-4">
              {soldPreview.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {artistPreview.length > 0 && (
        <section className="bg-[#000000] px-6 py-16 md:px-14">
          <div className="sec-max">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-serif text-4xl text-[#FFEBE4]">Artists</h2>
              <ViewAllLink href="/artists" />
            </div>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {artistPreview.map((artist) => (
                <Link key={artist.id} href={`/sellers/${artist.slug}`} className="border border-[#C78A6E] p-5 text-[#FFEBE4] no-underline">
                  <p className="text-[0.6rem] uppercase tracking-[0.14em] text-[#C78A6E]">
                    {artist.tier === "TIER_1" ? "Masterwork" : artist.tier === "TIER_2" ? "Exhibition" : "Atelier"}
                  </p>
                  <p className="mt-2 font-serif text-2xl">
                    {[artist.user.firstName, artist.user.lastName].filter(Boolean).join(" ")}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {galleryPreviews.length > 0 && (
        <section className="bg-[#000000] px-6 py-16 md:px-14">
          <div className="sec-max">
            <h2 className="mb-8 font-serif text-4xl text-[#FFEBE4]">Galleries</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {galleryPreviews.map((gallery) => (
                <article key={gallery.id} className="border border-[#C78A6E] p-6">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h3 className="font-serif text-3xl text-[#FFEBE4]">{gallery.galleryName}</h3>
                    <ViewAllLink href={`/galleries/${gallery.slug}`} label="View all" />
                  </div>
                  <ul className="mt-4 space-y-2 text-[#ECB7A9]">
                    {gallery.artists.map((artist) => (
                      <li key={artist.id}>{artist.name}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══ CATEGORY BROWSE ═══ */}
      <section className="bg-[var(--deep)] px-6 py-24 md:px-14">
        <div className="sec-max">
          <div className="eyebrow">Browse the Market</div>
          <h2 className="sec-title">
            Find work across every <em>medium &amp; category</em>
          </h2>
          <div className="mt-12 flex snap-x snap-mandatory gap-px overflow-x-auto bg-[var(--border)] lg:grid lg:grid-cols-3 lg:overflow-visible">
            {categoryTree.map((cat) => (
              <article
                key={cat.slug}
                className="flex w-[min(85vw,320px)] shrink-0 snap-start flex-col bg-[var(--charcoal)] p-8 lg:w-auto"
              >
                <Link href={`/browse/${cat.slug}`} className="no-underline">
                  <h3 className="mb-3 font-serif text-2xl font-normal leading-tight text-[var(--cream)] transition-colors hover:text-[var(--rg-light)]">
                    {cat.name}
                  </h3>
                </Link>
                <p className="text-[0.88rem] font-light leading-relaxed text-[var(--muted2)]">
                  {categoryBlurbs[cat.slug] ??
                    cat.children?.map((child) => child.name).join(", ")}
                </p>
                {cat.children && cat.children.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2 list-none">
                    {cat.children.map((child) => (
                      <li key={child.slug}>
                        <Link
                          href={`/browse/${cat.slug}/${child.slug}`}
                          className="inline-block border border-[#C78A6E] px-3 py-1 text-[0.62rem] uppercase tracking-[0.1em] text-[#ECB7A9] no-underline transition-colors hover:bg-[#C78A6E] hover:text-[#000000]"
                        >
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
          <div className="mt-11 text-center">
            <Link href="/browse" className="btn-primary">
              Browse All One-of-a-Kind Pieces
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section id="how-it-works" className="bg-[var(--deep)] px-6 py-24 md:px-14">
        <div className="sec-max">
          <div className="eyebrow">How It Works</div>
          <h2 className="sec-title">
            A marketplace built for <br className="hidden md:block" />
            <em>work that matters most</em>
          </h2>
          <div className="mt-12 grid grid-cols-1 gap-px bg-[var(--border)] md:grid-cols-3">
            {howItWorksCards.map((card) => (
              <div
                key={card.num}
                className="bg-[var(--charcoal)] p-10 transition-colors hover:bg-[var(--panel)]"
              >
                <div className="grad-text mb-6 font-serif text-5xl font-light opacity-45">
                  {card.num}
                </div>
                <div className="mb-2.5 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
                  {card.type}
                </div>
                <h3 className="mb-3.5 font-serif text-2xl font-normal leading-tight text-[var(--cream)]">
                  {card.title}
                </h3>
                <p className="mb-7 text-[0.88rem] font-light leading-loose text-[var(--muted2)]">
                  {card.desc}
                </p>
                {card.num === "02" ? (
                  <div className="border-t border-[var(--border)] pt-5">
                    <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
                      {SELLER_TIER_OPTIONS.map((tier) => (
                        <span key={tier.value} className="flex items-baseline gap-1.5">
                          <span className="grad-text font-serif text-[1.35rem] font-semibold leading-none">
                            {tier.monthlyPrice}
                          </span>
                          <span className="text-[0.62rem] uppercase tracking-[0.08em] text-[var(--muted)]">
                            {tier.label}
                          </span>
                        </span>
                      ))}
                    </div>
                    <span className="text-[0.7rem] text-[var(--muted)]">{card.feeLabel}</span>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-2 border-t border-[var(--border)] pt-5">
                    <span className="grad-text font-serif text-[1.9rem] font-semibold leading-none">
                      {card.feeAmount}
                    </span>
                    <span className="text-[0.7rem] text-[var(--muted)]">{card.feeLabel}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div id="pricing" className="mt-12 border border-[var(--border)] bg-[var(--charcoal)] p-8 md:p-10">
            <div className="eyebrow">Seller pricing</div>
            <h3 className="mb-3 font-serif text-[clamp(1.6rem,2.4vw,2.2rem)] font-normal leading-tight text-[var(--cream)]">
              Three monthly <span className="grad-text">tiers</span>
            </h3>
            <p className="mb-8 max-w-2xl text-[0.9rem] font-light leading-relaxed text-[var(--muted2)]">
              {SELLER_TIER_VISIBILITY_COPY} There is no per-sale commission.
            </p>
            <div className="grid grid-cols-1 gap-px bg-[var(--border)] md:grid-cols-3">
              {SELLER_TIER_OPTIONS.map((tier) => (
                <div key={tier.value} className="bg-[var(--deep)] p-6">
                  <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
                    {tier.label}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="grad-text font-serif text-[2.2rem] font-semibold leading-none">
                      {tier.monthlyPrice}
                    </span>
                    <span className="text-[0.7rem] text-[var(--muted)]">per month</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ SUPPORT INDEPENDENT ARTISTS ═══ */}
      <section id="artists" className="bg-[var(--black)] px-6 py-24 md:px-14">
        <div className="sec-max grid grid-cols-1 gap-16 lg:grid-cols-2 lg:items-start">
          <div>
            <div className="eyebrow">Support Independent Artists</div>
            <h2 className="sec-title">
              Built around the <br className="hidden md:block" />
              <em>maker, not the marketplace</em>
            </h2>
            <p className="mb-10 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
              Every artist on UpSycle Market is hand-selected. We don&rsquo;t just open a door and
              let anyone in &mdash; we find extraordinary makers working in relative obscurity and
              give their work the audience it has always deserved.
            </p>
            <ul className="flex flex-col gap-5 list-none">
              {artistValues.map((value) => (
                <li
                  key={value}
                  className="flex items-start gap-4 text-[0.88rem] font-light leading-relaxed text-[var(--muted2)]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--rg-core)]">
                    <svg width="9" height="9" viewBox="0 0 9 9" fill="none" aria-hidden="true">
                      <path
                        d="M1.5 4.5l2.5 2.5 4-4"
                        stroke="var(--rg-core)"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  {value}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-1 gap-px bg-[var(--border)] sm:grid-cols-2">
            {artistFeatures.map((f) => (
              <div key={f.label} className="bg-[var(--deep)] p-7 transition-colors hover:bg-[var(--panel)]">
                <div className="mb-2.5 text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
                  {f.label}
                </div>
                <h3 className="mb-2 font-serif text-lg font-normal leading-tight text-[var(--cream)]">
                  {f.title}
                </h3>
                <p className="text-[0.82rem] font-light leading-relaxed text-[var(--muted)]">{f.desc}</p>
              </div>
            ))}
            <div className="relative col-span-full overflow-hidden border-t border-[rgba(200,132,90,0.28)] bg-gradient-to-br from-[#160f08] to-[#1c1308] p-7">
              <div className="mb-2.5 text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
                Our Promise
              </div>
              <h3 className="mb-2 font-serif text-xl font-normal leading-tight text-[var(--rg-light)]">
                Forgotten Art, Reimagined by Hand
              </h3>
              <p className="text-[0.82rem] font-light leading-relaxed text-[rgba(245,237,224,0.6)]">
                UpSycle Market exists so that extraordinary work never goes unseen &mdash; built for
                the artists the big platforms forgot.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ OUR STORY ═══ */}
      <section id="story" className="relative overflow-hidden bg-[var(--deep)] px-6 py-24 md:px-14">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 right-8 select-none font-serif text-[34rem] leading-none text-[rgba(200,132,90,0.04)]"
        >
          &ldquo;
        </span>
        <div className="sec-max relative z-[2] mx-auto max-w-[860px]">
          <Image
            src="/brand/banner.webp"
            alt="UpSycle Market"
            width={851}
            height={315}
            quality={90}
            sizes="(max-width: 900px) 100vw, 851px"
            className="mx-auto mb-12 h-auto w-full max-w-[851px]"
          />
          <div className="eyebrow" style={{ color: "var(--rg-light)" }}>
            Our Story
          </div>
          <h2 className="sec-title">
            Why I built <br className="hidden md:block" />
            <em>UpSycle Market</em>
          </h2>

          <p className="mb-7 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            It started in my twenties in Chicago &mdash; working full-time, putting myself through
            college, falling in love with beautiful things I couldn&rsquo;t afford. So I made them.
            Thrift stores. Estate sales. Curbside finds. Piece by piece, I filled my home with
            one-of-a-kind objects that carried history no big-box store could replicate.
          </p>
          <p className="mb-7 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            That passion never left me. After years in the corporate world, I left to build
            something I truly believe in.
          </p>

          <p className="mb-7 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            Traveling this country, I found artists whose work stopped me cold &mdash; a jewelry
            maker in New Mexico making work from reclaimed silver and desert stone, a glass
            blower in Seattle turning salvaged glass into unrepeatable vessels of color, a potter
            in Connecticut whose quiet work you instinctively reach out to hold. Masters,
            every one of them. Known only to the communities lucky enough to live nearby.
          </p>

          <blockquote className="my-11 border-l-2 border-[var(--rg-core)] py-1 pl-8 font-serif text-[clamp(1.2rem,1.8vw,1.6rem)] italic font-light leading-snug text-[var(--cream)]">
            &ldquo;Masters, every one of them. Known only to the communities lucky enough to live
            nearby.&rdquo;
          </blockquote>

          <p className="mb-4 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            Platforms like Etsy and Poshmark opened a door &mdash; but into a very crowded room.
            These artists get lost. Their work deserves better.
          </p>

          <div className="my-12 grid grid-cols-1 gap-px bg-[var(--border)] sm:grid-cols-3">
            {storyVignettes.map((v) => (
              <div
                key={v.loc}
                className="relative border-l-2 border-[var(--rg-core)] bg-[var(--panel)] p-6"
                style={{ borderLeftColor: "rgba(200,132,90,0.5)" }}
              >
                <div className="mb-1.5 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[var(--rg-core)]">
                  {v.loc}
                </div>
                <div className="mb-2.5 font-serif text-[1.1rem] font-normal text-[var(--cream)]">
                  {v.discipline}
                </div>
                <p className="text-[0.82rem] font-light leading-relaxed text-[var(--muted)]">{v.desc}</p>
              </div>
            ))}
          </div>

          <p className="mb-4 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            UpSycle Market is a curated fine-art marketplace. Every artist is reviewed. Every work
            is one of a kind. Nothing here is mass-produced. AI-generated work is not permitted.
          </p>
          <p className="mb-4 text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            We are not trying to be the biggest marketplace. We are trying to be a careful one.
          </p>
          <p className="text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
            Beautiful pieces are found, many times by accident. UpSycle Market gives artists a
            place to be found worldwide.
          </p>

          <div className="mt-[52px] flex flex-wrap gap-4">
            <Link href="/browse" className="btn-primary">
              Browse the Market
            </Link>
            <Link href="/sell" className="btn-secondary">
              Open Your Shop
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
