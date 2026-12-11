import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    marketplaceApplication: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    applicationAuditEvent: { create: vi.fn() },
  },
}));

vi.mock("@/lib/owner-alert", () => ({ sendOwnerAlert: vi.fn() }));
vi.mock("@/lib/application-outcomes", () => ({
  settleSellerReview: vi.fn(),
  settleGalleryReview: vi.fn(),
}));

import { settleSellerReview } from "@/lib/application-outcomes";
import { dispatchQueuedApplication, receiveVettingVerdict, submitAppeal } from "@/lib/application-pipeline";
import { sendOwnerAlert } from "@/lib/owner-alert";
import { prisma } from "@/lib/prisma";
import { AUDIENCE_FROM_EMAIL, buildAudienceEmail } from "@/lib/audience-email";
import { GET as pendingRoute } from "@/app/api/admin/vetting/pending/route";
import { POST as verdictRoute } from "@/app/api/admin/vetting/[applicationId]/route";
import {
  adminAlertEmail,
  appealDecision,
  applicantDashboardStatus,
  bearerTokenMatches,
  buildOwnerAlert,
  ownerDecision,
  signVettingPayload,
  statusAfterVerdict,
  vettingAutoApplyEnabled,
  vettingSignaturesMatch,
  type PipelineStatus,
} from "@/lib/vetting";

const findUnique = vi.mocked(prisma.marketplaceApplication.findUnique);
const update = vi.mocked(prisma.marketplaceApplication.update);
const updateMany = vi.mocked(prisma.marketplaceApplication.updateMany);
const findMany = vi.mocked(prisma.marketplaceApplication.findMany);
const settleSeller = vi.mocked(settleSellerReview);
const alert = vi.mocked(sendOwnerAlert);

const BANNED = /\b(crafts|handmade|upcycled)\b/i;

const application = {
  id: "app-1",
  kind: "ARTIST" as const,
  status: "VETTING" as const,
  sellerProfileId: "seller-1",
  galleryProfileId: null,
  applicantName: "Soren Blake",
  email: "soren@example.com",
  discipline: "Painting",
  websiteUrl: "https://sorenblake.example",
  instagramUrl: "https://instagram.com/sorenblake.example",
  portfolioUrl: null,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  appealToken: "token-1",
  appealedAt: null,
  summary: null,
};

function verdictBody(overrides: Record<string, unknown> = {}) {
  return {
    verdict: "pass",
    confidence: "high",
    summary: "Independent studio with a matching site and Instagram.",
    findings: [{ rule: "Independent artist", detail: "One studio." }],
    rulesFailed: [],
    ...overrides,
  };
}

describe("vetting settings and auto-apply", () => {
  it("auto-applies only a high-confidence pass or fail, and defaults to on", () => {
    expect(vettingAutoApplyEnabled(undefined)).toBe(true);
    expect(vettingAutoApplyEnabled("")).toBe(true);
    expect(vettingAutoApplyEnabled("true")).toBe(true);
    expect(vettingAutoApplyEnabled("false")).toBe(false);
    expect(adminAlertEmail(undefined)).toBe("vmcsheehy@upsyclemarket.com");

    expect(statusAfterVerdict({ current: "VETTING", verdict: "pass", confidence: "high", autoApply: true })).toMatchObject({
      status: "AUTO_APPROVED",
      sideEffect: "approve",
    });
    expect(statusAfterVerdict({ current: "SUBMITTED", verdict: "fail", confidence: "high", autoApply: true })).toMatchObject({
      status: "AUTO_DECLINED",
      sideEffect: "decline",
    });
    for (const confidence of ["medium", "low"] as const) {
      expect(statusAfterVerdict({ current: "VETTING", verdict: "pass", confidence, autoApply: true })?.status).toBe("NEEDS_REVIEW");
      expect(statusAfterVerdict({ current: "VETTING", verdict: "fail", confidence, autoApply: true })?.status).toBe("NEEDS_REVIEW");
    }
    expect(statusAfterVerdict({ current: "VETTING", verdict: "review", confidence: "high", autoApply: true })?.status).toBe("NEEDS_REVIEW");
    expect(statusAfterVerdict({ current: "VETTING", verdict: "pass", confidence: "high", autoApply: false })?.status).toBe("NEEDS_REVIEW");
    expect(statusAfterVerdict({ current: "VETTING", verdict: "fail", confidence: "high", autoApply: false })?.sideEffect).toBe("review");
    expect(statusAfterVerdict({ current: "APPROVED", verdict: "pass", confidence: "high", autoApply: true })).toBeNull();
  });
});

describe("owner and appeal transitions", () => {
  const cases: Array<[PipelineStatus, "approve" | "decline" | "needs-info", PipelineStatus | null]> = [
    ["NEEDS_REVIEW", "approve", "APPROVED"],
    ["APPEALED", "approve", "APPROVED"],
    ["AUTO_DECLINED", "approve", "APPROVED"],
    ["APPROVED", "approve", null],
    ["NEEDS_REVIEW", "decline", "DECLINED"],
    ["AUTO_APPROVED", "decline", "DECLINED"],
    ["DECLINED", "decline", null],
    ["AUTO_DECLINED", "needs-info", "NEEDS_REVIEW"],
    ["APPEALED", "needs-info", "APPEALED"],
    ["APPROVED", "needs-info", null],
  ];

  it.each(cases)("from %s, %s goes to %s", (current, action, next) => {
    expect(ownerDecision(current, action)?.nextStatus ?? null).toBe(next);
  });

  it("records an override as its own decision", () => {
    expect(ownerDecision("AUTO_DECLINED", "override", "approve")).toMatchObject({
      nextStatus: "APPROVED",
      auditAction: "OVERRIDE",
    });
    expect(ownerDecision("AUTO_APPROVED", "override", "decline")).toMatchObject({
      nextStatus: "DECLINED",
      auditAction: "OVERRIDE",
    });
    expect(ownerDecision("APPROVED", "override", "approve")).toBeNull();
    expect(ownerDecision("NEEDS_REVIEW", "override")).toBeNull();
  });

  it("allows one appeal, and only after a decline", () => {
    expect(appealDecision("AUTO_DECLINED", false)).toEqual({ ok: true });
    expect(appealDecision("DECLINED", false)).toEqual({ ok: true });
    expect(appealDecision("DECLINED", true)).toEqual({ ok: false, reason: "already" });
    expect(appealDecision("APPEALED", false)).toEqual({ ok: false, reason: "already" });
    expect(appealDecision("NEEDS_REVIEW", false)).toEqual({ ok: false, reason: "not-declined" });
    expect(applicantDashboardStatus("VETTING", false).label).toBe("Under review");
    expect(applicantDashboardStatus("AUTO_APPROVED", false).label).toBe("Approved");
    expect(applicantDashboardStatus("AUTO_DECLINED", false)).toEqual({ label: "Not accepted", reachOut: true });
    expect(applicantDashboardStatus("DECLINED", true)).toEqual({ label: "Not accepted", reachOut: false });
    expect(applicantDashboardStatus("APPEALED", true).label).toBe("Reach-out received");
  });
});

describe("webhook signature and token", () => {
  it("signs the raw body and rejects a tampered signature", () => {
    const body = JSON.stringify({ applicationId: "app-1" });
    const header = signVettingPayload(body, "top-secret");
    expect(header.startsWith("sha256=")).toBe(true);
    expect(vettingSignaturesMatch(body, header, "top-secret")).toBe(true);
    expect(vettingSignaturesMatch(`${body} `, header, "top-secret")).toBe(false);
    expect(vettingSignaturesMatch(body, header, "other-secret")).toBe(false);
    expect(vettingSignaturesMatch(body, "sha256=abcd", "top-secret")).toBe(false);
    expect(vettingSignaturesMatch(body, null, "top-secret")).toBe(false);
    expect(vettingSignaturesMatch(body, header, "")).toBe(false);
  });

  it("accepts only the configured bearer token", () => {
    expect(bearerTokenMatches("Bearer vivian-token", "vivian-token")).toBe(true);
    expect(bearerTokenMatches("bearer vivian-token", "vivian-token")).toBe(true);
    expect(bearerTokenMatches("Bearer wrong-token", "vivian-token")).toBe(false);
    expect(bearerTokenMatches("vivian-token", "vivian-token")).toBe(false);
    expect(bearerTokenMatches("Bearer vivian-token", undefined)).toBe(false);
    expect(bearerTokenMatches(null, "vivian-token")).toBe(false);
  });

  it("refuses the pending poll and the verdict post without the token", async () => {
    process.env.VETTING_API_TOKEN = "vivian-token";
    const pending = await pendingRoute(new NextRequest("http://localhost/api/admin/vetting/pending"));
    expect(pending.status).toBe(401);
    const posted = await verdictRoute(
      new NextRequest("http://localhost/api/admin/vetting/app-1", {
        method: "POST",
        headers: { Authorization: "Bearer no" },
        body: JSON.stringify(verdictBody()),
      }),
      { params: Promise.resolve({ applicationId: "app-1" }) },
    );
    expect(posted.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe("letters", () => {
  it("keeps owner alerts short and bulleted, from the audience mailbox", () => {
    const letter = buildOwnerAlert({
      kind: "needs-review",
      name: "Soren Blake",
      applicantKind: "Artist",
      discipline: "Painting",
      reviewUrl: "https://upsyclemarket.com/admin/applications/app-1",
      summary: "Exhibition list is thin.",
    });
    const bullets = letter.text.split("\n").filter((line) => line.startsWith("- "));
    expect(bullets.length).toBeGreaterThanOrEqual(4);
    expect(letter.subject).toBe("Needs your review: Soren Blake");
    expect(letter.text).not.toMatch(BANNED);
    expect(letter.html).not.toMatch(BANNED);
    expect(AUDIENCE_FROM_EMAIL).toBe("hello@upsyclemarket.com");
  });

  it("puts a reach-out link on the decline letter", () => {
    const letter = buildAudienceEmail({
      id: "application-rejected",
      firstName: "Tess",
      reachOutUrl: "https://upsyclemarket.com/apply/reach-out/demo-tess-reach",
    });
    expect(letter.text).toContain("Reach out to Victoria: https://upsyclemarket.com/apply/reach-out/demo-tess-reach");
    expect(letter.html).toContain("Reach out to Victoria");
    expect(letter.text).not.toMatch(BANNED);
  });
});

describe("verdict, webhook, and appeal flow", () => {
  beforeEach(() => {
    findUnique.mockReset();
    update.mockReset();
    updateMany.mockReset();
    findMany.mockReset();
    settleSeller.mockReset();
    alert.mockReset();
    update.mockResolvedValue({} as never);
    updateMany.mockResolvedValue({ count: 1 });
    alert.mockResolvedValue("held");
    process.env.VETTING_AUTO_APPLY = "true";
    process.env.SITE_URL = "https://upsyclemarket.com";
    delete process.env.VETTING_WEBHOOK_URL;
    delete process.env.VETTING_WEBHOOK_SECRET;
  });

  it("auto-approves a high-confidence pass through the seller approval path", async () => {
    findUnique.mockResolvedValue(application as never);
    settleSeller.mockResolvedValue({ ok: true, approvalStatus: "APPROVED" });
    const result = await receiveVettingVerdict("app-1", verdictBody());
    expect(result).toEqual({ ok: true, status: "AUTO_APPROVED" });
    expect(settleSeller).toHaveBeenCalledWith(expect.objectContaining({ sellerProfileId: "seller-1", action: "approve", force: true }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "AUTO_APPROVED", checkedBy: "Vivian", confidence: "HIGH", verdict: "PASS" }),
    }));
    expect(alert).not.toHaveBeenCalled();
  });

  it("holds a high-confidence fail for the owner when auto-apply is off", async () => {
    process.env.VETTING_AUTO_APPLY = "false";
    findUnique.mockResolvedValue(application as never);
    const result = await receiveVettingVerdict("app-1", verdictBody({ verdict: "fail", rulesFailed: ["Original work"] }));
    expect(result).toEqual({ ok: true, status: "NEEDS_REVIEW" });
    expect(settleSeller).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(expect.objectContaining({ kind: "needs-review", name: "Soren Blake" }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ rulesFailed: ["original_work"] }),
    }));
  });

  it("treats AI-generated work as a fail even when the verdict says pass", async () => {
    findUnique.mockResolvedValue(application as never);
    settleSeller.mockResolvedValue({ ok: true, approvalStatus: "REJECTED" });
    const result = await receiveVettingVerdict(
      "app-1",
      verdictBody({
        verdict: "pass",
        confidence: "high",
        rulesFailed: ["ai_generated"],
        summary: "The paintings are generated images, and the site says so.",
      }),
    );
    expect(result).toEqual({ ok: true, status: "AUTO_DECLINED" });
    expect(settleSeller).toHaveBeenCalledWith(expect.objectContaining({ action: "reject", force: true }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: "AUTO_DECLINED",
        verdict: "FAIL",
        rulesFailed: ["ai_generated"],
      }),
    }));
  });

  it("posts a signed webhook and moves the application to checking", async () => {
    process.env.VETTING_WEBHOOK_URL = "https://vivian.example/hook";
    process.env.VETTING_WEBHOOK_SECRET = "top-secret";
    findUnique.mockResolvedValue({ ...application, status: "SUBMITTED" } as never);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await dispatchQueuedApplication("app-1");

    expect(alert).toHaveBeenCalledWith(expect.objectContaining({ kind: "submitted" }));
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = String(init.body);
    const headers = init.headers as Record<string, string>;
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://vivian.example/hook");
    expect(headers["X-UpSycle-Signature"]).toBe(signVettingPayload(body, "top-secret"));
    expect(JSON.parse(body).callbackUrl).toBe("https://upsyclemarket.com/api/admin/vetting/app-1");
    expect(JSON.parse(body).originalWorkAttested).toBe(false);
    expect(updateMany).toHaveBeenCalledWith({ where: { id: "app-1", status: "SUBMITTED" }, data: { status: "VETTING" } });
    vi.unstubAllGlobals();
  });

  it("accepts one appeal and refuses a second", async () => {
    findUnique.mockResolvedValue({ ...application, status: "AUTO_DECLINED" } as never);
    const first = await submitAppeal({ token: "token-1", message: "Here is the current studio site.", links: ["https://sorenblake.example"] });
    expect(first).toEqual({ ok: true });
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "app-1", appealedAt: null, status: { in: ["AUTO_DECLINED", "DECLINED"] } },
      data: expect.objectContaining({ status: "APPEALED", appealMessage: "Here is the current studio site." }),
    }));
    expect(alert).toHaveBeenCalledWith(expect.objectContaining({ kind: "appealed" }));

    updateMany.mockResolvedValue({ count: 0 });
    findUnique.mockResolvedValue({ ...application, status: "APPEALED", appealedAt: new Date() } as never);
    const second = await submitAppeal({ token: "token-1", message: "Another note.", links: [] });
    expect(second).toMatchObject({ ok: false, status: 409 });
  });

  it("lists pending applications for a valid token", async () => {
    process.env.VETTING_API_TOKEN = "vivian-token";
    findMany.mockResolvedValue([{ ...application, status: "SUBMITTED" }] as never);
    const response = await pendingRoute(
      new NextRequest("http://localhost/api/admin/vetting/pending", {
        headers: { Authorization: "Bearer vivian-token" },
      }),
    );
    expect(response.status).toBe(200);
    const json = (await response.json()) as { applications: Array<{ applicationId: string; status: string }> };
    expect(json.applications[0]).toMatchObject({ applicationId: "app-1", status: "SUBMITTED", kind: "artist" });
  });
});
