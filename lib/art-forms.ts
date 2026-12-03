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
