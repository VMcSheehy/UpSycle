import type Stripe from "stripe";

import { formatTierPrice } from "@/lib/tiers";
import { logError, logInfo, logWarning } from "@/lib/log";
import { prisma } from "@/lib/prisma";
import { sendHtmlEmail } from "@/lib/order-email";
import { AUDIENCE_FROM_EMAIL } from "@/lib/audience-email";
import { audienceEmailMaySend } from "@/lib/audience-mail";
import { EMAIL_COLORS, escapeHtml } from "@/lib/email-brand";
import { adminAlertEmail } from "@/lib/vetting";

function brandedNoticeHtml(subject: string, text: string): string {
  const { clay, sand, blush, cream, white, black } = EMAIL_COLORS;
  const body = text
    .split("\n")
    .map((line) =>
      line.trim()
        ? `<p style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:${black};">${escapeHtml(line)}</p>`
        : "",
    )
    .join("");
  return `<!DOCTYPE html><html lang="en"><body style="margin:0;background:${white};color:${black};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;">
        <tr><td style="background:${black};padding:24px 28px;font-family:Georgia,'Times New Roman',serif;color:${cream};letter-spacing:0.14em;text-transform:uppercase;">UpSycle Market</td></tr>
        <tr><td style="height:3px;background:${clay};font-size:0;">&nbsp;</td></tr>
        <tr><td style="height:3px;background:${sand};font-size:0;">&nbsp;</td></tr>
        <tr><td style="height:3px;background:${blush};font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px;background:${white};"><p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:${black};">${escapeHtml(subject)}</p>${body}</td></tr>
      </table>
    </td></tr></table></body></html>`;
}

export interface OrderChargeNotice {
  subject: string;
  text: string;
}

export function orderChargeNotice(input: {
  kind: "refund" | "dispute";
  orderId: string;
  amountCents: number;
  detail?: string | null;
}): OrderChargeNotice {
  const amount = formatTierPrice(input.amountCents);
  if (input.kind === "dispute") {
    const detail = input.detail?.trim() ? ` Stripe reason: ${input.detail.trim()}.` : "";
    return {
      subject: `Card dispute on order ${input.orderId}`,
      text: `A card dispute was opened on order ${input.orderId} for ${amount}.${detail} Review it in Stripe and on the order before the response deadline.`,
    };
  }
  return {
    subject: `Refund recorded on order ${input.orderId}`,
    text: `Stripe reported a refund of ${amount} on order ${input.orderId}. The order now shows that refund.`,
  };
}

function paymentIntentId(value: string | Stripe.PaymentIntent | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

export function paymentIntentIdFromCharge(charge: Stripe.Charge): string | null {
  return paymentIntentId(charge.payment_intent);
}

export function paymentIntentIdFromDispute(dispute: Stripe.Dispute): string | null {
  return paymentIntentId(dispute.payment_intent);
}

async function notifyAdmin(notice: OrderChargeNotice): Promise<void> {
  const to = adminAlertEmail();
  if (!audienceEmailMaySend()) {
    logInfo("order-charge.admin-held", { to, subject: notice.subject });
    return;
  }
  const result = await sendHtmlEmail({
    to,
    from: AUDIENCE_FROM_EMAIL,
    subject: notice.subject,
    text: notice.text,
    html: brandedNoticeHtml(notice.subject, notice.text),
  });
  if (result === "failed") logWarning("order-charge.admin-email-failed", { subject: notice.subject });
}

/**
 * Records a refund or dispute on the order that owns the charge.
 * A charge with no order is logged and acknowledged so Stripe does not retry.
 */
export async function recordOrderChargeEvent(input: {
  eventId: string;
  eventType: string;
  paymentIntentId: string | null;
  kind: "refund" | "dispute";
  amountCents: number;
  disputeId?: string | null;
  disputeStatus?: string | null;
  detail?: string | null;
  at: Date;
}): Promise<"saved" | "duplicate" | "ignored"> {
  const existing = await prisma.processedStripeEvent.findUnique({ where: { id: input.eventId } });
  if (existing) return "duplicate";
  if (!input.paymentIntentId) {
    logWarning("order-charge.missing-payment-intent", { eventId: input.eventId, eventType: input.eventType });
    return "ignored";
  }
  const order = await prisma.order.findUnique({
    where: { stripePaymentId: input.paymentIntentId },
    select: { id: true },
  });
  if (!order) {
    logWarning("order-charge.no-order", { eventId: input.eventId, eventType: input.eventType });
    return "ignored";
  }

  const notice = orderChargeNotice({
    kind: input.kind,
    orderId: order.id,
    amountCents: input.amountCents,
    detail: input.detail,
  });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.processedStripeEvent.create({ data: { id: input.eventId, type: input.eventType } });
      if (input.kind === "refund") {
        await tx.order.update({
          where: { id: order.id },
          data: { refundedAt: input.at, chargeRefundedCents: input.amountCents },
        });
      } else {
        await tx.order.update({
          where: { id: order.id },
          data: {
            stripeDisputeId: input.disputeId ?? null,
            disputeStatus: input.disputeStatus ?? "open",
            disputedAt: input.at,
          },
        });
      }
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "P2002") {
      return "duplicate";
    }
    throw err;
  }

  try {
    await notifyAdmin(notice);
  } catch (err) {
    logError("order-charge.admin-email", err, { orderId: order.id });
  }
  return "saved";
}
