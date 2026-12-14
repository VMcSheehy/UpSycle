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
  const refund =
    input.refundCents && input.refundCents > 0
      ? ` A refund of $${(input.refundCents / 100).toFixed(2)} is on its way to the card used at checkout.`
      : "";
  const track = input.trackingUrl ? ` Track it: ${input.trackingUrl}` : "";
  const detail = input.detail ? ` ${input.detail}` : "";

  switch (input.kind) {
    case "placed": {
      const receipt = input.tradeBreakdown
        ? [
            "Your receipt",
            `• Order: ${input.orderId}`,
            `• ${tradeReceiptSentences(input.tradeBreakdown)}`,
            `• Total: ${money(input.totalAmountCents ?? 0)}`,
          ].join("\n")
        : input.buyerServiceFeeCents != null
          ? [
              "Your receipt",
              `• Order: ${input.orderId}`,
              `• Pieces: ${money(input.itemSubtotalCents ?? 0)}`,
              `• Buyer service fee: ${money(input.buyerServiceFeeCents)}`,
              `• Shipping and insurance: ${money(input.shippingCents ?? 0)}. The buyer pays shipping.`,
              `• Total: ${money(input.totalAmountCents ?? 0)}`,
            ].join("\n")
          : `Order: ${input.orderId}`;
      const refundLine = refund ? `\n•${refund}` : "";
      const pieces =
        input.pieceNames && input.pieceNames.length > 0 ? `\n• ${input.pieceNames.join("\n• ")}` : "";
      return {
        subject: `Thank you for your order, ${shortId}`,
        text: `Thank you for your order. Each artist ships their own piece, and we will write as soon as it is on its way.\n\n${receipt}${pieces}${refundLine}${
          input.invoiceUrl ? `\n\nView your invoice: ${input.invoiceUrl}` : ""
        }\n\nYour orders: https://upsyclemarket.com/account/orders`,
      };
    }
    case "shipped": {
      const pieces =
        input.pieceNames && input.pieceNames.length > 0
          ? input.pieceNames.join(", ")
          : input.productTitle ?? "your piece";
      const artist = input.artistName ?? "the artist";
      const lines = [
        `Your piece from ${artist} has shipped.`,
        `Artist: ${artist}`,
        `Pieces: ${pieces}`,
        input.carrier ? `Carrier: ${input.carrier}` : "",
        input.trackingNumber ? `Tracking number: ${input.trackingNumber}` : "",
        input.trackingUrl ? `Track your piece: ${input.trackingUrl}` : "",
        input.estimatedDelivery ? `Estimated delivery: ${input.estimatedDelivery}` : "",
        `Order: ${input.orderId}`,
      ].filter((line) => line.length > 0);
      return { subject: `Your piece is on its way, ${shortId}`, text: lines.join("\n") };
    }
    case "delivered":
      return {
        subject: `Delivered: your UpSycle order ${shortId}`,
        text: `${input.productTitle ?? "Your piece"} from order ${input.orderId} has been delivered.${track}`,
      };
    case "exception":
      return {
        subject: `A delivery update on your order ${shortId}`,
        text: `The carrier reported a problem delivering ${input.productTitle ?? "your piece"} from order ${input.orderId}.${detail}${track} We are working with the artist and the carrier, and will update you.`,
      };
    case "cancelled":
      return {
        subject: `An update on your order ${shortId}`,
        text: `We are sorry to share that ${input.productTitle ?? "an item"} in order ${input.orderId} has been cancelled.${refund} The rest of your order is unaffected.`,
      };
  }
}
