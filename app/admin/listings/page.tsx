import CopySocialLink from "@/components/admin/CopySocialLink";
import { formatPriceCents, sellerDisplayName } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Listings — Admin — UpSycle Market",
};

export default async function AdminListingsPage() {
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    take: 24,
    include: {
      sellerProfile: {
        select: { user: { select: { firstName: true, lastName: true, email: true } } },
      },
    },
  });

  return (
    <section>
      <div className="eyebrow">Listings</div>
      <h1 className="admin-page-title">Listing links</h1>
      <p className="admin-page-sub">Copy a short social link for a listing. It redirects with the campaign attached.</p>
      <ul className="grid gap-4">
        {products.map((product) => (
          <li key={product.id} className="border border-[#C78A6E] p-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-[1.3rem] font-normal text-[#FFEBE4]">{product.title}</h2>
              <span className="text-[0.75rem] text-[#D9A188]">
                {sellerDisplayName(product.sellerProfile)} · {formatPriceCents(product.priceCents)}
                {product.inventoryCount <= 0 ? " · Sold" : ""}
              </span>
            </div>
            <CopySocialLink targetType="listing" productId={product.id} defaultCampaign="listing" />
          </li>
        ))}
      </ul>
    </section>
  );
}
