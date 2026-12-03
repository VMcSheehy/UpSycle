import { randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | PrismaClient;

export function newUnsubscribeToken(): string {
  return randomBytes(32).toString("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Only an explicit boolean true opts an address in. A missing or string value does not. */
export function newsletterOptInRequested(value: unknown): boolean {
  return value === true;
}

export function isLikelyEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export async function upsertNewsletterOptIn(
  db: Db,
  input: { email: string; userId?: string | null; source: "footer" | "buyer_signup" },
): Promise<void> {
  const email = normalizeEmail(input.email);
  const now = new Date();
  await db.newsletterSubscriber.upsert({
    where: { email },
    create: {
      email,
      userId: input.userId ?? null,
      optedIn: true,
      source: input.source,
      unsubscribeToken: newUnsubscribeToken(),
      optedInAt: now,
    },
    update: {
      optedIn: true,
      unsubscribedAt: null,
      optedInAt: now,
      ...(input.userId ? { userId: input.userId } : {}),
    },
  });
}

export type EmailPreference =
  | { kind: "newsletter"; token: string; email: string; optedIn: boolean }
  | { kind: "artist"; token: string; email: string; optedIn: boolean };

export async function findEmailPreference(token: string): Promise<EmailPreference | null> {
  if (!token || token.length < 16) return null;
  const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token } });
  if (subscriber) {
    return { kind: "newsletter", token, email: subscriber.email, optedIn: subscriber.optedIn };
  }
  const seller = await prisma.sellerProfile.findUnique({
    where: { campaignUnsubscribeToken: token },
    include: { user: { select: { email: true } } },
  });
  if (!seller) return null;
  return { kind: "artist", token, email: seller.user.email, optedIn: !seller.campaignOptOut };
}

export async function setEmailPreference(token: string, optedIn: boolean): Promise<boolean> {
  const preference = await findEmailPreference(token);
  if (!preference) return false;
  const now = new Date();
  if (preference.kind === "newsletter") {
    await prisma.newsletterSubscriber.update({
      where: { unsubscribeToken: token },
      data: optedIn ? { optedIn: true, unsubscribedAt: null, optedInAt: now } : { optedIn: false, unsubscribedAt: now },
    });
    return true;
  }
  await prisma.sellerProfile.update({
    where: { campaignUnsubscribeToken: token },
    data: { campaignOptOut: !optedIn },
  });
  return true;
}

export function unsubscribeUrl(siteUrl: string, token: string): string {
  return `${siteUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function preferencesUrl(siteUrl: string, token: string): string {
  return `${siteUrl}/newsletter/preferences?token=${encodeURIComponent(token)}`;
}
