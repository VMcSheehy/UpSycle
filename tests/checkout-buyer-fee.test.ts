import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product: { findMany: vi.fn() },
    tradeProfile: { findUnique: vi.fn() },
    shippingQuote: { findMany: vi.fn() },
    shippingQuoteRequest: { findMany: vi.fn() },
    address: { findFirst: vi.fn() },
    pendingCheckout: { create: vi.fn() },
  },
}));
vi.mock("@/lib/current-user", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripeClient: vi.fn() }));
vi.mock("@/lib/tracking-provider", () => ({ getTrackingProvider: () => ({ name: "easypost" }) }));

import { POST } from "@/app/api/checkout/route";
import { BUYER_FEE_LABEL } from "@/lib/buyer-fee";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";

const getCurrentUserMock = vi.mocked(getCurrentUser);
const findProducts = vi.mocked(prisma.product.findMany);
const findTrade = vi.mocked(prisma.tradeProfile.findUnique);
const findQuotes = vi.mocked(prisma.shippingQuote.findMany);
const findQuoteRequests = vi.mocked(prisma.shippingQuoteRequest.findMany);
const findAddress = vi.mocked(prisma.address.findFirst);
const createPending = vi.mocked(prisma.pendingCheckout.create);
const getStripeClientMock = vi.mocked(getStripeClient);

const createSession = vi.fn();

function checkout(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("checkout buyer service fee", () => {
  beforeEach(() => {
    process.env.SITE_URL = "https://upsyclemarket.com";
    getCurrentUserMock.mockReset();
    findProducts.mockReset();
    findQuotes.mockReset();
    createPending.mockReset();
    createSession.mockReset();
    getCurrentUserMock.mockResolvedValue({
      id: "buyer-1",
      email: "buyer@example.com",
      cognitoSub: "sub",
      role: "BUYER",
    } as never);
    findQuotes.mockResolvedValue([
      {
        productId: "vase",
        sellerProfileId: "seller-1",
        easypostShipmentId: "shp_vase",
        ratesJson: [
          { id: "rate_ground", carrier: "USPS", service: "GroundAdvantage", labelCostCents: 1_200, deliveryDays: 5 },
        ],
        expiresAt: new Date(Date.now() + 60_000),
      },
    ] as never);
    findQuoteRequests.mockResolvedValue([] as never);
    findTrade.mockResolvedValue(null as never);
    findAddress.mockResolvedValue({ id: "addr-1" } as never);
    createPending.mockResolvedValue({ id: "pending-1" } as never);
    createSession.mockResolvedValue({ url: "https://checkout.stripe.test/pay/cs_test" });
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { create: createSession } } } as never);
  });

  it("adds the server-computed fee as its own Stripe line and ignores a client fee", async () => {
    findProducts.mockResolvedValue([
      {
        id: "vase",
        title: "Large vase",
        priceCents: 1_500_000,
        shippingCostCents: 1_200,
        inventoryCount: 1,
        offersLocalPickup: false,
        needsFreightQuote: false,
        whiteGlove: false,
        insuranceRequired: false,
        signatureRequired: false,
        handlingDays: 3,
        allowedCarriers: ["USPS"],
        serviceLevel: "GROUND",
        sellerProfileId: "seller-1",
        sellerProfile: {
          id: "seller-1",
          approvalStatus: "APPROVED",
          payoutsEnabled: true,
          shipFromLine1: "1 Studio",
          shipFromCity: "Fallbrook",
          shipFromState: "CA",
          shipFromPostalCode: "92028",
          subscription: { status: "ACTIVE", delinquentSince: null },
          user: { firstName: "Ada", lastName: "Maker", email: "ada@example.com" },
        },
      },
    ] as never);

    const response = await checkout({
      items: [{ productId: "vase", quantity: 1, fulfillmentMethod: "SHIP" }],
      shippingAddressId: "addr-1",
      buyerServiceFeeCents: 1,
      shipments: [{ productId: "vase", rateId: "rate_ground", insured: false }],
    });

    expect(response.status).toBe(200);
    const pending = createPending.mock.calls[0]?.[0];
    expect(pending?.data.buyerServiceFeeCents).toBe(56_000);
    expect(pending?.data.totalAmountCents).toBe(1_500_000 + 1_200 + 56_000);

    const session = createSession.mock.calls[0]?.[0];
    const names = session.line_items.map(
      (line: { price_data: { product_data: { name: string }; unit_amount: number }; quantity: number }) => ({
        name: line.price_data.product_data.name,
        amount: line.price_data.unit_amount,
        quantity: line.quantity,
      }),
    );
    expect(names).toEqual([
      { name: "Large vase", amount: 1_500_000, quantity: 1 },
      { name: "Shipping — Ada Maker (USPS GroundAdvantage)", amount: 1_200, quantity: 1 },
      { name: BUYER_FEE_LABEL, amount: 56_000, quantity: 1 },
    ]);
    expect(session.payment_method_types).toBeUndefined();
    expect(session.integration_identifier).toMatch(/^upsycle_cart_[a-z]{8}$/);
    expect(names.some((line: { amount: number }) => line.amount === 1)).toBe(false);
  });
});
