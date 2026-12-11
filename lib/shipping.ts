// Buyer-paid shipping. The carrier rate is marked up by SHIPPING_MARKUP.
// Insurance is optional and passed through at EasyPost's published schedule
// ($0.50 per $100 of coverage, minimum $0.50), not marked up.

export type ShippingSpeed = "ground" | "express";

export type Markup =
  | { kind: "flat"; cents: number }
  | { kind: "percent"; percent: number };

export interface Parcel {
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  weightOz: number;
}

export interface PackagePreset {
  id: string;
  label: string;
  hint: string;
  parcel: Parcel;
}

export const PACKAGE_PRESETS: PackagePreset[] = [
  {
    id: "jewelry-small",
    label: "Small jewelry box",
    hint: "Rings, earrings, and pendants",
    parcel: { lengthIn: 4, widthIn: 4, heightIn: 2, weightOz: 4 },
  },
  {
    id: "jewelry-medium",
    label: "Medium jewelry box",
    hint: "Necklaces and cuffs",
    parcel: { lengthIn: 8, widthIn: 6, heightIn: 3, weightOz: 12 },
  },
  {
    id: "photo-small",
    label: "Small photograph",
    hint: "Matted prints up to 8×10",
    parcel: { lengthIn: 12, widthIn: 10, heightIn: 1, weightOz: 8 },
  },
  {
    id: "photo-medium",
    label: "Medium photograph",
    hint: "Framed photographs",
    parcel: { lengthIn: 20, widthIn: 16, heightIn: 3, weightOz: 48 },
  },
  {
    id: "art-medium",
    label: "Medium framed art",
    hint: "Paintings and drawings",
    parcel: { lengthIn: 24, widthIn: 18, heightIn: 4, weightOz: 80 },
  },
  {
    id: "art-large",
    label: "Large framed art",
    hint: "Larger framed paintings",
    parcel: { lengthIn: 40, widthIn: 30, heightIn: 5, weightOz: 160 },
  },
  {
    id: "glass-double",
    label: "Glass with double box",
    hint: "Glass, ceramic, and other fragile pieces",
    parcel: { lengthIn: 14, widthIn: 14, heightIn: 14, weightOz: 96 },
  },
  {
    id: "wood-small",
    label: "Small woodworking",
    hint: "Boxes, spoons, and small carvings",
    parcel: { lengthIn: 12, widthIn: 8, heightIn: 6, weightOz: 32 },
  },
  {
    id: "wood-large",
    label: "Large woodworking",
    hint: "Boards, stools, and larger carved work",
    parcel: { lengthIn: 28, widthIn: 16, heightIn: 12, weightOz: 240 },
  },
];

export function presetById(id: string | null | undefined): PackagePreset | null {
  if (!id) return null;
  return PACKAGE_PRESETS.find((preset) => preset.id === id) ?? null;
}

const MAX_INCHES = 108;
const MAX_OUNCES = 1120;

export function parseShippingMarkup(raw: string | undefined | null): Markup {
  const text = (raw ?? "").trim();
  if (!text || text === "0") return { kind: "flat", cents: 0 };
  if (text.endsWith("%")) {
    const percent = Number(text.slice(0, -1).trim());
    if (!Number.isFinite(percent) || percent < 0) return { kind: "flat", cents: 0 };
    return { kind: "percent", percent };
  }
  const cents = Number(text);
  if (!Number.isInteger(cents) || cents < 0) return { kind: "flat", cents: 0 };
  return { kind: "flat", cents };
}

export function markupCents(labelCostCents: number, markup: Markup): number {
  if (labelCostCents < 0) return 0;
  if (markup.kind === "percent") {
    return Math.round((labelCostCents * markup.percent) / 100);
  }
  return markup.cents;
}

export function insuranceThresholdCents(): number {
  const raw = Number(process.env.INSURANCE_THRESHOLD_CENTS ?? "50000");
  if (!Number.isInteger(raw) || raw < 0) return 50000;
  return raw;
}

export function insuranceDefaultOn(merchandiseCents: number, thresholdCents = insuranceThresholdCents()): boolean {
  return merchandiseCents >= thresholdCents;
}

/** EasyPost's published insurance schedule: $0.50 per $100, minimum $0.50. */
export function insuranceFeeCents(coverageCents: number): number {
  if (coverageCents <= 0) return 0;
  const blocks = Math.ceil(coverageCents / 10000);
  return Math.max(50, blocks * 50);
}

export function priceRate(input: {
  labelCostCents: number;
  merchandiseCents: number;
  insured: boolean;
  markup?: Markup;
}): {
  labelCostCents: number;
  buyerShippingCents: number;
  insuranceCents: number;
  buyerChargeCents: number;
  marginCents: number;
} {
  const markup = input.markup ?? parseShippingMarkup(process.env.SHIPPING_MARKUP);
  const margin = markupCents(input.labelCostCents, markup);
  const buyerShippingCents = input.labelCostCents + margin;
  const insuranceCents = input.insured ? insuranceFeeCents(input.merchandiseCents) : 0;
  return {
    labelCostCents: input.labelCostCents,
    buyerShippingCents,
    insuranceCents,
    buyerChargeCents: buyerShippingCents + insuranceCents,
    marginCents: margin,
  };
}

export function shippingSpeed(service: string): ShippingSpeed {
  if (/express|overnight|next.?day|2nd|second|expedited|priority/i.test(service)) return "express";
  return "ground";
}

export const PARCEL_CARRIERS = ["USPS", "UPS", "FEDEX"] as const;
export type ParcelCarrier = (typeof PARCEL_CARRIERS)[number];
export type ServiceLevel = "ground" | "expedited";

export function isParcelCarrier(value: string): value is ParcelCarrier {
  return (PARCEL_CARRIERS as readonly string[]).includes(value);
}

/** EasyPost labels carriers a few different ways. USPS, UPS, and FedEx are the ones a seller can allow. */
export function normalizeCarrierName(carrier: string): ParcelCarrier | null {
  const key = carrier.toLowerCase().replace(/[^a-z]/g, "");
  if (key.startsWith("usps")) return "USPS";
  if (key.startsWith("fedex")) return "FEDEX";
  if (key.startsWith("ups")) return "UPS";
  return null;
}

export function serviceLevelOf(service: string): ServiceLevel {
  return shippingSpeed(service) === "express" ? "expedited" : "ground";
}

export function filterRates<T extends { carrier: string; service: string }>(
  rates: T[],
  choice: { carriers: string[]; serviceLevel: ServiceLevel },
): T[] {
  const allowed = new Set(choice.carriers.map((carrier) => carrier.toUpperCase()));
  return rates.filter((rate) => {
    const carrier = normalizeCarrierName(rate.carrier);
    if (!carrier || !allowed.has(carrier)) return false;
    return serviceLevelOf(rate.service) === choice.serviceLevel;
  });
}

export function handlingLabel(days: number): string {
  if (days === 1) return "Ships in 1 business day";
  return `Ships in ${days} business days`;
}

/** Insurance, when the seller requires it, covers the price of the work. */
export function declaredValueCents(unitPriceCents: number, quantity: number): number {
  return Math.max(0, unitPriceCents) * Math.max(0, quantity);
}

export function isQuoteOnlyShipping(product: { whiteGlove?: boolean; needsFreightQuote?: boolean }): boolean {
  return Boolean(product.whiteGlove || product.needsFreightQuote);
}

export function dollarsToCents(amount: string | number): number {
  const value = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

export interface ParcelInput {
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  weightOz: number;
  quantity: number;
}

export function combineParcels(items: ParcelInput[]): Parcel | null {
  if (items.length === 0) return null;
  let lengthIn = 0;
  let widthIn = 0;
  let heightIn = 0;
  let weightOz = 0;
  for (const item of items) {
    if (item.lengthIn <= 0 || item.widthIn <= 0 || item.heightIn <= 0 || item.weightOz <= 0 || item.quantity <= 0) {
      return null;
    }
    lengthIn = Math.max(lengthIn, item.lengthIn);
    widthIn = Math.max(widthIn, item.widthIn);
    heightIn += item.heightIn * item.quantity;
    weightOz += item.weightOz * item.quantity;
  }
  const parcel = {
    lengthIn: roundTenth(lengthIn),
    widthIn: roundTenth(widthIn),
    heightIn: roundTenth(heightIn),
    weightOz: roundTenth(weightOz),
  };
  if (parcel.lengthIn > MAX_INCHES || parcel.widthIn > MAX_INCHES || parcel.heightIn > MAX_INCHES) return null;
  if (parcel.weightOz > MAX_OUNCES) return null;
  return parcel;
}

function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export function tenthsToInches(tenths: number | null | undefined): number | null {
  if (tenths == null) return null;
  return tenths / 10;
}

export function inchesToTenths(value: number): number {
  return Math.round(value * 10);
}

export function ouncesToGrams(ounces: number): number {
  return Math.round(ounces * 28.3495);
}

export interface ShipFromAddress {
  line1: string;
  city: string;
  state: string;
  postalCode: string;
}

export function shipFromReady(address: Partial<ShipFromAddress> | null | undefined): boolean {
  if (!address) return false;
  return Boolean(
    address.line1?.trim() &&
      address.city?.trim() &&
      address.state?.trim() &&
      /^\d{5}(-\d{4})?$/.test(address.postalCode?.trim() ?? ""),
  );
}

export function allocateCents(totalCents: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const safeTotal = Math.max(0, totalCents);
  const weightSum = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0);
  if (weightSum <= 0) {
    const base = Math.floor(safeTotal / weights.length);
    const shares = weights.map(() => base);
    shares[shares.length - 1] += safeTotal - base * weights.length;
    return shares;
  }
  const shares = weights.map((weight) => Math.floor((safeTotal * Math.max(0, weight)) / weightSum));
  const assigned = shares.reduce((sum, share) => sum + share, 0);
  shares[shares.length - 1] += safeTotal - assigned;
  return shares;
}

export interface CheckoutShipmentDraft {
  productId: string;
  sellerProfileId: string;
  sellerName: string;
  mode: "calculated" | "flat" | "white_glove";
  carrier: string | null;
  service: string | null;
  speed: ShippingSpeed | null;
  easypostShipmentId: string | null;
  easypostRateId: string | null;
  labelCostCents: number;
  buyerShippingCents: number;
  insuranceCents: number;
  buyerChargeCents: number;
  marginCents: number;
  insured: boolean;
  handlingDays: number;
  signatureRequired: boolean;
}

export function stripeShippingLines(shipments: CheckoutShipmentDraft[]): Array<{ name: string; amountCents: number }> {
  const lines: Array<{ name: string; amountCents: number }> = [];
  for (const shipment of shipments) {
    if (shipment.buyerShippingCents > 0) {
      const how =
        shipment.mode === "white_glove"
          ? "white-glove delivery"
          : shipment.mode === "flat"
            ? "flat rate"
            : [shipment.carrier, shipment.service].filter(Boolean).join(" ");
      lines.push({
        name: `Shipping — ${shipment.sellerName}${how ? ` (${how})` : ""}`,
        amountCents: shipment.buyerShippingCents,
      });
    }
    if (shipment.insuranceCents > 0) {
      lines.push({
        name: `Shipping insurance — ${shipment.sellerName}`,
        amountCents: shipment.insuranceCents,
      });
    }
  }
  return lines;
}

export interface StoredRate {
  id: string;
  carrier: string;
  service: string;
  labelCostCents: number;
  deliveryDays: number | null;
}

export function cheapestRate<T extends { labelCostCents: number }>(rates: T[]): T | null {
  if (rates.length === 0) return null;
  return [...rates].sort((a, b) => a.labelCostCents - b.labelCostCents)[0] ?? null;
}

export interface CheckoutLineFact {
  productId: string;
  sellerProfileId: string;
  sellerName: string;
  quantity: number;
  unitPriceCents: number;
  fulfillment: "SHIP" | "PICKUP";
  whiteGlove: boolean;
  quotedShippingCents: number | null;
  insuranceRequired: boolean;
  signatureRequired: boolean;
  handlingDays: number;
  allowedCarriers: string[];
  serviceLevel: ServiceLevel;
}

export interface RateSelection {
  productId: string;
  rateId?: string;
  insured?: boolean;
}

export interface SellerQuote {
  productId: string;
  sellerProfileId: string;
  easypostShipmentId: string;
  rates: StoredRate[];
}

export function applyCheckoutShipping(input: {
  lines: CheckoutLineFact[];
  selections: RateSelection[];
  quotes: SellerQuote[];
  liveRatesEnabled: boolean;
  markup?: Markup;
}):
  | { ok: true; shippingByProduct: Record<string, number>; shipments: CheckoutShipmentDraft[] }
  | { ok: false; error: string } {
  const markup = input.markup ?? { kind: "flat" as const, cents: 0 };
  const shippingByProduct: Record<string, number> = {};
  for (const line of input.lines) shippingByProduct[line.productId] = 0;
  const shipments: CheckoutShipmentDraft[] = [];

  for (const line of input.lines) {
    if (line.fulfillment !== "SHIP") continue;
    const sellerName = line.sellerName || "Seller";
    const merchandiseCents = declaredValueCents(line.unitPriceCents, line.quantity);

    if (line.whiteGlove) {
      if (!Number.isInteger(line.quotedShippingCents) || (line.quotedShippingCents ?? 0) <= 0) {
        return {
          ok: false,
          error: `"${sellerName}" needs a white-glove delivery quote before this piece can be purchased. Request one from the listing.`,
        };
      }
      const quoted = line.quotedShippingCents as number;
      shippingByProduct[line.productId] = quoted;
      shipments.push({
        productId: line.productId,
        sellerProfileId: line.sellerProfileId,
        sellerName,
        mode: "white_glove",
        carrier: null,
        service: null,
        speed: null,
        easypostShipmentId: null,
        easypostRateId: null,
        labelCostCents: 0,
        buyerShippingCents: quoted,
        insuranceCents: 0,
        buyerChargeCents: quoted,
        marginCents: 0,
        insured: false,
        handlingDays: line.handlingDays,
        signatureRequired: false,
      });
      continue;
    }

    if (!input.liveRatesEnabled) {
      return {
        ok: false,
        error: "Carrier rates are unavailable right now. Shipping is the live carrier rate, so checkout cannot continue.",
      };
    }

    const quote = input.quotes.find((candidate) => candidate.productId === line.productId);
    const selection = input.selections.find((candidate) => candidate.productId === line.productId);
    const allowed = filterRates(quote?.rates ?? [], {
      carriers: line.allowedCarriers,
      serviceLevel: line.serviceLevel,
    });
    const chosen = allowed.find((rate) => rate.id === selection?.rateId) ?? null;

    if (!quote || allowed.length === 0) {
      return {
        ok: false,
        error: `No ${line.serviceLevel} rate from the selected carriers is available for ${sellerName}. Try again in a moment.`,
      };
    }
    if (!chosen) {
      return { ok: false, error: `Choose a shipping rate for ${sellerName}.` };
    }

    const insured = line.insuranceRequired || Boolean(selection?.insured);
    const priced = priceRate({
      labelCostCents: chosen.labelCostCents,
      merchandiseCents,
      insured,
      markup,
    });
    shippingByProduct[line.productId] = priced.buyerChargeCents;
    shipments.push({
      productId: line.productId,
      sellerProfileId: line.sellerProfileId,
      sellerName,
      mode: "calculated",
      carrier: chosen.carrier,
      service: chosen.service,
      speed: shippingSpeed(chosen.service),
      easypostShipmentId: quote.easypostShipmentId,
      easypostRateId: chosen.id,
      labelCostCents: priced.labelCostCents,
      buyerShippingCents: priced.buyerShippingCents,
      insuranceCents: priced.insuranceCents,
      buyerChargeCents: priced.buyerChargeCents,
      marginCents: priced.marginCents,
      insured,
      handlingDays: line.handlingDays,
      signatureRequired: line.signatureRequired,
    });
  }

  return { ok: true, shippingByProduct, shipments };
}

export function canBuyLabel(shipment: {
  mode: string;
  easypostShipmentId: string | null;
  easypostRateId: string | null;
  labelUrl: string | null;
} | null): { ok: true; alreadyPurchased: boolean } | { ok: false; error: string } {
  if (shipment?.mode === "white_glove") {
    return {
      ok: false,
      error: "White-glove delivery uses an outside shipper. Enter the carrier and tracking number. UpSycle does not buy that label.",
    };
  }
  if (!shipment || shipment.mode !== "calculated" || !shipment.easypostShipmentId || !shipment.easypostRateId) {
    return {
      ok: false,
      error: "Buy the UpSycle label for this order. Shipping on your own is not available.",
    };
  }
  return { ok: true, alreadyPurchased: Boolean(shipment.labelUrl) };
}

/** A shipped line is marked shipped only after UpSycle bought the label, or after a white-glove carrier and tracking number are saved. */
export function manualShipBlock(input: {
  fulfillment: "SHIP" | "PICKUP";
  whiteGlove: boolean;
  requested: string;
  carrier: string | null;
  trackingNumber: string | null;
}): string | null {
  if (input.fulfillment !== "SHIP") return null;
  if (input.requested === "DELIVERED") {
    return "Delivery is confirmed by the carrier. A seller cannot mark a shipped piece delivered.";
  }
  if (input.requested !== "SHIPPED") return null;
  if (input.whiteGlove) {
    if (!input.carrier || !input.trackingNumber) {
      return "Enter the carrier and tracking number before this white-glove order can be marked shipped.";
    }
    return null;
  }
  return "Buy the UpSycle label before this order can be marked shipped.";
}

export function manualTrackingBlock(whiteGlove: boolean): string | null {
  if (whiteGlove) return null;
  return "Tracking is added when UpSycle buys the label. Shipping on your own is not available.";
}

/** Every remaining line for this seller has been delivered. Pickup can be marked by the seller. Shipped lines reach this only from the carrier. */
export function sellerDeliveryConfirmed(
  items: Array<{ sellerProfileId: string; shippingStatus: string }>,
  sellerProfileId: string,
): boolean {
  const active = items.filter(
    (item) => item.sellerProfileId === sellerProfileId && item.shippingStatus !== "CANCELLED",
  );
  if (active.length === 0) return false;
  return active.every((item) => item.shippingStatus === "DELIVERED");
}
