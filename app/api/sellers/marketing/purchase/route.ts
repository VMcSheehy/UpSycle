// Starts a Stripe Checkout Session for a seller buying one of the 20 paid
// "Highlighted" placement slots for a given PlacementPeriod/page/category
// (Prompts/product_layout.md). Mirrors app/api/checkout/route.ts's
// create-session-now / write-the-row-in-the-webhook split: we never write a
// FeaturedSlotPurchase here, only after Stripe confirms the charge
// (app/api/webhooks/stripe/route.ts). Purchasing is open to any seller tier
// — only the free lottery entrant pools are tier-restricted, which doesn't
// apply here.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import type { PlacementPageType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { placementSlotPriceCents } from "@/lib/placement";
import { loadCapacityHolds } from "@/lib/placement-booking";
import { addonCycleConfig } from "@/lib/addon-cycle";
import {
  bookingCoversWeek,
  fourWeekWindow,
  isPaidPlacementTerm,
  placementLookupKey,
  reserveDecision,
  weekKey,
  type PaidPlacementTerm,
} from "@/lib/placement-terms";
import { PAID_SLOT_COUNT } from "@/lib/placement";
import { getStripeClient } from "@/lib/stripe";
import { randomIntegrationSuffix } from "@/lib/seller-billing";
import { getSiteUrl } from "@/lib/site-url";
import { monthKeyFromDate } from "@/lib/top-artist-rotation";

interface PurchaseBody {
  periodId?: string;
  pageType?: string;
  categoryId?: string | null;
  term?: string;
}

const VALID_PAGE_TYPES: PlacementPageType[] = ["HOME", "CATEGORY", "SUBCATEGORY"];

export async function POST(request: NextRequest) {
  const auth = await resolveSellerAuth();
  if (!auth.ok) {
    return sellerAuthErrorResponse(auth.failure);
  }
  const { sellerProfileId, email } = auth.seller;

  let body: PurchaseBody;
  try {
    body = (await request.json()) as PurchaseBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { periodId } = body;
  const pageType = body.pageType as PlacementPageType | undefined;
  const categoryId = body.categoryId ?? null;
  const term = body.term as PaidPlacementTerm | undefined;

  if (!periodId || !pageType || !VALID_PAGE_TYPES.includes(pageType)) {
    return NextResponse.json({ error: "Missing or invalid periodId/pageType." }, { status: 400 });
  }
  if (!isPaidPlacementTerm(term)) {
    return NextResponse.json({ error: "Choose a one-week or four-week spot." }, { status: 400 });
  }
  if ((pageType === "CATEGORY" || pageType === "SUBCATEGORY") && !categoryId) {
    return NextResponse.json({ error: "categoryId is required for that page type." }, { status: 400 });
  }
  if (pageType === "HOME" && categoryId) {
    return NextResponse.json({ error: "HOME slots don't take a categoryId." }, { status: 400 });
  }

  const period = await prisma.placementPeriod.findUnique({ where: { id: periodId } });
  if (!period) {
    return NextResponse.json({ error: "That placement period could not be found." }, { status: 404 });
  }
  if (period.status !== "PENDING") {
    return NextResponse.json(
      { error: "The purchase window for that period has closed." },
      { status: 409 },
    );
  }

  // The seller must actually have something to show on that page: >=1
  // Product directly in the category (SUBCATEGORY) or in the category/one
  // of its children (CATEGORY) — products are always filed under a leaf
  // category (see app/(seller)/sell/products/new/page.tsx), so a top-level
  // CATEGORY purchase is validated via the child relation.
  if (pageType === "SUBCATEGORY") {
    const count = await prisma.product.count({ where: { sellerProfileId, categoryId: categoryId! } });
    if (count === 0) {
      return NextResponse.json(
        { error: "You don't have any products listed in that sub-category." },
        { status: 403 },
      );
    }
  } else if (pageType === "CATEGORY") {
    const count = await prisma.product.count({
      where: { sellerProfileId, category: { OR: [{ id: categoryId! }, { parentId: categoryId! }] } },
    });
    if (count === 0) {
      return NextResponse.json(
        { error: "You don't have any products listed in that category." },
        { status: 403 },
      );
    }
  }

  const weeklyKey = weekKey(period.startsAt);
  const cycleWindow = fourWeekWindow(period.startsAt, addonCycleConfig());
  const weekStarts = term === "WEEK" ? [weeklyKey] : cycleWindow.weekStarts;
  if (term === "CYCLE" && !cycleWindow.open) {
    return NextResponse.json(
      { error: cycleWindow.reason ?? "Four-week spots are not open for this week." },
      { status: 409 },
    );
  }

  // One placement per page for each covered week. The webhook checks again.
  const [existingWin, existingPurchase, holds, includedHome] = await Promise.all([
    prisma.lotteryWinner.findFirst({
      where: { periodId, pageType, categoryId, sellerProfileId },
    }),
    prisma.featuredSlotPurchase.findFirst({
      where: { periodId, pageType, categoryId, sellerProfileId },
    }),
    loadCapacityHolds(pageType, categoryId, weekStarts),
    pageType === "HOME"
      ? prisma.placementBooking.findFirst({
          where: {
            sellerProfileId,
            term: "INCLUDED",
            pageType: "HOME",
            monthKey: monthKeyFromDate(period.startsAt),
          },
        })
      : Promise.resolve(null),
  ]);
  if (existingWin || existingPurchase) {
    return NextResponse.json(
      { error: "You're already featured here this week." },
      { status: 409 },
    );
  }
  if (
    includedHome &&
    includedHome.startsAt &&
    bookingCoversWeek(includedHome.startsAt, includedHome.weekCount, period.startsAt)
  ) {
    return NextResponse.json(
      { error: "Your included homepage week is already that week. Buy a paid spot on a different week." },
      { status: 409 },
    );
  }
  const decision = reserveDecision({
    capacity: PAID_SLOT_COUNT,
    holds,
    sellerId: sellerProfileId,
    weekStarts,
  });
  if (decision === "already") {
    return NextResponse.json({ error: "You're already featured here for one of those weeks." }, { status: 409 });
  }
  if (decision === "full") {
    return NextResponse.json({ error: "Those weeks do not have an open spot." }, { status: 409 });
  }

  const stripe = getStripeClient();
  const priceCents = placementSlotPriceCents(pageType, term);
  const lookupKey = placementLookupKey(pageType, term);
  let priceId: string;
  try {
    const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price || price.unit_amount !== priceCents) {
      throw new Error(`No Stripe price for ${lookupKey} at ${priceCents} cents.`);
    }
    priceId = price.id;
  } catch (err) {
    console.error("Placement price lookup failed", err);
    return NextResponse.json(
      { error: "That placement price is not available yet. Ask us to run the Stripe setup script in test mode." },
      { status: 503 },
    );
  }

  const metadata = {
    kind: "placement_slot",
    periodId,
    pageType,
    categoryId: categoryId ?? "",
    sellerProfileId,
    term,
    lookupKey,
  };

  let siteUrl: string;
  try {
    siteUrl = getSiteUrl();
  } catch (err) {
    console.error("Featured-slot checkout refused because SITE_URL is not configured", err);
    return NextResponse.json(
      { error: "Payments are temporarily unavailable. Please try again shortly." },
      { status: 503 },
    );
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      integration_identifier: `upsycle_placement_${randomIntegrationSuffix()}`,
      customer_email: email,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata,
      payment_intent_data: { metadata },
      success_url: `${siteUrl}/sell/marketing`,
      cancel_url: `${siteUrl}/sell/marketing`,
    });

    if (!session.url) {
      throw new Error("Stripe did not return a Checkout Session URL.");
    }

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Failed to create Stripe Checkout Session for placement slot:", err);
    return NextResponse.json(
      { error: "Payments are temporarily unavailable. Please try again shortly." },
      { status: 502 },
    );
  }
}
