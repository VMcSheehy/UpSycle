import type { Prisma } from "@prisma/client";

import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import { soldListingIsPublic } from "@/lib/sold-listing";
import { logError } from "@/lib/log";
import { prisma } from "@/lib/prisma";
import { listingScopeKey, orderScopeKey, routeListingThread } from "@/lib/messages/keys";
import { maskMessage, type MaskMode } from "@/lib/messages/mask";
import type { AttachmentInput } from "@/lib/messages/access";
import { threadParticipant } from "@/lib/messages/access";
import { notifyNewMessage } from "@/lib/messages/notify";

export const participantMessageSelect = {
  id: true,
  senderId: true,
  staffPost: true,
  body: true,
  masked: true,
  maskNotice: true,
  createdAt: true,
  attachments: { select: { id: true, contentType: true } },
} satisfies Prisma.MessageSelect;

const messageSelect = participantMessageSelect;

export type PublicMessage = Prisma.MessageGetPayload<{ select: typeof messageSelect }>;

type ServiceError = { ok: false; status: number; error: string };
type Posted = { ok: true; threadId: string; message: PublicMessage; notice: string | null };

async function isTradeParty(buyerId: string, counterpartyUserId: string): Promise<boolean> {
  const row = await prisma.tradeProfile.findFirst({
    where: {
      approvalStatus: "APPROVED",
      userId: { in: [buyerId, counterpartyUserId] },
    },
    select: { id: true },
  });
  return row != null;
}

export async function usersAreBlocked(a: string, b: string): Promise<boolean> {
  const row = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    select: { id: true },
  });
  return row != null;
}

export async function partiesHavePaidOrder(buyerId: string, counterpartyUserId: string): Promise<boolean> {
  const seller = await prisma.sellerProfile.findUnique({
    where: { userId: counterpartyUserId },
    select: { id: true },
  });
  if (seller) {
    const line = await prisma.orderItem.findFirst({
      where: { sellerProfileId: seller.id, order: { buyerId } },
      select: { id: true },
    });
    if (line) return true;
  }
  const gallery = await prisma.galleryProfile.findUnique({
    where: { userId: counterpartyUserId },
    select: { id: true },
  });
  if (gallery) {
    const line = await prisma.orderItem.findFirst({
      where: {
        order: { buyerId },
        product: { galleryArtist: { galleryProfileId: gallery.id } },
      },
      select: { id: true },
    });
    if (line) return true;
  }
  return false;
}

async function maskModeFor(thread: {
  kind: "LISTING" | "ORDER";
  buyerId: string;
  counterpartyUserId: string;
}): Promise<MaskMode> {
  if (thread.kind === "ORDER") return "post_purchase";
  const paid = await partiesHavePaidOrder(thread.buyerId, thread.counterpartyUserId);
  return paid ? "post_purchase" : "pre_purchase";
}

async function saveMessage(input: {
  threadId: string;
  senderId: string;
  staffPost: boolean;
  body: string;
  attachments: AttachmentInput[];
  mode: MaskMode;
  tradeMember: boolean;
}): Promise<PublicMessage> {
  const masked = maskMessage(input.body, input.mode);
  const recent = await prisma.message.findFirst({
    where: { threadId: input.threadId, senderId: input.senderId, staffPost: input.staffPost },
    orderBy: { createdAt: "desc" },
    select: { body: true, createdAt: true },
  });
  if (
    recent &&
    recent.body === masked.body &&
    Date.now() - recent.createdAt.getTime() < 20_000 &&
    input.attachments.length === 0
  ) {
    throw Object.assign(new Error("That note was just sent."), { status: 429 });
  }

  const message = await prisma.message.create({
    data: {
      threadId: input.threadId,
      senderId: input.senderId,
      staffPost: input.staffPost,
      body: masked.body || "A reference image for this work.",
      originalBody: masked.originalBody,
      masked: masked.masked,
      maskNotice: masked.notice,
      attachments: { create: input.attachments },
      flags: {
        create: masked.flagKinds.map((kind) => ({
          threadId: input.threadId,
          kind,
          status: "OPEN" as const,
        })),
      },
    },
    select: messageSelect,
  });
  await prisma.messageThread.update({
    where: { id: input.threadId },
    data: { lastMessageAt: message.createdAt, tradeMember: input.tradeMember },
  });
  try {
    await notifyNewMessage(message.id);
  } catch (err) {
    logError("message-email.failed", err, { messageId: message.id });
  }
  return message;
}

function asServiceError(err: unknown): ServiceError | null {
  if (err instanceof Error && "status" in err && typeof err.status === "number") {
    return { ok: false, status: err.status, error: err.message };
  }
  return null;
}

export async function appendMessage(input: {
  threadId: string;
  senderId: string;
  body: string;
  attachments: AttachmentInput[];
  staffPost?: boolean;
}): Promise<Posted | ServiceError> {
  const thread = await prisma.messageThread.findUnique({ where: { id: input.threadId } });
  if (!thread) return { ok: false, status: 404, error: "That conversation could not be found." };

  const staff = input.staffPost === true;
  if (!staff && !threadParticipant(thread, input.senderId)) {
    return { ok: false, status: 404, error: "That conversation could not be found." };
  }
  if (!staff && (await usersAreBlocked(thread.buyerId, thread.counterpartyUserId))) {
    return { ok: false, status: 403, error: "This conversation is closed." };
  }

  const mode = await maskModeFor(thread);
  const trade = await isTradeParty(thread.buyerId, thread.counterpartyUserId);
  try {
    const message = await saveMessage({
      threadId: thread.id,
      senderId: input.senderId,
      staffPost: staff,
      body: input.body,
      attachments: input.attachments,
      mode,
      tradeMember: trade,
    });
    return { ok: true, threadId: thread.id, message, notice: message.maskNotice };
  } catch (err) {
    const known = asServiceError(err);
    if (known) return known;
    throw err;
  }
}

export async function openListingThread(input: {
  productId: string;
  buyerId: string;
  body: string;
  attachments: AttachmentInput[];
}): Promise<Posted | ServiceError> {
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    include: {
      sellerProfile: {
        select: {
          id: true,
          userId: true,
          approvalStatus: true,
          payoutsEnabled: true,
          subscription: { select: listingSubscriptionSelect },
          galleryShop: { select: { applicationStatus: true, billingStatus: true } },
        },
      },
      galleryArtist: {
        select: { galleryProfile: { select: { id: true, userId: true } } },
      },
    },
  });
  if (
    !product ||
    !sellerListingsArePublic(product.sellerProfile) ||
    (product.inventoryCount <= 0 && !soldListingIsPublic(product.soldAt))
  ) {
    return { ok: false, status: 404, error: "That work could not be found." };
  }

  const route = routeListingThread({
    sellerUserId: product.sellerProfile.userId,
    galleryUserId: product.galleryArtist?.galleryProfile.userId ?? null,
    galleryProfileId: product.galleryArtist?.galleryProfile.id ?? null,
  });
  if (route.counterpartyUserId === input.buyerId) {
    return { ok: false, status: 403, error: "This listing is yours." };
  }
  if (await usersAreBlocked(input.buyerId, route.counterpartyUserId)) {
    return { ok: false, status: 403, error: "This conversation is closed." };
  }

  const scopeKey = listingScopeKey(product.id, input.buyerId);
  const trade = await isTradeParty(input.buyerId, route.counterpartyUserId);
  const thread = await prisma.messageThread.upsert({
    where: { scopeKey },
    create: {
      scopeKey,
      kind: "LISTING",
      productId: product.id,
      buyerId: input.buyerId,
      counterpartyUserId: route.counterpartyUserId,
      sellerProfileId: product.sellerProfileId,
      galleryProfileId: route.galleryProfileId,
      tradeMember: trade,
    },
    update: { tradeMember: trade, galleryProfileId: route.galleryProfileId },
  });

  return appendMessage({
    threadId: thread.id,
    senderId: input.buyerId,
    body: input.body,
    attachments: input.attachments,
  });
}

export async function ensureOrderThreads(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          sellerProfile: { select: { userId: true } },
          product: {
            select: {
              galleryArtist: {
                select: { galleryProfile: { select: { id: true, userId: true } } },
              },
            },
          },
        },
      },
    },
  });
  if (!order) return;

  const groups = new Map<string, { sellerProfileId: string; galleryProfileId: string | null }>();
  for (const item of order.items) {
    const gallery = item.product.galleryArtist?.galleryProfile ?? null;
    const counterpartyUserId = gallery?.userId ?? item.sellerProfile.userId;
    if (counterpartyUserId === order.buyerId) continue;
    if (!groups.has(counterpartyUserId)) {
      groups.set(counterpartyUserId, {
        sellerProfileId: item.sellerProfileId,
        galleryProfileId: gallery?.id ?? null,
      });
    }
  }

  for (const [counterpartyUserId, group] of groups) {
    const trade = await isTradeParty(order.buyerId, counterpartyUserId);
    await prisma.messageThread.upsert({
      where: { scopeKey: orderScopeKey(order.id, counterpartyUserId) },
      create: {
        scopeKey: orderScopeKey(order.id, counterpartyUserId),
        kind: "ORDER",
        orderId: order.id,
        buyerId: order.buyerId,
        counterpartyUserId,
        sellerProfileId: group.sellerProfileId,
        galleryProfileId: group.galleryProfileId,
        tradeMember: trade,
        lastMessageAt: order.createdAt,
      },
      update: { tradeMember: trade },
    });
  }
}

export async function reportMessage(input: {
  messageId: string;
  reporterId: string;
  note: string | null;
}): Promise<{ ok: true } | ServiceError> {
  const message = await prisma.message.findUnique({
    where: { id: input.messageId },
    include: { thread: true },
  });
  if (!message || !threadParticipant(message.thread, input.reporterId)) {
    return { ok: false, status: 404, error: "That note could not be found." };
  }
  if (message.senderId === input.reporterId) {
    return { ok: false, status: 400, error: "You can report a note from the other person." };
  }
  const existing = await prisma.messageReport.findUnique({
    where: { messageId_reporterId: { messageId: message.id, reporterId: input.reporterId } },
  });
  if (existing) return { ok: false, status: 409, error: "You already reported this note." };

  await prisma.messageReport.create({
    data: { messageId: message.id, reporterId: input.reporterId, note: input.note },
  });
  await prisma.messageFlag.create({
    data: {
      threadId: message.threadId,
      messageId: message.id,
      kind: "REPORT",
      status: "OPEN",
      reporterId: input.reporterId,
      detail: input.note,
    },
  });
  return { ok: true };
}

export async function blockUser(blockerId: string, blockedId: string): Promise<{ ok: true } | ServiceError> {
  if (blockerId === blockedId) return { ok: false, status: 400, error: "You cannot block yourself." };
  const other = await prisma.user.findUnique({ where: { id: blockedId }, select: { id: true } });
  if (!other) return { ok: false, status: 404, error: "That member could not be found." };
  await prisma.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    create: { blockerId, blockedId },
    update: {},
  });
  return { ok: true };
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<{ ok: true }> {
  await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
  return { ok: true };
}
