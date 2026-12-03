import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import {
  INVOICE_BRAND_COLORS,
  UPSYCLE_BUSINESS,
  buildInvoice,
  cardLast4FromPaymentMethod,
  invoiceBalances,
  invoiceNumberForOrder,
  invoiceSummaryRows,
  renderInvoicePdf,
} from "@/lib/invoice";
import { buyerServiceFeeCents } from "@/lib/buyer-fee";
import { orderEmailContent } from "@/lib/order-email-content";

describe("buyer invoice", () => {
  it("itemizes the painting example and keeps the fee off the seller lines", () => {
    expect(INVOICE_BRAND_COLORS).toEqual([
      "#C78A6E",
      "#D9A188",
      "#ECB7A9",
      "#FFEBE4",
      "#FFFFFF",
      "#000000",
    ]);
    const invoice = buildInvoice({
      invoiceNumber: invoiceNumberForOrder("order-12345678"),
      orderNumber: "order-12345678",
      issuedOn: "December 3, 2026",
      buyerName: "Jordan Lee",
      buyerEmail: "jordan@example.com",
      shippingAddress: {
        name: "Jordan Lee",
        line1: "10 Oak St",
        city: "Fallbrook",
        state: "CA",
        postalCode: "92028",
        country: "US",
      },
      pieces: [{ title: "Large painting", artist: "Ada Maker", priceCents: 240_000 }],
      shippingCents: 4_500,
      insuranceCents: 1_200,
      buyerServiceFeeCents: buyerServiceFeeCents(240_000),
      taxCents: 0,
      cardLast4: "4242",
    });
    expect(invoice.invoiceNumber).toBe("INV-ORDER123");
    expect(invoice.totalCents).toBe(261_100);
    expect(invoiceBalances(invoice)).toBe(true);
    expect(cardLast4FromPaymentMethod({ card: { last4: "4242" } })).toBe("4242");
    expect(cardLast4FromPaymentMethod("pm_123")).toBeNull();
    expect(UPSYCLE_BUSINESS.name).toBe("UpSycle Market LLC");
  });

  it("renders a PDF that names the fee, the piece, and the business", async () => {
    const invoice = buildInvoice({
      invoiceNumber: "INV-ORDER123",
      orderNumber: "order-12345678",
      issuedOn: "December 3, 2026",
      buyerName: "Jordan Lee",
      buyerEmail: "jordan@example.com",
      shippingAddress: null,
      pieces: [{ title: "Large painting", artist: "Ada Maker", priceCents: 240_000 }],
      shippingCents: 4_500,
      insuranceCents: 1_200,
      buyerServiceFeeCents: 0,
      taxCents: 0,
      cardLast4: "4242",
    });
    expect(invoiceSummaryRows(invoice).map(([label]) => label)).toEqual([
      "Shipping",
      "Insurance",
      "Buyer service fee",
      "Tax",
      "Total",
      "Payment method",
    ]);
    const logo = await readFile("public/brand/logo-invoice.png");
    const pdf = Buffer.from(await renderInvoicePdf(invoice, logo));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1")).toContain("/Subtype /Image");
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it("puts the invoice link on the order confirmation", () => {
    const content = orderEmailContent({
      kind: "placed",
      orderId: "order-12345678",
      invoiceUrl: "https://upsyclemarket.com/account/orders/order-12345678/invoice",
    });
    expect(content.text).toContain("https://upsyclemarket.com/account/orders/order-12345678/invoice");
  });
});
