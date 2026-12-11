import type { Metadata } from "next";
import Link from "next/link";
import { buyerFeeScheduleSentence, buyerServiceFeeCents } from "@/lib/buyer-fee";
import { formatPriceCents } from "@/lib/format";
import { galleryFaqItems } from "@/lib/gallery-plans";
import { SELLER_TIER_OPTIONS, SELLER_TIER_VISIBILITY_COPY } from "@/lib/seller-tiers";
import { SUPPORT_EMAIL } from "@/lib/support-email";
import {
  CONCIERGE_FEE_PERCENT,
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
} from "@/lib/trade-program";

export const metadata: Metadata = {
  title: "FAQ — UpSycle Market",
  description:
    "Answers about buying, shipping, returns, seller applications, seller tiers, and payments on UpSycle Market.",
};

const sectionClass = "border border-[var(--border)] bg-[var(--charcoal)] p-6 md:p-8";
const questionClass = "mb-2 font-serif text-[1.25rem] font-normal leading-snug text-[var(--cream)]";
const answerClass = "text-[0.92rem] font-light leading-relaxed text-[var(--muted2)]";

export default function FaqPage() {
  return (
    <section className="bg-[var(--black)] px-6 py-28 md:px-14">
      <div className="sec-max">
        <div className="eyebrow">Help</div>
        <h1 className="sec-title">
          Frequently asked <em>questions</em>
        </h1>
        <p className="mb-12 max-w-2xl text-[0.97rem] font-light leading-loose text-[var(--muted2)]">
          Short answers drawn from how UpSycle Market already describes buying, shipping, returns,
          selling, and payment. The full policies are linked at the bottom of each section.
        </p>

        <div className="flex flex-col gap-8">
          <section id="buying" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Buying
            </div>
            <div className="flex flex-col gap-7">
              <div>
                <h2 className={questionClass}>What can I buy here?</h2>
                <p className={answerClass}>
                  Fine art from independent artists: jewelry, painting, photography, glass, and
                  woodworking. Every piece is one of a kind. UpSycle does not allow factory goods
                  or resellers. Every listing is work made by the artist. AI-generated work is not
                  permitted.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>How do I buy something?</h2>
                <p className={answerClass}>
                  Browse the market, open a listing, and add it to your cart. Checkout asks you to
                  sign in. You pay the price on the listing, a buyer service fee on that item
                  subtotal, and the carrier shipping rate. The terms say prices are in US dollars, and
                  sales tax is added when it is required. Payments are processed by Stripe. The terms
                  list Visa, Mastercard, American Express, and Discover.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>Is there a buyer fee?</h2>
                <p className={answerClass}>
                  Yes, except on an approved trade order. {buyerFeeScheduleSentence()} A $15,000 order pays{" "}
                  {formatPriceCents(buyerServiceFeeCents(1_500_000))}. The fee is its own line in the
                  cart, at checkout, and on your receipt. A full refund of the order includes it.
                  Approved trade accounts pay no buyer service fee.
                </p>
              </div>
            </div>
          </section>

          <section id="shipping-returns" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Shipping and returns
            </div>
            <div className="flex flex-col gap-7">
              <div>
                <h2 className={questionClass}>Who pays for shipping?</h2>
                <p className={answerClass}>
                  The buyer pays shipping. Each listing shows handling time and an estimated carrier
                  rate. Checkout shows the exact rate for that piece. The seller chooses the package,
                  the allowed carriers, and ground or expedited service. There is no seller-paid or
                  free-shipping price. A large or fragile work can be marked white-glove: you request
                  a quote, the seller or UpSycle enters the amount, and you pay it before the work
                  ships. UpSycle buys parcel labels so every parcel has tracking. A white-glove
                  shipment uses an outside carrier and still needs a tracking number. Any delivery
                  date is an estimate. If a delivery is delayed, the shipping policy says we will
                  tell you and give a revised date.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>Do you ship outside the United States?</h2>
                <p className={answerClass}>No. The shipping policy says we do not offer international shipping.</p>
              </div>
              <div>
                <h2 className={questionClass}>Can I pick an item up?</h2>
                <p className={answerClass}>
                  When a seller offers local pickup, the listing says so, and checkout lets you
                  choose local pickup instead of shipping. The shipping policy also says curbside
                  pickup is available for large furniture, with the time arranged directly with the
                  seller.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>How do returns work?</h2>
                <p className={answerClass}>
                  The return policy says returns must be postmarked within seven days of the
                  purchase date, and items must be unused with the original tags and labels
                  attached. Email{" "}
                  <a className="text-[var(--rg-light)] underline" href={`mailto:${SUPPORT_EMAIL}`}>
                    {SUPPORT_EMAIL}
                  </a>{" "}
                  for a return authorization number, then mail the package to UpSycle Market LLC,
                  Attn: Returns, 3020 Alta Vista Dr., Fallbrook, CA 92028, and include that number.
                  The policy says return shipping is paid or reimbursed by us. After the return is
                  received, allow at least seven days to process it. A refund can then take one to
                  two billing cycles to appear. For a defective or damaged item, contact us to
                  arrange a refund or exchange. A seller may also post their own return terms on a
                  listing. Where they do, those terms apply to that item alongside this policy.
                </p>
              </div>
            </div>
            <p className="mt-7 text-[0.8rem] text-[var(--muted)]">
              <Link href="/shipping" className="text-[var(--rg-light)] underline">
                Shipping &amp; Delivery
              </Link>
              {" · "}
              <Link href="/returns" className="text-[var(--rg-light)] underline">
                Return Policy
              </Link>
            </p>
          </section>

          <section id="selling" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Seller application and approval
            </div>
            <div className="flex flex-col gap-7">
              <div>
                <h2 className={questionClass}>How do I apply to sell?</h2>
                <p className={answerClass}>
                  Use Open a Shop. UpSycle Market hand-reviews every application. You will be asked
                  for a local address, an optional story about your work, a website, social links,
                  your expected monthly sales, a seller tier, an optional referral, and five photos
                  of pieces you have made. A new applicant also creates an email and password. If
                  you already have an account, you apply with that login instead.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>Selling to the trade</h2>
                <p className={answerClass}>
                  Approved interior designers and trade members buy at the trade price you set on each piece,
                  10–25% off the list price, default 15%. You can turn that discount off for a piece. On trade
                  orders only, UpSycle keeps {TRADE_COMMISSION_PERCENT}% of the trade price from your payout.
                  Regular artist and gallery sales have 0% commission. The buyer pays shipping. A $2,000 piece
                  at 15% off is a $1,700 trade price. UpSycle keeps $170. You receive $1,530. You confirm this
                  before your first listing goes live.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>When is a shop approved?</h2>
                <p className={answerClass}>
                  The terms say sellers are approved based on authenticity and quality. Your
                  account stays pending until an admin reviews it. The confirmation page says most
                  applications are reviewed within a few business days, and that we email you when
                  the review is done. Resale, commercial, and large-production goods are not
                  allowed. AI-generated work is not permitted, whether or not it is disclosed. The
                  terms say UpSycle Market can remove a listing found to be AI-generated and may
                  remove the account. The terms also say UpSycle Market can remove a seller who lists
                  resale, commercial, or large-production goods and revoke their subscription.
                </p>
              </div>
            </div>
            <p className="mt-7 text-[0.8rem] text-[var(--muted)]">
              <Link href="/sell" className="text-[var(--rg-light)] underline">
                Apply to sell
              </Link>
            </p>
          </section>

          <section id="tiers" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Seller tiers and pricing
            </div>
            <div className="flex flex-col gap-7">
              <div>
                <h2 className={questionClass}>What does a seller pay?</h2>
                <p className={answerClass}>
                  There are three monthly tiers. Regular artist and gallery sales have no per-sale commission.
                  On a trade order, UpSycle keeps {TRADE_COMMISSION_PERCENT}% of the trade price from the seller
                  payout. {SELLER_TIER_OPTIONS[0].label}{" "}
                  is {SELLER_TIER_OPTIONS[0].monthlyPrice} per month, {SELLER_TIER_OPTIONS[1].label} is{" "}
                  {SELLER_TIER_OPTIONS[1].monthlyPrice} per month, and {SELLER_TIER_OPTIONS[2].label} is{" "}
                  {SELLER_TIER_OPTIONS[2].monthlyPrice} per month. {SELLER_TIER_VISIBILITY_COPY}
                </p>
              </div>
              <div>
                <h2 className={questionClass}>Does my plan include a highlight week?</h2>
                <p className={answerClass}>
                  Yes. Every artist plan includes one highlight week each month, and it does not roll
                  over. Masterwork includes a homepage week. Exhibition includes a subcategory
                  week. Atelier includes a category week. Reserve it from the marketing page. A one-week
                  or four-week paid spot is extra and does not replace that week.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>How does the subscription work?</h2>
                <p className={answerClass}>
                  The terms say a subscription renews each month until you cancel it. You can
                  cancel from your account, and the cancellation takes effect at the end of the
                  current paid term. Questions about a subscription can be emailed to{" "}
                  <a className="text-[var(--rg-light)] underline" href={`mailto:${SUPPORT_EMAIL}`}>
                    {SUPPORT_EMAIL}
                  </a>
                  . The terms also say subscription fees can change, and that any change will be
                  communicated as the law requires.
                </p>
              </div>
            </div>
          </section>

          <section id="trade" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Trade
            </div>
            <div className="flex flex-col gap-7">
              <div>
                <h2 className={questionClass}>Who sees trade pricing?</h2>
                <p className={answerClass}>
                  Only a signed-in, approved trade account. Each artist or gallery sets a trade discount
                  per listing, from {TRADE_DISCOUNT_MIN_PERCENT}% to {TRADE_DISCOUNT_MAX_PERCENT}%, and the
                  default is {TRADE_DISCOUNT_DEFAULT_PERCENT}%. The discount can be turned off on a listing.
                  Everyone else sees the list price.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>What does a trade order cost?</h2>
                <p className={answerClass}>
                  You pay the trade price, shipping, and any concierge fee. There is no buyer service fee.
                  UpSycle keeps {TRADE_COMMISSION_PERCENT}% of the trade price from the seller&apos;s payout.
                  Regular sales stay at 0% commission. You always pay shipping. Payment is by card through
                  Stripe Checkout before the order is placed. Net terms and invoicing are not offered.
                  Payment terms are still under research.
                </p>
              </div>
              <div>
                <h2 className={questionClass}>What is the concierge fee?</h2>
                <p className={answerClass}>
                  An admin can open a concierge project for an approved trade account. The project type is
                  hospitality or commercial. If you attach a cart or checkout to an open project, the order
                  adds {CONCIERGE_FEE_PERCENT}% for concierge project services on the trade price, before
                  shipping. You pay that fee, and UpSycle keeps all of it. It is not part of the seller payout.
                </p>
              </div>
            </div>
            <p className="mt-7 text-[0.8rem] text-[var(--muted)]">
              <Link href="/trade" className="text-[var(--rg-light)] underline">
                UpSycle Trade
              </Link>
            </p>
          </section>

          <section id="galleries" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Gallery plans
            </div>
            <div className="flex flex-col gap-7">
              {galleryFaqItems().map((item) => (
                <div key={item.question}>
                  <h2 className={questionClass}>{item.question}</h2>
                  <p className={answerClass}>{item.answer}</p>
                </div>
              ))}
            </div>
            <p className="mt-7 text-[0.8rem] text-[var(--muted)]">
              <Link href="/galleries" className="text-[var(--rg-light)] underline">
                Gallery plans
              </Link>
            </p>
          </section>

          <section id="payments" className={sectionClass}>
            <div className="mb-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[var(--rg-core)]">
              Payments
            </div>
            <div className="flex flex-col gap-7">
              <div>
                <h2 className={questionClass}>How is a purchase paid?</h2>
                <p className={answerClass}>
                  Checkout is processed by Stripe. You pay by card through Stripe Checkout before the
                  order is placed. UpSycle does not offer net terms or invoicing. Payment terms are still
                  under research. The terms say you authorize a charge to your chosen card for the purchase
                  and any applicable shipping, in US dollars. If a cart includes more than one seller, the
                  checkout page says it is still a single charge to UpSycle Market, and each seller ships
                  their own items.
                </p>
              </div>
            </div>
            <p className="mt-7 text-[0.8rem] text-[var(--muted)]">
              <Link href="/terms" className="text-[var(--rg-light)] underline">
                Terms &amp; Conditions
              </Link>
            </p>
          </section>
        </div>
      </div>
    </section>
  );
}
