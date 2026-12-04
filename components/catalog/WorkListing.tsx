import ProductCard from "@/components/ProductCard";
import ListingPager from "@/components/catalog/ListingPager";
import type { BrowseProduct } from "@/lib/browse";

export default function WorkListing({
  eyebrow,
  title,
  intro,
  products,
  page,
  totalPages,
  total,
  hrefFor,
  empty,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  products: BrowseProduct[];
  page: number;
  totalPages: number;
  total: number;
  hrefFor: (page: number) => string;
  empty: string;
}) {
  return (
    <section className="bg-[#000000] px-6 py-32 text-[#FFEBE4] md:px-14">
      <div className="sec-max">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">{eyebrow}</p>
        <h1 className="mt-3 font-serif text-5xl text-[#FFEBE4]">{title}</h1>
        {intro ? <p className="mt-4 max-w-2xl text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">{intro}</p> : null}
        <p className="mt-6 text-[0.68rem] uppercase tracking-[0.14em] text-[#D9A188]">
          {total} {total === 1 ? "work" : "works"}
        </p>
        {products.length === 0 ? (
          <p className="mt-10 border border-[#C78A6E] px-6 py-12 text-center text-[#ECB7A9]">{empty}</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-px bg-[#C78A6E] sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
        <ListingPager page={page} totalPages={totalPages} hrefFor={hrefFor} />
      </div>
    </section>
  );
}
