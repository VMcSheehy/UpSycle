import { getStripeClient } from "@/lib/stripe";

const PORTAL_METADATA_KEY = "upsycle_portal";
const PORTAL_METADATA_VALUE = "seller_plans";

export async function createBillingPortalUrl(input: { customerId: string; returnUrl: string }): Promise<string> {
  const stripe = getStripeClient();
  const configurations = await stripe.billingPortal.configurations.list({ limit: 100 });
  const configuration = configurations.data.find(
    (item) => item.metadata?.[PORTAL_METADATA_KEY] === PORTAL_METADATA_VALUE && item.active,
  );
  const session = await stripe.billingPortal.sessions.create({
    customer: input.customerId,
    return_url: input.returnUrl,
    ...(configuration ? { configuration: configuration.id } : {}),
  });
  return session.url;
}
