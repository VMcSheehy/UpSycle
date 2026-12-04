import Link from "next/link";

export default function ViewAllLink({ href, label = "View all" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 border border-[#C78A6E] bg-[#000000] px-4 py-2 text-[0.62rem] font-medium uppercase tracking-[0.16em] text-[#FFEBE4] no-underline transition-colors hover:bg-[#C78A6E] hover:text-[#000000]"
    >
      {label}
      <span aria-hidden="true">→</span>
    </Link>
  );
}
