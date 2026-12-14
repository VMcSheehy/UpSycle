export type StripeKeyMode = "test" | "live" | "missing";

export function stripeKeyMode(key: string | undefined = process.env.STRIPE_SECRET_KEY): StripeKeyMode {
  const value = key?.trim() ?? "";
  if (!value) return "missing";
  if (value.startsWith("sk_test_") || value.startsWith("rk_test_")) return "test";
  return "live";
}

function envRecord(env: NodeJS.ProcessEnv | Record<string, string | undefined>): Record<string, string | undefined> {
  return env;
}

/**
 * Explicit switch for Connect account creation and transfers.
 * Unset is off in production and on elsewhere. A live key is never allowed.
 */
export function connectMutationsAllowed(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  const source = envRecord(env);
  if (stripeKeyMode(source.STRIPE_SECRET_KEY) !== "test") return false;
  const flag = source.STRIPE_CONNECT_ENABLED?.trim().toLowerCase();
  if (flag === "false" || flag === "0" || flag === "off") return false;
  if (flag === "true" || flag === "1" || flag === "on") return true;
  return source.NODE_ENV !== "production";
}
