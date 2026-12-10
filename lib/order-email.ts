import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

import { isDemoMode } from "@/lib/demo-mode";
import { logError, logInfo } from "@/lib/log";
import type { OrderEmailKind } from "@/lib/order-email-content";
import { orderEmailContent } from "@/lib/order-email-content";

export type { OrderEmailKind };
export { orderEmailContent };

let client: SESv2Client | undefined;

function sesClient(): SESv2Client {
  if (!client) {
    client = new SESv2Client({ region: process.env.AWS_REGION || process.env.COGNITO_REGION || "us-west-2" });
  }
  return client;
}

export async function sendHtmlEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  from: string;
  unsubscribeUrl?: string;
}): Promise<"sent" | "skipped" | "failed"> {
  if (isDemoMode()) {
    logInfo("demo-email", { to: input.to, subject: input.subject, text: input.text });
    return "skipped";
  }
  const from = input.from.trim();
  if (!from) {
    logInfo("email.skipped", { reason: "from address unset", subject: input.subject });
    return "skipped";
  }
  if (!process.env.SES_FROM_EMAIL?.trim()) {
    logInfo("email.skipped", { reason: "SES_FROM_EMAIL unset", subject: input.subject });
    return "skipped";
  }
  const headers = input.unsubscribeUrl
    ? [
        { Name: "List-Unsubscribe", Value: `<${input.unsubscribeUrl}>` },
        { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
      ]
    : undefined;
  try {
    await sesClient().send(
      new SendEmailCommand({
        FromEmailAddress: from,
        Destination: { ToAddresses: [input.to] },
        Content: {
          Simple: {
            Subject: { Data: input.subject, Charset: "UTF-8" },
            Body: {
              Html: { Data: input.html, Charset: "UTF-8" },
              Text: { Data: input.text, Charset: "UTF-8" },
            },
            Headers: headers,
          },
        },
      }),
    );
    return "sent";
  } catch (err) {
    logError("email.failed", err, { subject: input.subject });
    return "failed";
  }
}

export async function sendTextEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<"sent" | "skipped" | "failed"> {
  if (isDemoMode()) {
    logInfo("demo-email", { to: input.to, subject: input.subject, text: input.text });
    return "skipped";
  }
  const from = process.env.SES_FROM_EMAIL?.trim();
  if (!from) {
    logInfo("email.skipped", { reason: "SES_FROM_EMAIL unset", subject: input.subject });
    return "skipped";
  }
  try {
    await sesClient().send(
      new SendEmailCommand({
        FromEmailAddress: from,
        Destination: { ToAddresses: [input.to] },
        Content: {
          Simple: {
            Subject: { Data: input.subject, Charset: "UTF-8" },
            Body: { Text: { Data: input.text, Charset: "UTF-8" } },
          },
        },
      }),
    );
    return "sent";
  } catch (err) {
    logError("email.failed", err, { subject: input.subject });
    return "failed";
  }
}

export async function sendOrderEmail(input: {
  to: string;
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
  tradeBreakdown?: import("@/lib/trade-pricing").OrderMoneyBreakdown | null;
}): Promise<"sent" | "skipped" | "failed"> {
  const content = orderEmailContent(input);
  if (isDemoMode()) {
    logInfo("demo-email", { to: input.to, subject: content.subject, kind: input.kind, text: content.text });
    return "skipped";
  }
  const from = process.env.SES_FROM_EMAIL?.trim();
  if (!from) {
    logInfo("order-email.skipped", { kind: input.kind, orderId: input.orderId, reason: "SES_FROM_EMAIL unset" });
    return "skipped";
  }

  try {
    await sesClient().send(
      new SendEmailCommand({
        FromEmailAddress: from,
        Destination: { ToAddresses: [input.to] },
        Content: {
          Simple: {
            Subject: { Data: content.subject, Charset: "UTF-8" },
            Body: { Text: { Data: content.text, Charset: "UTF-8" } },
          },
        },
      }),
    );
    logInfo("order-email.sent", { kind: input.kind, orderId: input.orderId });
    return "sent";
  } catch (err) {
    // SES sandbox or a missing domain identity must not undo the order update.
    logError("order-email.failed", err, { kind: input.kind, orderId: input.orderId });
    return "failed";
  }
}
