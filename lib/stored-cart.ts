export interface StoredCartLine {
  productId: string;
  quantity: number;
  unitPriceCents: number;
  /** List price per unit. Omitted on carts saved before trade pricing. */
  listUnitPriceCents?: number;
  /** Trade commission for the whole line. Omitted means zero. */
  commissionCents?: number;
  /** Seller's trade discount percent for this line. Omitted means zero. */
  tradeDiscountPercent?: number;
  shippingCostCents: number;
  sellerProfileId: string;
  title: string;
  fulfillmentMethod: "SHIP" | "PICKUP";
  /** Roster artist credited on the receipt. Empty for an independent artist. */
  artistCreditName?: string | null;
  /** Gallery named beside the artist. Empty for an independent artist. */
  galleryCreditName?: string | null;
}

export function lineChargeCents(line: StoredCartLine): number {
  return line.unitPriceCents * line.quantity + line.shippingCostCents;
}

export function orderTotalCents(lines: StoredCartLine[]): number {
  return lines.reduce((sum, line) => sum + lineChargeCents(line), 0);
}

export function paymentIsPaidAndMatches(paymentStatus: string | null, amountTotal: number | null, expectedCents: number): boolean {
  return paymentStatus === "paid" && amountTotal === expectedCents;
}

function isFulfillment(value: unknown): value is "SHIP" | "PICKUP" {
  return value === "SHIP" || value === "PICKUP";
}

export function parseStoredCartLines(value: unknown): StoredCartLine[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const lines: StoredCartLine[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const line = entry as Partial<StoredCartLine>;
    if (typeof line.productId !== "string" || !line.productId) return null;
    if (typeof line.sellerProfileId !== "string" || !line.sellerProfileId) return null;
    if (typeof line.title !== "string") return null;
    if (!isFulfillment(line.fulfillmentMethod)) return null;
    if (!Number.isInteger(line.quantity) || (line.quantity ?? 0) <= 0) return null;
    if (!Number.isInteger(line.unitPriceCents) || (line.unitPriceCents ?? 0) < 0) return null;
    if (
      line.listUnitPriceCents != null &&
      (!Number.isInteger(line.listUnitPriceCents) || line.listUnitPriceCents < 0)
    ) {
      return null;
    }
    if (line.commissionCents != null && (!Number.isInteger(line.commissionCents) || line.commissionCents < 0)) {
      return null;
    }
    if (
      line.tradeDiscountPercent != null &&
      (!Number.isInteger(line.tradeDiscountPercent) || line.tradeDiscountPercent < 0 || line.tradeDiscountPercent > 100)
    ) {
      return null;
    }
    if (!Number.isInteger(line.shippingCostCents) || (line.shippingCostCents ?? 0) < 0) return null;
    const artistCreditName = typeof line.artistCreditName === "string" ? line.artistCreditName : null;
    const galleryCreditName = typeof line.galleryCreditName === "string" ? line.galleryCreditName : null;
    lines.push({
      productId: line.productId,
      quantity: line.quantity as number,
      unitPriceCents: line.unitPriceCents as number,
      listUnitPriceCents: line.listUnitPriceCents ?? (line.unitPriceCents as number),
      commissionCents: line.commissionCents ?? 0,
      tradeDiscountPercent: line.tradeDiscountPercent ?? 0,
      shippingCostCents: line.shippingCostCents as number,
      sellerProfileId: line.sellerProfileId,
      title: line.title,
      fulfillmentMethod: line.fulfillmentMethod,
      artistCreditName,
      galleryCreditName,
    });
  }
  return lines;
}
