import Link from "next/link";

export default function ListingPager({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-10 flex items-center justify-center gap-4">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="border border-[#C78A6E] px-4 py-2 text-[0.62rem] uppercase tracking-[0.14em] text-[#FFEBE4] no-underline hover:bg-[#C78A6E] hover:text-[#000000]">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-[0.68rem] uppercase tracking-[0.14em] text-[#D9A188]">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className="border border-[#C78A6E] px-4 py-2 text-[0.62rem] uppercase tracking-[0.14em] text-[#FFEBE4] no-underline hover:bg-[#C78A6E] hover:text-[#000000]">
          Next
        </Link>
      ) : (
        <span />
      )}
    </div>
  );
}
