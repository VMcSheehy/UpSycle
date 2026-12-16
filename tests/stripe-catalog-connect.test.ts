import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { connectMutationsAllowed } from "@/lib/stripe-mode";
import { planDisplayName } from "@/lib/tiers";

describe("artist catalog names", () => {
  it("keeps Masterwork, Exhibition, and Atelier and does not rename products to Tier N", () => {
    expect(planDisplayName("TIER_1")).toBe("Masterwork");
    expect(planDisplayName("TIER_2")).toBe("Exhibition");
    expect(planDisplayName("TIER_3")).toBe("Atelier");
    const setup = readFileSync("scripts/stripe-setup.ts", "utf8");
    expect(setup).toContain("ensureProduct(stripe, plan.id, plan.name, plan.name)");
    expect(setup).not.toContain("UpSycle Tier");
  });
});

describe("seller trial in the README", () => {
  it("says a new seller gets a 14-day trial", () => {
    const readme = readFileSync("README.md", "utf8");
    expect(readme).toContain("A new seller gets a 14-day trial.");
    expect(readme).not.toMatch(/7-day free trial/i);
    expect(readme).not.toMatch(/30-day free trial/i);
  });
});

describe("Connect flag", () => {
  it("stays off in production unless explicitly enabled, and never uses a live key", () => {
    expect(connectMutationsAllowed({ STRIPE_SECRET_KEY: "sk_test_123", NODE_ENV: "production" })).toBe(false);
    expect(
      connectMutationsAllowed({
        STRIPE_SECRET_KEY: "sk_test_123",
        NODE_ENV: "production",
        STRIPE_CONNECT_ENABLED: "true",
      }),
    ).toBe(true);
    expect(
      connectMutationsAllowed({
        STRIPE_SECRET_KEY: "sk_test_123",
        NODE_ENV: "development",
        STRIPE_CONNECT_ENABLED: "false",
      }),
    ).toBe(false);
    expect(connectMutationsAllowed({ STRIPE_SECRET_KEY: "sk_test_123", NODE_ENV: "development" })).toBe(true);
    expect(
      connectMutationsAllowed({
        STRIPE_SECRET_KEY: "sk_live_123",
        NODE_ENV: "development",
        STRIPE_CONNECT_ENABLED: "true",
      }),
    ).toBe(false);
  });
});

describe("Vercel preview", () => {
  it("deploys main after migrating and reseeding the demo database", () => {
    const config = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      buildCommand: string;
      git: { deploymentEnabled: Record<string, boolean> };
    };
    expect(config.git.deploymentEnabled.main).toBe(true);
    const migrate = config.buildCommand.indexOf("prisma migrate deploy");
    const seed = config.buildCommand.indexOf("seed:demo");
    const build = config.buildCommand.indexOf("npm run build");
    expect(migrate).toBeGreaterThan(-1);
    expect(seed).toBeGreaterThan(migrate);
    expect(build).toBeGreaterThan(seed);
  });
});
