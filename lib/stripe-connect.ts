import { connectMutationsAllowed } from "@/lib/stripe-mode";
import { getStripeClient } from "@/lib/stripe";
import { logError } from "@/lib/log";

export async function ensureExpressAccount(input: {
  email: string;
  existingAccountId: string | null;
}): Promise<string | null> {
  if (input.existingAccountId) return input.existingAccountId;
  if (!connectMutationsAllowed()) return null;
  try {
    const account = await getStripeClient().accounts.create({
      type: "express",
      country: "US",
      email: input.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
    });
    return account.id;
  } catch (err) {
    logError("connect.account", err, { email: input.email });
    return null;
  }
}

export async function expressOnboardingUrl(input: {
  accountId: string;
  refreshUrl: string;
  returnUrl: string;
}): Promise<string | null> {
  if (!connectMutationsAllowed()) return null;
  const link = await getStripeClient().accountLinks.create({
    account: input.accountId,
    refresh_url: input.refreshUrl,
    return_url: input.returnUrl,
    type: "account_onboarding",
  });
  return link.url;
}
