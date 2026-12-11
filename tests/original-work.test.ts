import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { buildAudienceEmail } from "@/lib/audience-email";
import {
  ARTIST_ORIGINAL_WORK_ATTESTATION,
  GALLERY_ORIGINAL_WORK_ATTESTATION,
  LISTING_ORIGINAL_WORK_ATTESTATION,
  LISTING_REMOVAL_NOTICE,
  ORIGINAL_WORK_POLICY,
} from "@/lib/original-work";
import {
  AI_GENERATED_RULE,
  VETTING_RULES,
  canonicalRuleKey,
  enforceAiGeneratedBan,
  parseVettingVerdict,
  vettingRuleLabel,
} from "@/lib/vetting";
import { validateGalleryApplication } from "@/lib/validation/pathApplications";
import { validateProductInput } from "@/lib/validation/product";
import { validateSellerSignup, type SellerSignupInput } from "@/lib/validation/sellerSignup";

const BANNED = /\b(crafts?|handmade|upcycl\w*|crafting|handcrafted)\b/i;

function stripNonVisible(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/.*$/gm, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/proof-of-handcrafted/g, " ")
    .replace(/proofOfHandcrafted\w*/g, " ");
}

function walkSources(dir: string, into: string[]) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next") continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      walkSources(full, into);
      continue;
    }
    if (/\.(tsx|ts)$/.test(entry)) into.push(full);
  }
}

const POLICY_COPY = [
  ORIGINAL_WORK_POLICY,
  ARTIST_ORIGINAL_WORK_ATTESTATION,
  GALLERY_ORIGINAL_WORK_ATTESTATION,
  LISTING_ORIGINAL_WORK_ATTESTATION,
  LISTING_REMOVAL_NOTICE,
  ...VETTING_RULES.map((rule) => `${rule.label} ${rule.detail}`),
];

function seller(overrides: Partial<SellerSignupInput> = {}): SellerSignupInput {
  return {
    email: "ada@example.com",
    password: "long-enough",
    address: { line1: "1 Studio Lane", city: "Fallbrook", state: "CA", postalCode: "92028", country: "US" },
    websiteUrl: "https://ada.example",
    socialMediaUrls: [],
    expectedMonthlySales: 8,
    samplePhotoUrls: [1, 2, 3, 4, 5].map((n) => `https://example.com/sample-${n}.jpg`),
    tier: "TIER_3",
    primaryArtForm: "painting",
    acceptedTerms: true,
    tradeDisclosureAcknowledged: true,
    originalWorkAttested: true,
    ...overrides,
  };
}

function gallery(originalWorkAttested?: boolean) {
  return {
    galleryName: "North Room",
    legalEntity: "North Room LLC",
    line1: "1 Gallery",
    city: "Fallbrook",
    state: "CA",
    postalCode: "92028",
    websiteUrl: "https://north.example",
    instagramUrl: "https://instagram.com/north.example",
    yearsOperating: 4,
    artistCount: 2,
    mediums: ["painting"],
    roster: [{ name: "Ada Lorde" }, { name: "Bea Sol" }],
    consignmentConfirmed: true,
    plan: "STUDIO",
    billingInterval: "month",
    acceptedTerms: true,
    tradeDisclosureAcknowledged: true,
    originalWorkAttested,
    samplePhotoUrls: [1, 2, 3, 4, 5].map((n) => `https://example.com/gallery-${n}.jpg`),
  };
}

describe("AI-generated work is an outright ban", () => {
  it("names the rule ai_generated and does not treat disclosure as a pass", () => {
    const rule = VETTING_RULES.find((entry) => entry.key === AI_GENERATED_RULE);
    expect(rule?.key).toBe("ai_generated");
    expect(rule?.detail).toMatch(/outright ban/i);
    expect(rule?.detail).toMatch(/Disclosure does not/);
    expect(rule?.detail.toLowerCase()).not.toMatch(/passed off/);
    expect(VETTING_RULES.find((entry) => entry.key === "original_work")?.detail.toLowerCase()).not.toMatch(/generated/);

    expect(canonicalRuleKey("ai_generated")).toBe("ai_generated");
    expect(canonicalRuleKey("AI-generated work")).toBe("ai_generated");
    expect(canonicalRuleKey("generated and passed off as original")).toBe("ai_generated");
    expect(canonicalRuleKey("Original work")).toBe("original_work");
    expect(vettingRuleLabel("ai_generated")).toBe("AI-generated work");

    const disclosed = parseVettingVerdict({
      verdict: "pass",
      confidence: "high",
      summary: "The artist discloses that the paintings were generated.",
      findings: [],
      rulesFailed: ["ai_generated"],
    });
    expect(disclosed.ok).toBe(true);
    if (disclosed.ok) {
      expect(disclosed.value.verdict).toBe("fail");
      expect(disclosed.value.rulesFailed).toEqual(["ai_generated"]);
    }

    expect(enforceAiGeneratedBan({ verdict: "review", rulesFailed: ["AI-assisted"] })).toEqual({
      verdict: "review",
      rulesFailed: ["ai_generated"],
    });
  });

  it("keeps the public wording clear of banned words", () => {
    for (const line of POLICY_COPY) {
      expect(line).not.toMatch(BANNED);
    }
  });

  it("keeps craft, handmade, and upcycled out of visible site text", () => {
    const files: string[] = [];
    for (const dir of ["app", "components"]) walkSources(dir, files);
    for (const file of [
      "lib/audience-email.ts",
      "lib/campaign-email.ts",
      "lib/email-packet.ts",
      "lib/order-email.ts",
      "lib/order-email-content.ts",
      "lib/seller-trade-email.ts",
      "prisma/seed.ts",
      "prisma/seed-demo.ts",
    ]) {
      files.push(file);
    }
    const hits: string[] = [];
    for (const file of files) {
      const text = stripNonVisible(readFileSync(file, "utf8"));
      if (BANNED.test(text)) hits.push(file);
    }
    expect(hits).toEqual([]);
  });
});

describe("original-work attestation", () => {
  it("requires the artist application checkbox and stores a true answer as valid", () => {
    expect(validateSellerSignup(seller())).toEqual([]);
    expect(validateSellerSignup(seller({ originalWorkAttested: false }))).toContain(
      "Confirm that this work is your own original work and is not AI-generated.",
    );
    expect(validateSellerSignup(seller({ originalWorkAttested: undefined }))).toContain(
      "Confirm that this work is your own original work and is not AI-generated.",
    );
  });

  it("requires the gallery application checkbox", () => {
    expect(validateGalleryApplication(gallery(true))).toEqual([]);
    expect(validateGalleryApplication(gallery(false))).toContain(
      "Confirm that the work is each artist's own original work and is not AI-generated.",
    );
  });

  it("requires the listing checkbox", () => {
    process.env.PHOTOS_CDN_DOMAIN = "photos.example.com";
    process.env.SELLER_VETTING_BUCKET_NAME = "vetting";
    process.env.AWS_REGION = "us-east-1";
    const photos = [1, 2, 3, 4, 5].map(
      (n) => `https://photos.example.com/product-photos/user-1/${n}.jpg`,
    );
    const proof = "https://vetting.s3.us-east-1.amazonaws.com/proof-of-handcrafted/user-1/proof.jpg";
    const base = {
      title: "Walnut shelf",
      description: "One shelf from a single walnut board.",
      priceCents: 180000,
      shippingCostCents: 2500,
      inventoryCount: 1,
      categoryId: "cat-1",
      carriers: ["USPS" as const],
      serviceLevel: "ground" as const,
      handlingDays: 3,
      packagePreset: "wood-small",
      parcelLengthIn: 12,
      parcelWidthIn: 8,
      parcelHeightIn: 4,
      parcelWeightOz: 32,
      proofOfHandcraftedUrl: proof,
      photoUrls: photos,
    };
    expect(validateProductInput({ ...base, originalWorkAttested: true }, { ownerUserId: "user-1" })).toEqual([]);
    expect(validateProductInput(base, { ownerUserId: "user-1" })).toContain(
      "Confirm that this listing is your own original work and is not AI-generated.",
    );
  });
});

describe("letters that state the rules", () => {
  const logo = "https://upsyclemarket.com/brand/wordmark.webp";

  it("states the ban in welcome, approval, and decline letters", () => {
    const letters = [
      buildAudienceEmail({ id: "artist-welcome", firstName: "Elena", logoUrl: logo, prelaunch: null }),
      buildAudienceEmail({ id: "gallery-welcome", firstName: "James", galleryName: "North Room", logoUrl: logo, prelaunch: null }),
      buildAudienceEmail({ id: "designer-welcome", firstName: "Amelia", logoUrl: logo, prelaunch: null }),
      buildAudienceEmail({ id: "collector-welcome", firstName: "Claire", logoUrl: logo, prelaunch: null }),
      buildAudienceEmail({ id: "seller-approved", firstName: "Elena", shopName: "Elena Voss Studio", audience: "artist", logoUrl: logo, prelaunch: null }),
      buildAudienceEmail({ id: "application-rejected", firstName: "Tess", logoUrl: logo, prelaunch: null }),
    ];
    for (const letter of letters) {
      expect(letter.text).toMatch(/AI-generated work is not permitted/);
      expect(letter.text).not.toMatch(BANNED);
      expect(letter.html).not.toMatch(BANNED);
    }
    const approved = letters[4];
    expect(approved.text).toContain(LISTING_REMOVAL_NOTICE);
    expect(letters[5].text).toContain("not a fit for the roster");
  });
});
