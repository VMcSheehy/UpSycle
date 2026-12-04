export interface HomeWork {
  id: string;
  paid?: boolean;
}

/** At most four paid Highlighted works, then curated and newer pieces, ten total. */
export function composeFeatured<T extends HomeWork>(input: {
  paid: T[];
  curated: T[];
  fill: T[];
}): Array<T & { highlighted: boolean }> {
  const paid = input.paid.slice(0, 4).map((work) => ({ ...work, highlighted: true }));
  const seen = new Set(paid.map((work) => work.id));
  const rest = [...input.curated, ...input.fill].filter((work) => {
    if (seen.has(work.id)) return false;
    seen.add(work.id);
    return true;
  });
  return [...paid, ...rest.slice(0, 10 - paid.length).map((work) => ({ ...work, highlighted: false }))];
}

export function artistOfTheWeekWorks<T>(works: T[]): T[] {
  return works.slice(0, 6);
}
