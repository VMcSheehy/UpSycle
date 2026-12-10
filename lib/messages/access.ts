import { IMAGE_CONTENT_TYPES } from "@/lib/upload-policy";
import { MESSAGE_MAX_ATTACHMENTS, MESSAGE_MAX_CHARS } from "@/lib/messages/keys";

export interface AttachmentInput {
  storageKey: string;
  contentType: string;
}

export function personName(user: { firstName: string | null; lastName: string | null }): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return name || "Member";
}

export function validateMessageDraft(
  body: unknown,
  attachments: unknown,
  userId: string,
): { ok: true; body: string; attachments: AttachmentInput[] } | { ok: false; error: string } {
  if (typeof body !== "string") return { ok: false, error: "Write a note before sending." };
  const trimmed = body.trim();
  if (trimmed.length > MESSAGE_MAX_CHARS) {
    return { ok: false, error: "Notes are limited to 2000 characters." };
  }
  if (!Array.isArray(attachments)) return { ok: false, error: "Attachments must be a list." };
  if (attachments.length > MESSAGE_MAX_ATTACHMENTS) {
    return { ok: false, error: "A note can include up to 4 images." };
  }
  const parsed: AttachmentInput[] = [];
  const prefix = `message-images/${userId}/`;
  for (const entry of attachments) {
    if (!entry || typeof entry !== "object") return { ok: false, error: "That image could not be attached." };
    const storageKey = "storageKey" in entry ? entry.storageKey : undefined;
    const contentType = "contentType" in entry ? entry.contentType : undefined;
    if (typeof storageKey !== "string" || typeof contentType !== "string") {
      return { ok: false, error: "That image could not be attached." };
    }
    if (!storageKey.startsWith(prefix) || storageKey.includes("..")) {
      return { ok: false, error: "That image could not be attached." };
    }
    if (!(IMAGE_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      return { ok: false, error: "Images must be JPEG, PNG, or WebP." };
    }
    parsed.push({ storageKey, contentType });
  }
  if (!trimmed && parsed.length === 0) return { ok: false, error: "Write a note before sending." };
  return { ok: true, body: trimmed, attachments: parsed };
}

export function threadParticipant(thread: { buyerId: string; counterpartyUserId: string }, userId: string): boolean {
  return thread.buyerId === userId || thread.counterpartyUserId === userId;
}

/** Shipping on an order thread is the address already stored on the order. */
export function orderShippingFields(input: {
  recipient: string;
  address: {
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  } | null;
}): { label: string; lines: string[] } {
  if (!input.address) {
    return {
      label: "Fulfillment",
      lines: ["Local pickup. No street address was collected with the order."],
    };
  }
  const cityLine = `${input.address.city}, ${input.address.state} ${input.address.postalCode}`;
  const lines = [input.recipient, input.address.line1];
  if (input.address.line2) lines.push(input.address.line2);
  lines.push(cityLine, input.address.country);
  return { label: "Ship to", lines };
}
