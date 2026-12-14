// Preview catalog for `npm run seed:demo`.
// Creates the accounts the demo role bar signs in as, plus a public catalog.
// Safe to run again: it deletes rows owned by @demo.upsycle.test and the
// placement periods those rows used. Do not point it at a production database.
import { config as loadEnv } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ApplicationKind,
  ApplicationPipelineStatus,
  PrismaClient,
  Role,
  SellerApprovalStatus,
  SellerSubscriptionStatus,
  SellerTier,
  ShippingCarrier,
  ShippingQuoteStatus,
  ShippingServiceLevel,
  SignupPath,
  SocialPlatform,
  SocialTargetType,
  TierChangeReason,
  VettingConfidence,
  VettingVerdict,
} from "@prisma/client";

import { buyerServiceFeeCents } from "../lib/buyer-fee";
import { DEMO_EMAIL_DOMAIN, DEMO_PERSONAS } from "../lib/demo-mode";
import { listingScopeKey, orderScopeKey } from "../lib/messages/keys";
import { maskMessage } from "../lib/messages/mask";
import { monthKeyFromDate, weeksInMonth } from "../lib/top-artist-rotation";
import { planById } from "../lib/tiers";
import { conciergeFeeOnSubtotal, priceTradeLine } from "../lib/trade-pricing";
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
  await prisma.socialFeedPost.deleteMany({ where: { imageUrl: { startsWith: "/demo/" } } });
  await prisma.socialLink.deleteMany({ where: { code: { startsWith: "demo" } } });
  await prisma.socialVisit.deleteMany({ where: { visitorId: { startsWith: "demo-" } } });
  const users = await prisma.user.findMany({
    where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } },
    select: {
      id: true,
      sellerProfile: { select: { id: true } },
      tradeProfile: { select: { id: true } },
    },
  });
  const userIds = users.map((user) => user.id);
  const sellerIds = users.flatMap((user) => (user.sellerProfile ? [user.sellerProfile.id] : []));
  const tradeProfileIds = users.flatMap((user) => (user.tradeProfile ? [user.tradeProfile.id] : []));

  if (sellerIds.length > 0) {
    // Seller delete is restricted while a transfer or line still points at the shop.
    await prisma.connectTransfer.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.orderItem.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.shipment.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.featuredSlotPurchase.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.placementBooking.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
    await prisma.lotteryWinner.deleteMany({ where: { sellerProfileId: { in: sellerIds } } });
  }
  if (userIds.length > 0) {
    await prisma.messageThread.deleteMany({
      where: { OR: [{ buyerId: { in: userIds } }, { counterpartyUserId: { in: userIds } }] },
    });
    await prisma.userBlock.deleteMany({
      where: { OR: [{ blockerId: { in: userIds } }, { blockedId: { in: userIds } }] },
    });
    await prisma.order.deleteMany({ where: { buyerId: { in: userIds } } });
    await prisma.pendingCheckout.deleteMany({ where: { buyerId: { in: userIds } } });
    // Trade profiles cascade from the user. Concierge projects restrict that
    // delete, so they have to go first. Orders that still point at one are
    // unlinked by the database (on delete set null).
    if (tradeProfileIds.length > 0) {
      const projects = await prisma.conciergeProject.findMany({
        where: { tradeProfileId: { in: tradeProfileIds } },
        select: { id: true },
      });
      const projectIds = projects.map((project) => project.id);
      if (projectIds.length > 0) {
        await prisma.order.updateMany({
          where: { conciergeProjectId: { in: projectIds } },
          data: { conciergeProjectId: null },
        });
        await prisma.conciergeProject.deleteMany({ where: { id: { in: projectIds } } });
      }
    }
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

async function seedTradeSamples(buyerId: string, tradeProfileId: string) {
  const piece = await prisma.product.findFirst({ where: { title: "Low Tide, Carmine" } });
  if (!piece) throw new Error("Demo painting Low Tide, Carmine is missing.");
  const listUnitPriceCents = 200_000;
  await prisma.product.update({
    where: { id: piece.id },
    data: {
      priceCents: listUnitPriceCents,
      tradeDiscountEnabled: true,
      tradeDiscountPercent: 15,
      inventoryCount: 3,
    },
  });
  const priced = priceTradeLine({
    listUnitPriceCents,
    quantity: 1,
    tradeOrder: true,
    tradeDiscountEnabled: true,
    tradeDiscountPercent: 15,
  });
  const shipping = piece.shippingCostCents;
  const address = await prisma.address.create({
    data: {
      userId: buyerId,
      line1: "18 Grant Avenue",
      city: "San Francisco",
      state: "CA",
      postalCode: "94108",
      country: "US",
      isDefault: true,
    },
  });
  const item = {
    productId: piece.id,
    sellerProfileId: piece.sellerProfileId,
    quantity: 1,
    unitPriceCents: priced.unitPriceCents,
    listUnitPriceCents: priced.listUnitPriceCents,
    commissionCents: priced.commissionCents,
    tradeDiscountPercent: 15,
    shippingCostCents: shipping,
  };
  await prisma.order.create({
    data: {
      buyerId,
      shippingAddressId: address.id,
      tradeOrder: true,
      buyerServiceFeeCents: 0,
      conciergeFeeCents: 0,
      totalAmountCents: priced.tradeTotalCents + shipping,
      stripePaymentId: "demo_trade_order",
      cardLast4: "4242",
      items: { create: item },
    },
  });
  const conciergeFeeCents = conciergeFeeOnSubtotal(priced.tradeTotalCents);
  const project = await prisma.conciergeProject.create({
    data: {
      tradeProfileId,
      name: "Harbor Hotel lobby",
      projectType: "hospitality",
      status: "OPEN",
    },
  });
  await prisma.order.create({
    data: {
      buyerId,
      shippingAddressId: address.id,
      tradeOrder: true,
      conciergeProjectId: project.id,
      conciergeFeeCents,
      buyerServiceFeeCents: 0,
      totalAmountCents: priced.tradeTotalCents + conciergeFeeCents + shipping,
      stripePaymentId: "demo_concierge_order",
      cardLast4: "4242",
      items: { create: item },
    },
  });
  await prisma.product.update({ where: { id: piece.id }, data: { inventoryCount: 1 } });
}

async function seedApplicationQueue() {
  const ago = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  async function ensureArtist(input: {
    cognitoSub: string;
    email: string;
    firstName: string;
    lastName: string;
    slug: string;
    form: string;
    story: string;
    city: string;
    state: string;
    status: SellerApprovalStatus;
    websiteUrl: string;
    instagramUrl: string;
    portfolioUrl?: string;
  }) {
    const existing = await prisma.sellerProfile.findUnique({ where: { slug: input.slug } });
    if (existing) return existing;
    const user = await prisma.user.create({
      data: {
        cognitoSub: input.cognitoSub,
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        signupPath: SignupPath.ARTIST,
        roles: { create: { role: Role.SELLER } },
        sellerProfile: {
          create: {
            slug: input.slug,
            story: input.story,
            approvalStatus: input.status,
            requestedTier: SellerTier.TIER_3,
            tier: SellerTier.TIER_3,
            primaryArtForm: input.form,
            websiteUrl: input.websiteUrl,
            socialMediaUrls: [input.instagramUrl, input.portfolioUrl].filter((url): url is string => Boolean(url)),
            shipFromCity: input.city,
            shipFromState: input.state,
            shipFromLine1: "18 Studio Lane",
            shipFromPostalCode: "00000",
          },
        },
      },
      include: { sellerProfile: true },
    });
    if (!user.sellerProfile) throw new Error(`Missing seller profile for ${input.slug}`);
    return user.sellerProfile;
  }

  const river = await prisma.sellerProfile.findUnique({ where: { slug: "river-quinn" }, include: { user: true } });
  const amara = await prisma.sellerProfile.findUnique({ where: { slug: "amara-okonkwo" }, include: { user: true } });
  const northlight = await prisma.galleryProfile.findUnique({ where: { slug: "northlight" }, include: { user: true } });
  const atelier = await prisma.galleryProfile.findUnique({ where: { slug: "atelier-sol" }, include: { user: true } });
  if (!river?.user || !amara?.user || !northlight?.user || !atelier?.user) {
    throw new Error("Demo profiles were not created before the application queue.");
  }

  const noor = await ensureArtist({
    cognitoSub: "demo:artist:noor-elamin",
    email: `noor.elamin@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Noor",
    lastName: "Elamin",
    slug: "noor-elamin",
    form: "photography",
    story: "Noor prints photographs of desert rooms from a studio in Marfa.",
    city: "Marfa",
    state: "TX",
    status: SellerApprovalStatus.PENDING,
    websiteUrl: "https://noor.example",
    instagramUrl: "https://instagram.com/noor.example",
  });
  const soren = await ensureArtist({
    cognitoSub: "demo:artist:soren-blake",
    email: `soren.blake@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Soren",
    lastName: "Blake",
    slug: "soren-blake",
    form: "painting",
    story: "Soren paints small panels from a studio above a bookstore in Hudson.",
    city: "Hudson",
    state: "NY",
    status: SellerApprovalStatus.PENDING,
    websiteUrl: "https://sorenblake.example",
    instagramUrl: "https://instagram.com/sorenblake.example",
    portfolioUrl: "https://sorenblake.example/works",
  });
  const tess = await ensureArtist({
    cognitoSub: "demo:artist:tess-calder",
    email: `tess.calder@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Tess",
    lastName: "Calder",
    slug: "tess-calder",
    form: "jewelry",
    story: "Tess applied with a jewelry line that did not match an independent studio.",
    city: "Providence",
    state: "RI",
    status: SellerApprovalStatus.REJECTED,
    websiteUrl: "https://tessline.example",
    instagramUrl: "https://instagram.com/tessline.example",
  });
  const ida = await ensureArtist({
    cognitoSub: "demo:artist:ida-pell",
    email: `ida.pell@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Ida",
    lastName: "Pell",
    slug: "ida-pell",
    form: "glass",
    story: "Ida blows glass in a shared hot shop and wrote after the first decision.",
    city: "Corning",
    state: "NY",
    status: SellerApprovalStatus.REJECTED,
    websiteUrl: "https://idapell.example",
    instagramUrl: "https://instagram.com/idapell.example",
  });

  const lane = await prisma.user.create({
    data: {
      cognitoSub: "demo:gallery:lane-house",
      email: `lane.house@${DEMO_EMAIL_DOMAIN}`,
      firstName: "Lane",
      lastName: "House",
      signupPath: SignupPath.GALLERY,
      roles: { create: { role: Role.GALLERY } },
      galleryProfile: {
        create: {
          slug: "lane-house",
          galleryName: "Lane House",
          legalEntity: "Lane House LLC",
          line1: "8 Gallery Street",
          city: "Hudson",
          state: "NY",
          postalCode: "12534",
          websiteUrl: "https://lanehouse.example",
          instagramUrl: "https://instagram.com/lanehouse.example",
          yearsOperating: 2,
          artistCount: 6,
          mediums: ["painting"],
          consignmentConfirmed: true,
          plan: "STUDIO",
          applicationStatus: SellerApprovalStatus.REJECTED,
          story: "Lane House applied with a painting program that is not on the roster.",
        },
      },
    },
    include: { galleryProfile: true },
  });
  if (!lane.galleryProfile) throw new Error("Missing Lane House gallery.");

  const rows: Array<{
    id?: string;
    kind: ApplicationKind;
    sellerProfileId?: string;
    galleryProfileId?: string;
    status: ApplicationPipelineStatus;
    appealToken: string;
    applicantName: string;
    email: string;
    discipline: string;
    websiteUrl: string;
    instagramUrl: string;
    portfolioUrl?: string;
    createdAt: Date;
    verdict?: VettingVerdict;
    confidence?: VettingConfidence;
    summary?: string;
    findings?: { rule: string; detail: string; url?: string }[];
    rulesFailed?: string[];
    checkedAt?: Date;
    appealMessage?: string;
    appealLinks?: string[];
    appealedAt?: Date;
    events: { action: string; actor: string; note?: string; createdAt: Date }[];
  }> = [
    {
      kind: ApplicationKind.ARTIST,
      sellerProfileId: river.id,
      status: ApplicationPipelineStatus.SUBMITTED,
      appealToken: "demo-river-reach",
      applicantName: "River Quinn",
      email: river.user.email,
      discipline: "Woodworking",
      websiteUrl: "https://riverquinn.example",
      instagramUrl: "https://instagram.com/riverquinn.example",
      createdAt: ago(1),
      events: [{ action: "SUBMITTED", actor: "system", createdAt: ago(1) }],
    },
    {
      kind: ApplicationKind.GALLERY,
      galleryProfileId: atelier.id,
      status: ApplicationPipelineStatus.SUBMITTED,
      appealToken: "demo-atelier-reach",
      applicantName: "Atelier Sol",
      email: atelier.user.email,
      discipline: "Glass, Jewelry",
      websiteUrl: "https://ateliersol.example",
      instagramUrl: "https://instagram.com/ateliersol.example",
      createdAt: ago(2),
      events: [{ action: "SUBMITTED", actor: "system", createdAt: ago(2) }],
    },
    {
      kind: ApplicationKind.ARTIST,
      sellerProfileId: noor.id,
      status: ApplicationPipelineStatus.VETTING,
      appealToken: "demo-noor-reach",
      applicantName: "Noor Elamin",
      email: `noor.elamin@${DEMO_EMAIL_DOMAIN}`,
      discipline: "Photography",
      websiteUrl: "https://noor.example",
      instagramUrl: "https://instagram.com/noor.example",
      createdAt: ago(3),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(3) },
        { action: "VETTING_STARTED", actor: "system", createdAt: ago(3) },
      ],
    },
    {
      kind: ApplicationKind.ARTIST,
      sellerProfileId: amara.id,
      status: ApplicationPipelineStatus.AUTO_APPROVED,
      appealToken: "demo-amara-reach",
      applicantName: "Amara Okonkwo",
      email: amara.user.email,
      discipline: "Jewelry",
      websiteUrl: "https://amara.example",
      instagramUrl: "https://instagram.com/amara.example",
      portfolioUrl: "https://amara.example/studio",
      createdAt: ago(20),
      verdict: VettingVerdict.PASS,
      confidence: VettingConfidence.HIGH,
      summary: "Independent jewelry studio with a consistent site, Instagram, and exhibition history.",
      findings: [
        { rule: "Independent artist", detail: "The site is a personal studio.", url: "https://amara.example" },
        { rule: "In-scope discipline", detail: "The work is jewelry." },
        { rule: "Verifiable presence", detail: "The Instagram name matches the studio site." },
      ],
      rulesFailed: [],
      checkedAt: ago(19),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(20) },
        { action: "VERDICT", actor: "Vivian", note: "High-confidence pass.", createdAt: ago(19) },
        { action: "AUTO_APPROVED", actor: "Vivian", createdAt: ago(19) },
      ],
    },
    {
      kind: ApplicationKind.ARTIST,
      sellerProfileId: soren.id,
      status: ApplicationPipelineStatus.NEEDS_REVIEW,
      appealToken: "demo-soren-reach",
      applicantName: "Soren Blake",
      email: `soren.blake@${DEMO_EMAIL_DOMAIN}`,
      discipline: "Painting",
      websiteUrl: "https://sorenblake.example",
      instagramUrl: "https://instagram.com/sorenblake.example",
      portfolioUrl: "https://sorenblake.example/works",
      createdAt: ago(4),
      verdict: VettingVerdict.PASS,
      confidence: VettingConfidence.MEDIUM,
      summary: "The painting looks original and the studio site matches Instagram, but the exhibition list is thin.",
      findings: [
        { rule: "Independent artist", detail: "One painter, one studio.", url: "https://sorenblake.example" },
        { rule: "Quality", detail: "The panels fit the roster, with a short public record.", url: "https://sorenblake.example/works" },
      ],
      rulesFailed: [],
      checkedAt: ago(4),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(4) },
        { action: "VERDICT", actor: "Vivian", note: "Medium confidence.", createdAt: ago(4) },
        { action: "NEEDS_REVIEW", actor: "Vivian", createdAt: ago(4) },
      ],
    },
    {
      kind: ApplicationKind.ARTIST,
      sellerProfileId: tess.id,
      status: ApplicationPipelineStatus.AUTO_DECLINED,
      appealToken: "demo-tess-reach",
      applicantName: "Tess Calder",
      email: `tess.calder@${DEMO_EMAIL_DOMAIN}`,
      discipline: "Jewelry",
      websiteUrl: "https://tessline.example",
      instagramUrl: "https://instagram.com/tessline.example",
      createdAt: ago(6),
      verdict: VettingVerdict.FAIL,
      confidence: VettingConfidence.HIGH,
      summary: "The shop resells the same forms from several makers. It is not an independent studio.",
      findings: [
        { rule: "Original work", detail: "Listings repeat a catalog shared with other shops.", url: "https://tessline.example" },
      ],
      rulesFailed: ["original_work"],
      checkedAt: ago(6),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(6) },
        { action: "VERDICT", actor: "Vivian", note: "High-confidence fail.", createdAt: ago(6) },
        { action: "AUTO_DECLINED", actor: "Vivian", createdAt: ago(6) },
      ],
    },
    {
      kind: ApplicationKind.ARTIST,
      sellerProfileId: ida.id,
      status: ApplicationPipelineStatus.APPEALED,
      appealToken: "demo-ida-reach",
      applicantName: "Ida Pell",
      email: `ida.pell@${DEMO_EMAIL_DOMAIN}`,
      discipline: "Glass",
      websiteUrl: "https://idapell.example",
      instagramUrl: "https://instagram.com/idapell.example",
      createdAt: ago(8),
      verdict: VettingVerdict.FAIL,
      confidence: VettingConfidence.HIGH,
      summary: "The first links did not show a consistent studio.",
      findings: [{ rule: "Verifiable presence", detail: "The old site and Instagram used different names." }],
      rulesFailed: ["verifiable_presence"],
      checkedAt: ago(8),
      appealMessage: "The earlier links were old. I show at two rooms now, and the studio site is current.",
      appealLinks: ["https://idapell.example", "https://instagram.com/idapell.example"],
      appealedAt: ago(7),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(8) },
        { action: "AUTO_DECLINED", actor: "Vivian", createdAt: ago(8) },
        { action: "APPEALED", actor: `ida.pell@${DEMO_EMAIL_DOMAIN}`, note: "Reach-out received.", createdAt: ago(7) },
      ],
    },
    {
      kind: ApplicationKind.GALLERY,
      galleryProfileId: northlight.id,
      status: ApplicationPipelineStatus.APPROVED,
      appealToken: "demo-northlight-reach",
      applicantName: "Northlight Gallery",
      email: northlight.user.email,
      discipline: "Painting, Photography",
      websiteUrl: "https://northlight.example",
      instagramUrl: "https://instagram.com/northlight.example",
      createdAt: ago(30),
      verdict: VettingVerdict.REVIEW,
      confidence: VettingConfidence.MEDIUM,
      summary: "A real gallery. Victoria approved it after reading the roster.",
      findings: [{ rule: "Real gallery", detail: "The room, the site, and the roster agree.", url: "https://northlight.example" }],
      rulesFailed: [],
      checkedAt: ago(29),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(30) },
        { action: "NEEDS_REVIEW", actor: "Vivian", createdAt: ago(29) },
        { action: "APPROVE", actor: "preview.admin@demo.upsycle.test", createdAt: ago(28) },
      ],
    },
    {
      kind: ApplicationKind.GALLERY,
      galleryProfileId: lane.galleryProfile.id,
      status: ApplicationPipelineStatus.DECLINED,
      appealToken: "demo-lane-reach",
      applicantName: "Lane House",
      email: `lane.house@${DEMO_EMAIL_DOMAIN}`,
      discipline: "Painting",
      websiteUrl: "https://lanehouse.example",
      instagramUrl: "https://instagram.com/lanehouse.example",
      createdAt: ago(9),
      verdict: VettingVerdict.REVIEW,
      confidence: VettingConfidence.LOW,
      summary: "The room may be real, but the public record is too thin to decide.",
      findings: [{ rule: "Quality", detail: "Few works are published, and the names do not line up." }],
      rulesFailed: [],
      checkedAt: ago(9),
      events: [
        { action: "SUBMITTED", actor: "system", createdAt: ago(9) },
        { action: "NEEDS_REVIEW", actor: "Vivian", createdAt: ago(9) },
        { action: "NOT_ACCEPT", actor: "preview.admin@demo.upsycle.test", note: "Not a fit for the current roster.", createdAt: ago(8) },
      ],
    },
  ];

  for (const row of rows) {
    const created = await prisma.marketplaceApplication.create({
      data: {
        kind: row.kind,
        sellerProfileId: row.sellerProfileId,
        galleryProfileId: row.galleryProfileId,
        status: row.status,
        appealToken: row.appealToken,
        applicantName: row.applicantName,
        email: row.email,
        discipline: row.discipline,
        websiteUrl: row.websiteUrl,
        instagramUrl: row.instagramUrl,
        portfolioUrl: row.portfolioUrl,
        verdict: row.verdict,
        confidence: row.confidence,
        summary: row.summary,
        findings: row.findings,
        rulesFailed: row.rulesFailed ?? [],
        originalWorkAttested: true,
        checkedAt: row.checkedAt,
        checkedBy: row.checkedAt ? "Vivian" : null,
        appealMessage: row.appealMessage,
        appealLinks: row.appealLinks ?? [],
        appealedAt: row.appealedAt,
        createdAt: row.createdAt,
        events: { create: row.events },
      },
    });
    void created;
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

  const priyaId = sellerIds.get("priya-nair");
  if (priyaId) {
    const ringBox = await prisma.sellerPackagePreset.create({
      data: {
        sellerProfileId: priyaId,
        name: "Ring box",
        lengthTenths: 40,
        widthTenths: 40,
        heightTenths: 20,
        weightTenths: 40,
      },
    });
    await prisma.sellerShippingProfile.create({
      data: {
        sellerProfileId: priyaId,
        handlingDays: 2,
        carriers: [ShippingCarrier.USPS, ShippingCarrier.UPS],
        serviceLevel: ShippingServiceLevel.GROUND,
        insuranceRequired: false,
        signatureRequired: false,
        defaultPresetId: ringBox.id,
      },
    });
  }

  const productsBySeller = new Map<string, { id: string; inventory: number }[]>();
  const productsByTitle = new Map<
    string,
    { id: string; priceCents: number; shippingCostCents: number; sellerProfileId: string }
  >();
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
        soldAt:
          listing.title === "Desert Collar"
            ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
            : listing.sold
              ? soldAt
              : null,
        createdAt: listing.sold ? new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000) : now,
        marketingPriority: nextPriority,
        proofOfHandcraftedUrl: "/demo/proof.svg",
        packagePreset: listing.title === "River Hoops" ? "jewelry-medium" : listing.form,
        ...(listing.title === "River Hoops"
          ? {
              parcelLengthTenths: 80,
              parcelWidthTenths: 60,
              parcelHeightTenths: 30,
              parcelWeightTenths: 120,
              allowedCarriers: [ShippingCarrier.USPS, ShippingCarrier.UPS],
              serviceLevel: ShippingServiceLevel.GROUND,
              insuranceRequired: true,
              signatureRequired: false,
              handlingDays: 3,
              whiteGlove: false,
            }
          : {}),
        ...(listing.title === "Red Mesa"
          ? {
              whiteGlove: true,
              needsFreightQuote: true,
              handlingDays: 10,
              serviceLevel: ShippingServiceLevel.GROUND,
            }
          : {}),
        photos: { create: [{ url: `/demo/works/${slugify(listing.title)}.svg`, position: 0 }] },
      },
    });
    const list = productsBySeller.get(sellerProfileId) ?? [];
    list.push({ id: product.id, inventory: product.inventoryCount });
    productsBySeller.set(sellerProfileId, list);
    productsByTitle.set(listing.title, {
      id: product.id,
      priceCents: product.priceCents,
      shippingCostCents: product.shippingCostCents,
      sellerProfileId,
    });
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
  const tiktokSignup = {
    source: "tiktok",
    medium: "social",
    campaign: "studio-visit",
    content: "signup",
    referrer: "https://www.tiktok.com/",
  };
  const collectorUser = await prisma.user.create({
    data: {
      cognitoSub: collector.cognitoSub,
      email: collector.email,
      firstName: collector.firstName,
      lastName: collector.lastName,
      signupPath: SignupPath.COLLECTOR,
      attribution: { first: tiktokSignup, last: tiktokSignup },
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

  const redMesa = await prisma.product.findFirst({ where: { title: "Red Mesa" } });
  if (redMesa) {
    await prisma.shippingQuoteRequest.create({
      data: {
        productId: redMesa.id,
        sellerProfileId: redMesa.sellerProfileId,
        buyerName: `${collector.firstName} ${collector.lastName}`,
        buyerEmail: collector.email,
        buyerId: collectorUser.id,
        postalCode: "92028",
        message: "Please quote white-glove delivery for this painting.",
        status: ShippingQuoteStatus.QUOTED,
        quotedAmountCents: 18_000,
        quotedAt: now,
        sellerNote: "Crated delivery to Fallbrook.",
      },
    });
  }

  const gallery = DEMO_PERSONAS.gallery;
  const northlightUser = await prisma.user.create({
    data: {
      cognitoSub: gallery.cognitoSub,
      email: gallery.email,
      firstName: gallery.firstName,
      lastName: gallery.lastName,
      signupPath: SignupPath.GALLERY,
      roles: { create: [{ role: Role.GALLERY }, { role: Role.SELLER }] },
      sellerProfile: {
        create: {
          slug: "northlight",
          story: "Northlight shows painting and photography from a downtown Los Angeles room.",
          approvalStatus: SellerApprovalStatus.APPROVED,
          payoutsEnabled: true,
          chargesEnabled: true,
          connectDetailsSubmitted: true,
          stripeConnectAccountId: "acct_demo_northlight",
          tradeDisclosureAcknowledgedAt: now,
          shipFromName: "Northlight Gallery",
          shipFromLine1: "120 Artisan Row",
          shipFromCity: "Los Angeles",
          shipFromState: "CA",
          shipFromPostalCode: "90012",
          shipFromCountry: "US",
          websiteUrl: "https://northlight.example",
        },
      },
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
          connectDetailsSubmitted: true,
          stripeConnectAccountId: "acct_demo_northlight",
          tradeDisclosureAcknowledgedAt: now,
          story: "Northlight shows painting and photography from a downtown Los Angeles room.",
          artists: {
            create: [
              {
                name: "Ines Moreau",
                slug: "ines-moreau",
                email: `ines.moreau@${DEMO_EMAIL_DOMAIN}`,
                approvalStatus: SellerApprovalStatus.APPROVED,
                photoUrl: "/demo/artists/ines-moreau.svg",
                bio: "Ines paints broad fields of color from a Los Angeles studio. Northlight has shown her work since 2019.",
              },
              {
                name: "Samir El-Sayed",
                slug: "samir-el-sayed",
                email: `samir.elsayed@${DEMO_EMAIL_DOMAIN}`,
                approvalStatus: SellerApprovalStatus.PENDING,
                bio: "Samir is under review. His photographs stay off the public roster until they are approved.",
              },
            ],
          },
        },
      },
    },
    include: { sellerProfile: true, galleryProfile: true },
  });
  if (!northlightUser.sellerProfile || !northlightUser.galleryProfile) {
    throw new Error("Northlight shop was not created.");
  }
  await prisma.galleryProfile.update({
    where: { id: northlightUser.galleryProfile.id },
    data: { sellerProfileId: northlightUser.sellerProfile.id },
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
  const designerUser = await prisma.user.create({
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
          projectTypes: ["residential", "hospitality"],
          approvalStatus: SellerApprovalStatus.APPROVED,
          foundingDesigner: true,
        },
      },
    },
    include: { tradeProfile: true },
  });
  if (designerUser.tradeProfile) {
    await seedTradeSamples(designerUser.id, designerUser.tradeProfile.id);
  }

  const openCall = {
    source: "instagram",
    medium: "social",
    campaign: "open-call",
    content: "apply",
    referrer: "https://www.instagram.com/",
  };
  await prisma.user.create({
    data: {
      cognitoSub: "demo:pending-artist",
      email: `river.quinn@${DEMO_EMAIL_DOMAIN}`,
      firstName: "River",
      lastName: "Quinn",
      signupPath: SignupPath.ARTIST,
      attribution: { first: openCall, last: openCall },
      roles: { create: { role: Role.SELLER } },
      sellerProfile: {
        create: {
          slug: "river-quinn",
          story: "River is applying with a first body of woodworking.",
          approvalStatus: SellerApprovalStatus.PENDING,
          attribution: { first: openCall, last: openCall },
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

  await seedApplicationQueue();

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

  await seedSocialLanding({
    productsByTitle,
    sellerIds,
    collectorId: collectorUser.id,
    now,
  });
  await seedDemoMessages();

  const counts = await Promise.all([
    prisma.user.count({ where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } } }),
    prisma.product.count(),
    prisma.product.count({ where: { soldAt: { not: null } } }),
    prisma.galleryProfile.count(),
    prisma.tradeProfile.count(),
    prisma.marketplaceApplication.count(),
  ]);
  console.log(
    `Demo seed ready. Accounts ${counts[0]}, listings ${counts[1]}, sold badges ${counts[2]}, galleries ${counts[3]}, trade ${counts[4]}, applications ${counts[5]}.`,
  );
  console.log("Role bar: Collector Maya Chen, Artist Amara Okonkwo, Gallery Northlight, Designer Elena Voss, Admin.");
  console.log(`Sold within 7 days: ${[...SOLD_TITLES].join(", ")}. Desert Collar stays on its listing page after that window.`);
  console.log("Shop the feed: /shop-the-feed");
}

function socialTouch(source: string, campaign: string, content: string, referrer: string) {
  const touch = { source, medium: "social", campaign, content, referrer };
  return { first: touch, last: touch };
}

async function seedSocialLanding(input: {
  productsByTitle: Map<string, { id: string; priceCents: number; shippingCostCents: number; sellerProfileId: string }>;
  sellerIds: Map<string, string>;
  collectorId: string;
  now: Date;
}) {
  const piece = input.productsByTitle.get("Desert Collar");
  const hoops = input.productsByTitle.get("River Hoops");
  const bottle = input.productsByTitle.get("Night Bottle");
  const bench = input.productsByTitle.get("Walnut Bench");
  const ochre = input.productsByTitle.get("Ochre Field");
  const amara = input.sellerIds.get("amara-okonkwo");
  if (!piece || !hoops || !bottle || !bench || !ochre || !amara) {
    throw new Error("Demo social seed is missing a listing or artist.");
  }

  const hours = (count: number) => new Date(input.now.getTime() - count * 60 * 60 * 1000);
  const tiles: Array<{
    image: string;
    platform: SocialPlatform;
    targetType: SocialTargetType;
    productId?: string;
    sellerProfileId?: string;
    categorySlug?: string;
    pinned?: boolean;
    hidden?: boolean;
    sortOrder?: number;
    createdAt: Date;
  }> = [
    {
      image: "/demo/works/river-hoops.svg",
      platform: SocialPlatform.INSTAGRAM,
      targetType: SocialTargetType.LISTING,
      productId: hoops.id,
      pinned: true,
      createdAt: hours(80),
    },
    {
      image: "/demo/works/desert-collar.svg",
      platform: SocialPlatform.TIKTOK,
      targetType: SocialTargetType.LISTING,
      productId: piece.id,
      createdAt: hours(2),
    },
    {
      image: "/demo/works/ochre-field.svg",
      platform: SocialPlatform.INSTAGRAM,
      targetType: SocialTargetType.LISTING,
      productId: ochre.id,
      createdAt: hours(20),
    },
    {
      image: "/demo/works/low-tide-carmine.svg",
      platform: SocialPlatform.INSTAGRAM,
      targetType: SocialTargetType.CATEGORY,
      categorySlug: "painting",
      createdAt: hours(30),
    },
    {
      image: "/demo/works/studio-window.svg",
      platform: SocialPlatform.TIKTOK,
      targetType: SocialTargetType.HOME,
      createdAt: hours(10),
    },
    {
      image: "/demo/works/night-bottle.svg",
      platform: SocialPlatform.PINTEREST,
      targetType: SocialTargetType.LISTING,
      productId: bottle.id,
      createdAt: hours(6),
    },
    {
      image: "/demo/works/walnut-bench.svg",
      platform: SocialPlatform.FACEBOOK,
      targetType: SocialTargetType.LISTING,
      productId: bench.id,
      hidden: true,
      createdAt: hours(4),
    },
  ];

  for (const tile of tiles) {
    await prisma.socialFeedPost.create({
      data: {
        imageUrl: tile.image,
        platform: tile.platform,
        targetType: tile.targetType,
        productId: tile.productId,
        sellerProfileId: tile.sellerProfileId,
        categorySlug: tile.categorySlug,
        pinned: tile.pinned ?? false,
        hidden: tile.hidden ?? false,
        sortOrder: tile.sortOrder ?? 0,
        createdAt: tile.createdAt,
      },
    });
  }

  await prisma.socialLink.createMany({
    data: [
      {
        code: "demojwl",
        targetType: SocialTargetType.LISTING,
        productId: piece.id,
        targetPath: `/products/${piece.id}`,
        platform: "instagram",
        medium: "social",
        campaign: "desert-collar",
        content: "listing",
      },
      {
        code: "demoamra",
        targetType: SocialTargetType.ARTIST,
        sellerProfileId: amara,
        targetPath: "/sellers/amara-okonkwo",
        platform: "instagram",
        medium: "social",
        campaign: "amara-okonkwo",
        content: "amara-okonkwo",
      },
      {
        code: "demopaint",
        targetType: SocialTargetType.CATEGORY,
        categorySlug: "painting",
        targetPath: "/browse/painting",
        platform: "tiktok",
        medium: "social",
        campaign: "painting",
        content: "painting",
      },
      {
        code: "demohome",
        targetType: SocialTargetType.HOME,
        targetPath: "/",
        platform: "instagram",
        medium: "social",
        campaign: "spring-edit",
        content: "home",
      },
    ],
  });

  const visits: Array<{ visitorId: string; path: string; source: string; campaign: string; content: string; referrer: string }> = [];
  for (let index = 0; index < 8; index += 1) {
    visits.push({
      visitorId: `demo-ig-${index}`,
      path: "/shop-the-feed",
      source: "instagram",
      campaign: "spring-edit",
      content: "feed",
      referrer: "https://www.instagram.com/",
    });
  }
  for (let index = 0; index < 4; index += 1) {
    visits.push({
      visitorId: `demo-tt-${index}`,
      path: "/sellers/mateo-alvarez",
      source: "tiktok",
      campaign: "studio-visit",
      content: "mateo-alvarez",
      referrer: "https://www.tiktok.com/",
    });
  }
  for (let index = 0; index < 5; index += 1) {
    visits.push({
      visitorId: `demo-dc-${index}`,
      path: `/products/${piece.id}`,
      source: "instagram",
      campaign: "desert-collar",
      content: "listing",
      referrer: "https://www.instagram.com/",
    });
  }
  visits.push({
    visitorId: "demo-apply-1",
    path: "/sell/signup",
    source: "instagram",
    campaign: "open-call",
    content: "apply",
    referrer: "https://www.instagram.com/",
  });
  await prisma.socialVisit.createMany({
    data: visits.map((visit) => ({ ...visit, medium: "social" })),
  });

  const fee = buyerServiceFeeCents(piece.priceCents);
  await prisma.order.create({
    data: {
      buyerId: input.collectorId,
      totalAmountCents: piece.priceCents + piece.shippingCostCents + fee,
      buyerServiceFeeCents: fee,
      cardLast4: "4242",
      attribution: socialTouch("instagram", "desert-collar", "listing", "https://www.instagram.com/"),
      items: {
        create: {
          productId: piece.id,
          sellerProfileId: piece.sellerProfileId,
          quantity: 1,
          unitPriceCents: piece.priceCents,
          listUnitPriceCents: piece.priceCents,
          shippingCostCents: piece.shippingCostCents,
        },
      },
    },
  });
}

async function seedDemoMessages() {
  const maya = await prisma.user.findUniqueOrThrow({
    where: { cognitoSub: DEMO_PERSONAS.collector.cognitoSub },
    include: { addresses: true },
  });
  const amara = await prisma.user.findUniqueOrThrow({
    where: { cognitoSub: DEMO_PERSONAS.artist.cognitoSub },
    include: { sellerProfile: true },
  });
  const elena = await prisma.user.findUniqueOrThrow({ where: { cognitoSub: DEMO_PERSONAS.designer.cognitoSub } });
  const hana = await prisma.user.findUniqueOrThrow({
    where: { email: `hana.sato@${DEMO_EMAIL_DOMAIN}` },
    include: { sellerProfile: true },
  });
  const jonah = await prisma.user.findUniqueOrThrow({
    where: { email: `jonah.reed@${DEMO_EMAIL_DOMAIN}` },
    include: { sellerProfile: true },
  });
  const saltRing = await prisma.product.findFirstOrThrow({
    where: { title: "Salt Ring", sellerProfileId: amara.sellerProfile?.id },
  });
  const highway = await prisma.product.findFirstOrThrow({
    where: { title: "Highway 84, Dusk", sellerProfileId: hana.sellerProfile?.id },
  });
  const cedar = await prisma.product.findFirstOrThrow({
    where: { title: "Cedar Box", sellerProfileId: jonah.sellerProfile?.id },
  });
  const ochre = await prisma.product.findFirst({ where: { title: "Ochre Field" } });
  const northlightShop = await prisma.galleryProfile.findUnique({
    where: { slug: "northlight" },
    select: { sellerProfileId: true },
  });
  const ines = await prisma.galleryArtist.findFirst({
    where: { name: "Ines Moreau", galleryProfile: { slug: "northlight" } },
  });
  if (!ochre || !ines || !northlightShop?.sellerProfileId) {
    throw new Error("Demo gallery work is missing Ochre Field, Ines Moreau, or the Northlight shop.");
  }
  const previousSellerId = ochre.sellerProfileId;
  await prisma.product.update({
    where: { id: ochre.id },
    data: {
      sellerProfileId: northlightShop.sellerProfileId,
      galleryArtistId: ines.id,
      marketingPriority: 1,
      description: "Ochre Field, painted by Ines Moreau and offered by Northlight Gallery.",
    },
  });
  const remaining = await prisma.product.findMany({
    where: { sellerProfileId: previousSellerId },
    orderBy: { marketingPriority: "asc" },
  });
  for (const [index, row] of remaining.entries()) {
    await prisma.product.update({ where: { id: row.id }, data: { marketingPriority: 1000 + index } });
  }
  for (const [index, row] of remaining.entries()) {
    await prisma.product.update({ where: { id: row.id }, data: { marketingPriority: index + 1 } });
  }
  if (!amara.sellerProfile || !hana.sellerProfile || !jonah.sellerProfile || !maya.addresses[0]) {
    throw new Error("Demo message seed is missing a shop or an address.");
  }

  const raw =
    "I love the Salt Ring. Please write me at maya at gmail dot com, or pay me on Venmo and buy direct.";
  const masked = maskMessage(raw, "pre_purchase");
  const maskedThread = await prisma.messageThread.create({
    data: {
      scopeKey: listingScopeKey(saltRing.id, maya.id),
      kind: "LISTING",
      productId: saltRing.id,
      buyerId: maya.id,
      counterpartyUserId: amara.id,
      sellerProfileId: amara.sellerProfile.id,
      tradeMember: false,
    },
  });
  const maskedMessage = await prisma.message.create({
    data: {
      threadId: maskedThread.id,
      senderId: maya.id,
      body: masked.body,
      originalBody: masked.originalBody,
      masked: masked.masked,
      maskNotice: masked.notice,
    },
  });
  if (masked.flagKinds.length > 0) {
    await prisma.messageFlag.createMany({
      data: masked.flagKinds.map((kind) => ({
        threadId: maskedThread.id,
        messageId: maskedMessage.id,
        kind,
        status: "OPEN" as const,
      })),
    });
  }
  await prisma.message.create({
    data: {
      threadId: maskedThread.id,
      senderId: amara.id,
      body: "Thank you for writing. The stone is Santa Fe turquoise, set in silver. I am glad to answer questions here.",
    },
  });

  const tradeThread = await prisma.messageThread.create({
    data: {
      scopeKey: listingScopeKey(highway.id, elena.id),
      kind: "LISTING",
      productId: highway.id,
      buyerId: elena.id,
      counterpartyUserId: hana.id,
      sellerProfileId: hana.sellerProfile.id,
      tradeMember: true,
      messages: {
        create: [
          {
            senderId: elena.id,
            body: "I am specifying Highway 84, Dusk for a residential project in San Francisco. Could you share the edition size and the paper?",
            attachments: {
              create: { storageKey: "/demo/works/highway-84-dusk.svg", contentType: "image/svg+xml" },
            },
          },
          {
            senderId: hana.id,
            body: "It is an edition of twelve, printed on cotton rag. I can prepare a larger size if the wall calls for it.",
          },
        ],
      },
    },
  });

  const fee = buyerServiceFeeCents(cedar.priceCents);
  const order = await prisma.order.create({
    data: {
      buyerId: maya.id,
      shippingAddressId: maya.addresses[0].id,
      shippingStatus: "PENDING_SHIPMENT",
      totalAmountCents: cedar.priceCents + cedar.shippingCostCents + fee,
      buyerServiceFeeCents: fee,
      stripePaymentId: "demo_message_order",
      cardLast4: "4242",
      items: {
        create: {
          productId: cedar.id,
          sellerProfileId: jonah.sellerProfile.id,
          quantity: 1,
          unitPriceCents: cedar.priceCents,
          listUnitPriceCents: cedar.priceCents,
          shippingCostCents: cedar.shippingCostCents,
          fulfillmentMethod: "SHIP",
          shippingStatus: "PENDING_SHIPMENT",
        },
      },
    },
  });
  await prisma.messageThread.create({
    data: {
      scopeKey: orderScopeKey(order.id, jonah.id),
      kind: "ORDER",
      orderId: order.id,
      productId: cedar.id,
      buyerId: maya.id,
      counterpartyUserId: jonah.id,
      sellerProfileId: jonah.sellerProfile.id,
      tradeMember: false,
      messages: {
        create: [
          {
            senderId: maya.id,
            body: "Please use the shipping address on the order. A note on the box is welcome.",
          },
          {
            senderId: jonah.id,
            body: "I will pack the Cedar Box this week and leave tracking in this thread.",
          },
        ],
      },
    },
  });

  console.log(
    `Demo messages: masked listing ${saltRing.id}, trade thread ${tradeThread.id}, order ${order.id}.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
