import { attributionFromUnknown } from "@/lib/attribution";

export interface SocialReportRow {
  source: string;
  campaign: string;
  visits: number;
  orders: number;
  revenueCents: number;
  applications: number;
  signups: number;
}

export interface SocialReportInput {
  visits: Array<{ source: string | null; campaign: string | null }>;
  orders: Array<{ attribution: unknown; totalAmountCents: number }>;
  applications: Array<{ attribution: unknown }>;
  signups: Array<{ attribution: unknown }>;
}

function groupKey(source: string, campaign: string): string {
  return `${source}\0${campaign}`;
}

function touchKey(attribution: unknown): { source: string; campaign: string } | null {
  const parsed = attributionFromUnknown(attribution);
  if (!parsed) return null;
  const source = parsed.last.source ?? parsed.first.source;
  const campaign = parsed.last.campaign ?? parsed.first.campaign;
  if (!source && !campaign) return null;
  return { source: source || "direct", campaign: campaign || "(none)" };
}

/** Visits, orders, revenue, applications, and signups grouped by last-touch source and campaign. */
export function aggregateSocialReport(input: SocialReportInput): SocialReportRow[] {
  const rows = new Map<string, SocialReportRow>();

  function rowFor(source: string, campaign: string): SocialReportRow {
    const key = groupKey(source, campaign);
    const existing = rows.get(key);
    if (existing) return existing;
    const created: SocialReportRow = {
      source,
      campaign,
      visits: 0,
      orders: 0,
      revenueCents: 0,
      applications: 0,
      signups: 0,
    };
    rows.set(key, created);
    return created;
  }

  for (const visit of input.visits) {
    const source = visit.source?.trim() || "";
    const campaign = visit.campaign?.trim() || "";
    if (!source && !campaign) continue;
    const row = rowFor(source || "direct", campaign || "(none)");
    row.visits += 1;
  }

  for (const order of input.orders) {
    const key = touchKey(order.attribution);
    if (!key) continue;
    const row = rowFor(key.source, key.campaign);
    row.orders += 1;
    row.revenueCents += order.totalAmountCents;
  }

  for (const application of input.applications) {
    const key = touchKey(application.attribution);
    if (!key) continue;
    rowFor(key.source, key.campaign).applications += 1;
  }

  for (const signup of input.signups) {
    const key = touchKey(signup.attribution);
    if (!key) continue;
    rowFor(key.source, key.campaign).signups += 1;
  }

  return [...rows.values()].sort((a, b) => {
    if (b.revenueCents !== a.revenueCents) return b.revenueCents - a.revenueCents;
    if (b.visits !== a.visits) return b.visits - a.visits;
    return a.source.localeCompare(b.source) || a.campaign.localeCompare(b.campaign);
  });
}
