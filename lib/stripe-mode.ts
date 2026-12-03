export type StripeKeyMode = "test" | "live" | "missing";

export function stripeKeyMode(key: string | undefined = process.env.STRIPE_SECRET_KEY): StripeKeyMode {
  const value = key?.trim() ?? "";
  if (!value) return "missing";
  if (value.startsWith("sk_test_") || value.startsWith("rk_test_")) return "test";
  return "live";
}

/** Connect account creation and transfers run only with a Stripe test key. */
export function connectMutationsAllowed(key?: string): boolean {
  return stripeKeyMode(key) === "test";
}
