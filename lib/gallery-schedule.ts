import type Stripe from "stripe";

import { FOUNDING_GALLERY_COUPON_ID } from "@/lib/gallery-plans";
import { foundingCouponSchedule } from "@/lib/seller-billing";
import { getStripeClient } from "@/lib/stripe";

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function couponIdFromDiscount(discount: unknown): string | null {
  if (!discount || typeof discount !== "object") return null;
  const source = "source" in discount ? (discount as { source?: { coupon?: string | { id: string } | null } }).source : undefined;
  const fromSource = source?.coupon;
  if (fromSource) return typeof fromSource === "string" ? fromSource : fromSource.id;
  if ("coupon" in discount) {
    const coupon = (discount as { coupon?: string | { id: string } | null }).coupon;
    if (!coupon) return null;
    return typeof coupon === "string" ? coupon : coupon.id;
  }
  return null;
}

/**
 * Founding galleries get 90 days free at checkout. This attaches
 * founding_gallery_25off_9mo for the following 9 months, then the catalog price.
 * The coupon is not applied during the free months.
 */
export async function scheduleFoundingGalleryCoupon(subscriptionId: string): Promise<void> {
  const stripe = getStripeClient();
  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ["items.data.price", "schedule"],
  });
  const item = subscription.items.data[0];
  const priceId = item ? idOf(item.price) : null;
  const trialEnd = subscription.trial_end;
  if (!priceId || !trialEnd) {
    throw new Error("Founding gallery subscription is missing a price or trial end, so the discount was not scheduled.");
  }

  const existingSchedule = subscription.schedule;
  const schedule =
    existingSchedule && typeof existingSchedule !== "string"
      ? existingSchedule
      : existingSchedule
        ? await stripe.subscriptionSchedules.retrieve(existingSchedule)
        : await stripe.subscriptionSchedules.create({ from_subscription: subscriptionId });

  const already = schedule.phases.some((phase) =>
    (phase.discounts ?? []).some((discount) => couponIdFromDiscount(discount) === FOUNDING_GALLERY_COUPON_ID),
  );
  if (already) return;

  const phaseStart = schedule.phases[0]?.start_date ?? subscription.start_date;
  const planned = foundingCouponSchedule({
    priceId,
    phaseStart,
    trialEnd,
    couponId: FOUNDING_GALLERY_COUPON_ID,
  });
  if (!planned) return;

  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    proration_behavior: "none",
    phases: planned.map((phase) => {
      const params: Stripe.SubscriptionScheduleUpdateParams.Phase = {
        items: [{ price: phase.priceId, quantity: 1 }],
        proration_behavior: "none",
      };
      if (phase.startDate !== undefined) params.start_date = phase.startDate;
      if (phase.endDate !== undefined) params.end_date = phase.endDate;
      if (phase.trialEnd !== undefined) params.trial_end = phase.trialEnd;
      if (phase.durationMonths) {
        params.duration = { interval: "month", interval_count: phase.durationMonths };
      }
      if (phase.couponId) params.discounts = [{ coupon: phase.couponId }];
      if (phase.clearDiscounts) params.discounts = "";
      return params;
    }),
  });
}
