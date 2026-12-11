import Image from "next/image";
import Link from "next/link";
import NewsletterSignup from "@/components/NewsletterSignup";
import { getCategoryTree } from "@/lib/categories";
import {
  OPERATOR_CITY_LINE,
  OPERATOR_NAME,
  OPERATOR_STREET,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
} from "@/lib/support-email";

const footerCols = [
  {
    title: "Shop",
    links: [{ href: "/browse", label: "Browse All" }],
  },
  {
    title: "Sell",
    links: [
      { href: "/sell", label: "Sell on UpSycle" },
      { href: "/sell/signup", label: "Open a Shop" },
      { href: "/login", label: "Seller Sign In" },
      { href: "/#how-it-works", label: "How It Works" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/#story", label: "Our Story" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/shipping", label: "Shipping & Delivery" },
      { href: "/returns", label: "Return Policy" },
      { href: "/acceptable-use", label: "Acceptable Use" },
      { href: "/disclaimer", label: "Disclaimer" },
    ],
  },
];

export default async function Footer() {
  const categories = await getCategoryTree();
  const columns = footerCols.map((col) =>
    col.title === "Shop"
      ? {
          ...col,
          links: [
            ...col.links,
            ...categories.map((cat) => ({ href: `/browse/${cat.slug}`, label: cat.name })),
          ],
        }
      : col,
  );

  return (
    <footer className="bg-[var(--black)] border-t border-[var(--border)] px-6 pt-12 pb-8 md:px-14">
      <div className="flex flex-wrap items-start justify-between gap-8 mb-9">
        <div>
          <Image
            src="/brand/lockup.webp"
            alt="UpSycle Market"
            width={480}
            height={430}
            quality={90}
            sizes="140px"
            className="h-auto w-[140px]"
          />
          <p className="mt-3 text-[0.72rem] tracking-[0.06em] text-[var(--rg-core)]">
            A curated fine-art marketplace
          </p>
          <p className="mt-4 text-[0.72rem] leading-relaxed text-[var(--muted)]">
            {OPERATOR_NAME}
            <br />
            {OPERATOR_STREET}
            <br />
            {OPERATOR_CITY_LINE}
            <br />
            <a href="tel:+14424190834" className="text-[var(--muted)] no-underline hover:text-[var(--rg-light)]">
              {SUPPORT_PHONE}
            </a>
            <br />
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--muted)] no-underline hover:text-[var(--rg-light)]">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-12">
          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-[0.58rem] font-semibold tracking-[0.2em] uppercase text-[var(--rg-core)] mb-3.5">
                {col.title}
              </h4>
              <ul className="list-none flex flex-col gap-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[0.78rem] text-[var(--muted)] no-underline transition-colors hover:text-[var(--rg-light)]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <NewsletterSignup />
      <div className="border-t border-[var(--border)] pt-5 flex flex-wrap justify-between gap-2.5">
        <span className="text-[0.62rem] text-[rgba(245,237,224,0.26)] tracking-[0.05em]">
          © 2026 UpSycle Market. All rights reserved.
        </span>
        <span className="text-[0.62rem] text-[rgba(245,237,224,0.26)] tracking-[0.05em]">
          Jewelry · Painting · Photography · Glass · Woodworking
        </span>
      </div>
    </footer>
  );
}
