import { cache } from "react";
import { prisma } from "@/lib/prisma";

// Taxonomy used to seed `categories` (prisma/seed.ts) and the admin placement
// screen. Public browse navigation does NOT read this list — it loads the
// tree from the database via getCategoryTree(), so a category added in the
// database shows up without a code change.
//
// Category slugs are globally unique in the schema (`Category.slug @unique`),
// so subcategory slugs are prefixed with their parent (e.g. "jewelry-other"
// and "furniture-other" instead of two rows both named "other").

export interface CategoryNode {
  name: string;
  slug: string;
  children?: CategoryNode[];
}

// Clothing/Apparel was removed from the marketplace and from the production
// database. These slugs stay excluded so a leftover row can never reappear
// in the menu, the footer, or a browse URL.
const RETIRED_CATEGORY_SLUGS = [
  "clothing",
  "clothing-womens",
  "clothing-mens",
  "home-goods",
  "home-goods-woodworking",
  "home-goods-glassblowing",
  "home-goods-pottery",
  "home-goods-other",
  "furniture",
  "furniture-dresser",
  "furniture-table",
  "furniture-chair",
  "furniture-other",
] as const;

const retiredSlugList: string[] = [...RETIRED_CATEGORY_SLUGS];

// Display order for the original taxonomy. Anything newer still shows; it
// just sorts after these, by name. This is not the menu itself — the rows
// come from the database.
const PREFERRED_SLUG_ORDER = ["jewelry", "painting", "photography", "glass", "woodworking"];

function byPreferredSlug<T extends { slug: string; name: string }>(a: T, b: T): number {
  const ai = PREFERRED_SLUG_ORDER.indexOf(a.slug);
  const bi = PREFERRED_SLUG_ORDER.indexOf(b.slug);
  if (ai === -1 && bi === -1) return a.name.localeCompare(b.name);
  if (ai === -1) return 1;
  if (bi === -1) return -1;
  return ai - bi;
}

export function isRetiredCategorySlug(slug: string): boolean {
  return retiredSlugList.includes(slug);
}

export function retiredCategorySlugs(): string[] {
  return retiredSlugList;
}

/** Top-level categories and their subcategories, from the database. */
const ART_FORM_SLUGS = ["jewelry", "painting", "photography", "glass", "woodworking"];

export const getCategoryTree = cache(async (): Promise<CategoryNode[]> => {
  const rows = await prisma.category.findMany({
    where: { slug: { in: ART_FORM_SLUGS } },
    select: { name: true, slug: true },
  });
  return ART_FORM_SLUGS.flatMap((slug) => {
    const row = rows.find((category) => category.slug === slug);
    return row ? [{ name: row.name, slug: row.slug }] : [];
  });
});

export const getCategoryBySlug = cache(async (slug: string) => {
  if (isRetiredCategorySlug(slug)) return null;
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      parent: { select: { id: true, name: true, slug: true, parentId: true } },
      children: {
        where: { slug: { notIn: retiredSlugList } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      },
    },
  });
  if (!category) return null;
  return {
    ...category,
    children: [...category.children].sort(byPreferredSlug),
  };
});

export const ART_FORMS = ["Jewelry", "Painting", "Photography", "Glass", "Woodworking"] as const;

export const CATEGORY_TREE: CategoryNode[] = [
  { name: "Jewelry", slug: "jewelry" },
  { name: "Painting", slug: "painting" },
  { name: "Photography", slug: "photography" },
  { name: "Glass", slug: "glass" },
  { name: "Woodworking", slug: "woodworking" },
];
