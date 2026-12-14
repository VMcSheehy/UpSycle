/**
 * Creates UpSycle seller-plan products, prices, the Founding Artist coupon,
 * and the Customer Portal configuration in Stripe test mode.
 *
 * Refuses to run with a live key. Does not change existing subscriptions.
 * Annual prices use the approved 10x monthly rate in lib/tiers.ts (two months
 * included). Sellers move to a new price when they check out or switch plans.
 * The change is prorated.
 *
 *   STRIPE_SECRET_KEY=sk_test_... npx tsx scripts/stripe-setup.ts
 */
import Stripe from "stripe";
import { assertTestModeSecretKey } from "../lib/seller-billing";
import {
  FOUNDING_OFFER,
  SELLER_PLAN_TAX_CODE,
  SELLER_PLANS,
  planAnnualPriceCents,
  sellerPlanLookupKey,
  type BillingInterval,
  type SellerTierId,
} from "../lib/tiers";
import {
  GALLERY_FEATURE_MONTHLY_CENTS,
  GALLERY_FEATURE_MONTHLY_LOOKUP_KEY,
  foundingGalleryCouponExcluded,
} from "../lib/plan-benefits";
import {
  PLACEMENT_LOOKUP_KEYS,
  placementLookupKey,
  placementSlotPriceCents,
  type PlacementPage,
} from "../lib/placement-terms";
import { GALLERY_ADDONS, galleryAddonLookupKey } from "../lib/gallery-addons";
import {
  FOUNDING_GALLERY_CAP,
  FOUNDING_GALLERY_COUPON_ID,
  FOUNDING_GALLERY_DISCOUNT_MONTHS,
  FOUNDING_GALLERY_DISCOUNT_PERCENT,
  GALLERY_PLANS,
  SHOWCASE_QUARTER_INTERVAL_COUNT,
  galleryBasePriceCents,
  galleryExtraArtistLookupKey,
  galleryExtraArtistPriceCents,
  galleryPlanLookupKey,
  galleryStripeRecurring,
  showcasePriceLookupKey,
  showcaseQuarterlyPriceCents,
} from "../lib/gallery-plans";
import { TRADE_PRO_ANNUAL_CENTS, TRADE_PRO_LOOKUP_KEY } from "../lib/trade-program";

const PORTAL_METADATA_KEY = "upsycle_portal";
const PORTAL_METADATA_VALUE = "seller_plans";

type Action = { action: "created" | "unchanged" | "replaced" | "updated"; resource: string; id: string; detail?: string };

const actions: Action[] = [];

function log(entry: Action) {
  actions.push(entry);
  const extra = entry.detail ? ` (${entry.detail})` : "";
  console.log(`${entry.action} ${entry.resource} ${entry.id}${extra}`);
}

async function main() {
  const key = process.env.STRIPE_SECRET_KEY;
  assertTestModeSecretKey(key);
  const stripe = new Stripe(key as string, { apiVersion: "2026-09-30.endive", typescript: true });

  const balance = await stripe.balance.retrieve();
  if (balance.livemode) {
    throw new Error("Refusing to run stripe-setup because this key is in live mode.");
  }

  const priceIds = new Map<string, string>();
  for (const plan of SELLER_PLANS) {
    const product = await ensureProduct(stripe, plan.id, plan.name, plan.name);
    for (const interval of ["month", "year"] as const) {
      const lookupKey = sellerPlanLookupKey(plan.id, interval);
      const unitAmount = interval === "year" ? planAnnualPriceCents(plan.id) : plan.monthlyPriceCents;
      const priceId = await ensurePrice(stripe, product.id, lookupKey, unitAmount, interval);
      priceIds.set(lookupKey, priceId);
    }
  }

  for (const pageType of Object.keys(PLACEMENT_LOOKUP_KEYS) as PlacementPage[]) {
    for (const term of ["WEEK", "CYCLE"] as const) {
      const lookupKey = placementLookupKey(pageType, term);
      const pageName = pageType === "HOME" ? "Home" : pageType === "SUBCATEGORY" ? "Subcategory" : "Category";
      const name = term === "CYCLE" ? `UpSycle ${pageName} highlight, 4 weeks` : `UpSycle ${pageName} highlight, one week`;
      await ensureOneTimePrice(stripe, lookupKey, placementSlotPriceCents(pageType, term), name);
    }
  }

  await ensureGalleryCatalog(stripe);
  await ensureShowcaseQuarterly(stripe);
  await ensureTradeProPrice(stripe);
  await ensureGalleryFeatureMonthly(stripe);
  const couponId = await ensureFoundingCoupon(stripe);
  await ensureFoundingPromo(stripe, couponId);
  await ensurePortal(stripe, priceIds);

  console.log("\nDone. Existing subscriptions were not modified.");
  console.log("Annual prices are 10 times the monthly price, which includes two months.");
  console.log(JSON.stringify({ actions }, null, 2));
}

async function ensureProduct(stripe: Stripe, tier: SellerTierId, name: string, displayName: string): Promise<Stripe.Product> {
  const metadataKey = tier.toLowerCase();
  const found = await stripe.products.search({
    query: `active:'true' AND metadata['upsycle_plan']:'${metadataKey}'`,
    limit: 1,
  });
  const existing = found.data.find((product) => product.name !== "UpSycle Market Subscription Fees");
  if (existing) {
    if (existing.tax_code !== SELLER_PLAN_TAX_CODE || existing.name !== name) {
      const updated = await stripe.products.update(existing.id, {
        name,
        tax_code: SELLER_PLAN_TAX_CODE,
        description: `${displayName} shop plan`,
      });
      log({ action: "updated", resource: "product", id: updated.id, detail: name });
      return updated;
    }
    log({ action: "unchanged", resource: "product", id: existing.id, detail: name });
    return existing;
  }
  const created = await stripe.products.create({
    name,
    description: `${displayName} shop plan`,
    tax_code: SELLER_PLAN_TAX_CODE,
    metadata: { upsycle_plan: metadataKey, upsycle_role: "seller_subscription" },
  });
  log({ action: "created", resource: "product", id: created.id, detail: name });
  return created;
}

async function ensurePrice(
  stripe: Stripe,
  productId: string,
  lookupKey: string,
  unitAmount: number,
  interval: BillingInterval,
): Promise<string> {
  const listed = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  const current = listed.data[0];
  const matches =
    current &&
    current.unit_amount === unitAmount &&
    current.currency === "usd" &&
    current.tax_behavior === "exclusive" &&
    current.recurring?.interval === interval &&
    current.product === productId;
  if (current && matches) {
    log({ action: "unchanged", resource: "price", id: current.id, detail: lookupKey });
    return current.id;
  }
  const created = await stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: unitAmount,
    tax_behavior: "exclusive",
    lookup_key: lookupKey,
    transfer_lookup_key: Boolean(current),
    recurring: { interval },
    metadata: { lookup_key: lookupKey },
  });
  log({
    action: current ? "replaced" : "created",
    resource: "price",
    id: created.id,
    detail: `${lookupKey} ${unitAmount} cents. Open subscriptions keep their current price until they change plans.`,
  });
  return created.id;
}

async function ensurePlacementProduct(stripe: Stripe, lookupKey: string, name: string): Promise<string> {
  const found = await stripe.products.search({
    query: `active:'true' AND metadata['upsycle_placement_key']:'${lookupKey}'`,
    limit: 1,
  });
  const existing = found.data[0];
  if (existing) {
    if (existing.name !== name) {
      const updated = await stripe.products.update(existing.id, { name, tax_code: SELLER_PLAN_TAX_CODE });
      log({ action: "updated", resource: "product", id: updated.id, detail: name });
      return updated.id;
    }
    log({ action: "unchanged", resource: "product", id: existing.id, detail: name });
    return existing.id;
  }
  const created = await stripe.products.create({
    name,
    tax_code: SELLER_PLAN_TAX_CODE,
    metadata: { upsycle_placement_key: lookupKey, upsycle_role: "placement" },
  });
  log({ action: "created", resource: "product", id: created.id, detail: name });
  return created.id;
}

async function ensureOneTimePrice(stripe: Stripe, lookupKey: string, unitAmount: number, name: string): Promise<string> {
  const productId = await ensurePlacementProduct(stripe, lookupKey, name);
  const listed = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  const current = listed.data[0];
  const matches =
    current &&
    current.unit_amount === unitAmount &&
    current.currency === "usd" &&
    current.tax_behavior === "exclusive" &&
    !current.recurring &&
    current.product === productId;
  if (current && matches) {
    log({ action: "unchanged", resource: "price", id: current.id, detail: lookupKey });
    return current.id;
  }
  const created = await stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: unitAmount,
    tax_behavior: "exclusive",
    lookup_key: lookupKey,
    transfer_lookup_key: Boolean(current),
    metadata: { lookup_key: lookupKey },
  });
  log({
    action: current ? "replaced" : "created",
    resource: "price",
    id: created.id,
    detail: `${lookupKey} ${unitAmount} cents, one time.`,
  });
  return created.id;
}

async function ensureFoundingCoupon(stripe: Stripe): Promise<string> {
  try {
    const existing = await stripe.coupons.retrieve(FOUNDING_OFFER.couponId);
    if (existing.percent_off !== FOUNDING_OFFER.percentOff || existing.duration !== "repeating" || existing.duration_in_months !== FOUNDING_OFFER.durationInMonths) {
      throw new Error(
        `Coupon ${FOUNDING_OFFER.couponId} already exists with different terms. Create a new coupon id instead of editing it.`,
      );
    }
    log({ action: "unchanged", resource: "coupon", id: existing.id });
    return existing.id;
  } catch (err) {
    if (!isMissing(err)) throw err;
  }
  const created = await stripe.coupons.create({
    id: FOUNDING_OFFER.couponId,
    name: "Founding Artist 50% off for 9 months",
    percent_off: FOUNDING_OFFER.percentOff,
    duration: FOUNDING_OFFER.duration,
    duration_in_months: FOUNDING_OFFER.durationInMonths,
    max_redemptions: FOUNDING_OFFER.maxRedemptions,
    metadata: { upsycle: "founding_artist" },
  });
  log({ action: "created", resource: "coupon", id: created.id, detail: "50% off for 9 months after the 90-day trial, max 50" });
  return created.id;
}

async function ensureFoundingPromo(stripe: Stripe, couponId: string) {
  const listed = await stripe.promotionCodes.list({ code: FOUNDING_OFFER.promoCode, limit: 1 });
  const existing = listed.data[0];
  if (existing) {
    log({ action: "unchanged", resource: "promotion_code", id: existing.id, detail: FOUNDING_OFFER.promoCode });
    return;
  }
  const created = await stripe.promotionCodes.create({
    code: FOUNDING_OFFER.promoCode,
    max_redemptions: FOUNDING_OFFER.maxRedemptions,
    promotion: { type: "coupon", coupon: couponId },
    metadata: { upsycle: "founding_artist" },
  });
  log({ action: "created", resource: "promotion_code", id: created.id, detail: FOUNDING_OFFER.promoCode });
}

async function ensurePortal(stripe: Stripe, priceIds: Map<string, string>) {
  const products = new Map<string, string[]>();
  for (const plan of SELLER_PLANS) {
    const monthly = priceIds.get(sellerPlanLookupKey(plan.id, "month"));
    const annual = priceIds.get(sellerPlanLookupKey(plan.id, "year"));
    if (!monthly || !annual) continue;
    const monthlyPrice = await stripe.prices.retrieve(monthly);
    const productId = typeof monthlyPrice.product === "string" ? monthlyPrice.product : monthlyPrice.product.id;
    products.set(productId, [monthly, annual]);
  }
  const features: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    customer_update: { enabled: false },
    subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none" },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: [...products.entries()].map(([product, prices]) => ({ product, prices })),
    },
  };
  const listed = await stripe.billingPortal.configurations.list({ limit: 100 });
  const existing = listed.data.find((item) => item.metadata?.[PORTAL_METADATA_KEY] === PORTAL_METADATA_VALUE);
  if (existing) {
    const updated = await stripe.billingPortal.configurations.update(existing.id, {
      features,
      metadata: { [PORTAL_METADATA_KEY]: PORTAL_METADATA_VALUE },
    });
    log({ action: "updated", resource: "portal_configuration", id: updated.id, detail: "plan switching uses current prices" });
    return;
  }
  const created = await stripe.billingPortal.configurations.create({
    features,
    metadata: { [PORTAL_METADATA_KEY]: PORTAL_METADATA_VALUE },
    business_profile: { headline: "Manage your UpSycle shop plan" },
  });
  log({ action: "created", resource: "portal_configuration", id: created.id });
}

async function ensureShowcaseQuarterly(stripe: Stripe): Promise<void> {
  // TODO(pricing): the Showcase monthly amount is still a placeholder. Do not invent a replacement.
  // Quarterly billing is that same placeholder times 3, charged every 3 months.
  const found = await stripe.products.search({
    query: `active:'true' AND metadata['upsycle_gallery_plan']:'showcase'`,
    limit: 1,
  });
  const productId = found.data[0]?.id;
  if (!productId) {
    throw new Error("Showcase catalog product is missing, so the quarterly price was not created.");
  }
  const recurring = galleryStripeRecurring("quarter");
  if (recurring.interval_count !== SHOWCASE_QUARTER_INTERVAL_COUNT) {
    throw new Error("Showcase quarterly billing must use interval_count 3.");
  }
  await ensureCatalogPrice(
    stripe,
    productId,
    showcasePriceLookupKey("quarter"),
    showcaseQuarterlyPriceCents(),
    recurring,
  );
}

async function ensureGalleryCatalog(stripe: Stripe): Promise<void> {
  for (const plan of GALLERY_PLANS) {
    const productId = await ensureCatalogProduct(
      stripe,
      "upsycle_gallery_plan",
      plan.id.toLowerCase(),
      plan.name,
      `${plan.name} gallery plan. ${plan.summary}.`,
    );
    for (const interval of ["month", "year"] as const) {
      await ensureCatalogPrice(
        stripe,
        productId,
        galleryPlanLookupKey(plan.id, interval),
        galleryBasePriceCents(plan.id, interval),
        { interval },
      );
    }
  }

  const extraProductId = await ensureCatalogProduct(
    stripe,
    "upsycle_gallery_plan",
    "enterprise_extra",
    "Additional represented artist",
    "Each artist past 30 on an Enterprise gallery plan.",
  );
  for (const interval of ["month", "year"] as const) {
    await ensureCatalogPrice(
      stripe,
      extraProductId,
      galleryExtraArtistLookupKey(interval),
      galleryExtraArtistPriceCents("ENTERPRISE", interval),
      { interval },
    );
  }

  for (const addon of GALLERY_ADDONS) {
    const productId = await ensureCatalogProduct(
      stripe,
      "upsycle_gallery_addon",
      addon.key,
      addon.name,
      addon.description,
    );
    await ensureCatalogPrice(
      stripe,
      productId,
      galleryAddonLookupKey(addon.key),
      addon.priceCents,
      addon.interval === "month" ? { interval: "month" } : null,
    );
  }

  await ensureGalleryFoundingCoupon(stripe);
}

async function ensureCatalogProduct(
  stripe: Stripe,
  metadataKey: string,
  metadataValue: string,
  name: string,
  description: string,
): Promise<string> {
  const found = await stripe.products.search({
    query: `active:'true' AND metadata['${metadataKey}']:'${metadataValue}'`,
    limit: 1,
  });
  const existing = found.data[0];
  if (existing) {
    if (existing.name !== name || existing.description !== description) {
      const updated = await stripe.products.update(existing.id, { name, description });
      log({ action: "updated", resource: "product", id: updated.id, detail: name });
      return updated.id;
    }
    log({ action: "unchanged", resource: "product", id: existing.id, detail: name });
    return existing.id;
  }
  const created = await stripe.products.create({
    name,
    description,
    metadata: { [metadataKey]: metadataValue, upsycle_role: metadataKey },
  });
  log({ action: "created", resource: "product", id: created.id, detail: name });
  return created.id;
}

async function ensureCatalogPrice(
  stripe: Stripe,
  productId: string,
  lookupKey: string,
  unitAmount: number,
  recurring: { interval: "month" | "year"; interval_count?: number } | null,
): Promise<string> {
  const listed = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  const current = listed.data[0];
  const intervalCount = recurring?.interval_count ?? 1;
  const matches =
    current &&
    current.unit_amount === unitAmount &&
    current.currency === "usd" &&
    current.product === productId &&
    (recurring
      ? current.recurring?.interval === recurring.interval && (current.recurring.interval_count ?? 1) === intervalCount
      : !current.recurring);
  if (current && matches) {
    log({ action: "unchanged", resource: "price", id: current.id, detail: lookupKey });
    return current.id;
  }
  const created = await stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: unitAmount,
    lookup_key: lookupKey,
    transfer_lookup_key: Boolean(current),
    ...(recurring ? { recurring: { interval: recurring.interval, interval_count: intervalCount } } : {}),
    metadata: { lookup_key: lookupKey },
  });
  log({
    action: current ? "replaced" : "created",
    resource: "price",
    id: created.id,
    detail: `${lookupKey} ${unitAmount} cents${recurring ? "" : ", one time"}.`,
  });
  return created.id;
}

async function ensureGalleryFoundingCoupon(stripe: Stripe): Promise<void> {
  try {
    const existing = await stripe.coupons.retrieve(FOUNDING_GALLERY_COUPON_ID);
    if (
      existing.percent_off !== FOUNDING_GALLERY_DISCOUNT_PERCENT ||
      existing.duration !== "repeating" ||
      existing.duration_in_months !== FOUNDING_GALLERY_DISCOUNT_MONTHS
    ) {
      throw new Error(
        `Coupon ${FOUNDING_GALLERY_COUPON_ID} already exists with different terms. Create a new coupon id instead of editing it.`,
      );
    }
    log({ action: "unchanged", resource: "coupon", id: existing.id });
    return;
  } catch (err) {
    if (!isMissing(err)) throw err;
  }
  const created = await stripe.coupons.create({
    id: FOUNDING_GALLERY_COUPON_ID,
    name: "Founding Gallery 25% off for 9 months",
    percent_off: FOUNDING_GALLERY_DISCOUNT_PERCENT,
    duration: "repeating",
    duration_in_months: FOUNDING_GALLERY_DISCOUNT_MONTHS,
    max_redemptions: FOUNDING_GALLERY_CAP,
    metadata: { upsycle: "founding_gallery" },
  });
  log({
    action: "created",
    resource: "coupon",
    id: created.id,
    detail: "25% off for 9 months after the 90-day trial, first 20 galleries",
  });
}

async function ensureTradeProPrice(stripe: Stripe): Promise<void> {
  const found = await stripe.products.search({
    query: `active:'true' AND metadata['upsycle_role']:'trade_pro'`,
    limit: 1,
  });
  let productId = found.data[0]?.id;
  if (!productId) {
    const created = await stripe.products.create({
      name: "Trade Pro",
      description: "Annual Trade Pro membership for interior designers.",
      metadata: { upsycle_role: "trade_pro" },
    });
    productId = created.id;
    log({ action: "created", resource: "product", id: created.id, detail: "Trade Pro" });
  } else if (found.data[0]?.name !== "Trade Pro") {
    const updated = await stripe.products.update(productId, { name: "Trade Pro" });
    log({ action: "updated", resource: "product", id: updated.id, detail: "Trade Pro" });
  } else {
    log({ action: "unchanged", resource: "product", id: productId, detail: "Trade Pro" });
  }

  const listed = await stripe.prices.list({ lookup_keys: [TRADE_PRO_LOOKUP_KEY], limit: 1 });
  const current = listed.data[0];
  const matches =
    current &&
    current.unit_amount === TRADE_PRO_ANNUAL_CENTS &&
    current.currency === "usd" &&
    current.recurring?.interval === "year" &&
    current.product === productId;
  if (current && matches) {
    log({ action: "unchanged", resource: "price", id: current.id, detail: TRADE_PRO_LOOKUP_KEY });
    return;
  }
  const created = await stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: TRADE_PRO_ANNUAL_CENTS,
    lookup_key: TRADE_PRO_LOOKUP_KEY,
    transfer_lookup_key: Boolean(current),
    recurring: { interval: "year" },
    metadata: { lookup_key: TRADE_PRO_LOOKUP_KEY },
  });
  log({
    action: current ? "replaced" : "created",
    resource: "price",
    id: created.id,
    detail: `${TRADE_PRO_LOOKUP_KEY} ${TRADE_PRO_ANNUAL_CENTS} cents a year.`,
  });
}

async function ensureGalleryFeatureMonthly(stripe: Stripe): Promise<void> {
  const lookupKey = GALLERY_FEATURE_MONTHLY_LOOKUP_KEY;
  if (!foundingGalleryCouponExcluded(lookupKey)) {
    throw new Error("Founding gallery coupons must not apply to the monthly homepage gallery feature.");
  }
  const name = "UpSycle homepage gallery feature";
  const description =
    "Monthly homepage feature for Showcase and Enterprise. Outside the gallery plan. Founding gallery coupons do not apply.";
  const productId = await ensureGalleryFeatureProduct(stripe, name, description);
  const unitAmount = GALLERY_FEATURE_MONTHLY_CENTS;
  const listed = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  const current = listed.data[0];
  const matches =
    current &&
    current.unit_amount === unitAmount &&
    current.currency === "usd" &&
    current.tax_behavior === "exclusive" &&
    current.recurring?.interval === "month" &&
    (current.recurring.interval_count ?? 1) === 1 &&
    current.product === productId;
  if (current && matches) {
    log({ action: "unchanged", resource: "price", id: current.id, detail: lookupKey });
    return;
  }
  const created = await stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: unitAmount,
    tax_behavior: "exclusive",
    lookup_key: lookupKey,
    transfer_lookup_key: Boolean(current),
    recurring: { interval: "month" },
    metadata: { lookup_key: lookupKey, founding_gallery_coupon: "excluded" },
  });
  log({
    action: current ? "replaced" : "created",
    resource: "price",
    id: created.id,
    detail: `${lookupKey} ${unitAmount} cents, monthly. Founding gallery coupons do not apply.`,
  });
}

async function ensureGalleryFeatureProduct(stripe: Stripe, name: string, description: string): Promise<string> {
  const found = await stripe.products.search({
    query: `active:'true' AND metadata['upsycle_gallery_feature']:'monthly'`,
    limit: 1,
  });
  const existing = found.data[0];
  if (existing) {
    const couponExcluded = existing.metadata?.founding_gallery_coupon === "excluded";
    if (
      existing.name !== name ||
      existing.description !== description ||
      existing.tax_code !== SELLER_PLAN_TAX_CODE ||
      !couponExcluded
    ) {
      const updated = await stripe.products.update(existing.id, {
        name,
        description,
        tax_code: SELLER_PLAN_TAX_CODE,
        metadata: {
          upsycle_gallery_feature: "monthly",
          upsycle_role: "gallery_feature_addon",
          founding_gallery_coupon: "excluded",
        },
      });
      log({ action: "updated", resource: "product", id: updated.id, detail: name });
      return updated.id;
    }
    log({ action: "unchanged", resource: "product", id: existing.id, detail: name });
    return existing.id;
  }
  const created = await stripe.products.create({
    name,
    description,
    tax_code: SELLER_PLAN_TAX_CODE,
    metadata: {
      upsycle_gallery_feature: "monthly",
      upsycle_role: "gallery_feature_addon",
      founding_gallery_coupon: "excluded",
    },
  });
  log({ action: "created", resource: "product", id: created.id, detail: name });
  return created.id;
}

function isMissing(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "resource_missing";
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : "stripe-setup failed";
  console.error(message);
  process.exit(1);
});
