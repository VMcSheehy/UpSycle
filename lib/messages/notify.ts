import { escapeHtml, EMAIL_COLORS } from "@/lib/email-brand";
import { logInfo } from "@/lib/log";
import { personName } from "@/lib/messages/access";
import { prisma } from "@/lib/prisma";
import { sendHtmlEmail } from "@/lib/order-email";
import { getSiteUrl } from "@/lib/site-url";

function siteOrigin(): string {
  try {
    return getSiteUrl();
  } catch {
    return "http://localhost:3000";
  }
}

function excerpt(body: string): string {
  const clean = body.replace(/\s+/g, " ").trim();
  if (clean.length <= 180) return clean;
  return `${clean.slice(0, 177)}…`;
}

/**
 * Notifies the other person that a note is waiting.
 * SES inbound is not part of this stack, so the letter links back to UpSycle
 * and says that a reply to the email is not delivered into the thread.
 * DEMO_MODE and a missing from-address are handled by sendHtmlEmail.
 */
export async function notifyNewMessage(messageId: string): Promise<void> {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    include: {
      sender: { select: { id: true, firstName: true, lastName: true } },
      thread: {
        include: {
          buyer: { select: { id: true, email: true, firstName: true, lastName: true } },
          counterparty: { select: { id: true, email: true, firstName: true, lastName: true } },
          product: { select: { title: true } },
        },
      },
    },
  });
  if (!message) return;

  const recipients = message.staffPost
    ? [message.thread.buyer, message.thread.counterparty]
    : [message.senderId === message.thread.buyerId ? message.thread.counterparty : message.thread.buyer];

  const work = message.thread.product?.title ?? (message.thread.orderId ? "your order" : "a work on UpSycle");
  const fromName = message.staffPost ? "UpSycle" : personName(message.sender);
  const link = `${siteOrigin()}/inbox/${message.thread.id}`;
  const preview = excerpt(message.body);
  const subject = `A note on UpSycle — ${work}`;
  const { clay, sand, cream, black } = EMAIL_COLORS;

  for (const recipient of recipients) {
    if (recipient.id === message.senderId) continue;
    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: recipient.id, blockedId: message.senderId },
          { blockerId: message.senderId, blockedId: recipient.id },
        ],
      },
      select: { id: true },
    });
    if (blocked) continue;

    const text = [
      `${fromName} left a note about ${work}.`,
      "",
      preview,
      "",
      `Reply on UpSycle: ${link}`,
      "",
      "A reply to this email is not delivered. The conversation stays on UpSycle.",
    ].join("\n");

    const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:${black};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${black};">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">
        <tr><td style="padding:0 8px 12px;font-family:Georgia,serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:${clay};">UpSycle Market</td></tr>
        <tr><td style="padding:0 8px 16px;font-family:Georgia,serif;font-size:28px;line-height:1.25;color:${cream};">A note is waiting</td></tr>
        <tr><td style="padding:0 8px 12px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:${cream};">${escapeHtml(fromName)} wrote about ${escapeHtml(work)}.</td></tr>
        <tr><td style="padding:0 8px 20px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:${sand};">${escapeHtml(preview)}</td></tr>
        <tr><td style="padding:0 8px 20px;"><a href="${escapeHtml(link)}" style="font-family:Georgia,serif;font-size:14px;letter-spacing:0.12em;text-transform:uppercase;color:${black};background:${clay};text-decoration:none;padding:12px 18px;display:inline-block;">Reply on UpSycle</a></td></tr>
        <tr><td style="padding:0 8px;font-family:Georgia,serif;font-size:13px;line-height:1.5;color:${sand};">A reply to this email is not delivered. The conversation stays on UpSycle.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    const result = await sendHtmlEmail({
      to: recipient.email,
      subject,
      html,
      text,
      from: process.env.SES_FROM_EMAIL?.trim() ?? "",
    });
    logInfo("message-email.result", { messageId, to: recipient.id, result });
  }
}
