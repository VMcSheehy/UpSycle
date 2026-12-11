// Brand shell for campaign letters. The only colors used in the HTML are
// the six below, plus the wordmark. Postal address is the one on the privacy notice.

import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/support-email";

export const EMAIL_COLORS = {
  clay: "#C78A6E",
  sand: "#D9A188",
  blush: "#ECB7A9",
  cream: "#FFEBE4",
  white: "#FFFFFF",
  black: "#000000",
} as const;

export const ALLOWED_EMAIL_COLORS = Object.values(EMAIL_COLORS);

export const MARKET_POSTAL_ADDRESS = {
  name: "UpSycle Market LLC",
  lines: ["3020 Alta Vista Dr.", "Fallbrook, CA 92028", "United States"],
};

export const EMAIL_TAGLINE = "Created By US, Treasured By You";

/** Campaign letters are sent from this address. Order mail still uses SES_FROM_EMAIL. */
export const CAMPAIGN_FROM_EMAIL = "hello@upsyclemarket.com";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function postalAddressText(): string {
  return [
    `Sent from ${CAMPAIGN_FROM_EMAIL}`,
    MARKET_POSTAL_ADDRESS.name,
    ...MARKET_POSTAL_ADDRESS.lines,
    `${SUPPORT_PHONE} · ${SUPPORT_EMAIL}`,
  ].join("\n");
}

export function brandedEmailHtml(input: {
  logoUrl: string;
  kicker: string;
  title: string;
  introHtml: string;
  bodyHtml: string;
  unsubscribeUrl: string;
  preferencesUrl: string;
}): string {
  const { clay, sand, cream, white, black } = EMAIL_COLORS;
  const address = [escapeHtml(MARKET_POSTAL_ADDRESS.name), ...MARKET_POSTAL_ADDRESS.lines.map(escapeHtml)].join("<br>");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background:${black};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${black};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${black};">
          <tr>
            <td align="center" style="padding:12px 0 8px;">
              <img src="${escapeHtml(input.logoUrl)}" alt="UpSycle Market" width="148" style="display:block;width:148px;height:auto;border:0;">
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:0 24px 8px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:${clay};">
              ${escapeHtml(EMAIL_TAGLINE)}
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:${sand};">
              ${escapeHtml(input.kicker)}
            </td>
          </tr>
          <tr>
            <td style="padding:10px 28px 0;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.2;color:${cream};">
              ${escapeHtml(input.title)}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 8px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.65;color:${cream};">
              ${input.introHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 8px;">
              ${input.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 8px;font-family:Georgia,'Times New Roman',serif;font-size:12px;line-height:1.7;color:${sand};">
              Sent from ${escapeHtml(CAMPAIGN_FROM_EMAIL)}<br>
              ${address}<br>
              ${escapeHtml(SUPPORT_PHONE)} · <a href="mailto:${SUPPORT_EMAIL}" style="color:${clay};">${escapeHtml(SUPPORT_EMAIL)}</a><br>
              <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${clay};">Unsubscribe</a>
              &nbsp;·&nbsp;
              <a href="${escapeHtml(input.preferencesUrl)}" style="color:${clay};">Email preferences</a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 28px;font-family:Georgia,'Times New Roman',serif;font-size:11px;line-height:1.6;color:${white};">
              You are receiving this because you have a shop on UpSycle or you asked for the weekly letter.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function emailButton(label: string, href: string): string {
  const { clay, black } = EMAIL_COLORS;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;">
    <tr>
      <td style="background:${clay};">
        <a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 28px;font-family:Georgia,'Times New Roman',serif;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;text-decoration:none;color:${black};">${escapeHtml(label)}</a>
      </td>
    </tr>
  </table>`;
}
