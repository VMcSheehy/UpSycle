import { describe, expect, it } from "vitest";

import { demoPersona, demoStripeKeyMode, isDemoRole } from "@/lib/demo-mode";

describe("demo mode", () => {
  it("names the five preview accounts", () => {
    expect(isDemoRole("artist")).toBe(true);
    expect(isDemoRole("visitor")).toBe(false);
    expect(demoPersona("collector").email).toBe("maya.chen@demo.upsycle.test");
    expect(demoPersona("gallery").cognitoSub).toBe("demo:gallery");
    expect(demoPersona("designer").firstName).toBe("Elena");
    expect(demoPersona("admin").cognitoSub).toBe("demo:admin");
  });

  it("accepts only a real Stripe test key", () => {
    expect(demoStripeKeyMode(undefined)).toBe("missing");
    expect(demoStripeKeyMode("sk_test_XXXX")).toBe("missing");
    expect(demoStripeKeyMode(`sk_test_${"a".repeat(20)}`)).toBe("test");
    expect(demoStripeKeyMode(`rk_test_${"b".repeat(20)}`)).toBe("test");
    expect(demoStripeKeyMode("sk_live_51real")).toBe("live");
    expect(demoStripeKeyMode("rk_live_51real")).toBe("live");
  });
});
