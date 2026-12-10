-- Buyer–artist threads, masking flags, blocks, admin audit, and commission deposits.

CREATE TYPE "MessageThreadKind" AS ENUM ('LISTING', 'ORDER');
CREATE TYPE "MessageFlagKind" AS ENUM ('CONTACT', 'OFF_PLATFORM', 'REPORT');
CREATE TYPE "MessageFlagStatus" AS ENUM ('OPEN', 'RESOLVED');
CREATE TYPE "CommissionOfferStatus" AS ENUM ('OFFERED', 'PAID', 'CANCELED');

CREATE TABLE "message_threads" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "kind" "MessageThreadKind" NOT NULL,
    "productId" TEXT,
    "orderId" TEXT,
    "buyerId" TEXT NOT NULL,
    "counterpartyUserId" TEXT NOT NULL,
    "sellerProfileId" TEXT,
    "galleryProfileId" TEXT,
    "tradeMember" BOOLEAN NOT NULL DEFAULT false,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "message_threads_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "staffPost" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT NOT NULL,
    "originalBody" TEXT,
    "masked" BOOLEAN NOT NULL DEFAULT false,
    "maskNotice" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "message_attachments" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "message_flags" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "kind" "MessageFlagKind" NOT NULL,
    "status" "MessageFlagStatus" NOT NULL DEFAULT 'OPEN',
    "detail" TEXT,
    "reporterId" TEXT,
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_flags_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "message_reports" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "user_blocks" (
    "id" TEXT NOT NULL,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "admin_audit_logs" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "commission_offers" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "depositCents" INTEGER NOT NULL,
    "buyerFeeCents" INTEGER NOT NULL DEFAULT 0,
    "status" "CommissionOfferStatus" NOT NULL DEFAULT 'OFFERED',
    "stripeCheckoutSessionId" TEXT,
    "stripePaymentId" TEXT,
    "stripeTransferId" TEXT,
    "transferStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "commission_offers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "message_threads_scopeKey_key" ON "message_threads"("scopeKey");
CREATE INDEX "message_threads_buyerId_lastMessageAt_idx" ON "message_threads"("buyerId", "lastMessageAt");
CREATE INDEX "message_threads_counterpartyUserId_lastMessageAt_idx" ON "message_threads"("counterpartyUserId", "lastMessageAt");
CREATE INDEX "message_threads_orderId_idx" ON "message_threads"("orderId");

CREATE INDEX "messages_threadId_createdAt_idx" ON "messages"("threadId", "createdAt");
CREATE INDEX "message_attachments_messageId_idx" ON "message_attachments"("messageId");
CREATE INDEX "message_flags_status_createdAt_idx" ON "message_flags"("status", "createdAt");
CREATE INDEX "message_flags_threadId_status_idx" ON "message_flags"("threadId", "status");
CREATE UNIQUE INDEX "message_reports_messageId_reporterId_key" ON "message_reports"("messageId", "reporterId");
CREATE UNIQUE INDEX "user_blocks_blockerId_blockedId_key" ON "user_blocks"("blockerId", "blockedId");
CREATE INDEX "user_blocks_blockedId_idx" ON "user_blocks"("blockedId");
CREATE INDEX "admin_audit_logs_targetType_targetId_idx" ON "admin_audit_logs"("targetType", "targetId");
CREATE INDEX "admin_audit_logs_createdAt_idx" ON "admin_audit_logs"("createdAt");
CREATE UNIQUE INDEX "commission_offers_stripeCheckoutSessionId_key" ON "commission_offers"("stripeCheckoutSessionId");
CREATE UNIQUE INDEX "commission_offers_stripePaymentId_key" ON "commission_offers"("stripePaymentId");
CREATE UNIQUE INDEX "commission_offers_stripeTransferId_key" ON "commission_offers"("stripeTransferId");
CREATE INDEX "commission_offers_threadId_createdAt_idx" ON "commission_offers"("threadId", "createdAt");

ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_counterpartyUserId_fkey" FOREIGN KEY ("counterpartyUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_galleryProfileId_fkey" FOREIGN KEY ("galleryProfileId") REFERENCES "gallery_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "messages" ADD CONSTRAINT "messages_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "message_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "message_flags" ADD CONSTRAINT "message_flags_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "message_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_flags" ADD CONSTRAINT "message_flags_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_flags" ADD CONSTRAINT "message_flags_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "message_flags" ADD CONSTRAINT "message_flags_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "message_reports" ADD CONSTRAINT "message_reports_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_reports" ADD CONSTRAINT "message_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "commission_offers" ADD CONSTRAINT "commission_offers_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "message_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "commission_offers" ADD CONSTRAINT "commission_offers_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "commission_offers" ADD CONSTRAINT "commission_offers_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
