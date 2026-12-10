// Welcome, approval, and trade letters. Each letter shows only its audience's
// prices. Sent from hello@upsyclemarket.com once SES production access is on.
// The pre-launch sentence is config: set EMAIL_PRELAUNCH_LINE, or "off" to remove it.

import { SELLER_PLANS, TRIAL_DAYS } from "@/lib/tiers";
import {
  FOUNDING_GALLERY_CAP,
  FOUNDING_GALLERY_DISCOUNT_MONTHS,
  FOUNDING_GALLERY_DISCOUNT_PERCENT,
  GALLERY_PLANS,
  galleryPriceCents,
} from "@/lib/gallery-plans";
import {
  FOUNDING_TRADE_PRO_MONTHS,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
  TRADE_PRO_ANNUAL_CENTS,
  TRADE_PRO_SPEND_WAIVER_CENTS,
  conciergeEmail,
  conciergeName,
} from "@/lib/trade-program";
import { BUYER_FEE_BANDS, BUYER_FEE_MINIMUM_CENTS } from "@/lib/buyer-fee";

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
    `Top Artist, ${dollars(top.monthlyPriceCents)} a month: unlimited listings, top search ranking, the Top Artist badge, one homepage week every month, and first consideration for Artist of the Week and our newsletter.`,
    `Featured Artist, ${dollars(featured.monthlyPriceCents)} a month: up to 50 listings, one subcategory highlight week every month, the Featured Artist badge and basic sales stats.`,
    `Artist, ${dollars(artist.monthlyPriceCents)} a month: a standard shop page with up to 15 listings, and one category highlight week every month.`,
    `Every plan begins with a ${TRIAL_DAYS}-day free trial, and you can change plans at any time. At launch there is no UpSycle commission on your sales. Buyers pay shipping and a buyer service fee on top of your price. Your payout is the full price of the work. UpSycle keeps shipping and insurance, and absorbs card processing fees from the buyer service fee.`,
  ];
}

function galleryPlanSentences(): string[] {
  return [
    ...GALLERY_PLANS.map((plan) => {
      const monthly = dollars(galleryPriceCents(plan.id, "month", 30));
      const annual = dollars(galleryPriceCents(plan.id, "year", 30));
      if (plan.id === "ENTERPRISE") {
        return `Enterprise, 31 or more artists: ${monthly} a month, or ${annual} a year, plus ${dollars(plan.extraArtistMonthlyCents)} a month (${dollars(galleryPriceCents("ENTERPRISE", "year", 31) - galleryPriceCents("ENTERPRISE", "year", 30))} a year) for each artist over 30.`;
      }
      return `${plan.name}, ${plan.summary}: ${monthly} a month, or ${annual} a year.`;
    }),
    "Every gallery artist receives Featured Artist visibility. You can upgrade any artist to Top Artist for $12 a month. UpSycle takes no commission from the gallery on sales. Your payout is the full price of the work. Buyers pay shipping and a buyer service fee on top of the price. UpSycle keeps shipping and insurance, and absorbs card processing fees from the buyer service fee.",
    `Every gallery plan begins with a ${TRIAL_DAYS}-day free trial, whether you pay monthly or annually.`,
    `Our first ${FOUNDING_GALLERY_CAP} galleries receive 3 months free, then ${FOUNDING_GALLERY_DISCOUNT_PERCENT}% off for the next ${FOUNDING_GALLERY_DISCOUNT_MONTHS} months. Annual billing is 10 times the monthly price, which includes two months. The founding offer applies to the plan, not to add-ons.`,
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
          ${escapeHtml(input.footer)}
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
  const version = input.termsVersion ?? "2026-08-25";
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
      preview: "What happens next, and the plans for independent artists.",
      button: { label: "View your application", href: `${site}/sell/pending` },
      paragraphs: [
        `Hi ${first},`,
        "Thank you for applying to UpSycle Market. We are a curated marketplace for independent fine artists working in jewelry, painting, photography, glass and woodworking, and for the collectors and interior designers who look for original work. Every artist is reviewed by hand, so everything on the site earns its place.",
        "Curated, never crowded. A juried roster in five art forms, with no mass-produced goods. Presented like a gallery. Large photography, your story and your studio, in a setting that matches the work. Serious buyers. We are building our audience around collectors and high-end interior designers, with a trade program that brings designers to your work. Your name on your work. You set your prices and run your own shop.",
        ...artistPlanSentences(),
        ...(input.foundingArtist
          ? [
              "As a Founding Artist you receive 90 days free, then 50% off for 9 months, then the full price.",
            ]
          : []),
        "Review. Our team looks at your five sample photos and your website or social links. Most applications are reviewed within a few business days. Approval. You will receive an email with a private link to build your storefront. Build your storefront. Add your story and portrait, your first listings, choose your plan, and connect your bank account through Stripe, our payment partner, so you are paid directly. UpSycle never sees or stores your bank details. Be seen. Approved artists are eligible for Artist of the Week, social spotlights and our newsletter, all chosen by our curators.",
        ...launchParagraphs,
      ],
      footer: `You are receiving this because you applied at upsyclemarket.com and accepted our Terms & Conditions (version ${version}) and Privacy Policy. support@upsyclemarket.com`,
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
        `Thank you for applying on behalf of ${gallery}. UpSycle Market is a curated marketplace for independent fine artists in jewelry, painting, photography, glass and woodworking, and for the collectors and interior designers who buy original work. We built a gallery plan so your whole roster can join under one subscription, with your gallery's name beside every artist you represent.`,
        "One subscription, one storefront. Your gallery pays one monthly or annual plan instead of every artist paying separately. Curated company. Every artist on the site passes the same review, in the same five art forms. Designers at the door. Our trade program brings interior designers looking for original work to your roster. You stay at the center. Sales are paid to your gallery's account, and you settle with your artists.",
        ...galleryPlanSentences(),
        "Review. We look at your gallery, your website and the representative works you shared. Most applications are reviewed within a few business days. Approval. You will receive an email with a private link to build your gallery storefront. Build your storefront. Add your gallery profile, invite your artists by email, upload listings, and connect your payout account through Stripe, our payment partner. UpSycle never sees or stores your bank details. Artist review. Each artist is reviewed individually, and you confirm you hold a consignment agreement with each. Be seen. Gallery artists are eligible for Artist of the Week, social spotlights and our newsletter, chosen by our curators.",
        ...launchParagraphs,
      ],
      footer: `You are receiving this because you applied at upsyclemarket.com and accepted our Terms & Conditions and Gallery Agreement (version ${version}) and Privacy Policy. support@upsyclemarket.com`,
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
        "Welcome to UpSycle Market. We are a curated marketplace for original work by independent fine artists, in jewelry, painting, photography, glass and woodworking, built so designers can source art without chasing the artist, the framer, the shipper and the installer separately.",
        "Original, juried work. Every artist is reviewed by hand. No mass-produced goods and no prints on demand. One trusted source. One account, one invoice and a named art concierge for your projects. Made for specifying. Exact sizes, mediums and lead times, so a piece fits the wall you are designing for.",
        `Free to join. There is no fee to hold a trade account. Trade pricing. Artists opt in to trade pricing, typically ${TRADE_DISCOUNT_DEFAULT_PERCENT}% off, set by each artist between ${TRADE_DISCOUNT_MIN_PERCENT}% and ${TRADE_DISCOUNT_MAX_PERCENT}%. Trade prices are visible when you are signed in. No buyer service fee on trade orders. Trade Pro, ${pro} a year, adds priority proposals, memo and net-30 terms for approved firms. It is waived once your firm has spent ${waiver}. Founding designers receive Trade Pro free for the first ${FOUNDING_TRADE_PRO_MONTHS} months. Shipping is always paid by the buyer. White-glove delivery and installation are quoted at cost and shown before you commit.`,
        "Trade verification. Upload your resale certificate and share your firm website or portfolio. We aim to review within 1 business day. Approval. Your trade prices unlock when you sign in. Meet your concierge. A named art advisor responds to your project brief with curated proposals from our artists. Source with ease. Hold pieces while your client decides, keep project boards, and receive one invoice.",
        ...launchParagraphs,
      ],
      footer: `You are receiving this because you applied at upsyclemarket.com and accepted our Terms & Conditions and Trade Terms (version ${version}) and Privacy Policy. support@upsyclemarket.com`,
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
        "Welcome to UpSycle Market, a curated marketplace for original work by independent fine artists: jewelry, painting, photography, glass and woodworking. Every artist is reviewed by hand, so you can shop with confidence.",
        `Shipping is calculated for each piece and shown before you pay. ${buyerFeeSentence()}`,
        "Meet the artist. Every piece comes with the artist's story, studio and process.",
        "Are you an interior designer? Apply for a free trade account with trade pricing and a personal art concierge.",
        ...launchParagraphs,
      ],
      footer:
        "You are receiving this because you created an account at upsyclemarket.com and accepted our Terms & Conditions and Privacy Policy. support@upsyclemarket.com",
    });
  }

  if (input.id === "seller-approved") {
    const gallery = input.audience === "gallery";
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: "You're approved: build your UpSycle storefront",
      preview: "Your private link, and the five steps to go live.",
      button: {
        label: "Build your storefront",
        href: gallery ? `${site}/galleries/onboarding` : `${site}/sell/onboarding`,
      },
      paragraphs: [
        `Hi ${first},`,
        `Congratulations. After a careful review, ${shop} is approved for UpSycle Market. We selected you for the quality and authenticity of your work, and we are glad to have you.`,
        "Your storefront takes about 30 minutes. You can save your progress and return any time with the same link.",
        gallery
          ? `1. Your story. Add your gallery profile and logo. 2. Your work. Invite your artists by email. Each artist is reviewed individually. 3. Your plan. Confirm your gallery plan and begin your ${TRIAL_DAYS}-day free trial. You can pay monthly or annually. Annual billing is 10 times the monthly price, which includes two months. Founding Galleries receive 3 months free, then ${FOUNDING_GALLERY_DISCOUNT_PERCENT}% off for ${FOUNDING_GALLERY_DISCOUNT_MONTHS} months. 4. Your payouts. Connect the gallery's bank account through Stripe, our payment partner. Use the gallery's business details. Payouts go to the gallery, for the full price of each work. UpSycle never sees or stores your bank details. 5. Publish. When your payout account is verified, your shop goes live.`
          : `1. Your story. Add a portrait, a photo of your studio and a few lines about your practice. 2. Your work. Upload your first listings. Each piece needs a clean main photo, a close-up, an in-room shot for scale, a side or back view and a process shot. 3. Your plan. Choose your plan and begin your ${TRIAL_DAYS}-day free trial. 4. Your payouts. Connect your bank account through Stripe, our payment partner. Stripe will ask for your legal name, tax details and bank account. UpSycle never sees or stores them. Your payout is the full price of the work. 5. Publish. When your payout account is verified, your shop goes live.`,
        "Once you are live, our curators consider every artist for Artist of the Week, social spotlights and our newsletter.",
        "Questions at any step? Write to support@upsyclemarket.com and a person will answer.",
      ],
      footer: "UpSycle Market",
    });
  }

  if (input.id === "trade-verified") {
    const name = conciergeName();
    const mailbox = conciergeEmail();
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: "Your UpSycle Trade account is verified",
      preview: "Trade pricing is now unlocked, and your concierge is ready.",
      button: { label: "See trade pricing", href: `${site}/browse` },
      paragraphs: [
        `Hi ${first},`,
        `Your trade account for ${firm} is verified. Trade pricing is now visible whenever you sign in, and trade orders carry no buyer service fee.`,
        `Your art concierge is ${name}. Send a brief, with your wall sizes, palette, budget and timeline, to ${mailbox}, and expect curated proposals from our artists.`,
      ],
      footer: "UpSycle Market",
    });
  }

  if (input.id === "application-needs-info") {
    return renderLetter({
      id: input.id,
      logoUrl: logo(input),
      subject: "We need a little more to review your UpSycle application",
      preview: "A note from the review, and how to reply.",
      paragraphs: [
        `Hi ${first},`,
        "Thank you for your application. We need a little more before we can finish the review.",
        input.note?.trim() || "Please reply to this letter with the detail we asked for.",
        "Reply to support@upsyclemarket.com and a person will continue the review.",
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
      id: "trade-verified",
      firstName: "Amelia",
      firmName: "Hart & Field",
    }),
  ];
}
