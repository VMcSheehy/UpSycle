import { describe, expect, it } from "vitest";

import { orderShippingFields, validateMessageDraft } from "@/lib/messages/access";
import {
  commissionTransferAmountCents,
  orderScopeKey,
  routeListingThread,
} from "@/lib/messages/keys";
import {
  COMBINED_NOTICE,
  CONTACT_NOTICE,
  maskMessage,
  OFF_PLATFORM_NOTICE,
  withoutOriginal,
} from "@/lib/messages/mask";
import { connectTransferDecision, platformCheckoutTransfer } from "@/lib/platform-settlement";

const BENIGN =
  "Could you tell me about the stone in the Salt Ring? I am considering it for a hallway in the house.";

describe("message masking", () => {
  it("leaves an ordinary note unchanged and stores no original", () => {
    const result = maskMessage(BENIGN, "pre_purchase");
    expect(result.masked).toBe(false);
    expect(result.body).toBe(BENIGN);
    expect(result.originalBody).toBeNull();
    expect(result.notice).toBeNull();
    expect(result.flagKinds).toEqual([]);
  });

  it("covers a normal email and keeps the original for admin review", () => {
    const raw = "Write me at maya.chen@gmail.com about the collar.";
    const result = maskMessage(raw, "pre_purchase");
    expect(result.masked).toBe(true);
    expect(result.body).not.toContain("gmail.com");
    expect(result.body).toContain("[held on UpSycle]");
    expect(result.originalBody).toBe(raw);
    expect(result.flagKinds).toContain("CONTACT");
    expect(result.notice).toBe(CONTACT_NOTICE);
  });

  it("covers obfuscated emails, including brackets and missing spaces", () => {
    for (const raw of [
      "Please use name at gmail dot com",
      "Please use name [at] gmail [dot] com",
      "Please use name(at)gmail(dot)com",
      "Please use name ( at ) gmail ( dot ) com",
    ]) {
      const result = maskMessage(raw, "pre_purchase");
      expect(result.body.toLowerCase()).not.toContain("gmail");
      expect(result.originalBody).toBe(raw);
      expect(result.flagKinds).toEqual(["CONTACT"]);
    }
  });

  it("covers phones, spelled-out numbers, social handles, and outside urls", () => {
    const raw = [
      "Call (505) 555-0199 or 505.555.0199.",
      "My number is five five five one two three four five six seven.",
      "Find me @collector.maya and on instagram: maya.studio.",
      "Or dm me on instagram.",
      "The listing is also at https://etsy.com/listing/123 and etsy dot com.",
    ].join(" ");
    const result = maskMessage(raw, "pre_purchase");
    expect(result.body).not.toMatch(/555/);
    expect(result.body.toLowerCase()).not.toContain("five five five");
    expect(result.body).not.toContain("@collector.maya");
    expect(result.body.toLowerCase()).not.toContain("instagram");
    expect(result.body.toLowerCase()).not.toContain("etsy");
    expect(result.originalBody).toBe(raw);
    expect(result.flagKinds).toEqual(["CONTACT", "OFF_PLATFORM"]);
    expect(result.notice).toBe(COMBINED_NOTICE);
  });

  it("flags pay-me-on-Venmo and buy-direct language", () => {
    const raw = "If you prefer, pay me on Venmo and buy direct.";
    const result = maskMessage(raw, "pre_purchase");
    expect(result.body.toLowerCase()).not.toContain("venmo");
    expect(result.body.toLowerCase()).not.toContain("buy direct");
    expect(result.body).toContain("[sale stays on UpSycle]");
    expect(result.body.match(/\[sale stays on UpSycle\]/g)).toHaveLength(1);
    expect(result.flagKinds).toContain("OFF_PLATFORM");
    expect(result.originalBody).toBe(raw);
  });

  it("does not cover UpSycle addresses or the brand handle", () => {
    const raw = "The certificate is at https://upsyclemarket.com/works/salt-ring and studio@upsyclemarket.com. Follow @upsycle.";
    const result = maskMessage(raw, "pre_purchase");
    expect(result.masked).toBe(false);
    expect(result.body).toContain("upsyclemarket.com");
    expect(result.body).toContain("@upsycle");
    expect(result.originalBody).toBeNull();
  });

  it("keeps contact details after a paid order and still covers off-platform payment", () => {
    const raw = "The studio phone is (505) 555-0199. If it is easier, pay me on Venmo.";
    const result = maskMessage(raw, "post_purchase");
    expect(result.body).toContain("(505) 555-0199");
    expect(result.body.toLowerCase()).not.toContain("venmo");
    expect(result.flagKinds).toEqual(["OFF_PLATFORM"]);
    expect(result.notice).toBe(OFF_PLATFORM_NOTICE);
    expect(result.originalBody).toBe(raw);
  });

  it("never returns the original on a participant view", () => {
    const masked = maskMessage("name at gmail dot com", "pre_purchase");
    const view = withoutOriginal({ id: "m1", body: masked.body, originalBody: masked.originalBody });
    expect(view).toEqual({ id: "m1", body: masked.body });
    expect("originalBody" in view).toBe(false);
  });
});

describe("listing route and order shipping", () => {
  it("sends a gallery-listed work to the gallery", () => {
    expect(
      routeListingThread({
        sellerUserId: "artist",
        galleryUserId: "gallery-user",
        galleryProfileId: "gallery",
      }),
    ).toEqual({
      counterpartyUserId: "gallery-user",
      galleryProfileId: "gallery",
      routedToGallery: true,
    });
    expect(
      routeListingThread({ sellerUserId: "artist", galleryUserId: null, galleryProfileId: null }).counterpartyUserId,
    ).toBe("artist");
  });

  it("shows the artist only the shipping lines already on the order", () => {
    const panel = orderShippingFields({
      recipient: "Maya Chen",
      address: {
        line1: "410 Collectors Court",
        line2: null,
        city: "Fallbrook",
        state: "CA",
        postalCode: "92028",
        country: "US",
      },
    });
    expect(panel.lines).toEqual(["Maya Chen", "410 Collectors Court", "Fallbrook, CA 92028", "US"]);
    expect(panel.lines.join(" ")).not.toContain("@");
  });

  it("pays the artist the deposit only, on the same test-mode transfer rule as an order", () => {
    expect(commissionTransferAmountCents(50_000)).toBe(50_000);
    expect(
      connectTransferDecision({
        mode: "test",
        connectAccountId: "acct_test",
        payoutsEnabled: true,
        amountCents: commissionTransferAmountCents(50_000),
      }),
    ).toBe("send");
    expect(
      connectTransferDecision({
        mode: "live",
        connectAccountId: "acct_live",
        payoutsEnabled: true,
        amountCents: commissionTransferAmountCents(50_000),
      }),
    ).toBe("skip");
    expect(platformCheckoutTransfer()).toEqual({});
    expect(orderScopeKey("order-1", "artist-1")).toBe("order:order-1:artist-1");
  });
});

describe("message draft checks", () => {
  it("rejects another user's upload key and an empty note", () => {
    expect(validateMessageDraft("   ", [], "user-1")).toMatchObject({ ok: false });
    expect(
      validateMessageDraft("Hello", [{ storageKey: "message-images/other/a.jpg", contentType: "image/jpeg" }], "user-1"),
    ).toMatchObject({ ok: false });
    expect(
      validateMessageDraft("Hello", [{ storageKey: "message-images/user-1/a.jpg", contentType: "image/jpeg" }], "user-1"),
    ).toMatchObject({ ok: true });
  });
});
