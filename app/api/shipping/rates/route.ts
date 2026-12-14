// Live shipping rates for the signed-in buyer's cart. One EasyPost shipment
// per item, filtered to the carriers and service level on that listing.
// White-glove listings skip live rates and use an accepted delivery quote.
export const dynamic = "force-dynamic";

import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { creditFromListing } from "@/lib/gallery-roster";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import {
  combineParcels,
  declaredValueCents,
  filterRates,
  insuranceFeeCents,
  isQuoteOnlyShipping,
  parseShippingMarkup,
  priceRate,
  shipFromReady,
  shippingSpeed,
  tenthsToInches,
  type ParcelInput,
  type ServiceLevel,
} from "@/lib/shipping";
import { getTrackingProvider } from "@/lib/tracking-provider";
import { tradeCheckoutExempt } from "@/lib/trade-program";
import { priceTradeLine } from "@/lib/trade-pricing";

interface RatesBody {
  items?: Array<{ productId?: string; quantity?: number; fulfillmentMethod?: string }>;
  shippingAddressId?: string;
}

const QUOTE_TTL_MS = 30 * 60 * 1000;

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to see shipping rates." }, { status: 401 });

  let body: RatesBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const items = (body.items ?? []).flatMap((item) =>
    item.productId
      ? [
          {
            productId: item.productId,
            quantity: Math.max(1, Math.floor(item.quantity ?? 1)),
            fulfillment: item.fulfillmentMethod === "PICKUP" ? ("PICKUP" as const) : ("SHIP" as const),
          },
        ]
      : [],
  );
  if (items.length === 0) return NextResponse.json({ calculated: false, lines: [] });

  const address = body.shippingAddressId
    ? await prisma.address.findFirst({ where: { id: body.shippingAddressId, userId: user.id } })
    : null;
  const products = await prisma.product.findMany({
    where: { id: { in: items.map((item) => item.productId) } },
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
        include: {
          subscription: { select: listingSubscriptionSelect },
          galleryShop: {
            select: { applicationStatus: true, billingStatus: true, galleryName: true, slug: true },
          },
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
  });
  const byId = new Map(products.map((product) => [product.id, product]));
  const provider = getTrackingProvider();
  const markup = parseShippingMarkup(process.env.SHIPPING_MARKUP);
  const acceptedQuotes = await prisma.shippingQuoteRequest.findMany({
    where: {
      productId: { in: items.map((item) => item.productId) },
      status: "QUOTED",
      OR: [{ buyerId: user.id }, { buyerEmail: user.email }],
    },
    orderBy: { quotedAt: "desc" },
  });

  const tradeProfile = await prisma.tradeProfile.findUnique({
    where: { userId: user.id },
    select: { approvalStatus: true },
  });
  const tradeOrder = tradeCheckoutExempt(tradeProfile);

  const lines = [];
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product || item.fulfillment !== "SHIP" || !sellerListingsArePublic(product.sellerProfile)) continue;
    const sellerName = creditFromListing({
      sellerProfileId: product.sellerProfileId,
      sellerProfile: product.sellerProfile,
      galleryArtist: product.galleryArtist,
    }).line;
    const serviceLevel: ServiceLevel = product.serviceLevel === "EXPEDITED" ? "expedited" : "ground";
    const priced = priceTradeLine({
      listUnitPriceCents: product.priceCents,
      quantity: item.quantity,
      tradeOrder,
      tradeDiscountEnabled: product.tradeDiscountEnabled,
      tradeDiscountPercent: product.tradeDiscountPercent,
    });
    const merchandiseCents = declaredValueCents(priced.unitPriceCents, item.quantity);
    const base = {
      productId: product.id,
      sellerProfileId: product.sellerProfileId,
      sellerName,
      title: product.title,
      handlingDays: product.handlingDays,
      serviceLevel,
      carriers: product.allowedCarriers,
      insuranceRequired: product.insuranceRequired,
      signatureRequired: product.signatureRequired,
    };

    if (isQuoteOnlyShipping(product)) {
      const accepted = acceptedQuotes.find((quote) => quote.productId === product.id);
      if (accepted?.quotedAmountCents) {
        lines.push({
          ...base,
          mode: "quoted" as const,
          quotedCents: accepted.quotedAmountCents,
          insuranceDefault: false,
          insuranceFeeCents: 0,
          rates: [],
        });
      } else {
        lines.push({ ...base, mode: "quote_required" as const, insuranceDefault: false, insuranceFeeCents: 0, rates: [] });
      }
      continue;
    }

    const lengthIn = tenthsToInches(product.parcelLengthTenths);
    const widthIn = tenthsToInches(product.parcelWidthTenths);
    const heightIn = tenthsToInches(product.parcelHeightTenths);
    const weightOz = tenthsToInches(product.parcelWeightTenths);
    const parcelInput: ParcelInput[] =
      lengthIn && widthIn && heightIn && weightOz
        ? [{ lengthIn, widthIn, heightIn, weightOz, quantity: item.quantity }]
        : [];
    const parcel = combineParcels(parcelInput);
    const from = product.sellerProfile;
    const canQuote = Boolean(
      provider &&
        address &&
        parcel &&
        shipFromReady({
          line1: from.shipFromLine1 ?? "",
          city: from.shipFromCity ?? "",
          state: from.shipFromState ?? "",
          postalCode: from.shipFromPostalCode ?? "",
        }),
    );

    if (!canQuote || !provider || !address || !parcel) {
      lines.push({ ...base, mode: "unavailable" as const, insuranceDefault: false, insuranceFeeCents: 0, rates: [] });
      continue;
    }

    const quoted = await provider.quoteShipment({
      from: {
        name: from.shipFromName || sellerName,
        line1: from.shipFromLine1!,
        line2: from.shipFromLine2,
        city: from.shipFromCity!,
        state: from.shipFromState!,
        postalCode: from.shipFromPostalCode!,
        country: from.shipFromCountry || "US",
      },
      to: {
        name: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country || "US",
        email: user.email,
      },
      parcel,
      signature: product.signatureRequired,
    });
    const matched = quoted ? filterRates(quoted.rates, { carriers: product.allowedCarriers, serviceLevel }) : [];
    if (!quoted || matched.length === 0) {
      lines.push({ ...base, mode: "unavailable" as const, insuranceDefault: false, insuranceFeeCents: 0, rates: [] });
      continue;
    }

    await prisma.shippingQuote.create({
      data: {
        buyerId: user.id,
        sellerProfileId: product.sellerProfileId,
        productId: product.id,
        easypostShipmentId: quoted.shipmentId,
        merchandiseCents,
        expiresAt: new Date(Date.now() + QUOTE_TTL_MS),
        ratesJson: matched as unknown as Prisma.InputJsonValue,
      },
    });

    lines.push({
      ...base,
      mode: "calculated" as const,
      insuranceDefault: product.insuranceRequired,
      insuranceFeeCents: insuranceFeeCents(merchandiseCents),
      rates: matched
        .map((rate) => {
          const priced = priceRate({
            labelCostCents: rate.labelCostCents,
            merchandiseCents,
            insured: false,
            markup,
          });
          return {
            id: rate.id,
            carrier: rate.carrier,
            service: rate.service,
            speed: shippingSpeed(rate.service),
            deliveryDays: rate.deliveryDays,
            labelCostCents: rate.labelCostCents,
            buyerChargeCents: priced.buyerShippingCents,
          };
        })
        .sort((a, b) => a.buyerChargeCents - b.buyerChargeCents),
    });
  }

  return NextResponse.json({
    calculated: lines.some((line) => line.mode === "calculated" || line.mode === "quoted"),
    lines,
  });
}
