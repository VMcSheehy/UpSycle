// A listing-page estimate. Checkout still charges the exact rate for the
// buyer's address. White-glove listings do not call EasyPost.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import {
  combineParcels,
  filterRates,
  handlingLabel,
  isQuoteOnlyShipping,
  parseShippingMarkup,
  priceRate,
  shipFromReady,
  tenthsToInches,
} from "@/lib/shipping";
import { getTrackingProvider } from "@/lib/tracking-provider";

interface EstimateBody {
  productId?: string;
  postalCode?: string;
}

export async function POST(request: NextRequest) {
  let body: EstimateBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const postalCode = body.postalCode?.trim() ?? "";
  if (!/^\d{5}(-\d{4})?$/.test(postalCode)) {
    return NextResponse.json({ error: "Enter a ZIP code." }, { status: 400 });
  }

  const product = await prisma.product.findUnique({
    where: { id: body.productId },
    include: { sellerProfile: true },
  });
  if (!product) return NextResponse.json({ error: "Listing not found." }, { status: 404 });

  const handling = handlingLabel(product.handlingDays);
  if (isQuoteOnlyShipping(product)) {
    return NextResponse.json({
      mode: "white_glove",
      handlingDays: product.handlingDays,
      handlingLabel: handling,
      message: "White-glove delivery is quoted. You pay that amount before the work ships.",
    });
  }

  const lengthIn = tenthsToInches(product.parcelLengthTenths);
  const widthIn = tenthsToInches(product.parcelWidthTenths);
  const heightIn = tenthsToInches(product.parcelHeightTenths);
  const weightOz = tenthsToInches(product.parcelWeightTenths);
  const parcel =
    lengthIn && widthIn && heightIn && weightOz
      ? combineParcels([{ lengthIn, widthIn, heightIn, weightOz, quantity: 1 }])
      : null;
  const from = product.sellerProfile;
  const provider = getTrackingProvider();
  if (
    !provider ||
    !parcel ||
    !shipFromReady({
      line1: from.shipFromLine1 ?? "",
      city: from.shipFromCity ?? "",
      state: from.shipFromState ?? "",
      postalCode: from.shipFromPostalCode ?? "",
    })
  ) {
    return NextResponse.json({
      mode: "unavailable",
      handlingDays: product.handlingDays,
      handlingLabel: handling,
      message: "The exact carrier rate is shown at checkout.",
    });
  }

  const serviceLevel = product.serviceLevel === "EXPEDITED" ? "expedited" : "ground";
  const quoted = await provider.quoteShipment({
    from: {
      name: from.shipFromName || "Seller",
      line1: from.shipFromLine1!,
      line2: from.shipFromLine2,
      city: from.shipFromCity!,
      state: from.shipFromState!,
      postalCode: from.shipFromPostalCode!,
      country: from.shipFromCountry || "US",
    },
    to: {
      name: "Estimate",
      line1: "1 Main St",
      city: "Estimate",
      state: from.shipFromState || "CA",
      postalCode,
      country: "US",
    },
    parcel,
    signature: product.signatureRequired,
  });
  const matched = quoted
    ? filterRates(quoted.rates, { carriers: product.allowedCarriers, serviceLevel })
    : [];
  const cheapest = matched.sort((a, b) => a.labelCostCents - b.labelCostCents)[0];
  if (!cheapest) {
    return NextResponse.json({
      mode: "unavailable",
      handlingDays: product.handlingDays,
      handlingLabel: handling,
      message: "The exact carrier rate is shown at checkout.",
    });
  }
  const priced = priceRate({
    labelCostCents: cheapest.labelCostCents,
    merchandiseCents: product.priceCents,
    insured: product.insuranceRequired,
    markup: parseShippingMarkup(process.env.SHIPPING_MARKUP),
  });
  return NextResponse.json({
    mode: "estimated",
    handlingDays: product.handlingDays,
    handlingLabel: handling,
    carrier: cheapest.carrier,
    service: cheapest.service,
    serviceLevel,
    amountCents: priced.buyerChargeCents,
    deliveryDays: cheapest.deliveryDays,
  });
}
