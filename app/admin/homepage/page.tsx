import { prisma } from "@/lib/prisma";
import { publicSellerWhere } from "@/lib/public-catalog";
import { assignTopArtistWeeks, monthKeyFromDate, weeksInMonth, TOP_ARTIST_HOME_SLOTS, PAID_HOME_ADDON_SLOTS } from "@/lib/top-artist-rotation";

export const dynamic = "force-dynamic";

export default async function AdminHomepagePage() {
  const now = new Date();
  const { weekCount } = weeksInMonth(now);
  const monthKey = monthKeyFromDate(now);
  const [curations, sellers, products, topArtists, overrides] = await Promise.all([
    prisma.homepageCuration.findMany({ where: { active: true }, orderBy: { position: "asc" } }),
    prisma.sellerProfile.findMany({
      where: { approvalStatus: "APPROVED" },
      take: 40,
      select: { id: true, slug: true },
    }),
    prisma.product.findMany({
      where: { inventoryCount: { gt: 0 } },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { id: true, title: true },
    }),
    prisma.sellerProfile.findMany({
      where: { tier: "TIER_1", ...publicSellerWhere(now) },
      select: { id: true, slug: true },
    }),
    prisma.homepageCuration.findMany({
      where: { kind: "TOP_ARTIST_WEEK", active: true, monthKey },
      orderBy: { position: "asc" },
    }),
  ]);
  const weeks = assignTopArtistWeeks(topArtists, weekCount);
  const names = new Map(topArtists.map((artist) => [artist.id, artist.slug]));

  return (
    <div>
      <h1 className="mb-6 font-serif text-3xl text-[#FFEBE4]">Homepage</h1>
      <p className="mb-8 max-w-xl text-sm text-[#ECB7A9]">
        Each Top Artist is scheduled for one week this month, spread across the weeks. The homepage
        shows {TOP_ARTIST_HOME_SLOTS} of those artists and {PAID_HOME_ADDON_SLOTS} paid Highlighted
        add-on spots. The two lists never share an artist. An override replaces the automatic list
        for that week.
      </p>
      <div className="mb-10 grid gap-4">
        {weeks.map((artists, index) => {
          const custom = overrides.filter((row) => row.weekIndex === index && row.sellerProfileId);
          const shown = (custom.length ? custom.map((row) => row.sellerProfileId!) : artists.map((artist) => artist.id)).slice(
            0,
            TOP_ARTIST_HOME_SLOTS,
          );
          return (
            <div key={index} className="border border-[#C78A6E] p-4 text-sm text-[#FFEBE4]">
              <div className="mb-2 text-[#C78A6E]">Week {index + 1}{custom.length ? " · override" : ""}</div>
              <div>{shown.map((id) => names.get(id) ?? id).join(", ") || "No Top Artists this week"}</div>
              <form action="/api/admin/homepage" method="post" className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="kind" value="TOP_ARTIST_WEEK" />
                <input type="hidden" name="weekIndex" value={index} />
                <select name="sellerProfileId" className="bg-[#000000] p-2 text-[#FFEBE4]">
                  {topArtists.map((artist) => (
                    <option key={artist.id} value={artist.id}>
                      {artist.slug}
                    </option>
                  ))}
                </select>
                <button className="bg-[#C78A6E] px-3 py-2 text-[#000000]" type="submit">
                  Add override
                </button>
              </form>
              <form action="/api/admin/homepage" method="post" className="mt-2">
                <input type="hidden" name="kind" value="CLEAR_TOP_ARTIST_WEEK" />
                <input type="hidden" name="weekIndex" value={index} />
                <button className="text-xs uppercase tracking-[0.12em] text-[#D9A188]" type="submit">
                  Use automatic week
                </button>
              </form>
            </div>
          );
        })}
      </div>
      <form action="/api/admin/homepage" method="post" className="mb-10 grid max-w-xl gap-3">
        <label className="text-xs uppercase tracking-[0.14em] text-[#C78A6E]">
          Kind
          <select name="kind" className="mt-1 block w-full bg-[#000000] p-2 text-[#FFEBE4]">
            <option value="ARTIST_OF_WEEK">Artist of the Week</option>
            <option value="FEATURED">Featured work</option>
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[#C78A6E]">
          Artist
          <select name="sellerProfileId" className="mt-1 block w-full bg-[#000000] p-2 text-[#FFEBE4]">
            <option value="">None</option>
            {sellers.map((seller) => (
              <option key={seller.id} value={seller.id}>
                {seller.slug}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[#C78A6E]">
          Work
          <select name="productId" className="mt-1 block w-full bg-[#000000] p-2 text-[#FFEBE4]">
            <option value="">None</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
          </select>
        </label>
        <input name="portraitUrl" placeholder="Portrait photo URL" className="bg-[#000000] p-2 text-[#FFEBE4]" />
        <input name="studioPhotoUrl" placeholder="Studio photo URL" className="bg-[#000000] p-2 text-[#FFEBE4]" />
        <button className="bg-[#C78A6E] px-4 py-2 text-[#000000]" type="submit">
          Save curation
        </button>
      </form>
      <ul className="space-y-2 text-sm text-[#FFEBE4]">
        {curations.map((row) => (
          <li key={row.id}>
            {row.kind} · artist {row.sellerProfileId ?? "—"} · work {row.productId ?? "—"}
          </li>
        ))}
      </ul>
    </div>
  );
}
