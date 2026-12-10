export type OrderEmailKind = "placed" | "shipped" | "delivered" | "cancelled" | "exception";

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
      const receipt =
        input.buyerServiceFeeCents != null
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
      return {
        subject: `Thank you for your order, ${shortId}`,
        text: `Thank you for your order. Each artist ships their own piece, and we will write as soon as it is on its way.\n\n${receipt}${refundLine}${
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
