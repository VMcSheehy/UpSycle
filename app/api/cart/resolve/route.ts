// Resolves a client-held cart payload ({productId, quantity}[]) against live
// Product rows so the cart/checkout pages can render current price, stock,
// and seller info. This is a read-only convenience endpoint — it does NOT
// create anything and is not the source of truth for what gets charged;
// app/api/checkout/route.ts re-validates everything independently right
// before creating the Stripe Checkout Session. No auth required: the data
// returned here is the same public product info visible on /browse.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sellerDisplayName } from "@/lib/format";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import { MAX_QUANTITY_PER_LINE, type CartItem } from "@/lib/cart";
import { buyerServiceFeeCents, itemSubtotalCents } from "@/lib/buyer-fee";
import { handlingLabel, isQuoteOnlyShipping, shipFromReady, tenthsToInches } from "@/lib/shipping";
import { getTrackingProvider } from "@/lib/tracking-provider";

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
  if (items.length === 0) {
    return NextResponse.json({ lines: [] });
  }

  const productIds = items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: {
      photos: { orderBy: { position: "asc" }, take: 1 },
      sellerProfile: {
        include: {
          subscription: { select: listingSubscriptionSelect },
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
    return {
      productId: product.id,
      title: product.title,
      photoUrl: product.photos[0]?.url ?? null,
      sellerProfileId: product.sellerProfileId,
      sellerName: sellerDisplayName(product.sellerProfile),
      needsFreightQuote: quoteOnly,
      whiteGlove: product.whiteGlove,
      handlingDays: product.handlingDays,
      handlingLabel: handlingLabel(product.handlingDays),
      shippingMode: quoteOnly ? "white_glove" : live ? "live" : "unavailable",
      priceCents: product.priceCents,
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

  const purchasable = lines.filter((line) => line.available && line.priceCents != null);
  const buyerServiceFee = buyerServiceFeeCents(
    itemSubtotalCents(
      purchasable.map((line) => ({
        unitPriceCents: line.priceCents ?? 0,
        quantity: line.quantity,
      })),
    ),
    { tradeOrder: false },
  );

  return NextResponse.json({ lines, buyerServiceFeeCents: buyerServiceFee });
}
