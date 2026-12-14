import Stripe from "stripe";

import { demoStripeKeyMode, isDemoMode } from "@/lib/demo-mode";

// One Stripe client per process. The key is read when a route needs it, so
// the app still builds without a Stripe account. Pass a restricted key
// (rk_test_ / rk_live_) when you can. Do not log the key.
let client: Stripe | undefined;

export function getStripeClient(): Stripe {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (isDemoMode() && demoStripeKeyMode(key) === "live") {
      throw new Error("Demo mode refuses a live Stripe key.");
    }
    if (!key) {
      throw new Error(
        "STRIPE_SECRET_KEY is not configured. Set it in .env once a Stripe account is provisioned.",
      );
    }
    client = new Stripe(key, {
      apiVersion: "2026-09-30.endive",
      typescript: true,
    });
  }
  return client;
}

export function getStripeWebhookSecret(): string {
  const secret = stripeWebhookSecrets()[0];
  if (!secret) {
    throw new Error(
      "STRIPE_WEBHOOK_SECRET is not configured. Set it in .env once the Stripe webhook endpoint is registered.",
    );
  }
  return secret;
}

/**
 * Platform events are signed with STRIPE_WEBHOOK_SECRET. Connect
 * account.updated events are signed with STRIPE_CONNECT_WEBHOOK_SECRET.
 * Callers try each secret. Neither value is logged.
 */
export function stripeWebhookSecrets(env: Record<string, string | undefined> = process.env): string[] {
  const secrets: string[] = [];
  for (const value of [env.STRIPE_WEBHOOK_SECRET, env.STRIPE_CONNECT_WEBHOOK_SECRET]) {
    const secret = value?.trim();
    if (secret && !secrets.includes(secret)) secrets.push(secret);
  }
  return secrets;
}

export function constructStripeEvent(
  stripe: Stripe,
  rawBody: string,
  signature: string,
  secrets: string[] = stripeWebhookSecrets(),
): Stripe.Event {
  if (secrets.length === 0) {
    throw new Error(
      "STRIPE_WEBHOOK_SECRET is not configured. Set it in .env once the Stripe webhook endpoint is registered.",
    );
  }
  let lastError: unknown;
  for (const secret of secrets) {
    try {
      return stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Invalid signature.");
}
