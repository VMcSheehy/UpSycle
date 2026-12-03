// Homepage placement split.
// Four spots are the Top Artist perk: every Top Artist is scheduled for one
// week each month, spread evenly across the weeks. Four other spots are the
// paid Highlighted add-on for every tier. A seller never fills both at once.

export const TOP_ARTIST_HOME_SLOTS = 4;
export const PAID_HOME_ADDON_SLOTS = 4;

export function monthKeyFromDate(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}`;
}

/** Weeks are seven-day blocks from the 1st. A 31-day month has five. */
export function weeksInMonth(date: Date): { weekIndex: number; weekCount: number } {
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const weekCount = Math.ceil(lastDay / 7);
  const weekIndex = Math.min(weekCount - 1, Math.floor((date.getUTCDate() - 1) / 7));
  return { weekIndex, weekCount };
}

export function assignTopArtistWeeks<T extends { id: string }>(artists: T[], weekCount: number): T[][] {
  const weeks: T[][] = Array.from({ length: Math.max(1, weekCount) }, () => []);
  const sorted = [...artists].sort((a, b) => a.id.localeCompare(b.id));
  sorted.forEach((artist, index) => {
    weeks[index % weeks.length].push(artist);
  });
  return weeks;
}

/**
 * Rotation spots are filled first. Paid add-ons cannot reuse those sellers.
 * Extra artists scheduled into a crowded week stay on the admin list; only
 * TOP_ARTIST_HOME_SLOTS are on the homepage.
 */
export function homepagePlacement<T extends { id: string }>(input: {
  scheduled: T[];
  paid: T[];
}): { rotation: T[]; paid: T[] } {
  const rotation = input.scheduled.slice(0, TOP_ARTIST_HOME_SLOTS);
  const taken = new Set(rotation.map((artist) => artist.id));
  const paid = input.paid.filter((artist) => !taken.has(artist.id)).slice(0, PAID_HOME_ADDON_SLOTS);
  return { rotation, paid };
}
