import type { OrderMoneyBreakdown } from "@/lib/trade-pricing";
import { tradeReceiptSentences } from "@/lib/trade-pricing";
import { TRADE_COMMISSION_PERCENT } from "@/lib/trade-program";

export type OrderEmailKind = "placed" | "shipped" | "delivered" | "cancelled" | "exception";

export function sellerTradeOrderEmail(input: {
  orderId: string;
  lines: Array<{
    title: string;
    listPriceCents: number;
    tradeDiscountPercent: number;
    tradeDiscountCents: number;
    tradePriceCents: number;
    commissionCents: number;
    sellerNetCents: number;
    shippingCents: number;
  }>;
}): { subject: string; text: string } {
  const blocks = input.lines.map((line) =>
    [
      line.title,
      `List price ${money(line.listPriceCents)}.`,
      `Trade discount (${line.tradeDiscountPercent}%) ${money(line.tradeDiscountCents)}.`,
      `Trade price ${money(line.tradePriceCents)}.`,
      `UpSycle trade commission (${TRADE_COMMISSION_PERCENT}%) ${money(line.commissionCents)}.`,
      `Shipping ${money(line.shippingCents)}. The buyer pays shipping.`,
      `You receive ${money(line.sellerNetCents)}.`,
    ].join(" "),
  );
  return {
    subject: `Trade order ${input.orderId.slice(0, 8)} on UpSycle Market`,
    text: `A trade member bought your work. Order ${input.orderId}. ${blocks.join(" ")}`,
  };
}

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function orderEmailContent(input: {
  kind: OrderEmailKind;
  orderId: string;
  productTitle?: string;
  refundCents?: number;
  trackingUrl?: string | null;
  trackingNumber?: string | null;
  detail?: string | null;
  buyerServiceFeeCents?: number;
  itemSubtotalCents?: number;
  shippingCents?: number;
  totalAmountCents?: number;
  invoiceUrl?: string | null;
  artistName?: string | null;
  pieceNames?: string[];
  carrier?: string | null;
  estimatedDelivery?: string | null;
  tradeBreakdown?: OrderMoneyBreakdown | null;
}): { subject: string; text: string } {
  const shortId = input.orderId.slice(0, 8);
  const item = input.productTitle ? ` (${input.productTitle})` : "";
  const refund =
    input.refundCents && input.refundCents > 0
      ? ` A refund of $${(input.refundCents / 100).toFixed(2)} is on its way to the card used at checkout.`
      : "";
  const track = input.trackingUrl ? ` Track it: ${input.trackingUrl}` : "";
  const detail = input.detail ? ` ${input.detail}` : "";

  switch (input.kind) {
    case "placed": {
      const receipt = input.tradeBreakdown
        ? ` ${tradeReceiptSentences(input.tradeBreakdown)} Total ${money(input.totalAmountCents ?? 0)}.`
        : input.buyerServiceFeeCents != null
          ? ` Item subtotal ${money(input.itemSubtotalCents ?? 0)}. Buyer service fee ${money(input.buyerServiceFeeCents)}. Shipping and insurance ${money(input.shippingCents ?? 0)}. Total ${money(input.totalAmountCents ?? 0)}.`
          : "";
      return {
        subject: `UpSycle Market order ${shortId}`,
        text: `We received your UpSycle Market order ${input.orderId}.${receipt}${refund} Each seller ships their own items. You can review the order in your account.${
          input.invoiceUrl ? ` Your invoice: ${input.invoiceUrl}` : ""
        }`,
      };
    }
    case "shipped": {
      const pieces =
        input.pieceNames && input.pieceNames.length > 0
          ? input.pieceNames.join(", ")
          : input.productTitle ?? "your piece";
      const lines = [
        "Your piece has shipped.",
        `Artist: ${input.artistName ?? "the artist"}`,
        `Pieces: ${pieces}`,
        `Carrier: ${input.carrier ?? "not available"}`,
        `Tracking number: ${input.trackingNumber ?? "not available"}`,
        input.trackingUrl ? `Track: ${input.trackingUrl}` : "Track: not available yet",
        `Estimated delivery: ${input.estimatedDelivery ?? "not available yet"}`,
        `Order: ${input.orderId}`,
      ].filter((line): line is string => Boolean(line));
      return { subject: "Your piece has shipped", text: lines.join("\n") };
    }
    case "delivered":
      return {
        subject: `Your UpSycle Market order ${shortId} was delivered`,
        text: `An item in order ${input.orderId}${item} was delivered.${track}`,
      };
    case "exception":
      return {
        subject: `A shipment in order ${shortId} needs attention`,
        text: `An item in order ${input.orderId}${item} has a delivery problem.${detail}${track}`,
      };
    case "cancelled":
      return {
        subject: `An item in UpSycle Market order ${shortId} was cancelled`,
        text: `An item in order ${input.orderId}${item} was cancelled.${refund}`,
      };
  }
}
