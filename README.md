# UpSycle
up cycled goods marketplacee

## Seller billing

Approved shops are billed with Stripe subscriptions. Tier 1 (Masterwork) is $39.99 a month, Tier 2 (Exhibition) is $24.99 a month, and Tier 3 (Atelier) is $14.99 a month. Annual billing is ten times the monthly price (two months included). Gallery plans and Trade Pro are not in this catalog. Prices live in `lib/tiers.ts`. Stripe Price ids are not stored in the repo. The app looks them up by `upsycle_tier1_monthly`, `upsycle_tier2_monthly`, `upsycle_tier3_monthly`, and the matching `_annual` keys.

The plans page, the seller application, and seller billing each have a monthly/annual toggle. An applicant's choice is saved as a preference and is not what gets charged. After approval, billing checkout uses the selected price. A shop that already has a subscription switches price from billing settings. Stripe prorates that change. If a Founding Artist schedule is attached, the 50% coupon stays on the current and future phases.

A new seller gets a 14-day trial. The first 50 Founding Artist sellers get 90 days free, then 50% off for 9 months (`founding_artist_50off_9mo`), then the current price. They enter `FOUNDING50` on the billing page, or an admin marks the shop. There is no lifetime price lock. Changing plans in the billing portal moves the seller to the current price, with proration. The portal also updates the card and cancels at the end of the period.

A regular gallery plan, monthly or annual, also starts with a 14-day trial. The first 20 founding galleries receive 3 months free, then 25% off for 9 months (`founding_gallery_25off_9mo`). That offer applies to the plan, not to add-ons. Gallery Checkout uses catalog prices (`upsycle_gallery_studio_monthly` and the matching plan and add-on keys), so the buyer sees Studio, Collective, Showcase, or Enterprise rather than a plan code.

The seller's tier and subscription status are written only when Stripe calls `/api/webhooks/stripe`. The success page does not change the tier.

Past-due, unpaid, and canceled shops stay visible for `BILLING_GRACE_DAYS` (default 7), then their listings are hidden and the dashboard shows a banner.

### Environment

Copy `.env.example` to `.env`.

- `STRIPE_SECRET_KEY` — test secret or, preferably, a restricted test key (`rk_test_...`). The setup script refuses `sk_live_` and `rk_live_`.
- `STRIPE_WEBHOOK_SECRET` — signing secret for platform events on `/api/webhooks/stripe`.
- `STRIPE_CONNECT_WEBHOOK_SECRET` — signing secret for the Connect endpoint (`account.updated`). The handler tries each secret. Test mode only.
- `STRIPE_CONNECT_ENABLED` — set to `true` to create Connect accounts and send transfers. It defaults off in production. A live key is never used, even when this is true. Test mode only.
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — test publishable key. Hosted Checkout does not need it in the browser.
- `SITE_URL` — origin used for Checkout and portal return URLs, for example `http://localhost:3000`.
- `BILLING_GRACE_DAYS` — optional, default 7.

In production, keep the secret key and webhook secret in AWS Secrets Manager (`upsycle/stripe/secret-key` and `upsycle/stripe/webhook-secret`). Do not put them in the repo.

`vercel.json` turns on Vercel deployments for the `main` branch, which is the preview. That build applies Prisma migrations, replaces the demo catalog with `npm run seed:demo`, then builds the app.

A restricted key for the app needs Checkout Sessions, Customer Portal sessions, Customers, Subscriptions, Subscription Schedules, Prices (read), and Invoices (read). The setup script also needs Products, Prices (write), Coupons, Promotion Codes, and Portal configurations. Use a separate restricted key for that script.

### One-time Stripe test setup

Do not point this at a live key. The old live product "UpSycle Market Subscription Fees" is not reused.

```bash
STRIPE_SECRET_KEY=sk_test_... npm run stripe:setup
```

The script prints each product, price, coupon, promotion code, and portal configuration it created or left in place. It does not change subscriptions that already exist.

### Webhook

Register `https://<your-domain>/api/webhooks/stripe` in the Stripe Dashboard (test mode first). For local work:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Send these events:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.expired`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `customer.subscription.trial_will_end`
- `invoice.paid`
- `invoice.payment_failed`
- `account.updated` on the Connect endpoint
- `charge.refunded`
- `charge.dispute.created`

Gallery plans, gallery add-ons, and Trade Pro use the same subscription and invoice events. The handler reads `metadata.kind` and updates that billing status. An event whose kind is not a shop, gallery, add-on, or Trade Pro subscription is logged and acknowledged, so Stripe does not retry it.

`charge.refunded` and `charge.dispute.created` are written onto the order and emailed to the admin address. They do not cancel a shop. If Stripe itself cancels a subscription, `customer.subscription.deleted` updates the shop. `radar.early_fraud_warning.created` is not handled yet.

### Tax

Stripe Tax is on for the account, and there are no tax registrations yet. Checkout does not turn on `automatic_tax`, because Stripe would collect no tax and would not report an error. Products use tax code `txcd_20030000` (General - Services), and prices are tax-exclusive, so tax can be turned on after a registration is collecting. Confirm that code with a tax advisor. The catalog is at https://docs.stripe.com/tax/tax-codes. Recurring tax setup is at https://docs.stripe.com/billing/taxes/collect-taxes.

Add-on prices are not billed in this release. Later add-ons should use lookup keys `upsycle_addon_<name>_t1`, `_t2`, and `_t3` so each tier can have its own price.

## Buyer service fee

Checkout adds a buyer service fee on the item subtotal. Shipping, insurance, and tax are excluded. The fee is marginal: 8% of the first $500, 6% from $500 to $2,500, 4% from $2,500 to $10,000, and 2% above $10,000, with a $4 minimum. A $15,000 order pays $560. The amount is calculated on the server and shown as its own line. A full refund includes it. Trade orders will be exempt once that program exists. The bands live in `lib/buyer-fee.ts`.

### Campaign email

Two letters, both off until `EMAIL_CAMPAIGNS_ENABLED=true`. They are sent from `hello@upsyclemarket.com`. Order and shipping mail still uses `SES_FROM_EMAIL`. Leave the flag off until the previews have been reviewed.

- Add-on selection window, to approved shops with an active, trialing, or comped plan. It names the upcoming cycle and the highlight prices from `lib/placement-terms.ts`. One week is Home $9.99, subcategory $7.99, category $5.99. All 4 weeks of the cycle are Home $34.99, subcategory $27.99, category $20.99. Every plan also includes one highlight week a month (Masterwork on the homepage, Exhibition on a subcategory, Atelier on a category). That week does not roll over, and the paid spots are extra. A second letter goes out in the last day of the window. Cycle length defaults to 28 days and the window to 7 days, ending when the cycle starts. The weekly Saturday draw copies any four-week or included booking onto that week before it fills the lottery. Set `ADDON_CYCLE_LENGTH_DAYS`, `ADDON_SELECTION_WINDOW_DAYS`, `ADDON_SELECTION_REMINDER_LEAD_DAYS`, and `ADDON_CYCLE_ANCHOR` (default `2026-01-04`).

Checkout looks up Stripe prices by lookup key, the same way plan prices work. Weekly keys are `upsycle_placement_home_week`, `upsycle_placement_subcategory_week`, and `upsycle_placement_category_week`. Four-week keys default to `upsycle_placement_home_4week`, `upsycle_placement_subcategory_4week`, and `upsycle_placement_category_4week`, and can be overridden with `STRIPE_PLACEMENT_HOME_4WEEK_LOOKUP_KEY`, `STRIPE_PLACEMENT_SUBCATEGORY_4WEEK_LOOKUP_KEY`, and `STRIPE_PLACEMENT_CATEGORY_4WEEK_LOOKUP_KEY`. `npm run stripe:setup` creates the one-time prices.
- Weekly featured artists, to newsletter addresses that opted in. It uses the active placement period. There is no Artist of the Week model, so that block is left out of the scheduled letter. The admin preview at `/admin/emails` shows a sample that includes it. Default send window is Monday 15:00 UTC, with a catch-up through the next six days (`FEATURED_DIGEST_WEEKDAY_UTC`, `FEATURED_DIGEST_HOUR_UTC`).

Buyers opt in with the checkbox on account signup, which is unchecked until they tick it. Anyone can join from the footer. Unsubscribe is a one-click `List-Unsubscribe` POST and a preference page. Sellers can opt out of the selection letter from the same page.

EventBridge posts to `https://<site>/api/cron/campaigns` every day at 15:00 UTC with header `x-upsycle-cron-secret`. The secret is `upsycle/email/cron-secret` in Secrets Manager, injected as `CRON_SECRET`. A missing or wrong secret is rejected. With the flag off, the route returns without sending.

Turn the letters on with `cdk deploy -c emailCampaignsEnabled=true` (App Runner stack). A later deploy without that context sets the flag back to false. Preview the HTML without sending:

```bash
npx tsx scripts/preview-campaign-emails.ts tmp/email-previews
```

Admins can also open `/admin/emails`.

## Calculated shipping

The buyer pays shipping and any shipping insurance to UpSycle. That money stays with UpSycle. UpSycle buys the EasyPost label, and the seller prints it without paying postage. A seller payout is the item price only. `SHIPPING_MARKUP` defaults to 0 and is kept by the platform. EasyPost is the default carrier account, behind the same provider used for tracking, so Shippo can be added later without rewriting checkout.

On each listing the seller picks a package preset or a saved package, or types length, width, height, and weight. They choose allowed carriers (USPS, UPS, or FedEx), ground or expedited service, whether insurance is required, whether a signature is required, and handling time in business days. The buyer always pays the carrier rate. There is no flat rate and no seller-paid shipping. A shop can save a default shipping profile that pre-fills new listings.

White-glove delivery skips live rates. The buyer requests a quote, the seller or an admin enters the amount, and the buyer pays it before the work ships. Parcel labels are bought through UpSycle. A white-glove shipment needs a carrier and tracking number before it can be marked shipped. Payouts release only after the carrier confirms delivery.

The seller saves a ship-from address once under shop settings. Buyers do not see the street.

At checkout, after the address is chosen, the app asks EasyPost for rates, one shipment per piece, limited to the listing's carriers and service level. The buyer sees the exact rate for each piece. Shipping insurance uses EasyPost's published cost ($0.50 per $100, minimum $0.50). When the seller requires insurance, the declared value is the price and the buyer cannot turn it off.

`SHIPPING_MARKUP` is `0`, a percent such as `10%`, or a flat amount in cents such as `150` for $1.50. It is added to the rate the buyer sees. Each shipment stores the label cost, the buyer charge, and the margin.

On the seller's sales page, **Buy & print label** purchases the rate the buyer chose and opens the PDF. The tracking number is saved and the buyer gets the shipped email.

A test EasyPost key (`EZTEST...` or the test key from the EasyPost dashboard) uses the same API. No key means checkout cannot price a parcel, because the buyer must see a real carrier rate. The tracking webhook is unchanged: `https://<your-site>/api/webhooks/tracking` with `EASYPOST_WEBHOOK_SECRET`.

Set these in `.env` and on the running app. Do not commit them.

- `EASYPOST_API_KEY`
- `EASYPOST_WEBHOOK_SECRET`
- `SHIPPING_MARKUP` optional, default `0`
- `INSURANCE_THRESHOLD_CENTS` optional, default `50000`
- `SES_FROM_EMAIL` so quote requests and shipped mail can send
