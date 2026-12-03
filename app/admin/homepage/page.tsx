import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminHomepagePage() {
  const [curations, sellers, products] = await Promise.all([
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
  ]);

  return (
    <div>
      <h1 className="mb-6 font-serif text-3xl text-[#FFEBE4]">Homepage</h1>
      <p className="mb-8 max-w-xl text-sm text-[#ECB7A9]">
        Artist of the Week is curated and unpaid. Featured works are chosen here. Paid Highlighted
        spots still come from the placement draw and are capped at four on the homepage.
      </p>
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
