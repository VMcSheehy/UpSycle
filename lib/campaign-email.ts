// HTML and text for the two scheduled letters. Neither function sends mail.

import {
  addonCycleConfig,
  addonOfferings,
  formatCycleDate,
  formatPacificDateTime,
  upcomingAddonCycle,
  type AddonCycleWindow,
  type AddonEmailKind,
  type AddonOffering,
} from "@/lib/addon-cycle";
import { EMAIL_COLORS, brandedEmailHtml, emailButton, escapeHtml, postalAddressText } from "@/lib/email-brand";

export interface FeaturedSellerCard {
  name: string;
  blurb: string;
  href: string;
  imageUrl: string | null;
  place: string;
}

export interface CampaignLetter {
  subject: string;
  html: string;
  text: string;
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.65;color:${EMAIL_COLORS.cream};">${text}</p>`;
}

function offeringRows(offerings: AddonOffering[]): string {
  const { white, black, clay, blush } = EMAIL_COLORS;
  return offerings
    .map(
      (offering) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px;background:${white};">
        <tr>
          <td style="padding:16px 18px;font-family:Georgia,'Times New Roman',serif;">
            <div style="font-size:18px;color:${black};">${escapeHtml(offering.name)}</div>
            <div style="margin-top:4px;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:${clay};">${escapeHtml(offering.priceLabel)}</div>
            <div style="margin-top:8px;font-size:14px;line-height:1.5;color:${black};background:${blush};padding:8px 10px;">${escapeHtml(offering.detail)}</div>
          </td>
        </tr>
      </table>`,
    )
    .join("");
}

function sellerCard(seller: FeaturedSellerCard, heading: string | null): string {
  const { white, black, clay, cream } = EMAIL_COLORS;
  const image = seller.imageUrl
    ? `<img src="${escapeHtml(seller.imageUrl)}" alt="${escapeHtml(seller.name)}" width="544" style="display:block;width:100%;max-width:544px;height:auto;border:0;">`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${cream};"><tr><td align="center" style="padding:36px 12px;font-family:Georgia,'Times New Roman',serif;font-size:28px;color:${clay};">${escapeHtml(seller.name.slice(0, 1) || "U")}</td></tr></table>`;
  const kicker = heading
    ? `<div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:${clay};">${escapeHtml(heading)}</div>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;background:${white};">
    <tr><td>${image}</td></tr>
    <tr>
      <td style="padding:16px 18px 18px;font-family:Georgia,'Times New Roman',serif;">
        ${kicker}
        <div style="margin-top:${heading ? "6px" : "0"};font-size:22px;color:${black};">${escapeHtml(seller.name)}</div>
        <div style="margin-top:4px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:${clay};">${escapeHtml(seller.place)}</div>
        <div style="margin-top:10px;font-size:15px;line-height:1.55;color:${black};">${escapeHtml(seller.blurb)}</div>
        <div style="margin-top:12px;"><a href="${escapeHtml(seller.href)}" style="color:${clay};font-size:13px;letter-spacing:0.12em;text-transform:uppercase;text-decoration:none;">View the shop</a></div>
      </td>
    </tr>
  </table>`;
}

export function addonWindowLetter(input: {
  kind: AddonEmailKind;
  cycle: AddonCycleWindow;
  offerings: AddonOffering[];
  chooseUrl: string;
  unsubscribeUrl: string;
  preferencesUrl: string;
  logoUrl: string;
}): CampaignLetter {
  const opens = formatPacificDateTime(input.cycle.windowOpens);
  const closes = formatPacificDateTime(input.cycle.windowCloses);
  const closesDay = formatCycleDate(input.cycle.windowCloses);
  const starts = formatCycleDate(input.cycle.cycleStart);
  const ends = formatCycleDate(new Date(input.cycle.cycleEnd.getTime() - 24 * 60 * 60 * 1000));
  const lastChance = input.kind === "last_chance";
  const subject = lastChance
    ? `A last invitation: the selection window closes ${closesDay}`
    : "The selection window is open";
  const title = lastChance ? "Before the window closes" : "The window is open";
  const intro = lastChance
    ? `A last invitation to choose your highlights for the cycle beginning ${starts}. The window closes ${closes} Pacific Time. The cycle runs through ${ends}.`
    : `The selection window is open for our next four-week cycle, ${starts} through ${ends}. Window opens ${opens} Pacific Time. Window closes ${closes} Pacific Time.`;
  const note =
    "Every plan includes one highlight week each month, and an unused week does not roll over. You can also buy one week or all 4 weeks of the cycle. Open your marketing page to claim the included week or buy a spot while a purchase window is live.";
  const textLines = [
    subject,
    "",
    intro,
    "",
    ...input.offerings.map((offering) => `${offering.name} — ${offering.priceLabel}. ${offering.detail}`),
    "",
    note,
    "",
    `Choose: ${input.chooseUrl}`,
    "",
    postalAddressText(),
    `Unsubscribe: ${input.unsubscribeUrl}`,
    `Email preferences: ${input.preferencesUrl}`,
  ];
  return {
    subject,
    text: textLines.join("\n"),
    html: brandedEmailHtml({
      logoUrl: input.logoUrl,
      kicker: "For artists",
      title,
      introHtml: paragraph(escapeHtml(intro)) + paragraph(escapeHtml(note)),
      bodyHtml: offeringRows(input.offerings) + emailButton("Choose your spots", input.chooseUrl),
      unsubscribeUrl: input.unsubscribeUrl,
      preferencesUrl: input.preferencesUrl,
    }),
  };
}

export function featuredSellersLetter(input: {
  weekLabel: string;
  sellers: FeaturedSellerCard[];
  /** Included only when an Artist of the Week record exists. There is no such model today. */
  artistOfTheWeek: FeaturedSellerCard | null;
  unsubscribeUrl: string;
  preferencesUrl: string;
  logoUrl: string;
}): CampaignLetter {
  const subject = "This week on UpSycle";
  const intro = input.artistOfTheWeek
    ? `A quiet look at the artists featured on UpSycle for the week of ${input.weekLabel}, beginning with the Artist of the Week.`
    : `A quiet look at the artists featured on UpSycle for the week of ${input.weekLabel}. Each was placed on the homepage, a category, or a highlight.`;
  const cards = [
    input.artistOfTheWeek ? sellerCard(input.artistOfTheWeek, "Artist of the Week") : "",
    ...input.sellers.map((seller) => sellerCard(seller, null)),
  ].join("");
  const textPeople = [
    ...(input.artistOfTheWeek ? [`Artist of the Week: ${input.artistOfTheWeek.name} — ${input.artistOfTheWeek.blurb} ${input.artistOfTheWeek.href}`] : []),
    ...input.sellers.map((seller) => `${seller.name} (${seller.place}) — ${seller.blurb} ${seller.href}`),
  ];
  return {
    subject,
    text: [subject, "", intro, "", ...textPeople, "", postalAddressText(), `Unsubscribe: ${input.unsubscribeUrl}`, `Email preferences: ${input.preferencesUrl}`].join("\n"),
    html: brandedEmailHtml({
      logoUrl: input.logoUrl,
      kicker: "The weekly letter",
      title: "This week on UpSycle",
      introHtml: paragraph(escapeHtml(intro)),
      bodyHtml: cards,
      unsubscribeUrl: input.unsubscribeUrl,
      preferencesUrl: input.preferencesUrl,
    }),
  };
}

export interface CampaignPreview {
  id: string;
  file: string;
  label: string;
  letter: CampaignLetter;
}

function upcomingMonday(now: Date): Date {
  const day = now.getUTCDay();
  const delta = day === 1 ? 0 : (8 - day) % 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + delta));
}

/** Sample letters for the admin preview and the screenshot script. Not a send. Dates follow the next real cycle. */
export function sampleCampaignPreviews(
  logoUrl: string,
  siteUrl = "https://upsyclemarket.com",
  now = new Date(),
): CampaignPreview[] {
  const cycle = upcomingAddonCycle(now, addonCycleConfig({}));
  const shared = {
    cycle,
    offerings: addonOfferings(),
    chooseUrl: `${siteUrl}/sell/marketing`,
    unsubscribeUrl: `${siteUrl}/api/newsletter/unsubscribe?token=sample`,
    preferencesUrl: `${siteUrl}/newsletter/preferences?token=sample`,
    logoUrl,
  };
  const ada: FeaturedSellerCard = {
    name: "Ada Voss",
    blurb: "Large-format oil paintings of the Pacific coastline, built in layered glazes over many months.",
    href: `${siteUrl}/sellers/ada-voss`,
    imageUrl: null,
    place: "Homepage spotlight",
  };
  const lena: FeaturedSellerCard = {
    name: "Lena Ortiz",
    blurb: "Blown-glass vessels in deep cobalt, each signed and numbered.",
    href: `${siteUrl}/sellers/lena-ortiz`,
    imageUrl: null,
    place: "Category highlight",
  };
  return [
    {
      id: "addon-open",
      file: "addon-window-open",
      label: "Add-on window opens",
      letter: addonWindowLetter({ ...shared, kind: "open" }),
    },
    {
      id: "addon-last-chance",
      file: "addon-window-last-chance",
      label: "Add-on window, last chance",
      letter: addonWindowLetter({ ...shared, kind: "last_chance" }),
    },
    {
      id: "featured-weekly",
      file: "featured-weekly",
      label: "Weekly featured artists",
      letter: featuredSellersLetter({
        weekLabel: formatCycleDate(upcomingMonday(now)),
        sellers: [lena],
        artistOfTheWeek: ada,
        unsubscribeUrl: shared.unsubscribeUrl,
        preferencesUrl: shared.preferencesUrl,
        logoUrl,
      }),
    },
  ];
}
