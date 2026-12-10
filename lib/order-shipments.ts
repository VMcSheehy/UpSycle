import { prisma } from "@/lib/prisma";
import type { CheckoutShipmentDraft } from "@/lib/shipping";

export function parseStoredShipments(value: unknown): CheckoutShipmentDraft[] {
  if (!Array.isArray(value)) return [];
  const shipments: CheckoutShipmentDraft[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Partial<CheckoutShipmentDraft>;
    if (typeof row.sellerProfileId !== "string") continue;
    if (row.mode !== "calculated" && row.mode !== "flat" && row.mode !== "white_glove") continue;
    if (!Number.isInteger(row.labelCostCents) || !Number.isInteger(row.buyerChargeCents)) continue;
    shipments.push({
      productId: typeof row.productId === "string" ? row.productId : "",
      sellerProfileId: row.sellerProfileId,
      sellerName: typeof row.sellerName === "string" ? row.sellerName : "Seller",
      mode: row.mode,
      carrier: row.carrier ?? null,
      service: row.service ?? null,
      speed: row.speed ?? null,
      easypostShipmentId: row.easypostShipmentId ?? null,
      easypostRateId: row.easypostRateId ?? null,
      labelCostCents: row.labelCostCents as number,
      buyerShippingCents: Number.isInteger(row.buyerShippingCents) ? (row.buyerShippingCents as number) : 0,
      insuranceCents: Number.isInteger(row.insuranceCents) ? (row.insuranceCents as number) : 0,
      buyerChargeCents: row.buyerChargeCents as number,
      marginCents: Number.isInteger(row.marginCents) ? (row.marginCents as number) : 0,
      insured: Boolean(row.insured),
      handlingDays: Number.isInteger(row.handlingDays) ? (row.handlingDays as number) : 0,
      signatureRequired: Boolean(row.signatureRequired),
    });
  }
  return shipments;
}

export async function attachOrderShipments(orderId: string, raw: unknown): Promise<void> {
  const shipments = parseStoredShipments(raw);
  const existing = shipments.length === 0 ? 1 : await prisma.shipment.count({ where: { orderId } });
  if (shipments.length > 0 && existing === 0) {
  await prisma.$transaction(async (tx) => {
    for (const shipment of shipments) {
      const created = await tx.shipment.create({
        data: {
          orderId,
          sellerProfileId: shipment.sellerProfileId,
          mode: shipment.mode,
          carrier: shipment.carrier,
          service: shipment.service,
          speed: shipment.speed,
          easypostShipmentId: shipment.easypostShipmentId,
          easypostRateId: shipment.easypostRateId,
          labelCostCents: shipment.labelCostCents,
          buyerShippingCents: shipment.buyerShippingCents,
          insuranceCents: shipment.insuranceCents,
          buyerChargeCents: shipment.buyerChargeCents,
          marginCents: shipment.marginCents,
          insured: shipment.insured,
        },
      });
      await tx.orderItem.updateMany({
        where: shipment.productId
          ? { orderId, productId: shipment.productId, fulfillmentMethod: "SHIP" }
          : { orderId, sellerProfileId: shipment.sellerProfileId, fulfillmentMethod: "SHIP", shipmentId: null },
        data: { shipmentId: created.id },
      });
    }
  });
  }
  await markWhiteGloveQuotesPaid(orderId);
}

async function markWhiteGloveQuotesPaid(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      buyerId: true,
      buyer: { select: { email: true } },
      items: { select: { productId: true } },
    },
  });
  if (!order) return;
  await prisma.shippingQuoteRequest.updateMany({
    where: {
      status: "QUOTED",
      productId: { in: order.items.map((item) => item.productId) },
      OR: [{ buyerId: order.buyerId }, { buyerEmail: order.buyer.email }],
    },
    data: { status: "PAID", orderId, paidAt: new Date() },
  });
}
