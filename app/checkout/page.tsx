import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import CheckoutClient from "@/components/checkout/CheckoutClient";
import { demoStripeKeyMode, isDemoMode } from "@/lib/demo-mode";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  const addresses = user
    ? await prisma.address.findMany({
        where: { userId: user.id },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      })
    : [];

  return (
    <section className="px-6 py-28 md:px-14">
      <div className="sec-max">
        <div className="eyebrow">Checkout</div>
        <h1 className="sec-title">
          Confirm your <em>order</em>
        </h1>
        <CheckoutClient
          addresses={addresses}
          guest={!user}
          paymentMode={
            !isDemoMode() ? "live" : demoStripeKeyMode() === "test" ? "stripe-test" : demoStripeKeyMode() === "live" ? "blocked" : "simulated"
          }
        />
      </div>
    </section>
  );
}
