// Welcome, approval, and trade letters. Each letter shows only its audience's
// prices. Sent from hello@upsyclemarket.com once SES production access is on.
// The pre-launch sentence is config: set EMAIL_PRELAUNCH_LINE, or "off" to remove it.

import { SELLER_PLANS, TRIAL_DAYS } from "@/lib/tiers";
import {
  GALLERY_AGREEMENT_VERSION,
  SELLER_AGREEMENT_VERSION,
  TERMS_VERSION,
  TRADE_TERMS_VERSION,
} from "@/lib/terms";
import {
  FOUNDING_GALLERY_CAP,
  FOUNDING_GALLERY_DISCOUNT_MONTHS,
  FOUNDING_GALLERY_DISCOUNT_PERCENT,
  GALLERY_PLANS,
  galleryPriceCents,
} from "@/lib/gallery-plans";
import {
  CONCIERGE_FEE_PERCENT,
  FOUNDING_TRADE_PRO_MONTHS,
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
  TRADE_PRO_ANNUAL_CENTS,
  TRADE_PRO_PAYMENT_TERMS,
  TRADE_PRO_SPEND_WAIVER_CENTS,
  conciergeEmail,
} from "@/lib/trade-program";
import { BUYER_FEE_BANDS, BUYER_FEE_MINIMUM_CENTS } from "@/lib/buyer-fee";
import { LISTING_REMOVAL_NOTICE, ORIGINAL_WORK_POLICY } from "@/lib/original-work";
import {
  OPERATOR_CITY_LINE,
  OPERATOR_NAME,
  OPERATOR_STREET,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
} from "@/lib/support-email";

export const AUDIENCE_FROM_EMAIL = "hello@upsyclemarket.com";

export const EMAIL_COLORS = {
  clay: "#C78A6E",
  sand: "#D9A188",
  blush: "#ECB7A9",
  cream: "#FFEBE4",
  white: "#FFFFFF",
  black: "#000000",
} as const;

export const ALLOWED_EMAIL_HEX = Object.values(EMAIL_COLORS).map((color) => color.toLowerCase());

export type AudienceEmailId =
  | "artist-welcome"
  | "gallery-welcome"
  | "designer-welcome"
  | "collector-welcome"
  | "seller-approved"
  | "gallery-artist-approved"
  | "trade-verified"
  | "application-rejected"
  | "application-needs-info";

export interface AudienceLetter {
  id: AudienceEmailId;
  subject: string;
  preview: string;
  text: string;
  html: string;
}

export interface LetterButton {
  label: string;
  href: string;
}

const SIGNATURE = ["With appreciation,", "Victoria McSheehy", "Founder, UpSycle Market"].join("\n");

export function prelaunchLine(env: string | undefined = process.env.EMAIL_PRELAUNCH_LINE): string | null {
  if (env === undefined) return "Launch date coming soon.";
  const trimmed = env.trim();
  if (!trimmed || trimmed.toLowerCase() === "off") return null;
  return trimmed;
}

function dollars(cents: number): string {
  const amount = cents / 100;
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function artistPlanSentences(): string[] {
  const [top, featured, artist] = SELLER_PLANS;
  return [
    `Plans, each with a ${TRIAL_DAYS}-day free trial (change any time)`,
    `• ${top.name}, ${dollars(top.monthlyPriceCents)} a month: unlimited listings, top search ranking, ${top.name} badge, first consideration for Artist of the Week.`,
    `• ${featured.name}, ${dollars(featured.monthlyPriceCents)} a month: up to 50 listings, category placement, sales stats.`,
    `• ${artist.name}, ${dollars(artist.monthlyPriceCents)} a month: up to 15 listings, optional highlight spots.`,
    "• No commission on regular sales. You set your prices and receive the full price of the work; buyers pay shipping and a service fee.",
    `• On a trade order, UpSycle keeps ${TRADE_COMMISSION_PERCENT}% of the trade price from your payout.`,
  ];
}

function galleryPlanSentences(): string[] {
  return [
    "Plans (annual = 10 times monthly, two months included)",
    ...GALLERY_PLANS.map((plan) => {
      const monthly = dollars(galleryPriceCents(plan.id, "month", 30));
      const annual = dollars(galleryPriceCents(plan.id, "year", 30));
      if (plan.id === "ENTERPRISE") {
        return `• Enterprise, 31 or more artists: ${monthly} a month / ${annual} a year, plus ${dollars(plan.extraArtistMonthlyCents)} a month (${dollars(galleryPriceCents("ENTERPRISE", "year", 31) - galleryPriceCents("ENTERPRISE", "year", 30))} a year) per artist over 30.`;
      }
      return `• ${plan.name}, ${plan.summary}: ${monthly} a month / ${annual} a year.`;
    }),
    "Included",
    "• Exhibition visibility for every artist; Masterwork upgrade $12 a month.",
    "• No commission on regular sales. Payouts go to your gallery at the full price of the work; you settle with your artists.",
    `• On a trade order, UpSycle keeps ${TRADE_COMMISSION_PERCENT}% of the trade price from the gallery payout.`,
    `• Founding Galleries (first ${FOUNDING_GALLERY_CAP}): 3 months free, then ${FOUNDING_GALLERY_DISCOUNT_PERCENT}% off for ${FOUNDING_GALLERY_DISCOUNT_MONTHS} months, plan only.`,
    `• Every gallery plan begins with a ${TRIAL_DAYS}-day free trial, whether you pay monthly or annually.`,
  ];
}

function buyerFeeSentence(): string {
  const bands = BUYER_FEE_BANDS.map((band, index) => {
    const rate = band.rateBps / 100;
    if (index === 0) return `${rate}% of the first $500`;
    if (band.upToCents === null) return `${rate}% above $10,000`;
    const from = index === 1 ? "$500" : "$2,500";
    const to = index === 1 ? "$2,500" : "$10,000";
    return `${rate}% from ${from} to ${to}`;
  });
  return `Our buyer service fee is ${bands.join(", ")}, with a ${dollars(BUYER_FEE_MINIMUM_CENTS)} minimum. It appears as its own line, and you always see the full total before you pay. Card processing is included in that fee.`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CONTACT_LINE = `${OPERATOR_NAME}, ${OPERATOR_STREET}, ${OPERATOR_CITY_LINE} · ${SUPPORT_PHONE} · ${SUPPORT_EMAIL}`;

function renderLetter(input: {
  id: AudienceEmailId;
  subject: string;
  preview: string;
  paragraphs: string[];
  button?: LetterButton;
  footer: string;
  logoUrl: string;
}): AudienceLetter {
  const text = [
    ...input.paragraphs,
    input.button ? `${input.button.label}: ${input.button.href}` : "",
    SIGNATURE,
    input.footer,
    CONTACT_LINE,
  ]
    .filter((part) => part !== "")
    .join("\n\n");

  const { clay, sand, blush, cream, white, black } = EMAIL_COLORS;
  const body = input.paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.7;color:${black};">${escapeHtml(paragraph)}</p>`,
    )
    .join("");
  const button = input.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="background:${clay};"><a href="${escapeHtml(input.button.href)}" style="display:inline-block;padding:14px 28px;font-family:Georgia,'Times New Roman',serif;font-size:13px;letter-spacing:0.14em;text-transform:uppercase;text-decoration:none;color:${white};">${escapeHtml(input.button.label)}</a></td></tr></table>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(input.subject)}</title></head>
<body style="margin:0;padding:0;background:${white};color:${black};">
  <div style="display:none;max-height:0;overflow:hidden;color:${white};">${escapeHtml(input.preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${white};">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${white};">
        <tr><td style="background:${black};padding:28px 32px;">
          <img src="${escapeHtml(input.logoUrl)}" alt="UpSycle Market" width="168" style="display:block;width:168px;height:auto;border:0;">
        </td></tr>
        <tr><td style="height:3px;background:${clay};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="height:3px;background:${sand};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="height:3px;background:${blush};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:36px 32px 8px;background:${white};">${body}${button}</td></tr>
        <tr><td style="padding:8px 32px 28px;background:${cream};font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.7;color:${black};">
          With appreciation,<br>Victoria McSheehy<br>Founder, UpSycle Market
        </td></tr>
        <tr><td style="padding:18px 32px 28px;background:${white};font-family:Georgia,'Times New Roman',serif;font-size:12px;line-height:1.6;color:${black};">
          ${escapeHtml(input.footer)}<br>${escapeHtml(CONTACT_LINE)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { id: input.id, subject: input.subject, preview: input.preview, text, html };
}

export interface AudienceEmailInput {
  id: AudienceEmailId;
  firstName: string;
  siteUrl?: string;
  logoUrl?: string;
  termsVersion?: string;
  galleryName?: string;
  shopName?: string;
  firmName?: string;
  audience?: "artist" | "gallery";
  foundingArtist?: boolean;
  note?: string;
  prelaunch?: string | null;
  reachOutUrl?: string;
}

function origin(input: AudienceEmailInput): string {
  return (input.siteUrl ?? "https://upsyclemarket.com").replace(/\/$/, "");
}

function logo(input: AudienceEmailInput): string {
  return input.logoUrl ?? `${origin(input)}/brand/wordmark.webp`;
}

export function buildAudienceEmail(input: AudienceEmailInput): AudienceLetter {
  const first = input.firstName.trim() || "there";
  const site = origin(input);
  const version = input.termsVersion ?? TERMS_VERSION;
  const launch = input.prelaunch === undefined ? prelaunchLine() : input.prelaunch;
  const launchParagraphs = launch ? [launch] : [];
  const shop = input.shopName?.trim() || input.galleryName?.trim() || "your studio";
  const gallery = input.galleryName?.trim() || "your gallery";
  const firm = input.firmName?.trim() || "your firm";

  if (input.id === "artist-welcome") {
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: `Welcome to UpSycle Market, ${first}: your application is in`,
      preview: "What happens next, and your plan options.",
      button: { label: "View your application", href: `${site}/sell/pending` },
      paragraphs: [
        `Hi ${first},`,
        "Thank you for applying to UpSycle Market, the curated home for original fine art in jewelry, painting, photography, glass and woodworking. Every application is personally reviewed.",
        ORIGINAL_WORK_POLICY,
        "What happens next",
        "• Review: your sample photos and links, usually within a few business days.",
        "• Approval: an email with a link to build your storefront.",
        "• Storefront: add your story and listings, choose a plan, and connect payouts through Stripe. UpSycle never sees your bank details.",
        ...artistPlanSentences(),
        ...(input.foundingArtist
          ? ["You receive 90 days free, then 50% off for 9 months."]
          : []),
        ...launchParagraphs,
      ],
      footer: `You accepted our Terms & Conditions (version ${version}), Seller Agreement (version ${SELLER_AGREEMENT_VERSION}) and Privacy Policy when you applied at upsyclemarket.com. support@upsyclemarket.com`,
    });
  }

  if (input.id === "gallery-welcome") {
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: `Welcome to UpSycle Market, ${gallery}`,
      preview: "One subscription for your whole roster, and what happens next.",
      button: { label: "View your gallery application", href: `${site}/galleries/pending` },
      paragraphs: [
        `Hi ${first},`,
        `Thank you for applying on behalf of ${gallery}. One subscription brings your whole roster to UpSycle Market, with your gallery's name beside every artist.`,
        ORIGINAL_WORK_POLICY,
        ...galleryPlanSentences(),
        "Next steps",
        "• Review, usually within a few business days.",
        "• Approval email with a link to build your storefront.",
        "• Invite your artists, each personally reviewed under your consignment agreement, and connect payouts through Stripe.",
        "• Buyers pay shipping and the service fee; our trade program brings designers to your roster.",
        ...launchParagraphs,
      ],
      footer: `You accepted our Terms & Conditions (version ${version}), Gallery Agreement (version ${GALLERY_AGREEMENT_VERSION}) and Privacy Policy when you applied at upsyclemarket.com. support@upsyclemarket.com`,
    });
  }

  if (input.id === "designer-welcome") {
    const pro = dollars(TRADE_PRO_ANNUAL_CENTS);
    const waiver = dollars(TRADE_PRO_SPEND_WAIVER_CENTS);
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: `Welcome to UpSycle Trade, ${first}`,
      preview: "A free trade account, trade pricing and a named art concierge.",
      button: { label: "Complete trade verification", href: `${site}/trade/verify` },
      paragraphs: [
        `Hi ${first},`,
        "Welcome to UpSycle Trade: original, personally reviewed fine art in jewelry, painting, photography, glass and woodworking, with one account, one invoice and a named art concierge.",
        ORIGINAL_WORK_POLICY,
        "Your trade account",
        `• Free, with trade pricing typically ${TRADE_DISCOUNT_DEFAULT_PERCENT}% off (artists set ${TRADE_DISCOUNT_MIN_PERCENT}–${TRADE_DISCOUNT_MAX_PERCENT}%), visible when signed in. A listing can turn trade pricing off.`,
        "• No buyer service fee on trade orders.",
        `• UpSycle keeps ${TRADE_COMMISSION_PERCENT}% of the trade price from the seller payout on trade orders.`,
        `• Hospitality and commercial concierge projects add ${CONCIERGE_FEE_PERCENT}% for project services, paid by you.`,
        `• Trade Pro, ${pro} a year: priority proposals, ${TRADE_PRO_PAYMENT_TERMS}. Waived after ${waiver} spent; free for ${FOUNDING_TRADE_PRO_MONTHS} months for founding designers.`,
        "• Buyer pays shipping; white-glove delivery and installation quoted at cost. Payment is by card before the order is placed.",
        "Next steps",
        "• Upload your resale certificate and firm website or portfolio. We aim to review within 1 business day.",
        "• Once approved, trade prices unlock and your concierge answers project briefs with curated proposals.",
        "• Hold pieces while clients decide, keep project boards and receive one invoice.",
        ...launchParagraphs,
      ],
      footer: `You accepted our Terms & Conditions (version ${version}), Trade Terms (version ${TRADE_TERMS_VERSION}) and Privacy Policy when you applied at upsyclemarket.com. support@upsyclemarket.com`,
    });
  }

  if (input.id === "collector-welcome") {
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: "Welcome to UpSycle Market",
      preview: "Original work from independent artists, shipped with care.",
      button: { label: "Explore the collection", href: `${site}/browse` },
      paragraphs: [
        `Hi ${first},`,
        "Welcome to UpSycle Market, the curated home for original fine art. Every artist is personally reviewed, so you can collect with confidence.",
        ORIGINAL_WORK_POLICY,
        "• Every piece comes with the artist's story and studio.",
        "• Shipping is shown before you pay, and the buyer pays it.",
        `• ${buyerFeeSentence()}`,
        "• Interior designer? Ask about a free trade account with trade pricing.",
        ...launchParagraphs,
      ],
      footer: `You accepted our Terms & Conditions (version ${version}) and Privacy Policy at upsyclemarket.com. support@upsyclemarket.com`,
    });
  }

  if (input.id === "seller-approved") {
    const isGallery = input.audience === "gallery";
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: isGallery
        ? "You're approved: build your UpSycle gallery storefront"
        : "You're approved: build your UpSycle storefront",
      preview: isGallery ? "Five steps to bring your gallery live." : "Five steps to go live.",
      button: {
        label: isGallery ? "Build your gallery storefront" : "Build your storefront",
        href: isGallery ? `${site}/galleries/onboarding` : `${site}/sell/onboarding`,
      },
      paragraphs: isGallery
        ? [
            `Hi ${first},`,
            `Congratulations: ${gallery} is approved for UpSycle Market. We are delighted to welcome you.`,
            `${ORIGINAL_WORK_POLICY} ${LISTING_REMOVAL_NOTICE}`,
            "Your gallery storefront takes about 30 minutes; sign in any time to continue.",
            "1. Your story: gallery profile and logo.",
            "2. Your artists: invite them by email; each is personally reviewed.",
            `3. Your plan: monthly or annual (10 times monthly). Begin your ${TRIAL_DAYS}-day free trial. Founding Galleries receive 3 months free, then ${FOUNDING_GALLERY_DISCOUNT_PERCENT}% off for ${FOUNDING_GALLERY_DISCOUNT_MONTHS} months.`,
            "4. Payouts: connect the gallery's bank through Stripe with its business details. Payouts go to the gallery at the full price of the work.",
            "5. Publish: you go live once payouts are verified.",
            "Once live, your artists are considered for Artist of the Week and our newsletter. Questions? support@upsyclemarket.com",
          ]
        : [
            `Hi ${first},`,
            `Congratulations: ${shop} is approved for UpSycle Market, selected for the quality of your work. We are delighted to welcome you.`,
            `${ORIGINAL_WORK_POLICY} ${LISTING_REMOVAL_NOTICE}`,
            "Your storefront takes about 30 minutes; sign in any time to continue.",
            "1. Your story: portrait, studio photo, a few lines on your practice.",
            "2. Your work: first listings, each with main, close-up, in-room, side or back, and process photos.",
            `3. Your plan: choose one and start your ${TRIAL_DAYS}-day free trial.`,
            "4. Payouts: connect your bank through Stripe. UpSycle never sees your details; you receive the full price of the work.",
            "5. Publish: you go live once payouts are verified.",
            "Once live, you are considered for Artist of the Week and our newsletter. Questions? support@upsyclemarket.com",
          ],
      footer: "UpSycle Market",
    });
  }

  if (input.id === "gallery-artist-approved") {
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: `You're approved: welcome to UpSycle Market with ${gallery}`,
      preview: `You are now part of ${gallery}'s roster on UpSycle.`,
      paragraphs: [
        `Hi ${first},`,
        `Congratulations: you are approved to show on UpSycle Market with ${gallery}.`,
        `${ORIGINAL_WORK_POLICY} ${LISTING_REMOVAL_NOTICE}`,
        `• You appear with ${gallery} beside your name, with Exhibition visibility.`,
        `• ${gallery} manages your listings and receives payment, settling with you under your consignment agreement.`,
        "• Our curators consider you for Artist of the Week and our newsletter.",
        `Questions about listings? Ask ${gallery}. Anything else: support@upsyclemarket.com`,
      ],
      footer: "UpSycle Market",
    });
  }

  if (input.id === "trade-verified") {
    const mailbox = conciergeEmail();
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: "Your UpSycle Trade account is verified",
      preview: "Trade pricing is unlocked, and your concierge is ready.",
      button: { label: "See trade pricing", href: `${site}/browse` },
      paragraphs: [
        `Hi ${first},`,
        `${firm} is verified. Welcome to UpSycle Trade.`,
        "• Trade pricing shows whenever you sign in.",
        "• No buyer service fee on trade orders.",
        `• Send project briefs (sizes, palette, budget, timeline) to ${mailbox} for curated proposals.`,
      ],
      footer: "UpSycle Market",
    });
  }

  if (input.id === "application-needs-info") {
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: "We need a little more to review your UpSycle application",
      preview: "A note from the review, and where to send it.",
      paragraphs: [
        `Hi ${first},`,
        "Thank you for applying. To finish our review, we need a little more:",
        input.note?.trim() || "Please share the detail we asked for.",
        "Reply or write to support@upsyclemarket.com and a person will continue.",
      ],
      footer: "You are receiving this because you applied at upsyclemarket.com.",
    });
  }

  const reachOut = input.reachOutUrl?.trim();
  return renderLetter({
    id: "application-rejected",
    logoUrl: logo(input),
    subject: "An update on your UpSycle Market application",
    preview: "Our decision after review.",
    button: reachOut ? { label: "Reach out to Victoria", href: reachOut } : undefined,
    paragraphs: [
      `Hi ${first},`,
      "Thank you for the care you put into your application. After review, it is not a fit for the roster we are building right now.",
      input.note?.trim() || "This decision is about the current roster, not the quality of your practice.",
      ORIGINAL_WORK_POLICY,
      reachOut
        ? "If you would like Victoria to look again, use the link in this letter. One message is enough."
        : "You are welcome to write to support@upsyclemarket.com if you have a question.",
    ],
    footer: "You are receiving this because you applied at upsyclemarket.com.",
  });
}

export function sampleAudienceEmails(logoUrl = "https://upsyclemarket.com/brand/wordmark.webp"): AudienceLetter[] {
  const shared = { logoUrl, siteUrl: "https://upsyclemarket.com", prelaunch: prelaunchLine(undefined) };
  return [
    buildAudienceEmail({ ...shared, id: "artist-welcome", firstName: "Elena", termsVersion: "2026-08-25" }),
    buildAudienceEmail({
      ...shared,
      id: "gallery-welcome",
      firstName: "James",
      galleryName: "North Room",
      termsVersion: "2026-08-25",
    }),
    buildAudienceEmail({ ...shared, id: "designer-welcome", firstName: "Amelia", termsVersion: "2026-08-25" }),
    buildAudienceEmail({ ...shared, id: "collector-welcome", firstName: "Claire" }),
    buildAudienceEmail({
      ...shared,
      id: "seller-approved",
      firstName: "Elena",
      shopName: "Elena Voss Studio",
      audience: "artist",
    }),
    buildAudienceEmail({
      ...shared,
      id: "gallery-artist-approved",
      firstName: "Elena",
      galleryName: "North Room",
    }),
    buildAudienceEmail({
      ...shared,
      id: "trade-verified",
      firstName: "Amelia",
      firmName: "Hart & Field",
    }),
  ];
}
