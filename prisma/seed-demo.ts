// Preview catalog for `npm run seed:demo`.
// Creates the accounts the demo role bar signs in as, plus a public catalog.
// Safe to run again: it deletes rows owned by @demo.upsycle.test and the
// placement periods those rows used. Do not point it at a production database.
import { config as loadEnv } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  PrismaClient,
  Role,
  SellerApprovalStatus,
  SellerSubscriptionStatus,
  SellerTier,
  SignupPath,
  TierChangeReason,
} from "@prisma/client";

import { DEMO_EMAIL_DOMAIN, DEMO_PERSONAS } from "../lib/demo-mode";
import { monthKeyFromDate, weeksInMonth } from "../lib/top-artist-rotation";
import { planById } from "../lib/tiers";
import { addonCycleConfig, upcomingAddonCycle } from "../lib/addon-cycle";
import { PAID_SLOT_CYCLE_PRICE_CENTS } from "../lib/placement-terms";
import { monthWeeks } from "../lib/included-highlight";

loadEnv();

const prisma = new PrismaClient();

type ArtForm = "jewelry" | "painting" | "photography" | "glass" | "woodworking";

const FORM_NAME: Record<ArtForm, string> = {
  jewelry: "Jewelry",
  painting: "Painting",
  photography: "Photography",
  glass: "Glass",
  woodworking: "Woodworking",
};

interface DemoArtist {
  cognitoSub: string;
  email: string;
  firstName: string;
  lastName: string;
  slug: string;
  tier: SellerTier;
  form: ArtForm;
  city: string;
  state: string;
  story: string;
}

const ARTISTS: DemoArtist[] = [
  {
    ...pick("artist"),
    slug: "amara-okonkwo",
    tier: SellerTier.TIER_1,
    form: "jewelry",
    city: "Santa Fe",
    state: "NM",
    story: "Amara sets desert stones in silver. Each piece is finished in her Santa Fe studio.",
  },
  {
    cognitoSub: "demo:artist:mateo-alvarez",
    email: `mateo.alvarez@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Mateo",
    lastName: "Alvarez",
    slug: "mateo-alvarez",
    tier: SellerTier.TIER_1,
    form: "painting",
    city: "Los Angeles",
    state: "CA",
    story: "Mateo paints large fields of color from the light in his Los Angeles studio.",
  },
  {
    cognitoSub: "demo:artist:hana-sato",
    email: `hana.sato@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Hana",
    lastName: "Sato",
    slug: "hana-sato",
    tier: SellerTier.TIER_1,
    form: "photography",
    city: "Portland",
    state: "OR",
    story: "Hana photographs quiet rooms and long roads, printed by hand in Portland.",
  },
  {
    cognitoSub: "demo:artist:leila-haddad",
    email: `leila.haddad@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Leila",
    lastName: "Haddad",
    slug: "leila-haddad",
    tier: SellerTier.TIER_1,
    form: "glass",
    city: "Seattle",
    state: "WA",
    story: "Leila blows vessels in a Seattle hot shop. No two hold the same color.",
  },
  {
    cognitoSub: "demo:artist:jonah-reed",
    email: `jonah.reed@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Jonah",
    lastName: "Reed",
    slug: "jonah-reed",
    tier: SellerTier.TIER_2,
    form: "woodworking",
    city: "Asheville",
    state: "NC",
    story: "Jonah builds furniture from local hardwood in an Asheville workshop.",
  },
  {
    cognitoSub: "demo:artist:priya-nair",
    email: `priya.nair@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Priya",
    lastName: "Nair",
    slug: "priya-nair",
    tier: SellerTier.TIER_2,
    form: "jewelry",
    city: "Austin",
    state: "TX",
    story: "Priya forms gold and enamel jewelry at a bench in Austin.",
  },
  {
    cognitoSub: "demo:artist:camille-dubois",
    email: `camille.dubois@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Camille",
    lastName: "Dubois",
    slug: "camille-dubois",
    tier: SellerTier.TIER_2,
    form: "painting",
    city: "New Orleans",
    state: "LA",
    story: "Camille paints interiors and evening streets from a New Orleans studio.",
  },
  {
    cognitoSub: "demo:artist:kwame-mensah",
    email: `kwame.mensah@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Kwame",
    lastName: "Mensah",
    slug: "kwame-mensah",
    tier: SellerTier.TIER_2,
    form: "photography",
    city: "Brooklyn",
    state: "NY",
    story: "Kwame makes black-and-white studies of studios, harbors, and night markets.",
  },
  {
    cognitoSub: "demo:artist:sofia-berg",
    email: `sofia.berg@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Sofia",
    lastName: "Berg",
    slug: "sofia-berg",
    tier: SellerTier.TIER_3,
    form: "glass",
    city: "Providence",
    state: "RI",
    story: "Sofia casts and blows small glass forms in Providence.",
  },
  {
    cognitoSub: "demo:artist:diego-morales",
    email: `diego.morales@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Diego",
    lastName: "Morales",
    slug: "diego-morales",
    tier: SellerTier.TIER_3,
    form: "woodworking",
    city: "Santa Fe",
    state: "NM",
    story: "Diego carves spoons, boxes, and benches from walnut and ash.",
  },
  {
    cognitoSub: "demo:artist:aisha-rahman",
    email: `aisha.rahman@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Aisha",
    lastName: "Rahman",
    slug: "aisha-rahman",
    tier: SellerTier.TIER_3,
    form: "jewelry",
    city: "Chicago",
    state: "IL",
    story: "Aisha makes everyday gold jewelry meant to be worn, not stored.",
  },
  {
    cognitoSub: "demo:artist:nora-lindgren",
    email: `nora.lindgren@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Nora",
    lastName: "Lindgren",
    slug: "nora-lindgren",
    tier: SellerTier.TIER_3,
    form: "painting",
    city: "Minneapolis",
    state: "MN",
    story: "Nora paints winter fields and studio still lifes in Minneapolis.",
  },
];

const TITLES: Record<ArtForm, string[]> = {
  jewelry: [
    "Desert Collar",
    "River Hoops",
    "Night Market Cuff",
    "Salt Ring",
    "Olive Branch Necklace",
    "Blackthorn Earrings",
    "Copper Horizon Bracelet",
    "Lumen Pendant",
  ],
  painting: [
    "After the Fire",
    "Low Tide, Carmine",
    "Studio Window",
    "Ochre Field",
    "Night Orchard",
    "Two Chairs",
    "Winter Table",
    "Red Mesa",
  ],
  photography: [
    "Highway 84, Dusk",
    "Empty Gallery",
    "Hands in Clay",
    "Pier Lights",
    "Studio Dust",
    "Coast Road",
    "Morning Kiln",
    "White Room",
  ],
  glass: [
    "Smoke Vessel",
    "Amber Bowl",
    "Clear Column",
    "Tide Cup",
    "Night Bottle",
    "Rose Cylinder",
    "Harbor Float",
    "Ash Platter",
  ],
  woodworking: [
    "Walnut Bench",
    "Ash Spoon Set",
    "Cedar Box",
    "Maple Shelf",
    "Oak Tray",
    "Pine Stool",
    "Elm Mirror",
    "Cherry Stand",
  ],
};

const OWNERS: Record<ArtForm, number[]> = {
  jewelry: [0, 5, 10],
  painting: [1, 6, 11],
  photography: [2, 7],
  glass: [3, 8],
  woodworking: [4, 9],
};

const SOLD_TITLES = new Set(["Desert Collar", "After the Fire", "Smoke Vessel", "Walnut Bench"]);

const BASE_PRICE: Record<ArtForm, number> = {
  jewelry: 18_000,
  painting: 240_000,
  photography: 85_000,
  glass: 64_000,
  woodworking: 42_000,
};

function pick(role: "artist"): { cognitoSub: string; email: string; firstName: string; lastName: string } {
  const persona = DEMO_PERSONAS[role];
  return {
    cognitoSub: persona.cognitoSub,
    email: persona.email,
    firstName: persona.firstName,
    lastName: persona.lastName,
  };
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function artSvg(n: number): string {
  const palette = ["#C78A6E", "#D9A188", "#ECB7A9", "#FFEBE4", "#FFFFFF", "#000000"];
  const bg = n % 2 === 0 ? "#000000" : "#FFEBE4";
  const ink = n % 2 === 0 ? "#FFEBE4" : "#000000";
  const a = palette[n % palette.length];
  const b = palette[(n + 2) % palette.length];
  const c = palette[(n + 4) % palette.length];
  const shape =
    n % 4 === 0
      ? `<circle cx="320" cy="300" r="${90 + (n % 5) * 28}" fill="${a}"/>`
      : n % 4 === 1
        ? `<rect x="150" y="90" width="340" height="${180 + (n % 4) * 50}" fill="${a}"/>`
        : n % 4 === 2
          ? `<polygon points="90,540 320,90 550,540" fill="${a}"/>`
          : `<rect x="90" y="90" width="460" height="460" fill="none" stroke="${a}" stroke-width="26"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640">
  <rect width="640" height="640" fill="${bg}"/>
  ${shape}
  <circle cx="${100 + (n % 8) * 36}" cy="500" r="28" fill="${b}"/>
  <rect x="430" y="110" width="70" height="150" fill="${c}"/>
  <text x="48" y="600" fill="${ink}" font-family="Georgia, serif" font-size="22">UpSycle</text>
</svg>`;
}

function writePlaceholders(files: string[]) {
  const dir = path.join(process.cwd(), "public", "demo", "works");
  mkdirSync(dir, { recursive: true });
  files.forEach((file, index) => {
    writeFileSync(path.join(dir, file), artSvg(index + 1));
  });
  writeFileSync(
    path.join(process.cwd(), "public", "demo", "proof.svg"),
    artSvg(0).replace("UpSycle", "Studio"),
  );
}

async function clearDemo() {
  const users = await prisma.user.findMany({
    where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } },
    select: { id: true, sellerProfile: { select: { id: true } } },
  });
  const userIds = users.map((user) => user.id);
  const sellerIds = users.flatMap((user) => (user.sellerProfile ? [user.sellerProfile.id] : []));

  if (sellerIds.length > 0) {
    await prisma.orderItem.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.shipment.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.featuredSlotPurchase.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.placementBooking.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.lotteryWinner.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
  }
  if (userIds.length > 0) {
    await prisma.order.deleteMany({ where: { buyerId: { in: userIds } } });
    await prisma.pendingCheckout.deleteMany({ where: { buyerId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.featuredSlotPurchase.deleteMany({ where: { stripePaymentId: { startsWith: "demo_slot_" } } });
  await prisma.homepageCuration.deleteMany({ where: { portraitUrl: "demo" } });
  await prisma.placementPeriod.deleteMany({});
  console.log(`Cleared ${userIds.length} previous demo accounts and placement periods.`);
}

async function seedPlans() {
  for (const tier of [SellerTier.TIER_1, SellerTier.TIER_2, SellerTier.TIER_3]) {
    const plan = planById(tier);
    await prisma.tierPlan.upsert({
      where: { tier },
      update: { name: plan.name, monthlyPriceCents: plan.monthlyPriceCents, isPricingFinalized: true },
      create: {
        tier,
        name: plan.name,
        monthlyPriceCents: plan.monthlyPriceCents,
        isPricingFinalized: true,
        searchRankWeight: tier === SellerTier.TIER_1 ? 10 : tier === SellerTier.TIER_2 ? 5 : 0,
      },
    });
  }
}

async function seedCategories() {
  for (const [slug, name] of Object.entries(FORM_NAME)) {
    await prisma.category.upsert({
      where: { slug },
      update: { name },
      create: { slug, name },
    });
  }
}

async function main() {
  const listings = (Object.keys(TITLES) as ArtForm[]).flatMap((form) =>
    TITLES[form].map((title, index) => ({
      form,
      title,
      artistIndex: OWNERS[form][index % OWNERS[form].length],
      sold: SOLD_TITLES.has(title),
      priceCents: BASE_PRICE[form] + index * 17_500,
      shippingCostCents: 1_800 + index * 400,
    })),
  );
  if (listings.length !== 40) {
    throw new Error(`Expected 40 listings, got ${listings.length}.`);
  }

  const files = listings.map((listing) => `${slugify(listing.title)}.svg`);
  writePlaceholders(files);

  await clearDemo();
  await seedPlans();
  await seedCategories();

  const plans = await prisma.tierPlan.findMany();
  const planByTier = new Map(plans.map((plan) => [plan.tier, plan]));
  const categories = await prisma.category.findMany({ where: { slug: { in: Object.keys(FORM_NAME) } } });
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category.id]));
  const now = new Date();
  const soldAt = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

  const sellerIds = new Map<string, string>();
  const priority = new Map<string, number>();

  for (const artist of ARTISTS) {
    const plan = planByTier.get(artist.tier);
    if (!plan) throw new Error(`Missing plan ${artist.tier}`);
    const user = await prisma.user.create({
      data: {
        cognitoSub: artist.cognitoSub,
        email: artist.email,
        firstName: artist.firstName,
        lastName: artist.lastName,
        signupPath: SignupPath.ARTIST,
        roles: { create: [{ role: Role.SELLER }, { role: Role.BUYER }] },
        addresses: {
          create: {
            line1: "18 Studio Lane",
            city: artist.city,
            state: artist.state,
            postalCode: "87501",
            country: "US",
            isDefault: true,
          },
        },
        sellerProfile: {
          create: {
            slug: artist.slug,
            story: artist.story,
            approvalStatus: SellerApprovalStatus.APPROVED,
            requestedTier: artist.tier,
            preferredBillingInterval: artist.tier === SellerTier.TIER_1 ? "year" : "month",
            tier: artist.tier,
            searchRankWeight: plan.searchRankWeight,
            payoutsEnabled: true,
            chargesEnabled: true,
            primaryArtForm: artist.form,
            shipFromName: `${artist.firstName} ${artist.lastName}`,
            shipFromLine1: "18 Studio Lane",
            shipFromCity: artist.city,
            shipFromState: artist.state,
            shipFromPostalCode: "87501",
            shipFromCountry: "US",
            expectedMonthlySales: 6,
          },
        },
      },
      include: { sellerProfile: true },
    });
    const seller = user.sellerProfile;
    if (!seller) throw new Error("Seller profile missing");
    sellerIds.set(artist.slug, seller.id);
    await prisma.sellerSubscription.create({
      data: {
        sellerProfileId: seller.id,
        tierPlanId: plan.id,
        status: SellerSubscriptionStatus.COMPED,
        billingInterval: artist.tier === SellerTier.TIER_1 ? "year" : "month",
      },
    });
    await prisma.sellerTierChange.create({
      data: {
        sellerProfileId: seller.id,
        toTier: artist.tier,
        reason: TierChangeReason.SEED_BACKFILL,
      },
    });
  }

  const productsBySeller = new Map<string, { id: string; inventory: number }[]>();
  for (const listing of listings) {
    const artist = ARTISTS[listing.artistIndex];
    const sellerProfileId = sellerIds.get(artist.slug);
    const categoryId = categoryBySlug.get(listing.form);
    if (!sellerProfileId || !categoryId) throw new Error(`Missing seller or category for ${listing.title}`);
    const nextPriority = (priority.get(sellerProfileId) ?? 0) + 1;
    priority.set(sellerProfileId, nextPriority);
    const product = await prisma.product.create({
      data: {
        sellerProfileId,
        categoryId,
        title: listing.title,
        description: `${listing.title}, made in the studio and offered by ${artist.firstName} ${artist.lastName}.`,
        priceCents: listing.priceCents,
        shippingCostCents: listing.shippingCostCents,
        inventoryCount: listing.sold ? 0 : 3,
        soldAt: listing.sold ? soldAt : null,
        createdAt: listing.sold ? new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000) : now,
        marketingPriority: nextPriority,
        proofOfHandcraftedUrl: "/demo/proof.svg",
        packagePreset: listing.form,
        photos: { create: [{ url: `/demo/works/${slugify(listing.title)}.svg`, position: 0 }] },
      },
    });
    const list = productsBySeller.get(sellerProfileId) ?? [];
    list.push({ id: product.id, inventory: product.inventoryCount });
    productsBySeller.set(sellerProfileId, list);
  }

  const inStock = (slug: string) => {
    const id = sellerIds.get(slug);
    const product = id ? productsBySeller.get(id)?.find((row) => row.inventory > 0) : undefined;
    if (!id || !product) throw new Error(`No in-stock work for ${slug}`);
    return { sellerProfileId: id, productId: product.id };
  };

  const { weekCount } = weeksInMonth(now);
  const monthKey = monthKeyFromDate(now);
  const topSlugs = ["amara-okonkwo", "mateo-alvarez", "hana-sato", "leila-haddad"];
  const weekPlan = [
    topSlugs,
    ["amara-okonkwo", "mateo-alvarez"],
    ["hana-sato", "leila-haddad"],
    ["amara-okonkwo", "hana-sato"],
    ["mateo-alvarez", "leila-haddad"],
  ];
  for (let weekIndex = 0; weekIndex < weekCount; weekIndex += 1) {
    const slugs = weekPlan[weekIndex] ?? topSlugs;
    for (const [position, slug] of slugs.entries()) {
      await prisma.homepageCuration.create({
        data: {
          kind: "TOP_ARTIST_WEEK",
          sellerProfileId: sellerIds.get(slug),
          position,
          monthKey,
          weekIndex,
          active: true,
          portraitUrl: "demo",
        },
      });
    }
  }

  const activeStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - now.getUTCDay()));
  const period = await prisma.placementPeriod.create({
    data: {
      startsAt: activeStart,
      endsAt: new Date(activeStart.getTime() + 7 * 24 * 60 * 60 * 1000),
      status: "ACTIVE",
    },
  });
  const nextCycle = upcomingAddonCycle(now, addonCycleConfig({}));
  const pendingPeriod = await prisma.placementPeriod.create({
    data: {
      startsAt: nextCycle.cycleStart,
      endsAt: new Date(nextCycle.cycleStart.getTime() + 7 * 24 * 60 * 60 * 1000),
      status: "PENDING",
    },
  });
  for (const [rank, slug] of topSlugs.entries()) {
    const spot = inStock(slug);
    await prisma.lotteryWinner.create({
      data: {
        periodId: period.id,
        pageType: "HOME",
        sellerProfileId: spot.sellerProfileId,
        rank: rank + 1,
        featuredProductId: spot.productId,
      },
    });
  }
  const paidSlugs = ["jonah-reed", "priya-nair", "camille-dubois", "kwame-mensah"];
  for (const [index, slug] of paidSlugs.entries()) {
    const spot = inStock(slug);
    await prisma.featuredSlotPurchase.create({
      data: {
        periodId: period.id,
        pageType: "HOME",
        slotNumber: index + 1,
        sellerProfileId: spot.sellerProfileId,
        featuredProductId: spot.productId,
        priceCents: 999,
        stripePaymentId: `demo_slot_${index + 1}`,
        term: "WEEK",
      },
    });
  }

  const monthWeeksThisMonth = monthWeeks(monthKey);
  const claimWeek = monthWeeksThisMonth.find((week) => week.sunday && week.sunday.getTime() + 7 * 24 * 60 * 60 * 1000 > now.getTime()) ?? monthWeeksThisMonth[0];
  const jonah = sellerIds.get("jonah-reed");
  const sofia = sellerIds.get("sofia-berg");
  const aisha = sellerIds.get("aisha-rahman");
  const woodworking = categoryBySlug.get("woodworking");
  const glass = categoryBySlug.get("glass");
  if (jonah && woodworking && claimWeek?.sunday) {
    const included = await prisma.placementBooking.create({
      data: {
        sellerProfileId: jonah,
        pageType: "SUBCATEGORY",
        categoryId: woodworking,
        term: "INCLUDED",
        startsAt: claimWeek.sunday,
        weekCount: 1,
        priceCents: 0,
        monthKey,
        weekIndex: claimWeek.weekIndex,
      },
    });
    if (claimWeek.sunday.getTime() === period.startsAt.getTime()) {
      await prisma.featuredSlotPurchase.create({
        data: {
          periodId: period.id,
          pageType: "SUBCATEGORY",
          categoryId: woodworking,
          slotNumber: 1,
          sellerProfileId: jonah,
          priceCents: 0,
          term: "INCLUDED",
          bookingId: included.id,
        },
      });
    }
  }
  if (sofia && glass && claimWeek?.sunday) {
    const included = await prisma.placementBooking.create({
      data: {
        sellerProfileId: sofia,
        pageType: "CATEGORY",
        categoryId: glass,
        term: "INCLUDED",
        startsAt: claimWeek.sunday,
        weekCount: 1,
        priceCents: 0,
        monthKey,
        weekIndex: claimWeek.weekIndex,
      },
    });
    if (claimWeek.sunday.getTime() === period.startsAt.getTime()) {
      await prisma.featuredSlotPurchase.create({
        data: {
          periodId: period.id,
          pageType: "CATEGORY",
          categoryId: glass,
          slotNumber: 1,
          sellerProfileId: sofia,
          priceCents: 0,
          term: "INCLUDED",
          bookingId: included.id,
        },
      });
    }
  }
  if (aisha) {
    const cycleBooking = await prisma.placementBooking.create({
      data: {
        sellerProfileId: aisha,
        pageType: "HOME",
        term: "CYCLE",
        startsAt: pendingPeriod.startsAt,
        weekCount: 4,
        priceCents: PAID_SLOT_CYCLE_PRICE_CENTS.HOME,
        stripePaymentId: "demo_cycle_aisha",
      },
    });
    await prisma.featuredSlotPurchase.create({
      data: {
        periodId: pendingPeriod.id,
        pageType: "HOME",
        slotNumber: 1,
        sellerProfileId: aisha,
        priceCents: PAID_SLOT_CYCLE_PRICE_CENTS.HOME,
        term: "CYCLE",
        bookingId: cycleBooking.id,
        stripePaymentId: "demo_cycle_aisha_week",
      },
    });
  }

  const collector = DEMO_PERSONAS.collector;
  await prisma.user.create({
    data: {
      cognitoSub: collector.cognitoSub,
      email: collector.email,
      firstName: collector.firstName,
      lastName: collector.lastName,
      signupPath: SignupPath.COLLECTOR,
      roles: { create: { role: Role.BUYER } },
      addresses: {
        create: {
          line1: "410 Collectors Court",
          city: "Fallbrook",
          state: "CA",
          postalCode: "92028",
          country: "US",
          isDefault: true,
        },
      },
    },
  });

  const gallery = DEMO_PERSONAS.gallery;
  await prisma.user.create({
    data: {
      cognitoSub: gallery.cognitoSub,
      email: gallery.email,
      firstName: gallery.firstName,
      lastName: gallery.lastName,
      signupPath: SignupPath.GALLERY,
      roles: { create: { role: Role.GALLERY } },
      galleryProfile: {
        create: {
          slug: "northlight",
          galleryName: "Northlight Gallery",
          legalEntity: "Northlight Gallery LLC",
          line1: "120 Artisan Row",
          city: "Los Angeles",
          state: "CA",
          postalCode: "90012",
          websiteUrl: "https://northlight.example",
          instagramUrl: "https://instagram.com/northlight.example",
          yearsOperating: 12,
          artistCount: 18,
          mediums: ["painting", "photography"],
          consignmentConfirmed: true,
          plan: "SHOWCASE",
          billingInterval: "year",
          applicationStatus: SellerApprovalStatus.APPROVED,
          billingStatus: "ACTIVE",
          payoutsEnabled: true,
          chargesEnabled: true,
          story: "Northlight shows painting and photography from a downtown Los Angeles room.",
          artists: {
            create: [
              { name: "Ines Moreau", email: `ines.moreau@${DEMO_EMAIL_DOMAIN}`, approvalStatus: SellerApprovalStatus.APPROVED },
              { name: "Samir El-Sayed", email: `samir.elsayed@${DEMO_EMAIL_DOMAIN}`, approvalStatus: SellerApprovalStatus.PENDING },
            ],
          },
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      cognitoSub: "demo:gallery:atelier-sol",
      email: `atelier.sol@${DEMO_EMAIL_DOMAIN}`,
      firstName: "Atelier",
      lastName: "Sol",
      signupPath: SignupPath.GALLERY,
      roles: { create: { role: Role.GALLERY } },
      galleryProfile: {
        create: {
          slug: "atelier-sol",
          galleryName: "Atelier Sol",
          legalEntity: "Atelier Sol LLC",
          line1: "44 King Street",
          city: "Charleston",
          state: "SC",
          postalCode: "29401",
          websiteUrl: "https://ateliersol.example",
          instagramUrl: "https://instagram.com/ateliersol.example",
          yearsOperating: 4,
          artistCount: 9,
          mediums: ["glass", "jewelry"],
          consignmentConfirmed: true,
          plan: "COLLECTIVE",
          billingInterval: "month",
          foundingClaim: true,
          applicationStatus: SellerApprovalStatus.PENDING,
          billingStatus: "NONE",
          story: "Atelier Sol is applying with a glass and jewelry roster.",
        },
      },
    },
  });

  const designer = DEMO_PERSONAS.designer;
  await prisma.user.create({
    data: {
      cognitoSub: designer.cognitoSub,
      email: designer.email,
      firstName: designer.firstName,
      lastName: designer.lastName,
      signupPath: SignupPath.DESIGNER,
      roles: { create: [{ role: Role.DESIGNER }, { role: Role.BUYER }] },
      tradeProfile: {
        create: {
          firmName: "Voss Studio",
          websiteUrl: "https://voss.studio.example",
          roleTitle: "Principal",
          yearsInPractice: 14,
          city: "San Francisco",
          state: "CA",
          serviceArea: "California and the Southwest",
          projectTypes: ["Residential", "Hospitality"],
          approvalStatus: SellerApprovalStatus.APPROVED,
          foundingDesigner: true,
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      cognitoSub: "demo:pending-artist",
      email: `river.quinn@${DEMO_EMAIL_DOMAIN}`,
      firstName: "River",
      lastName: "Quinn",
      signupPath: SignupPath.ARTIST,
      roles: { create: { role: Role.SELLER } },
      sellerProfile: {
        create: {
          slug: "river-quinn",
          story: "River is applying with a first body of woodworking.",
          approvalStatus: SellerApprovalStatus.PENDING,
          requestedTier: SellerTier.TIER_3,
          preferredBillingInterval: "month",
          tier: SellerTier.TIER_3,
          primaryArtForm: "woodworking",
          shipFromCity: "Bend",
          shipFromState: "OR",
          shipFromLine1: "9 Workshop Road",
          shipFromPostalCode: "97701",
        },
      },
    },
  });

  const admin = DEMO_PERSONAS.admin;
  await prisma.user.create({
    data: {
      cognitoSub: admin.cognitoSub,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      roles: { create: { role: Role.ADMIN } },
    },
  });

  const counts = await Promise.all([
    prisma.user.count({ where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } } }),
    prisma.product.count(),
    prisma.product.count({ where: { soldAt: { not: null } } }),
    prisma.galleryProfile.count(),
    prisma.tradeProfile.count(),
  ]);
  console.log(
    `Demo seed ready. Accounts ${counts[0]}, listings ${counts[1]}, sold badges ${counts[2]}, galleries ${counts[3]}, trade ${counts[4]}.`,
  );
  console.log("Role bar: Collector Maya Chen, Artist Amara Okonkwo, Gallery Northlight, Designer Elena Voss, Admin.");
  console.log(`Sold within 7 days: ${[...SOLD_TITLES].join(", ")}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
