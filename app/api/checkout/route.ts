// Starts a Stripe Checkout Session for the buyer's cart.
//
// ─── Stripe Connect / payout approach (documented tradeoff) ───────────────
// The issue scope is "Cart and checkout via Stripe Connect," but a cart can
// span multiple sellers, and Stripe Connect's clean per-seller payment
// splitting (destination charges / `transfer_data`) only works for a
// *single* connected account per charge. Splitting one multi-seller cart
// across N destination charges would mean N separate Checkout
// Sessions/PaymentIntents for what the buyer experiences as one order and
// one card charge — a materially bigger scope than an MVP checkout pass,
// and connected accounts aren't onboarded yet anyway (no seller has a
// Stripe Connect account id — that field doesn't even exist on
// SellerProfile yet).
//
// For this pass we do the simpler thing and say so explicitly: ONE Stripe
// Checkout Session per order, charged entirely to the platform's own Stripe
// account (no `transfer_data`/`application_fee_amount`, no connected
// accounts involved). Seller payout is NOT automated here — it's a
// documented follow-up (Stripe Connect Express accounts + either scheduled
// transfers or the "separate charges and transfers" pattern once sellers
// have onboarded). This keeps a single buyer-facing Order/charge while
// deferring the harder multi-account money-movement problem instead of
// silently half-implementing it.
//
// Buyers are charged the item price, a banded buyer service fee on that
// item subtotal, and shipping. The fee is computed here. A fee sent by the
// browser is ignored. An approved trade account pays the trade price, pays
// no buyer service fee, and may attach an open concierge project. That adds
// a concierge line on the discounted subtotal, before shipping. The buyer
// pays shipping. Payment is card or Stripe Checkout, up front.
//
// Shipping, insurance, the buyer service fee, and the concierge fee stay
// with UpSycle. Checkout does not set transfer_data or application_fee_amount.
// After payment, a Stripe test-mode Connect transfer sends the seller's net
// (lib/platform-settlement.ts). On a trade order that net is the trade price
// minus the 10% commission. Regular sales transfer the full item price.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { guestCheckoutDecision, isGuestEmail } from "@/lib/guest-buyer";
import { fulfillDemoCheckout } from "@/lib/demo-checkout";
import { demoStripeKeyMode, isDemoMode } from "@/lib/demo-mode";
import { getStripeClient } from "@/lib/stripe";
import { getSiteUrl } from "@/lib/site-url";
import { creditFromListing } from "@/lib/gallery-roster";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import {
  applyCheckoutShipping,
  isQuoteOnlyShipping,
  parseShippingMarkup,
  stripeShippingLines,
  type ServiceLevel,
} from "@/lib/shipping";
import { buyerServiceFeeCents, BUYER_FEE_LABEL, itemSubtotalCents } from "@/lib/buyer-fee";
import { isConciergeProjectType } from "@/lib/art-forms";
import { CONCIERGE_FEE_LABEL, tradeChargeTerms, tradeCheckoutExempt, tradeHoldEligible, tradeProIsActive } from "@/lib/trade-program";
import { cartPaymentIntentData } from "@/lib/trade-checkout";
import { conciergeFeeOnSubtotal, priceTradeLine } from "@/lib/trade-pricing";
import { orderTotalCents, type StoredCartLine } from "@/lib/stored-cart";
import { getTrackingProvider } from "@/lib/tracking-provider";
import { MAX_CART_LINES, MAX_QUANTITY_PER_LINE, type CheckoutCartItem } from "@/lib/cart";
import { randomIntegrationSuffix } from "@/lib/seller-billing";
import { attributionForWrite } from "@/lib/attribution-request";

interface CheckoutBody {
  items?: CheckoutCartItem[];
  shippingAddressId?: string;
  shipments?: Array<{ productId?: string; sellerProfileId?: string; rateId?: string; insured?: boolean }>;
  // Present only so a tampered client can be ignored. The fee is computed below.
  buyerServiceFeeCents?: number;
  guest?: { email?: string; firstName?: string; lastName?: string };
  conciergeProjectId?: string;
  newAddress?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
}

export async function POST(request: NextRequest) {
  let body: CheckoutBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const attribution = await attributionForWrite();
  let user = await getCurrentUser();
  if (!user) {
    const email = body.guest?.email?.trim().toLowerCase() ?? "";
    if (!isGuestEmail(email)) {
      return NextResponse.json({ error: "Enter your email to check out, or sign in." }, { status: 401 });
    }
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, cognitoSub: true } });
    const decision = guestCheckoutDecision(existing);
    if (decision === "sign-in") {
      return NextResponse.json({ error: "That email already has an account. Please sign in." }, { status: 409 });
    }
    if (decision === "reuse" && existing) {
      user = await prisma.user.findUnique({ where: { id: existing.id } });
    } else {
      user = await prisma.user.create({
        data: {
          email,
          cognitoSub: `guest:${crypto.randomUUID()}`,
          firstName: body.guest?.firstName?.trim() || null,
          lastName: body.guest?.lastName?.trim() || null,
          roles: { create: { role: "BUYER" } },
          ...(attribution ? { attribution } : {}),
        },
      });
    }
  }
  if (!user) {
    return NextResponse.json({ error: "Please sign in to check out." }, { status: 401 });
  }

  const items = Array.isArray(body.items) ? body.items : [];
  const shippingAddressId = body.shippingAddressId;

  if (items.length === 0) {
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  }
  if (items.length > MAX_CART_LINES) {
    return NextResponse.json(
      { error: `A cart can hold at most ${MAX_CART_LINES} items.` },
      { status: 400 },
    );
  }

  const merged = new Map<string, CheckoutCartItem>();
  for (const item of items) {
    if (!item || typeof item.productId !== "string") continue;
    const previous = merged.get(item.productId);
    const quantity = Math.floor(item.quantity) + (previous ? Math.floor(previous.quantity) : 0);
    merged.set(item.productId, {
      productId: item.productId,
      quantity,
      fulfillmentMethod: item.fulfillmentMethod ?? previous?.fulfillmentMethod,
    });
  }
  if (merged.size > MAX_CART_LINES) {
    return NextResponse.json(
      { error: `A cart can hold at most ${MAX_CART_LINES} items.` },
      { status: 400 },
    );
  }

  const tradeProfile = await prisma.tradeProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      approvalStatus: true,
      foundingDesigner: true,
      tradeProFreeUntil: true,
      tradeProPaidUntil: true,
    },
  });
  const tradeOrder = tradeCheckoutExempt(tradeProfile);

  const productIds = [...merged.keys()];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: {
      galleryArtist: {
        select: {
          name: true,
          slug: true,
          approvalStatus: true,
          galleryProfile: { select: { galleryName: true, slug: true } },
        },
      },
      sellerProfile: {
        select: {
          id: true,
          slug: true,
          approvalStatus: true,
          payoutsEnabled: true,
          shipFromLine1: true,
          shipFromCity: true,
          shipFromState: true,
          shipFromPostalCode: true,
          subscription: { select: listingSubscriptionSelect },
          galleryShop: {
            select: { applicationStatus: true, billingStatus: true, galleryName: true, slug: true },
          },
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const validatedLines: StoredCartLine[] = [];
  for (const item of merged.values()) {
    const product = byId.get(item.productId);
    const quantity = Math.floor(item.quantity);

    if (!product || !sellerListingsArePublic(product.sellerProfile)) {
      return NextResponse.json(
        { error: "One of the items in your cart is no longer available. Please review your cart." },
        { status: 409 },
      );
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY_PER_LINE) {
      return NextResponse.json({ error: `Invalid quantity for "${product.title}".` }, { status: 400 });
    }
    if (product.inventoryCount < quantity) {
      return NextResponse.json(
        {
          error:
            product.inventoryCount > 0
              ? `Only ${product.inventoryCount} left of "${product.title}" — please reduce the quantity.`
              : `"${product.title}" is sold.`,
        },
        { status: 409 },
      );
    }

    const requestedFulfillment = item.fulfillmentMethod === "PICKUP" ? "PICKUP" : "SHIP";
    if (requestedFulfillment === "PICKUP" && !product.offersLocalPickup) {
      return NextResponse.json(
        { error: `Local pickup is not available for "${product.title}".` },
        { status: 400 },
      );
    }

    const priced = priceTradeLine({
      listUnitPriceCents: product.priceCents,
      quantity,
      tradeOrder,
      tradeDiscountEnabled: product.tradeDiscountEnabled,
      tradeDiscountPercent: product.tradeDiscountPercent,
    });
    const credit = creditFromListing({
      sellerProfileId: product.sellerProfileId,
      sellerProfile: product.sellerProfile,
      galleryArtist: product.galleryArtist,
    });
    validatedLines.push({
      productId: product.id,
      quantity,
      unitPriceCents: priced.unitPriceCents,
      listUnitPriceCents: priced.listUnitPriceCents,
      commissionCents: priced.commissionCents,
      tradeDiscountPercent: tradeOrder && product.tradeDiscountEnabled ? product.tradeDiscountPercent : 0,
      shippingCostCents: 0,
      sellerProfileId: credit.payoutSellerProfileId,
      title: product.title,
      fulfillmentMethod: requestedFulfillment,
      artistCreditName: credit.representedByName ? credit.creatorName : null,
      galleryCreditName: credit.representedByName,
    });
  }

  const quoteRows = await prisma.shippingQuote.findMany({
    where: { buyerId: user.id, productId: { in: productIds }, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  const seenQuotes = new Set<string>();
  const quotes = quoteRows.flatMap((row) => {
    if (!row.productId || seenQuotes.has(row.productId) || !Array.isArray(row.ratesJson)) return [];
    seenQuotes.add(row.productId);
    const rates = row.ratesJson.flatMap((rate) => {
      if (!rate || typeof rate !== "object") return [];
      const entry = rate as { id?: string; carrier?: string; service?: string; labelCostCents?: number; deliveryDays?: number | null };
      if (!entry.id || !entry.carrier || !entry.service || !Number.isInteger(entry.labelCostCents)) return [];
      return [{ id: entry.id, carrier: entry.carrier, service: entry.service, labelCostCents: entry.labelCostCents as number, deliveryDays: entry.deliveryDays ?? null }];
    });
    return [{ productId: row.productId, sellerProfileId: row.sellerProfileId, easypostShipmentId: row.easypostShipmentId, rates }];
  });
  const quoteRequests = await prisma.shippingQuoteRequest.findMany({
    where: {
      productId: { in: productIds },
      status: "QUOTED",
      OR: [{ buyerId: user.id }, { buyerEmail: user.email }],
    },
    orderBy: { quotedAt: "desc" },
  });

  const priced = applyCheckoutShipping({
    liveRatesEnabled: getTrackingProvider() !== null,
    markup: parseShippingMarkup(process.env.SHIPPING_MARKUP),
    selections: (body.shipments ?? []).flatMap((selection) =>
      selection.productId ? [{ productId: selection.productId, rateId: selection.rateId, insured: selection.insured }] : [],
    ),
    quotes,
    lines: validatedLines.map((line) => {
      const product = byId.get(line.productId)!;
      const accepted = quoteRequests.find((quote) => quote.productId === line.productId);
      const serviceLevel: ServiceLevel = product.serviceLevel === "EXPEDITED" ? "expedited" : "ground";
      return {
        productId: line.productId,
        sellerProfileId: line.sellerProfileId,
        sellerName: creditFromListing({
          sellerProfileId: product.sellerProfileId,
          sellerProfile: product.sellerProfile,
          galleryArtist: product.galleryArtist,
        }).line,
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
        fulfillment: line.fulfillmentMethod,
        whiteGlove: isQuoteOnlyShipping(product),
        quotedShippingCents: line.fulfillmentMethod === "PICKUP" ? null : (accepted?.quotedAmountCents ?? null),
        insuranceRequired: product.insuranceRequired,
        signatureRequired: product.signatureRequired,
        handlingDays: product.handlingDays,
        allowedCarriers: product.allowedCarriers,
        serviceLevel,
      };
    }),
  });
  if (!priced.ok) {
    return NextResponse.json({ error: priced.error }, { status: 409 });
  }
  for (const line of validatedLines) {
    line.shippingCostCents = priced.shippingByProduct[line.productId] ?? 0;
  }

  const needsAddress = validatedLines.some((l) => l.fulfillmentMethod === "SHIP");
  let address: { id: string } | null = null;
  if (needsAddress) {
    const draft = body.newAddress;
    const line1 = draft?.line1?.trim() ?? "";
    const city = draft?.city?.trim() ?? "";
    const state = draft?.state?.trim() ?? "";
    const postalCode = draft?.postalCode?.trim() ?? "";
    if (line1 && city && state && postalCode) {
      address = await prisma.address.create({
        data: {
          userId: user.id,
          line1,
          line2: draft?.line2?.trim() || null,
          city,
          state,
          postalCode,
          country: draft?.country?.trim() || "US",
          isDefault: true,
        },
      });
    } else if (shippingAddressId) {
      address = await prisma.address.findFirst({
        where: { id: shippingAddressId, userId: user.id },
      });
    }
    if (!address) {
      return NextResponse.json({ error: "Enter a shipping address to continue." }, { status: 400 });
    }
  }

  let siteUrl: string;
  try {
    siteUrl = getSiteUrl();
  } catch (err) {
    console.error("Checkout refused because SITE_URL is not configured", err);
    return NextResponse.json(
      { error: "Payments are temporarily unavailable. Please try again shortly." },
      { status: 503 },
    );
  }

  const goodsCents = itemSubtotalCents(validatedLines);
  const serviceFeeCents = buyerServiceFeeCents(goodsCents, { tradeOrder });
  let conciergeProjectId: string | null = null;
  let conciergeFeeCents = 0;
  const requestedProject = body.conciergeProjectId?.trim() ?? "";
  if (requestedProject) {
    if (!tradeOrder || !tradeProfile) {
      return NextResponse.json(
        { error: "Concierge projects are available to approved trade accounts." },
        { status: 403 },
      );
    }
    const project = await prisma.conciergeProject.findFirst({
      where: { id: requestedProject, tradeProfileId: tradeProfile.id, status: "OPEN" },
    });
    if (!project || !isConciergeProjectType(project.projectType)) {
      return NextResponse.json(
        { error: "Choose an open hospitality or commercial concierge project." },
        { status: 400 },
      );
    }
    conciergeProjectId = project.id;
    conciergeFeeCents = conciergeFeeOnSubtotal(goodsCents);
  }
  const shippingCents = validatedLines.reduce((sum, line) => sum + line.shippingCostCents, 0);
  const terms = tradeChargeTerms({ goodsCents, shippingCents, conciergeFeeCents, netDays: null });
  if (!terms.ok) {
    return NextResponse.json({ error: terms.error }, { status: 400 });
  }
  const totalAmountCents = orderTotalCents(validatedLines) + serviceFeeCents + conciergeFeeCents;
  const hold = tradeHoldEligible({
    tradeOrder,
    tradeProActive: tradeProfile ? tradeProIsActive(tradeProfile) : false,
  });
  if (hold && terms.amountCents + serviceFeeCents !== totalAmountCents) {
    return NextResponse.json(
      { error: "Trade orders are paid in full, including carrier shipping, before the work ships." },
      { status: 409 },
    );
  }
  const pending = await prisma.pendingCheckout.create({
    data: {
      buyerId: user.id,
      shippingAddressId: address?.id ?? null,
      totalAmountCents,
      buyerServiceFeeCents: serviceFeeCents,
      tradeOrder,
      conciergeProjectId,
      conciergeFeeCents,
      linesJson: validatedLines as unknown as Prisma.InputJsonValue,
      shipmentsJson: priced.shipments as unknown as Prisma.InputJsonValue,
      ...(attribution ? { attribution } : {}),
    },
  });

  if (isDemoMode()) {
    const stripeMode = demoStripeKeyMode();
    if (stripeMode === "live") {
      return NextResponse.json({ error: "Demo mode refuses a live Stripe key." }, { status: 403 });
    }
    if (stripeMode === "missing") {
      const orderId = await fulfillDemoCheckout(pending.id);
      if (!orderId) {
        return NextResponse.json(
          { error: "This preview could not record the order. Please try another piece." },
          { status: 409 },
        );
      }
      return NextResponse.json({ url: `${siteUrl}/checkout/success?demo_order=${orderId}` });
    }
  }

  const stripe = getStripeClient();
  const lineItems: Array<{
    price_data: {
      currency: string;
      unit_amount: number;
      product_data: { name: string };
    };
    quantity: number;
  }> = [];

  for (const line of validatedLines) {
    lineItems.push({
      price_data: {
        currency: "usd",
        unit_amount: line.unitPriceCents,
        product_data: { name: line.title },
      },
      quantity: line.quantity,
    });
  }
  if (conciergeFeeCents > 0) {
    lineItems.push({
      price_data: {
        currency: "usd",
        unit_amount: conciergeFeeCents,
        product_data: { name: CONCIERGE_FEE_LABEL },
      },
      quantity: 1,
    });
  }
  for (const shippingLine of stripeShippingLines(priced.shipments)) {
    lineItems.push({
      price_data: {
        currency: "usd",
        unit_amount: shippingLine.amountCents,
        product_data: { name: shippingLine.name },
      },
      quantity: 1,
    });
  }
  if (serviceFeeCents > 0) {
    lineItems.push({
      price_data: {
        currency: "usd",
        unit_amount: serviceFeeCents,
        product_data: { name: BUYER_FEE_LABEL },
      },
      quantity: 1,
    });
  }

  // Only the pending-checkout id goes in metadata. The cart itself is the
  // PendingCheckout row, which is not limited to Stripe's 500-character cap.
  const metadata = {
    kind: "cart",
    pendingCheckoutId: pending.id,
    ...(hold ? { tradeHold: "true" } : {}),
  };

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      integration_identifier: `upsycle_cart_${randomIntegrationSuffix()}`,
      customer_email: user.email,
      line_items: lineItems,
      metadata,
      payment_intent_data: cartPaymentIntentData({ metadata, hold }),
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/checkout`,
    });

    if (!session.url) {
      throw new Error("Stripe did not return a Checkout Session URL.");
    }

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Failed to create Stripe Checkout Session:", err);
    return NextResponse.json(
      { error: "Payments are temporarily unavailable. Please try again shortly." },
      { status: 502 },
    );
  }
}
