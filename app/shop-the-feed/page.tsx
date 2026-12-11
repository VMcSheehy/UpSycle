import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { sellerDisplayName } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { compareFeedPosts, feedHref } from "@/lib/social-feed";

export const dynamic = "force-dynamic";

const PLATFORM_LABEL: Record<string, string> = {
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  PINTEREST: "Pinterest",
  FACEBOOK: "Facebook",
};

export async function generateMetadata(): Promise<Metadata> {
  const first = await prisma.socialFeedPost.findFirst({
    where: { hidden: false },
    orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    select: { imageUrl: true },
  });
  const title = "Shop the feed — UpSycle Market";
  const description = "Pieces from the UpSycle studios, as they appear on social.";
  const image = first?.imageUrl ?? "/og.png";
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: image, alt: "Shop the feed" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function ShopTheFeedPage() {
  const rows = await prisma.socialFeedPost.findMany({
    where: { hidden: false },
    include: {
      product: { select: { id: true, title: true, inventoryCount: true } },
      sellerProfile: {
        select: {
          slug: true,
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
  });

  const posts = [...rows].sort(compareFeedPosts).flatMap((post) => {
    const href = feedHref({
      targetType: post.targetType,
      productId: post.productId,
      sellerSlug: post.sellerProfile?.slug ?? null,
      categorySlug: post.categorySlug,
      targetUrl: post.targetUrl,
    });
    if (!href) return [];
    const caption =
      post.product?.title ??
      (post.sellerProfile ? sellerDisplayName(post.sellerProfile) : null) ??
      post.categorySlug ??
      "UpSycle";
    return [
      {
        id: post.id,
        href,
        imageUrl: post.imageUrl,
        caption,
        platform: PLATFORM_LABEL[post.platform] ?? "Social",
        sold: post.product ? post.product.inventoryCount <= 0 : false,
      },
    ];
  });

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFEBE4]">
      <header className="flex items-center justify-between px-4 py-3">
        <Link href="/" className="inline-flex items-center no-underline">
          <Image
            src="/brand/mark.webp"
            alt="UpSycle Market"
            width={880}
            height={721}
            priority
            className="h-9 w-auto"
          />
        </Link>
        <Link href="/browse" className="text-[0.62rem] uppercase tracking-[0.16em] text-[#D9A188] no-underline">
          Browse all works
        </Link>
      </header>
      <div className="px-4 pb-3">
        <h1 className="font-serif text-[2rem] font-normal leading-none text-[#FFFFFF]">Shop the feed</h1>
        <p className="mt-2 text-[0.85rem] text-[#ECB7A9]">From the studios, as posted.</p>
      </div>
      {posts.length === 0 ? (
        <p className="px-4 py-10 text-[0.9rem] text-[#ECB7A9]">New pieces will appear here.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-px bg-[#C78A6E] sm:grid-cols-3">
          {posts.map((post, index) => (
            <li key={post.id} className="bg-[#000000]">
              <Link href={post.href} className="block no-underline">
                <span className="relative block aspect-square overflow-hidden bg-[#000000]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- feed images are stored URLs and local uploads */}
                  <img
                    src={post.imageUrl}
                    alt={post.caption}
                    width={640}
                    height={640}
                    loading={index < 2 ? "eager" : "lazy"}
                    decoding="async"
                    fetchPriority={index === 0 ? "high" : "auto"}
                    className="h-full w-full object-cover"
                  />
                  {post.sold && (
                    <span className="absolute left-2 top-2 bg-[#C78A6E] px-1.5 py-0.5 text-[0.5rem] font-semibold uppercase tracking-[0.12em] text-[#000000]">
                      Sold
                    </span>
                  )}
                </span>
                <span className="block px-2 py-2">
                  <span className="block truncate text-[0.75rem] text-[#FFFFFF]">{post.caption}</span>
                  <span className="block text-[0.58rem] uppercase tracking-[0.12em] text-[#D9A188]">{post.platform}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
