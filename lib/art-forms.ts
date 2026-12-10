export const ART_FORMS = [
  { id: "jewelry", label: "Jewelry" },
  { id: "painting", label: "Painting" },
  { id: "photography", label: "Photography" },
  { id: "glass", label: "Glass" },
  { id: "woodworking", label: "Woodworking" },
] as const;

export type ArtFormId = (typeof ART_FORMS)[number]["id"];

export function isArtFormId(value: string | null | undefined): value is ArtFormId {
  return ART_FORMS.some((form) => form.id === value);
}

export const TRADE_PROJECT_TYPES = ["residential", "hospitality", "commercial"] as const;

export type TradeProjectType = (typeof TRADE_PROJECT_TYPES)[number];

export function isTradeProjectType(value: string): value is TradeProjectType {
  return (TRADE_PROJECT_TYPES as readonly string[]).includes(value);
}

/** Full project services. Residential trade work is not a concierge project. */
export const CONCIERGE_PROJECT_TYPES = TRADE_PROJECT_TYPES.filter(
  (type): type is "hospitality" | "commercial" => type === "hospitality" || type === "commercial",
);

export type ConciergeProjectType = (typeof CONCIERGE_PROJECT_TYPES)[number];

export function isConciergeProjectType(value: string): value is ConciergeProjectType {
  return (CONCIERGE_PROJECT_TYPES as readonly string[]).includes(value);
}
