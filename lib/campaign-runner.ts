// Daily campaign send. The route refuses to call this unless
// EMAIL_CAMPAIGNS_ENABLED is exactly "true". Per-recipient rows stop a second
// run from sending the same letter again.

import { Prisma } from "@prisma/client";

import { addonCycleConfig, addonEmailDue, addonOfferings, upcomingAddonCycle } from "@/lib/addon-cycle";
import { featuredSellersLetter, type FeaturedSellerCard } from "@/lib/campaign-email";
import { addonWindowLetter } from "@/lib/campaign-email";
import { featuredDigestConfig, featuredDigestDue, featuredWeekKey } from "@/lib/campaign-schedule";
import { CAMPAIGN_FROM_EMAIL } from "@/lib/email-brand";
import { sellerDisplayName } from "@/lib/format";
import { newUnsubscribeToken, preferencesUrl, unsubscribeUrl } from "@/lib/newsletter";
import { sendHtmlEmail } from "@/lib/order-email";
import { prisma } from "@/lib/prisma";
import { GOOD_LISTING_STATUSES } from "@/lib/seller-billing";
import { getSiteUrl } from "@/lib/site-url";

export interface CampaignRunResult {
  addon: { kind: string | null; cycleKey: string | null; sent: number; failed: number };
  featured: { weekKey: string | null; sent: number; failed: number; reason?: string };
}

function publicImage(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("https://") || url.startsWith("http://")) return url;
  return null;
}

export function shortenBlurb(value: string): string {
  const flat = value.replace(/\s+/g, " ").trim();
  if (flat.length <= 180) return flat;
  const cut = flat.slice(0, 177);
  const space = cut.lastIndexOf(" ");
  return `${(space > 80 ? cut.slice(0, space) : cut).trim()}…`;
}

async function claimDelivery(kind: string, cycleKey: string, recipient: string): Promise<boolean> {
  try {
    await prisma.campaignDelivery.create({
      data: { kind, cycleKey, recipient: recipient.toLowerCase() },
    });
    return true;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
    throw err;
  }
}

async function releaseDelivery(kind: string, cycleKey: string, recipient: string): Promise<void> {
  await prisma.campaignDelivery.deleteMany({
    where: { kind, cycleKey, recipient: recipient.toLowerCase() },
  });
}

async function deliver(input: {
  kind: string;
  cycleKey: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
}): Promise<"sent" | "failed" | "duplicate"> {
  const claimed = await claimDelivery(input.kind, input.cycleKey, input.to);
  if (!claimed) return "duplicate";
  const result = await sendHtmlEmail({
    to: input.to,
    from: CAMPAIGN_FROM_EMAIL,
    subject: input.subject,
    html: input.html,
    text: input.text,
    unsubscribeUrl: input.unsubscribeUrl,
  });
  if (result !== "sent") {
    await releaseDelivery(input.kind, input.cycleKey, input.to);
    return "failed";
  }
  return "sent";
}

export async function runEmailCampaigns(now = new Date()): Promise<CampaignRunResult> {
  const siteUrl = getSiteUrl();
  const logoUrl = `${siteUrl}/brand/lockup.webp`;
  const result: CampaignRunResult = {
    addon: { kind: null, cycleKey: null, sent: 0, failed: 0 },
    featured: { weekKey: null, sent: 0, failed: 0 },
  };

  if (!process.env.SES_FROM_EMAIL?.trim()) {
    result.addon.kind = "skipped";
    result.featured.reason = "SES_FROM_EMAIL unset";
    return result;
  }

  const cycleConfig = addonCycleConfig();
  const cycle = upcomingAddonCycle(now, cycleConfig);
  const openSent =
    (await prisma.campaignDelivery.count({
      where: { kind: "addon_window_open", cycleKey: cycle.cycleKey },
    })) > 0;
  const addonKind = addonEmailDue(now, cycleConfig, { open: openSent, lastChance: false });
  result.addon.kind = addonKind;
  result.addon.cycleKey = cycle.cycleKey;
  if (addonKind) {
    const sellers = await prisma.sellerProfile.findMany({
      where: {
        approvalStatus: "APPROVED",
        campaignOptOut: false,
        subscription: { status: { in: [...GOOD_LISTING_STATUSES] } },
      },
      select: { id: true, campaignUnsubscribeToken: true, user: { select: { email: true } } },
    });
    const kind = addonKind === "open" ? "addon_window_open" : "addon_window_last_chance";
    for (const seller of sellers) {
      const email = seller.user.email.trim();
      if (!email) continue;
      let token = seller.campaignUnsubscribeToken;
      if (!token) {
        token = newUnsubscribeToken();
        await prisma.sellerProfile.update({
          where: { id: seller.id },
          data: { campaignUnsubscribeToken: token },
        });
      }
      const letter = addonWindowLetter({
        kind: addonKind,
        cycle,
        offerings: addonOfferings(),
        chooseUrl: `${siteUrl}/sell/marketing`,
        unsubscribeUrl: unsubscribeUrl(siteUrl, token),
        preferencesUrl: preferencesUrl(siteUrl, token),
        logoUrl,
      });
      const outcome = await deliver({
        kind,
        cycleKey: cycle.cycleKey,
        to: email,
        subject: letter.subject,
        html: letter.html,
        text: letter.text,
        unsubscribeUrl: unsubscribeUrl(siteUrl, token),
      });
      if (outcome === "sent") result.addon.sent += 1;
      if (outcome === "failed") result.addon.failed += 1;
    }
  }

  const digestConfig = featuredDigestConfig();
  if (featuredDigestDue(now, digestConfig, false)) {
    const weekKey = featuredWeekKey(now, digestConfig);
    result.featured.weekKey = weekKey;
    const period = await prisma.placementPeriod.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { startsAt: "desc" },
    });
    if (!period) {
      result.featured.reason = "no active placement period";
      return result;
    }
    const sellers = await featuredCardsForPeriod(period.id, siteUrl);
    if (sellers.length === 0) {
      result.featured.reason = "no featured sellers";
      return result;
    }
    const subscribers = await prisma.newsletterSubscriber.findMany({
      where: { optedIn: true },
      select: { email: true, unsubscribeToken: true },
    });
    const weekLabel = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(new Date(`${weekKey}T00:00:00.000Z`));
    for (const subscriber of subscribers) {
      // Artist of the Week is omitted until that model exists.
      const letter = featuredSellersLetter({
        weekLabel,
        sellers,
        artistOfTheWeek: null,
        unsubscribeUrl: unsubscribeUrl(siteUrl, subscriber.unsubscribeToken),
        preferencesUrl: preferencesUrl(siteUrl, subscriber.unsubscribeToken),
        logoUrl,
      });
      const outcome = await deliver({
        kind: "featured_weekly",
        cycleKey: weekKey,
        to: subscriber.email,
        subject: letter.subject,
        html: letter.html,
        text: letter.text,
        unsubscribeUrl: unsubscribeUrl(siteUrl, subscriber.unsubscribeToken),
      });
      if (outcome === "sent") result.featured.sent += 1;
      if (outcome === "failed") result.featured.failed += 1;
    }
  }

  return result;
}

async function featuredCardsForPeriod(periodId: string, siteUrl: string): Promise<FeaturedSellerCard[]> {
  const includeSeller = {
    sellerProfile: {
      select: {
        id: true,
        slug: true,
        story: true,
        user: { select: { firstName: true, lastName: true, email: true } },
        products: {
          take: 1,
          orderBy: { marketingPriority: "asc" as const },
          select: {
            title: true,
            description: true,
            photos: { take: 1, orderBy: { position: "asc" as const }, select: { url: true } },
          },
        },
      },
    },
  };
  const [winners, purchases] = await Promise.all([
    prisma.lotteryWinner.findMany({
      where: { periodId },
      include: { category: { select: { name: true } }, ...includeSeller },
    }),
    prisma.featuredSlotPurchase.findMany({
      where: { periodId },
      include: { category: { select: { name: true } }, ...includeSeller },
    }),
  ]);

  const ranked: { score: number; card: FeaturedSellerCard; sellerId: string }[] = [];
  for (const winner of winners) {
    ranked.push({
      sellerId: winner.sellerProfileId,
      score: placeScore(winner.pageType, winner.rank),
      card: cardFromSeller(winner.sellerProfile, placeName(winner.pageType, winner.category?.name ?? null), siteUrl),
    });
  }
  for (const purchase of purchases) {
    ranked.push({
      sellerId: purchase.sellerProfileId,
      score: placeScore(purchase.pageType, 40),
      card: cardFromSeller(purchase.sellerProfile, placeName(purchase.pageType, purchase.category?.name ?? null), siteUrl),
    });
  }
  ranked.sort((a, b) => a.score - b.score);
  const seen = new Set<string>();
  const cards: FeaturedSellerCard[] = [];
  for (const row of ranked) {
    if (seen.has(row.sellerId)) continue;
    seen.add(row.sellerId);
    cards.push(row.card);
    if (cards.length >= 6) break;
  }
  return cards;
}

function placeScore(pageType: string, rank: number): number {
  if (pageType === "HOME") return rank;
  if (pageType === "CATEGORY") return 100 + rank;
  return 200 + rank;
}

function placeName(pageType: string, categoryName: string | null): string {
  if (pageType === "HOME") return "Homepage";
  if (pageType === "CATEGORY") return categoryName ? `${categoryName} highlight` : "Category highlight";
  return categoryName ? `${categoryName} highlight` : "Subcategory highlight";
}

function cardFromSeller(
  seller: {
    slug: string;
    story: string | null;
    user: { firstName: string | null; lastName: string | null; email: string };
    products: { title: string; description: string; photos: { url: string }[] }[];
  },
  place: string,
  siteUrl: string,
): FeaturedSellerCard {
  const product = seller.products[0] ?? null;
  const blurbSource = seller.story?.trim() || product?.description?.trim() || product?.title || "Independent work, made by hand.";
  return {
    name: sellerDisplayName(seller),
    blurb: shortenBlurb(blurbSource),
    href: `${siteUrl}/sellers/${seller.slug}`,
    imageUrl: publicImage(product?.photos[0]?.url),
    place,
  };
}
