// Local preview only. DEMO_MODE=true skips Cognito, refuses a live Stripe key,
// and logs mail instead of sending it. It is off unless the env var is exactly
// "true", so a production deploy does not pick it up by accident.

export const DEMO_EMAIL_DOMAIN = "demo.upsycle.test";

export const DEMO_ROLES = ["collector", "artist", "gallery", "designer", "admin"] as const;

export type DemoRole = (typeof DEMO_ROLES)[number];

export interface DemoPersona {
  role: DemoRole;
  label: string;
  cognitoSub: string;
  email: string;
  firstName: string;
  lastName: string;
}

export const DEMO_PERSONAS: Record<DemoRole, DemoPersona> = {
  collector: {
    role: "collector",
    label: "Collector",
    cognitoSub: "demo:collector",
    email: `maya.chen@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Maya",
    lastName: "Chen",
  },
  artist: {
    role: "artist",
    label: "Artist",
    cognitoSub: "demo:artist",
    email: `amara.okonkwo@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Amara",
    lastName: "Okonkwo",
  },
  gallery: {
    role: "gallery",
    label: "Gallery",
    cognitoSub: "demo:gallery",
    email: `northlight@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Northlight",
    lastName: "Gallery",
  },
  designer: {
    role: "designer",
    label: "Designer",
    cognitoSub: "demo:designer",
    email: `elena.voss@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Elena",
    lastName: "Voss",
  },
  admin: {
    role: "admin",
    label: "Admin",
    cognitoSub: "demo:admin",
    email: `preview.admin@${DEMO_EMAIL_DOMAIN}`,
    firstName: "Preview",
    lastName: "Admin",
  },
};

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}

export function isDemoRole(value: string | null | undefined): value is DemoRole {
  return DEMO_ROLES.some((role) => role === value);
}

export function demoPersona(role: DemoRole): DemoPersona {
  return DEMO_PERSONAS[role];
}

export type DemoStripeKeyMode = "test" | "live" | "missing";

/** A usable test key is long and is not the placeholder from .env.example. */
export function demoStripeKeyMode(key: string | undefined = process.env.STRIPE_SECRET_KEY): DemoStripeKeyMode {
  const value = key?.trim() ?? "";
  if (value.startsWith("sk_live_") || value.startsWith("rk_live_")) return "live";
  const usableTest =
    (value.startsWith("sk_test_") || value.startsWith("rk_test_")) &&
    value.length >= 24 &&
    !value.includes("XXXX");
  return usableTest ? "test" : "missing";
}

export function demoCheckoutSimulatesPayment(): boolean {
  return isDemoMode() && demoStripeKeyMode() === "missing";
}
