import { randomBytes } from "node:crypto";
import { Prisma, type ApplicationKind } from "@prisma/client";

import { settleGalleryReview, settleSellerReview, type SettleResult } from "@/lib/application-outcomes";
import { logError, logWarning } from "@/lib/log";
import { sendOwnerAlert } from "@/lib/owner-alert";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";
import {
  VIVIAN,
  appealDecision,
  ownerDecision,
  parseOwnerAction,
  parseVettingVerdict,
  signVettingPayload,
  statusAfterVerdict,
  storedConfidence,
  storedVerdict,
  vettingAutoApplyEnabled,
  vettingWebhookBody,
  type OwnerAlertKind,
  type PipelineStatus,
} from "@/lib/vetting";

export interface QueuedApplicationInput {
  kind: ApplicationKind;
  sellerProfileId?: string;
  galleryProfileId?: string;
  applicantName: string;
  email: string;
  discipline: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  portfolioUrl: string | null;
  originalWorkAttested?: boolean;
}

type LinkedApplication = {
  id: string;
  kind: ApplicationKind;
  status: PipelineStatus;
  sellerProfileId: string | null;
  galleryProfileId: string | null;
  applicantName: string;
  email: string;
  discipline: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  portfolioUrl: string | null;
  createdAt: Date;
  summary?: string | null;
};

function siteOrigin(): string | null {
  try {
    return getSiteUrl();
  } catch (err) {
    logError("vetting.site-url", err);
    return null;
  }
}

async function writeAudit(applicationId: string, action: string, actor: string, note: string | null) {
  await prisma.applicationAuditEvent.create({
    data: { applicationId, action, actor, note },
  });
}

async function safeAlert(app: LinkedApplication, kind: OwnerAlertKind, summary?: string | null) {
  try {
    const origin = siteOrigin();
    await sendOwnerAlert({
      kind,
      name: app.applicantName,
      applicantKind: app.kind === "GALLERY" ? "Gallery" : "Artist",
      discipline: app.discipline,
      reviewUrl: origin ? `${origin}/admin/applications/${app.id}` : `/admin/applications/${app.id}`,
      summary,
    });
  } catch (err) {
    logError("owner-alert.failed", err, { applicationId: app.id, kind });
  }
}

async function settleLinked(
  app: Pick<LinkedApplication, "kind" | "sellerProfileId" | "galleryProfileId">,
  sideEffect: "approve" | "decline" | "needs-info",
  note: string,
): Promise<SettleResult> {
  const action = sideEffect === "approve" ? "approve" : sideEffect === "decline" ? "reject" : "needs-info";
  if (app.kind === "GALLERY") {
    if (!app.galleryProfileId) return { ok: false, status: 500, error: "Gallery application is missing its gallery." };
    return settleGalleryReview({ galleryProfileId: app.galleryProfileId, action, note, force: true });
  }
  if (!app.sellerProfileId) return { ok: false, status: 500, error: "Artist application is missing its profile." };
  return settleSellerReview({ sellerProfileId: app.sellerProfileId, action, note, force: true });
}

export async function queueApplication(tx: Prisma.TransactionClient, input: QueuedApplicationInput): Promise<string> {
  const created = await tx.marketplaceApplication.create({
    data: {
      kind: input.kind,
      sellerProfileId: input.sellerProfileId,
      galleryProfileId: input.galleryProfileId,
      status: "SUBMITTED",
      appealToken: randomBytes(24).toString("base64url"),
      applicantName: input.applicantName,
      email: input.email,
      discipline: input.discipline,
      websiteUrl: input.websiteUrl,
      instagramUrl: input.instagramUrl,
      portfolioUrl: input.portfolioUrl,
      originalWorkAttested: input.originalWorkAttested === true,
    },
  });
  await tx.applicationAuditEvent.create({
    data: { applicationId: created.id, action: "SUBMITTED", actor: "system" },
  });
  return created.id;
}

export async function dispatchQueuedApplication(id: string): Promise<void> {
  const app = await prisma.marketplaceApplication.findUnique({ where: { id } });
  if (!app) return;
  await safeAlert(app, "submitted");

  const url = process.env.VETTING_WEBHOOK_URL?.trim();
  const secret = process.env.VETTING_WEBHOOK_SECRET?.trim();
  const origin = siteOrigin();
  if (!url || !secret || !origin) {
    if (url && !secret) logWarning("vetting.webhook.missing-secret", { applicationId: id });
    return;
  }

  const payload = vettingWebhookBody({
    ...app,
    callbackUrl: `${origin}/api/admin/vetting/${app.id}`,
  });
  const body = JSON.stringify(payload);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-UpSycle-Signature": signVettingPayload(body, secret),
      },
      body,
    });
    if (!response.ok) {
      logWarning("vetting.webhook.rejected", { applicationId: id, status: response.status });
      return;
    }
  } catch (err) {
    logError("vetting.webhook.failed", err, { applicationId: id });
    return;
  }

  const moved = await prisma.marketplaceApplication.updateMany({
    where: { id, status: "SUBMITTED" },
    data: { status: "VETTING" },
  });
  if (moved.count === 1) {
    await writeAudit(id, "VETTING_STARTED", "system", null);
  }
}

export async function receiveVettingVerdict(applicationId: string, body: unknown) {
  const parsed = parseVettingVerdict(body);
  if (!parsed.ok) return { ok: false as const, status: 400, error: parsed.error };

  const app = await prisma.marketplaceApplication.findUnique({ where: { id: applicationId } });
  if (!app) return { ok: false as const, status: 404, error: "Application not found." };

  const outcome = statusAfterVerdict({
    current: app.status,
    verdict: parsed.value.verdict,
    confidence: parsed.value.confidence,
    autoApply: vettingAutoApplyEnabled(),
  });
  if (!outcome) {
    return { ok: false as const, status: 409, error: "This application is no longer waiting for a check." };
  }

  if (outcome.sideEffect !== "review") {
    const settled = await settleLinked(app, outcome.sideEffect, parsed.value.summary);
    if (!settled.ok) return { ok: false as const, status: settled.status, error: settled.error };
  }

  await prisma.marketplaceApplication.update({
    where: { id: app.id },
    data: {
      status: outcome.status,
      verdict: storedVerdict(parsed.value.verdict),
      confidence: storedConfidence(parsed.value.confidence),
      summary: parsed.value.summary,
      findings: parsed.value.findings as unknown as Prisma.InputJsonValue,
      rulesFailed: parsed.value.rulesFailed,
      checkedAt: new Date(),
      checkedBy: VIVIAN,
    },
  });
  await writeAudit(app.id, "VERDICT", VIVIAN, parsed.value.summary);
  await writeAudit(app.id, outcome.auditAction, VIVIAN, parsed.value.rulesFailed.join(", ") || null);

  if (outcome.sideEffect === "review") {
    await safeAlert(app, "needs-review", parsed.value.summary);
  }
  return { ok: true as const, status: outcome.status };
}

export async function listPendingForVivian() {
  const origin = siteOrigin();
  const apps = await prisma.marketplaceApplication.findMany({
    where: { status: { in: ["SUBMITTED", "VETTING"] } },
    orderBy: { createdAt: "asc" },
  });
  return apps.map((app) => ({
    ...vettingWebhookBody({
      ...app,
      callbackUrl: origin ? `${origin}/api/admin/vetting/${app.id}` : "",
    }),
    status: app.status,
  }));
}

export async function applyOwnerAction(applicationId: string, actor: string, body: unknown) {
  const parsed = parseOwnerAction(body);
  if (!parsed.ok) return { ok: false as const, status: 400, error: parsed.error };

  const app = await prisma.marketplaceApplication.findUnique({ where: { id: applicationId } });
  if (!app) return { ok: false as const, status: 404, error: "Application not found." };

  const decision = ownerDecision(app.status, parsed.action, parsed.overrideTo);
  if (!decision) {
    return { ok: false as const, status: 409, error: "That action is not available for this application." };
  }

  const settled = await settleLinked(app, decision.sideEffect, parsed.note);
  if (!settled.ok) return { ok: false as const, status: settled.status, error: settled.error };

  await prisma.marketplaceApplication.update({
    where: { id: app.id },
    data: { status: decision.nextStatus },
  });
  await writeAudit(app.id, decision.auditAction, actor, parsed.note || null);
  return { ok: true as const, status: decision.nextStatus };
}

export async function submitAppeal(input: { token: string; message: string; links: string[] }) {
  const app = await prisma.marketplaceApplication.findUnique({ where: { appealToken: input.token } });
  if (!app) return { ok: false as const, status: 404, error: "We could not find that application." };

  const decision = appealDecision(app.status, Boolean(app.appealedAt));
  if (!decision.ok) {
    return {
      ok: false as const,
      status: 409,
      error:
        decision.reason === "already"
          ? "Victoria already has a message for this application."
          : "A reach-out is available after an application is not accepted.",
    };
  }

  const updated = await prisma.marketplaceApplication.updateMany({
    where: { id: app.id, appealedAt: null, status: { in: ["AUTO_DECLINED", "DECLINED"] } },
    data: {
      status: "APPEALED",
      appealMessage: input.message,
      appealLinks: input.links,
      appealedAt: new Date(),
    },
  });
  if (updated.count !== 1) {
    return { ok: false as const, status: 409, error: "Victoria already has a message for this application." };
  }

  await writeAudit(app.id, "APPEALED", app.email, input.message);
  await safeAlert(app, "appealed", input.message);
  return { ok: true as const };
}

export async function mirrorLegacyDecision(input: {
  sellerProfileId?: string;
  galleryProfileId?: string;
  action: "approve" | "reject" | "needs-info";
  actor: string;
  note: string;
}) {
  const app = input.sellerProfileId
    ? await prisma.marketplaceApplication.findUnique({ where: { sellerProfileId: input.sellerProfileId } })
    : input.galleryProfileId
      ? await prisma.marketplaceApplication.findUnique({ where: { galleryProfileId: input.galleryProfileId } })
      : null;
  if (!app) return;

  if (input.action === "approve") {
    if (app.status === "APPROVED" || app.status === "AUTO_APPROVED") return;
    await prisma.marketplaceApplication.update({ where: { id: app.id }, data: { status: "APPROVED" } });
    await writeAudit(app.id, "APPROVE", input.actor, input.note || null);
    return;
  }
  if (input.action === "reject") {
    if (app.status === "DECLINED" || app.status === "AUTO_DECLINED") return;
    await prisma.marketplaceApplication.update({ where: { id: app.id }, data: { status: "DECLINED" } });
    await writeAudit(app.id, "NOT_ACCEPT", input.actor, input.note || null);
    return;
  }

  const reopen =
    app.status === "SUBMITTED" || app.status === "VETTING" || app.status === "AUTO_DECLINED" || app.status === "DECLINED";
  await prisma.marketplaceApplication.update({
    where: { id: app.id },
    data: { status: reopen ? "NEEDS_REVIEW" : app.status },
  });
  await writeAudit(app.id, "REQUEST_MORE_INFO", input.actor, input.note || null);
}
