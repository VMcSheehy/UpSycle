// Resolves a client-held cart payload ({productId, quantity}[]) against live
// Product rows so the cart/checkout pages can render current price, stock,
// and seller info. This is a read-only convenience endpoint — it does NOT
// create anything and is not the source of truth for what gets charged;
// app/api/checkout/route.ts re-validates everything independently right
// before creating the Stripe Checkout Session. Trade prices are returned
// only for a signed-in approved trade account.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { creditFromListing } from "@/lib/gallery-roster";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import { MAX_QUANTITY_PER_LINE, type CartItem } from "@/lib/cart";
import { buyerServiceFeeCents, itemSubtotalCents } from "@/lib/buyer-fee";
import { CONCIERGE_PROJECT_TYPES } from "@/lib/art-forms";
import { getCurrentUser } from "@/lib/current-user";
import { handlingLabel, isQuoteOnlyShipping, shipFromReady, tenthsToInches } from "@/lib/shipping";
import { getTrackingProvider } from "@/lib/tracking-provider";
import { tradeCheckoutExempt } from "@/lib/trade-program";
import { priceTradeLine } from "@/lib/trade-pricing";

interface ResolveBody {
  items?: CartItem[];
}

export async function POST(request: NextRequest) {
  let body: ResolveBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const items = Array.isArray(body.items) ? body.items : [];
  const user = await getCurrentUser();
  const tradeProfile = user
    ? await prisma.tradeProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, approvalStatus: true },
      })
    : null;
  const tradeOrder = tradeCheckoutExempt(tradeProfile);
  const openConciergeProjects =
    tradeOrder && tradeProfile
      ? await prisma.conciergeProject.findMany({
          where: {
            tradeProfileId: tradeProfile.id,
            status: "OPEN",
            projectType: { in: [...CONCIERGE_PROJECT_TYPES] },
          },
          select: { id: true, name: true, projectType: true },
          orderBy: { createdAt: "desc" },
        })
      : [];
  if (items.length === 0) {
    return NextResponse.json({ lines: [], buyerServiceFeeCents: 0, tradeOrder, openConciergeProjects });
  }

  const productIds = items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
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
          subscription: { select: listingSubscriptionSelect },
          galleryShop: {
            select: { applicationStatus: true, billingStatus: true, galleryName: true, slug: true },
          },
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              // Only city/state — never line1/line2.
              addresses: { where: { isDefault: true }, take: 1, select: { city: true, state: true } },
            },
          },
        },
      },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = items.map((item) => {
    const product = byId.get(item.productId);
    if (!product) {
      return { productId: item.productId, quantity: item.quantity, available: false as const };
    }
    // Quantity is reported as-requested (clamped only to the per-line cap) —
    // the client compares it against `inventoryCount` to show "only N left"
    // warnings. It is NOT silently reduced here; app/api/checkout/route.ts
    // is the actual enforcement point.
    const location = product.sellerProfile.user.addresses[0];
    const parcelReady = [product.parcelLengthTenths, product.parcelWidthTenths, product.parcelHeightTenths, product.parcelWeightTenths].every(
      (value) => tenthsToInches(value) != null && (tenthsToInches(value) ?? 0) > 0,
    );
    const quoteOnly = isQuoteOnlyShipping(product);
    const live =
      !quoteOnly &&
      getTrackingProvider() !== null &&
      parcelReady &&
      shipFromReady({
        line1: product.sellerProfile.shipFromLine1 ?? "",
        city: product.sellerProfile.shipFromCity ?? "",
        state: product.sellerProfile.shipFromState ?? "",
        postalCode: product.sellerProfile.shipFromPostalCode ?? "",
      });
    const priced = priceTradeLine({
      listUnitPriceCents: product.priceCents,
      quantity: Math.min(item.quantity, MAX_QUANTITY_PER_LINE),
      tradeOrder,
      tradeDiscountEnabled: product.tradeDiscountEnabled,
      tradeDiscountPercent: product.tradeDiscountPercent,
    });
    return {
      productId: product.id,
      title: product.title,
      photoUrl: product.photos[0]?.url ?? null,
      sellerProfileId: product.sellerProfileId,
      sellerName: creditFromListing({
        sellerProfileId: product.sellerProfileId,
        sellerProfile: product.sellerProfile,
        galleryArtist: product.galleryArtist,
      }).line,
      needsFreightQuote: quoteOnly,
      whiteGlove: product.whiteGlove,
      handlingDays: product.handlingDays,
      handlingLabel: handlingLabel(product.handlingDays),
      shippingMode: quoteOnly ? "white_glove" : live ? "live" : "unavailable",
      priceCents: priced.unitPriceCents,
      ...(tradeOrder
        ? {
            listPriceCents: priced.listUnitPriceCents,
            tradeDiscountCents: priced.tradeDiscountCents,
            commissionCents: priced.commissionCents,
            sellerNetCents: priced.sellerNetCents,
          }
        : {}),
      shippingCostCents: 0,
      inventoryCount: product.inventoryCount,
      quantity: Math.min(item.quantity, MAX_QUANTITY_PER_LINE),
      available:
        product.inventoryCount > 0 && sellerListingsArePublic(product.sellerProfile),
      offersLocalPickup: product.offersLocalPickup,
      pickupCity: location?.city ?? null,
      pickupState: location?.state ?? null,
    };
  });

  const purchasable = lines.flatMap((line) => ("priceCents" in line && line.available ? [line] : []));
  const buyerServiceFee = buyerServiceFeeCents(
    itemSubtotalCents(
      purchasable.map((line) => ({
        unitPriceCents: line.priceCents,
        quantity: line.quantity,
      })),
    ),
    { tradeOrder },
  );

  return NextResponse.json({ lines, buyerServiceFeeCents: buyerServiceFee, tradeOrder, openConciergeProjects });
}
