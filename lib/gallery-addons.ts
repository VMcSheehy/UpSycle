// Gallery add-ons. One price for every gallery. Founding discounts do not
// apply. Freight on the shipping desk stays buyer-paid.

export type GalleryAddonInterval = "month" | "one_time";

export interface GalleryAddon {
  key: string;
  name: string;
  description: string;
  priceCents: number;
  interval: GalleryAddonInterval;
  unit: string;
}

export const GALLERY_ADDONS: GalleryAddon[] = [
  {
    key: "virtual_exhibition",
    name: "Virtual exhibition page",
    description: "A curated online show of up to 15 works, with a curatorial essay, live for 4 weeks.",
    priceCents: 14900,
    interval: "one_time",
    unit: "show",
  },
  {
    key: "viewing_room",
    name: "Private viewing room",
    description: "A private link to a hand-picked set of works for one designer or collector.",
    priceCents: 2900,
    interval: "month",
    unit: "room",
  },
  {
    key: "roster_spotlight",
    name: "Artist roster spotlight",
    description: "One represented artist in the newsletter and three social stories, plus a roster banner.",
    priceCents: 8900,
    interval: "one_time",
    unit: "campaign",
  },
  {
    key: "event_promotion",
    name: "Opening & event promotion",
    description: "An event page with RSVP, an email to followers and the trade list, and two social posts.",
    priceCents: 12900,
    interval: "one_time",
    unit: "event",
  },
  {
    key: "featured_collection",
    name: "Featured collection",
    description: "A six-work collection at the top of one art-form page for a week, labeled Highlighted.",
    priceCents: 4900,
    interval: "one_time",
    unit: "week",
  },
  {
    key: "photography_credits",
    name: "Professional photography credits",
    description: "The five-shot set for a work: main, close-up, in-room, side, and process. Sold per 10 works.",
    priceCents: 34900,
    interval: "one_time",
    unit: "10 works",
  },
  {
    key: "shipping_desk",
    name: "White-glove shipping desk",
    description: "A person who coordinates crating, insured freight, and install quotes. Freight stays buyer-paid.",
    priceCents: 4900,
    interval: "month",
    unit: "month",
  },
  {
    key: "trade_matchmaking",
    name: "Designer trade matchmaking",
    description: "Your collections matched to open designer briefs, with an introduction by name.",
    priceCents: 9900,
    interval: "month",
    unit: "month",
  },
];

const BY_KEY = new Map(GALLERY_ADDONS.map((addon) => [addon.key, addon]));

/** One catalog price per add-on. Founding discounts do not apply. */
export function galleryAddonLookupKey(key: string): string {
  return `upsycle_gallery_addon_${key}`;
}

export function galleryAddonByKey(key: string | null | undefined): GalleryAddon | null {
  if (!key) return null;
  return BY_KEY.get(key) ?? null;
}
