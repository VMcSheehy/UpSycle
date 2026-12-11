import type { Attribution } from "@/lib/attribution";
import { orderTotalCents, paymentIsPaidAndMatches, type StoredCartLine } from "@/lib/stored-cart";
import { publicSellerWhere } from "@/lib/public-catalog";
import { conciergeFeeOnSubtotal } from "@/lib/trade-pricing";

export interface PendingCheckoutState {
  status: "OPEN" | "FULFILLED" | "REFUNDED";
  stripePaymentId: string | null;
  refundDueCents: number;
  refundedAmountCents: number;
}

export interface PendingCheckoutPatch {
  status?: PendingCheckoutState["status"];
  stripePaymentId?: string;
  refundDueCents?: number;
  refundedAmountCents?: number;
}

export interface CreateOrderInput {
  buyerId: string;
  shippingAddressId: string | null;
  totalAmountCents: number;
  buyerServiceFeeCents: number;
  tradeOrder?: boolean;
  conciergeProjectId?: string | null;
  conciergeFeeCents?: number;
  stripePaymentId: string;
  lines: StoredCartLine[];
  attribution?: Attribution | null;
}

export interface CheckoutTx {
  findOrderByStripePaymentId(stripePaymentId: string): Promise<{ id: string } | null>;
  // True only when the row still had enough stock and the seller was approved.
  // False means this line is left off the order and refunded.
  decrementIfAvailable(productId: string, quantity: number): Promise<boolean>;
  createOrder(input: CreateOrderInput): Promise<{ id: string }>;
  savePending(patch: PendingCheckoutPatch): Promise<void>;
}

export interface CheckoutStore {
  findOrderByStripePaymentId(stripePaymentId: string): Promise<{ id: string } | null>;
  withPaymentLock<T>(stripePaymentId: string, fn: (tx: CheckoutTx) => Promise<T>): Promise<T>;
}

export type CartFulfillmentResult =
  | { outcome: "ignored_unpaid" }
  | { outcome: "duplicate"; orderId: string | null }
  | { outcome: "refunded"; refundedCents: number; reason: "amount" | "no_stock" | "unreadable_cart" }
  | { outcome: "fulfilled"; orderId: string; refundedCents: number };

export interface CartFulfillmentInput {
  paymentStatus: string | null;
  amountTotal: number | null;
  /** Trade Pro card hold: the PaymentIntent is authorized, not captured yet. */
  holdAuthorized?: boolean;
  stripePaymentId: string;
  pending: PendingCheckoutState & {
    buyerId: string;
    shippingAddressId: string | null;
    totalAmountCents: number;
    buyerServiceFeeCents?: number;
    tradeOrder?: boolean;
    conciergeProjectId?: string | null;
    conciergeFeeCents?: number;
    lines: StoredCartLine[] | null;
    attribution?: Attribution | null;
  };
  store: CheckoutStore;
  refund: (amountCents: number) => Promise<void>;
  savePending: (patch: PendingCheckoutPatch) => Promise<void>;
}

function outstandingRefund(pending: PendingCheckoutState): number {
  return Math.max(0, pending.refundDueCents - pending.refundedAmountCents);
}

async function finishRefund(
  pending: PendingCheckoutState,
  stripePaymentId: string,
  amountCents: number,
  reason: "amount" | "no_stock" | "unreadable_cart",
  refund: (amountCents: number) => Promise<void>,
  savePending: (patch: PendingCheckoutPatch) => Promise<void>,
): Promise<CartFulfillmentResult> {
  await savePending({
    stripePaymentId,
    refundDueCents: amountCents,
  });
  if (amountCents > 0) {
    await refund(amountCents);
  }
  await savePending({
    status: "REFUNDED",
    stripePaymentId,
    refundDueCents: amountCents,
    refundedAmountCents: pending.refundedAmountCents + amountCents,
  });
  return { outcome: "refunded", refundedCents: amountCents, reason };
}

// Records an order only when Stripe reports the session paid and the amount
// matches the total saved at checkout. Stock is taken inside the caller's
// transaction. Lines that cannot be filled are omitted and refunded. A second
// delivery of the same payment id does not decrement stock again.
export async function fulfillPaidCart(input: CartFulfillmentInput): Promise<CartFulfillmentResult> {
  const { pending, stripePaymentId } = input;
  const stillDue = outstandingRefund(pending);

  if (pending.stripePaymentId === stripePaymentId && stillDue > 0) {
    await input.refund(stillDue);
    const status = pending.status === "FULFILLED" ? "FULFILLED" : "REFUNDED";
    await input.savePending({
      refundedAmountCents: pending.refundedAmountCents + stillDue,
      status,
    });
    if (status === "FULFILLED") {
      const existing = await input.store.findOrderByStripePaymentId(stripePaymentId);
      return { outcome: "fulfilled", orderId: existing?.id ?? "", refundedCents: stillDue };
    }
    return { outcome: "refunded", refundedCents: stillDue, reason: "amount" };
  }

  if (pending.status === "REFUNDED" || pending.status === "FULFILLED") {
    const existing = pending.stripePaymentId
      ? await input.store.findOrderByStripePaymentId(pending.stripePaymentId)
      : null;
    return { outcome: "duplicate", orderId: existing?.id ?? null };
  }

  const paid = paymentIsPaidAndMatches(input.paymentStatus, input.amountTotal, pending.totalAmountCents);
  const held = input.holdAuthorized === true && input.amountTotal === pending.totalAmountCents;
  if (!paid && !held) {
    if (!input.holdAuthorized && input.paymentStatus !== "paid") {
      return { outcome: "ignored_unpaid" };
    }
    if (input.holdAuthorized) {
      return { outcome: "ignored_unpaid" };
    }
    const refundCents = input.amountTotal && input.amountTotal > 0 ? input.amountTotal : 0;
    return finishRefund(pending, stripePaymentId, refundCents, "amount", input.refund, input.savePending);
  }

  if (!pending.lines) {
    const refundCents = input.amountTotal ?? pending.totalAmountCents;
    return finishRefund(
      pending,
      stripePaymentId,
      refundCents,
      "unreadable_cart",
      input.refund,
      input.savePending,
    );
  }

  const locked = await input.store.withPaymentLock(stripePaymentId, async (tx) => {
    const existing = await tx.findOrderByStripePaymentId(stripePaymentId);
    if (existing) {
      return {
        duplicate: existing,
        order: null as { id: string } | null,
        skipped: [] as StoredCartLine[],
        refundDueCents: 0,
      };
    }

    const fulfilled: StoredCartLine[] = [];
    const skipped: StoredCartLine[] = [];
    for (const line of pending.lines ?? []) {
      const taken = await tx.decrementIfAvailable(line.productId, line.quantity);
      if (taken) fulfilled.push(line);
      else skipped.push(line);
    }

    // A full refund (nothing left to ship) returns the buyer service fee.
    // A partial stock refund returns only the missing lines. The fee stays
    // on the order because the rest of the order was still purchased.
    const buyerServiceFeeCents = pending.buyerServiceFeeCents ?? 0;
    const originalConcierge = pending.conciergeFeeCents ?? 0;
    const fulfilledSubtotal = fulfilled.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
    const keptConcierge =
      originalConcierge > 0 && fulfilled.length > 0 ? conciergeFeeOnSubtotal(fulfilledSubtotal) : 0;
    const conciergeRefund = Math.max(0, originalConcierge - keptConcierge);
    const refundDueCents =
      orderTotalCents(skipped) + (fulfilled.length === 0 ? buyerServiceFeeCents : 0) + conciergeRefund;
    if (fulfilled.length === 0) {
      await tx.savePending({
        status: "REFUNDED",
        stripePaymentId,
        refundDueCents,
        refundedAmountCents: 0,
      });
      return { duplicate: null, order: null, skipped, refundDueCents };
    }

    const order = await tx.createOrder({
      buyerId: pending.buyerId,
      shippingAddressId: pending.shippingAddressId,
      totalAmountCents: orderTotalCents(fulfilled) + buyerServiceFeeCents + keptConcierge,
      buyerServiceFeeCents,
      tradeOrder: pending.tradeOrder === true,
      conciergeProjectId: pending.conciergeProjectId ?? null,
      conciergeFeeCents: keptConcierge,
      stripePaymentId,
      lines: fulfilled,
      attribution: pending.attribution ?? null,
    });
    await tx.savePending({
      status: "FULFILLED",
      stripePaymentId,
      refundDueCents,
      refundedAmountCents: 0,
    });
    return { duplicate: null, order, skipped, refundDueCents };
  });

  if (locked.duplicate) {
    return { outcome: "duplicate", orderId: locked.duplicate.id };
  }

  const refundedCents = locked.refundDueCents;
  if (refundedCents > 0) {
    await input.refund(refundedCents);
    await input.savePending({ refundedAmountCents: refundedCents });
  }

  if (!locked.order) {
    return { outcome: "refunded", refundedCents, reason: "no_stock" };
  }

  return { outcome: "fulfilled", orderId: locked.order.id, refundedCents };
}

// Prisma filter for the production stock update. A line is taken only when
// enough units remain and the seller is still approved.
export function stockDecrementWhere(productId: string, quantity: number, now = new Date()) {
  return {
    id: productId,
    inventoryCount: { gte: quantity },
    sellerProfile: publicSellerWhere(now),
  };
}
