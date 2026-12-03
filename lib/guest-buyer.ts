// Guest checkout does not send a welcome email and does not take over an
// existing signed-up account.

export function guestCheckoutDecision(
  existing: { cognitoSub: string } | null,
): "create" | "reuse" | "sign-in" {
  if (!existing) return "create";
  if (existing.cognitoSub.startsWith("guest:")) return "reuse";
  return "sign-in";
}

export function isGuestEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
