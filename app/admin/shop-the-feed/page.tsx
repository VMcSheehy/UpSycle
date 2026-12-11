import CopySocialLink from "@/components/admin/CopySocialLink";
import { sellerDisplayName } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { compareFeedPosts } from "@/lib/social-feed";
import { CATEGORY_TREE } from "@/lib/categories";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shop the feed — Admin — UpSycle Market",
};

const inputClass = "mt-1 w-full border border-[#C78A6E] bg-[#000000] px-2 py-2 text-[0.85rem] text-[#FFEBE4]";

export default async function AdminShopTheFeedPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const [posts, products, artists] = await Promise.all([
    prisma.socialFeedPost.findMany({
      include: {
        product: { select: { id: true, title: true } },
        sellerProfile: {
          select: { slug: true, user: { select: { firstName: true, lastName: true, email: true } } },
        },
      },
    }),
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      take: 80,
      select: {
        id: true,
        title: true,
        sellerProfile: { select: { user: { select: { firstName: true, lastName: true, email: true } } } },
      },
    }),
    prisma.sellerProfile.findMany({
      where: { approvalStatus: "APPROVED" },
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true, user: { select: { firstName: true, lastName: true, email: true } } },
    }),
  ]);

  const ordered = [...posts].sort(compareFeedPosts);
  const listings = products.map((product) => ({
    id: product.id,
    label: `${product.title} — ${sellerDisplayName(product.sellerProfile)}`,
  }));
  const artistChoices = artists.map((artist) => ({ id: artist.id, label: sellerDisplayName(artist) }));
  const categories = CATEGORY_TREE.map((category) => ({ id: category.slug, label: category.name }));

  return (
    <section>
      <div className="eyebrow">Shop the feed</div>
      <h1 className="admin-page-title">Shop the feed</h1>
      <p className="admin-page-sub">
        Posts on /shop-the-feed. Pinned posts stay on top. A lower order number comes first. Equal order shows the
        newest post first.
      </p>

      {error && <p className="mb-6 border border-[#C78A6E] px-3 py-2 text-[0.85rem] text-[#ECB7A9]">{error}</p>}

      <div className="mb-10 max-w-md border border-[#C78A6E] p-4">
        <h2 className="mb-3 font-serif text-[1.4rem] font-normal text-[#FFEBE4]">Copy social link</h2>
        <CopySocialLink listings={listings} artists={artistChoices} categories={categories} defaultCampaign="spring-edit" />
      </div>

      <form action="/api/admin/shop-the-feed" method="post" encType="multipart/form-data" className="mb-12 grid max-w-xl gap-3">
        <input type="hidden" name="intent" value="create" />
        <h2 className="font-serif text-[1.4rem] font-normal text-[#FFEBE4]">Add a post</h2>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Image file
          <input className={`${inputClass} text-[#ECB7A9]`} type="file" name="image" accept="image/jpeg,image/png,image/webp" />
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Or image URL
          <input className={inputClass} type="url" name="imageUrl" placeholder="https:// or /demo/works/river-hoops.svg" />
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Platform
          <select className={inputClass} name="platform" defaultValue="instagram">
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="pinterest">Pinterest</option>
            <option value="facebook">Facebook</option>
          </select>
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Destination
          <select className={inputClass} name="targetType" defaultValue="LISTING">
            <option value="LISTING">Listing</option>
            <option value="ARTIST">Artist</option>
            <option value="CATEGORY">Category</option>
            <option value="HOME">Homepage</option>
            <option value="URL">URL</option>
          </select>
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Listing
          <select className={inputClass} name="productId">
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Artist
          <select className={inputClass} name="sellerProfileId">
            {artists.map((artist) => (
              <option key={artist.id} value={artist.id}>
                {sellerDisplayName(artist)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Category
          <select className={inputClass} name="categorySlug">
            {CATEGORY_TREE.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          URL
          <input className={inputClass} name="targetUrl" placeholder="/browse" />
        </label>
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Order
          <input className={inputClass} type="number" name="sortOrder" defaultValue={0} />
        </label>
        <label className="flex items-center gap-2 text-[0.75rem] text-[#FFEBE4]">
          <input type="checkbox" name="pinned" /> Pin to the top
        </label>
        <label className="flex items-center gap-2 text-[0.75rem] text-[#FFEBE4]">
          <input type="checkbox" name="hidden" /> Hide
        </label>
        <button type="submit" className="bg-[#C78A6E] px-4 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-[#000000]">
          Add post
        </button>
      </form>

      <h2 className="mb-4 font-serif text-[1.4rem] font-normal text-[#FFEBE4]">Posts</h2>
      <ul className="grid gap-4">
        {ordered.map((post) => {
          const label =
            post.product?.title ??
            (post.sellerProfile ? sellerDisplayName(post.sellerProfile) : null) ??
            post.categorySlug ??
            post.targetUrl ??
            "Homepage";
          return (
            <li key={post.id} className="grid gap-3 border border-[#C78A6E] p-3 sm:grid-cols-[96px_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.imageUrl} alt="" className="h-24 w-24 object-cover" />
              <div>
                <p className="text-[0.85rem] text-[#FFFFFF]">
                  {label}
                  {post.pinned ? " · Pinned" : ""}
                  {post.hidden ? " · Hidden" : ""}
                </p>
                <p className="text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188]">{post.platform}</p>
                <form action="/api/admin/shop-the-feed" method="post" className="mt-3 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="intent" value="update" />
                  <input type="hidden" name="id" value={post.id} />
                  <label className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">
                    Order
                    <input className="mt-1 block w-20 border border-[#C78A6E] bg-[#000000] px-2 py-1 text-[#FFEBE4]" type="number" name="sortOrder" defaultValue={post.sortOrder} />
                  </label>
                  <label className="flex items-center gap-1 text-[0.75rem] text-[#FFEBE4]">
                    <input type="checkbox" name="pinned" defaultChecked={post.pinned} /> Pin
                  </label>
                  <label className="flex items-center gap-1 text-[0.75rem] text-[#FFEBE4]">
                    <input type="checkbox" name="hidden" defaultChecked={post.hidden} /> Hide
                  </label>
                  <button type="submit" className="border border-[#C78A6E] px-3 py-1 text-[0.62rem] uppercase tracking-[0.12em] text-[#ECB7A9]">
                    Save
                  </button>
                </form>
                <form action="/api/admin/shop-the-feed" method="post" className="mt-2">
                  <input type="hidden" name="intent" value="delete" />
                  <input type="hidden" name="id" value={post.id} />
                  <button type="submit" className="text-[0.62rem] uppercase tracking-[0.12em] text-[#D9A188]">
                    Remove
                  </button>
                </form>
                <div className="mt-3 max-w-sm">
                  <CopySocialLink
                    targetType={
                      post.targetType === "LISTING"
                        ? "listing"
                        : post.targetType === "ARTIST"
                          ? "artist"
                          : post.targetType === "CATEGORY"
                            ? "category"
                            : post.targetType === "URL"
                              ? "url"
                              : "home"
                    }
                    productId={post.productId ?? undefined}
                    sellerProfileId={post.sellerProfileId ?? undefined}
                    categorySlug={post.categorySlug ?? undefined}
                    url={post.targetUrl ?? undefined}
                    defaultCampaign="feed"
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
