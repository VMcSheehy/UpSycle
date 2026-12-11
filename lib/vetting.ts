// Pure rules for the application queue. Routes and the database layer call
// these so a verdict, an owner click, and an appeal all follow one path.
// Nothing here talks to Postgres or the network.

import { createHmac, timingSafeEqual } from "node:crypto";

import { ART_FORMS } from "@/lib/art-forms";
import { isValidUrl } from "@/lib/validation/sellerSignup";

export const VIVIAN = "Vivian";

// Stable keys for rulesFailed. Labels are for people. Vivian should send the key.
// ai_generated is an outright ban: disclosed or AI-assisted work still fails.
export const VETTING_RULES = [
  {
    key: "independent_artist",
    label: "Independent artist or gallery",
    detail: "The applicant is an independent artist or a real gallery.",
  },
  {
    key: "in_scope_discipline",
    label: "In-scope discipline",
    detail: "The work is jewelry, painting, photography, glass, or woodworking.",
  },
  {
    key: "original_work",
    label: "Original work",
    detail: "The work is original. It is not resold, mass-produced, dropshipped, or copied from someone else.",
  },
  {
    key: "ai_generated",
    label: "AI-generated work",
    detail:
      "The work is not AI-generated or AI-assisted. Disclosure does not make it acceptable. This is an outright ban.",
  },
  {
    key: "verifiable_presence",
    label: "Verifiable presence",
    detail: "There is a verifiable presence: a website, social accounts, shows, or press, with a consistent identity.",
  },
  {
    key: "quality",
    label: "Elite quality",
    detail: "The quality fits an elite fine-art marketplace for collectors, galleries, and interior designers.",
  },
  {
    key: "no_clothing",
    label: "No clothing",
    detail: "There is no clothing.",
  },
  {
    key: "prohibited_items",
    label: "Prohibited items",
    detail: "There are no prohibited items.",
  },
] as const;

export type VettingRuleKey = (typeof VETTING_RULES)[number]["key"];

export const AI_GENERATED_RULE: VettingRuleKey = "ai_generated";

const RULE_BY_KEY = new Map(VETTING_RULES.map((rule) => [rule.key, rule]));
const RULE_BY_LABEL = new Map(VETTING_RULES.map((rule) => [rule.label.toLowerCase(), rule.key]));

const RULE_ALIASES: Record<string, VettingRuleKey> = {
  "independent artist": "independent_artist",
  "generated and passed off as original": "ai_generated",
  "ai generated": "ai_generated",
  "ai-generated": "ai_generated",
  "ai-assisted": "ai_generated",
  "ai assisted": "ai_generated",
};

export function isVettingRuleKey(value: string): value is VettingRuleKey {
  return RULE_BY_KEY.has(value as VettingRuleKey);
}

export function canonicalRuleKey(value: string): string {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (isVettingRuleKey(lower)) return lower;
  return RULE_BY_LABEL.get(lower) ?? RULE_ALIASES[lower] ?? trimmed;
}

export function vettingRuleLabel(value: string): string {
  const key = canonicalRuleKey(value);
  return RULE_BY_KEY.get(key as VettingRuleKey)?.label ?? value;
}

/** A pass that names ai_generated is a fail. Disclosure does not excuse the rule. */
export function enforceAiGeneratedBan<T extends { verdict: VettingVerdictWord; rulesFailed: string[] }>(value: T): T {
  const rulesFailed = value.rulesFailed.map((rule) => canonicalRuleKey(rule));
  const banned = rulesFailed.includes(AI_GENERATED_RULE);
  if (banned && value.verdict === "pass") {
    return { ...value, verdict: "fail", rulesFailed };
  }
  if (rulesFailed.some((rule, index) => rule !== value.rulesFailed[index])) {
    return { ...value, rulesFailed };
  }
  return value;
}

export const PIPELINE_STATUSES = [
  "SUBMITTED",
  "VETTING",
  "AUTO_APPROVED",
  "NEEDS_REVIEW",
  "AUTO_DECLINED",
  "APPEALED",
  "APPROVED",
  "DECLINED",
] as const;

export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

export const WAITING_STATUSES = ["SUBMITTED", "VETTING", "NEEDS_REVIEW", "APPEALED"] as const;

export type WaitingStatus = (typeof WAITING_STATUSES)[number];

export const APPLICATION_TABS = [
  { id: "checking", label: "New / Checking", statuses: ["SUBMITTED", "VETTING"] },
  { id: "vivian", label: "Approved by Vivian", statuses: ["AUTO_APPROVED"] },
  { id: "review", label: "Needs your review", statuses: ["NEEDS_REVIEW"] },
  { id: "declined", label: "Not accepted", statuses: ["AUTO_DECLINED"] },
  { id: "appeals", label: "Appeals", statuses: ["APPEALED"] },
  { id: "final", label: "Final decisions", statuses: ["APPROVED", "DECLINED"] },
] as const;

export type ApplicationTabId = (typeof APPLICATION_TABS)[number]["id"];

export type VettingVerdictWord = "pass" | "review" | "fail";
export type VettingConfidenceWord = "high" | "medium" | "low";
export type StoredVerdict = "PASS" | "REVIEW" | "FAIL";
export type StoredConfidence = "HIGH" | "MEDIUM" | "LOW";

export interface VettingFinding {
  rule: string;
  detail: string;
  url?: string;
}

export interface ParsedVettingVerdict {
  verdict: VettingVerdictWord;
  confidence: VettingConfidenceWord;
  summary: string;
  findings: VettingFinding[];
  rulesFailed: string[];
}

export interface VerdictOutcome {
  status: "AUTO_APPROVED" | "NEEDS_REVIEW" | "AUTO_DECLINED";
  sideEffect: "approve" | "decline" | "review";
  auditAction: "AUTO_APPROVED" | "NEEDS_REVIEW" | "AUTO_DECLINED";
}

export type OwnerAction = "approve" | "decline" | "needs-info" | "override";

export interface OwnerOutcome {
  nextStatus: PipelineStatus;
  sideEffect: "approve" | "decline" | "needs-info";
  auditAction: "APPROVE" | "NOT_ACCEPT" | "REQUEST_MORE_INFO" | "OVERRIDE";
}

const OPEN_FOR_VERDICT: PipelineStatus[] = ["SUBMITTED", "VETTING"];
const ALREADY_APPROVED: PipelineStatus[] = ["AUTO_APPROVED", "APPROVED"];
const ALREADY_DECLINED: PipelineStatus[] = ["AUTO_DECLINED", "DECLINED"];

export function vettingAutoApplyEnabled(value: string | undefined = process.env.VETTING_AUTO_APPLY): boolean {
  if (value === undefined || value.trim() === "" || value.trim().toLowerCase() === "true") return true;
  return false;
}

export function adminAlertEmail(value: string | undefined = process.env.ADMIN_ALERT_EMAIL): string {
  const trimmed = value?.trim();
  return trimmed || "vmcsheehy@upsyclemarket.com";
}

export function isPipelineStatus(value: string): value is PipelineStatus {
  return (PIPELINE_STATUSES as readonly string[]).includes(value);
}

export function applicationTab(value: string | undefined): (typeof APPLICATION_TABS)[number] {
  return APPLICATION_TABS.find((tab) => tab.id === value) ?? APPLICATION_TABS[0];
}

export function storedVerdict(word: VettingVerdictWord): StoredVerdict {
  if (word === "pass") return "PASS";
  if (word === "fail") return "FAIL";
  return "REVIEW";
}

export function storedConfidence(word: VettingConfidenceWord): StoredConfidence {
  if (word === "high") return "HIGH";
  if (word === "low") return "LOW";
  return "MEDIUM";
}

export function statusAfterVerdict(input: {
  current: PipelineStatus;
  verdict: VettingVerdictWord;
  confidence: VettingConfidenceWord;
  autoApply: boolean;
}): VerdictOutcome | null {
  if (!OPEN_FOR_VERDICT.includes(input.current)) return null;
  const highPass = input.autoApply && input.verdict === "pass" && input.confidence === "high";
  const highFail = input.autoApply && input.verdict === "fail" && input.confidence === "high";
  if (highPass) return { status: "AUTO_APPROVED", sideEffect: "approve", auditAction: "AUTO_APPROVED" };
  if (highFail) return { status: "AUTO_DECLINED", sideEffect: "decline", auditAction: "AUTO_DECLINED" };
  return { status: "NEEDS_REVIEW", sideEffect: "review", auditAction: "NEEDS_REVIEW" };
}

export function ownerDecision(
  current: PipelineStatus,
  action: OwnerAction,
  overrideTo?: "approve" | "decline",
): OwnerOutcome | null {
  if (action === "approve") {
    if (ALREADY_APPROVED.includes(current)) return null;
    return { nextStatus: "APPROVED", sideEffect: "approve", auditAction: "APPROVE" };
  }
  if (action === "decline") {
    if (ALREADY_DECLINED.includes(current)) return null;
    return { nextStatus: "DECLINED", sideEffect: "decline", auditAction: "NOT_ACCEPT" };
  }
  if (action === "needs-info") {
    if (ALREADY_APPROVED.includes(current)) return null;
    const nextStatus = ALREADY_DECLINED.includes(current) || current === "SUBMITTED" || current === "VETTING"
      ? "NEEDS_REVIEW"
      : current;
    return { nextStatus, sideEffect: "needs-info", auditAction: "REQUEST_MORE_INFO" };
  }
  if (action === "override") {
    if (overrideTo === "approve" && !ALREADY_APPROVED.includes(current)) {
      return { nextStatus: "APPROVED", sideEffect: "approve", auditAction: "OVERRIDE" };
    }
    if (overrideTo === "decline" && !ALREADY_DECLINED.includes(current)) {
      return { nextStatus: "DECLINED", sideEffect: "decline", auditAction: "OVERRIDE" };
    }
  }
  return null;
}

export function appealDecision(
  current: PipelineStatus,
  alreadyAppealed: boolean,
): { ok: true } | { ok: false; reason: "already" | "not-declined" } {
  if (alreadyAppealed || current === "APPEALED") return { ok: false, reason: "already" };
  if (current !== "AUTO_DECLINED" && current !== "DECLINED") return { ok: false, reason: "not-declined" };
  return { ok: true };
}

export function signVettingPayload(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

export function vettingSignaturesMatch(body: string, header: string | null, secret: string | undefined): boolean {
  const key = secret?.trim();
  if (!key || !header) return false;
  const expected = Buffer.from(signVettingPayload(body, key));
  const presented = Buffer.from(header.trim());
  if (expected.length !== presented.length) return false;
  return timingSafeEqual(expected, presented);
}

export function bearerTokenMatches(header: string | null, expected: string | undefined): boolean {
  const token = expected?.trim();
  if (!token || !header) return false;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (!match) return false;
  const presented = Buffer.from(match[1]);
  const required = Buffer.from(token);
  if (presented.length !== required.length) return false;
  return timingSafeEqual(presented, required);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function normalizeFindings(value: unknown): VettingFinding[] | null {
  if (!Array.isArray(value)) return null;
  const findings: VettingFinding[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      const text = item.trim();
      if (!text) continue;
      findings.push({ rule: text, detail: text });
      continue;
    }
    const record = asRecord(item);
    if (!record) continue;
    const detail = typeof record.detail === "string" ? record.detail.trim() : "";
    const rule = typeof record.rule === "string" ? record.rule.trim() : "";
    if (!detail && !rule) continue;
    const url = typeof record.url === "string" && isValidUrl(record.url) ? record.url.trim() : undefined;
    findings.push({ rule: rule || detail, detail: detail || rule, url });
  }
  return findings;
}

export function parseVettingVerdict(body: unknown): { ok: true; value: ParsedVettingVerdict } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Request body must be a JSON object." };
  const verdict = record.verdict;
  const confidence = record.confidence;
  if (verdict !== "pass" && verdict !== "review" && verdict !== "fail") {
    return { ok: false, error: "verdict must be pass, review, or fail." };
  }
  if (confidence !== "high" && confidence !== "medium" && confidence !== "low") {
    return { ok: false, error: "confidence must be high, medium, or low." };
  }
  if (typeof record.summary !== "string" || !record.summary.trim()) {
    return { ok: false, error: "summary is required." };
  }
  if (record.summary.trim().length > 4000) {
    return { ok: false, error: "summary must be 4000 characters or fewer." };
  }
  const findings = normalizeFindings(record.findings ?? []);
  if (!findings) return { ok: false, error: "findings must be an array." };
  const rawRules = record.rulesFailed ?? [];
  if (!Array.isArray(rawRules) || rawRules.some((rule) => typeof rule !== "string")) {
    return { ok: false, error: "rulesFailed must be an array of strings." };
  }
  const rulesFailed = [...new Set(rawRules.map((rule) => canonicalRuleKey(rule)).filter(Boolean))];
  const draft: ParsedVettingVerdict = {
    verdict,
    confidence,
    summary: record.summary.trim(),
    findings,
    rulesFailed,
  };
  return { ok: true, value: enforceAiGeneratedBan(draft) };
}

export function parseOwnerAction(body: unknown): { ok: true; action: OwnerAction; note: string; overrideTo?: "approve" | "decline" } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Request body must be valid JSON." };
  const action = record.action;
  if (action !== "approve" && action !== "decline" && action !== "needs-info" && action !== "override") {
    return { ok: false, error: "action must be approve, decline, needs-info, or override." };
  }
  const note = typeof record.note === "string" ? record.note.trim() : "";
  if (note.length > 2000) return { ok: false, error: "note must be 2000 characters or fewer." };
  if (action !== "override") return { ok: true, action, note };
  const overrideTo = record.decision;
  if (overrideTo !== "approve" && overrideTo !== "decline") {
    return { ok: false, error: "Override needs a decision of approve or decline." };
  }
  return { ok: true, action, note, overrideTo };
}

export function parseAppealInput(body: unknown): { ok: true; token: string; message: string; links: string[] } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Request body must be valid JSON." };
  const token = typeof record.token === "string" ? record.token.trim() : "";
  const message = typeof record.message === "string" ? record.message.trim() : "";
  if (!token) return { ok: false, error: "This link is missing its application." };
  if (!message) return { ok: false, error: "Please write a short message for Victoria." };
  if (message.length > 2000) return { ok: false, error: "Please keep the message to 2000 characters or fewer." };
  const rawLinks = record.links ?? [];
  if (!Array.isArray(rawLinks)) return { ok: false, error: "Links must be a list." };
  const links = rawLinks.map((link) => (typeof link === "string" ? link.trim() : "")).filter(Boolean);
  if (links.length > 8) return { ok: false, error: "Please share eight links or fewer." };
  if (links.some((link) => !isValidUrl(link))) {
    return { ok: false, error: "Each link must be a full http or https URL." };
  }
  return { ok: true, token, message, links };
}

export interface ApplicantLinks {
  websiteUrl: string | null;
  instagramUrl: string | null;
  portfolioUrl: string | null;
}

export function linksFromSocial(website: string | null | undefined, socials: string[]): ApplicantLinks {
  const cleaned = socials.map((url) => url.trim()).filter(Boolean);
  const instagramUrl = cleaned.find((url) => /instagram\.com/i.test(url)) ?? null;
  const portfolioUrl = cleaned.find((url) => url !== instagramUrl) ?? null;
  const websiteUrl = website?.trim() || null;
  return { websiteUrl, instagramUrl, portfolioUrl };
}

export function disciplineLabel(primaryArtForm: string | null | undefined, mediums: string[] = []): string | null {
  const form = ART_FORMS.find((entry) => entry.id === primaryArtForm);
  if (form) return form.label;
  const labels = mediums
    .map((medium) => ART_FORMS.find((entry) => entry.id === medium)?.label ?? medium.trim())
    .filter(Boolean);
  if (labels.length === 0) return null;
  return labels.join(", ");
}

export function applicationChip(status: PipelineStatus): { label: string; className: string } {
  if (status === "AUTO_APPROVED" || status === "APPROVED") {
    return { label: "Approved", className: "app-chip app-chip-approved" };
  }
  if (status === "NEEDS_REVIEW") return { label: "Needs your review", className: "app-chip app-chip-review" };
  if (status === "AUTO_DECLINED" || status === "DECLINED") {
    return { label: "Not accepted", className: "app-chip app-chip-declined" };
  }
  if (status === "APPEALED") return { label: "Appeal", className: "app-chip app-chip-appeal" };
  return { label: "Checking", className: "app-chip app-chip-checking" };
}

export function applicantDashboardStatus(
  status: PipelineStatus,
  appealed: boolean,
): { label: "Under review" | "Approved" | "Not accepted" | "Reach-out received"; reachOut: boolean } {
  if (status === "APPEALED") return { label: "Reach-out received", reachOut: false };
  if (status === "APPROVED" || status === "AUTO_APPROVED") return { label: "Approved", reachOut: false };
  if (status === "DECLINED" || status === "AUTO_DECLINED") {
    return { label: "Not accepted", reachOut: !appealed };
  }
  return { label: "Under review", reachOut: false };
}

export function vivianRecommendation(verdict: StoredVerdict | null, confidence: StoredConfidence | null): string | null {
  if (!verdict || !confidence) return null;
  const level = confidence === "HIGH" ? "high" : confidence === "LOW" ? "low" : "medium";
  if (verdict === "PASS") return `Vivian recommends approval (${level} confidence).`;
  if (verdict === "FAIL") return `Vivian recommends not accepting (${level} confidence).`;
  return `Vivian asked for your review (${level} confidence).`;
}

export interface VettingWebhookBody {
  event: "application.submitted";
  applicationId: string;
  kind: "artist" | "gallery";
  submittedAt: string;
  applicant: { name: string; email: string; discipline: string | null };
  links: { website: string | null; instagram: string | null; portfolio: string | null };
  originalWorkAttested: boolean;
  callbackUrl: string;
}

export function vettingWebhookBody(input: {
  id: string;
  kind: "ARTIST" | "GALLERY";
  createdAt: Date;
  applicantName: string;
  email: string;
  discipline: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  portfolioUrl: string | null;
  originalWorkAttested?: boolean;
  callbackUrl: string;
}): VettingWebhookBody {
  return {
    event: "application.submitted",
    applicationId: input.id,
    kind: input.kind === "GALLERY" ? "gallery" : "artist",
    submittedAt: input.createdAt.toISOString(),
    applicant: {
      name: input.applicantName,
      email: input.email,
      discipline: input.discipline,
    },
    links: {
      website: input.websiteUrl,
      instagram: input.instagramUrl,
      portfolio: input.portfolioUrl,
    },
    originalWorkAttested: input.originalWorkAttested === true,
    callbackUrl: input.callbackUrl,
  };
}

export type OwnerAlertKind = "submitted" | "needs-review" | "appealed";

export interface OwnerAlertLetter {
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildOwnerAlert(input: {
  kind: OwnerAlertKind;
  name: string;
  applicantKind: "Artist" | "Gallery";
  discipline: string | null;
  reviewUrl: string;
  summary?: string | null;
}): OwnerAlertLetter {
  const discipline = input.discipline?.trim() || "Not listed";
  const subject =
    input.kind === "submitted"
      ? `New application: ${input.name}`
      : input.kind === "appealed"
        ? `Reach-out: ${input.name}`
        : `Needs your review: ${input.name}`;
  const intro =
    input.kind === "submitted"
      ? "A new application is waiting."
      : input.kind === "appealed"
        ? "An applicant wrote after a decision. This one is yours to decide."
        : "Vivian finished a check. This one needs you.";
  const bullets = [
    `Name: ${input.name}`,
    `Type: ${input.applicantKind}`,
    `Discipline: ${discipline}`,
    ...(input.summary?.trim() ? [`Vivian: ${input.summary.trim()}`] : []),
    `Open: ${input.reviewUrl}`,
  ];
  const text = [intro, ...bullets.map((line) => `- ${line}`)].join("\n");
  const items = bullets
    .map((line) => `<li style="margin:0 0 8px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#000000;">${escapeHtml(line)}</li>`)
    .join("");
  const html = `<!DOCTYPE html><html lang="en"><body style="margin:0;padding:24px;background:#FFFFFF;color:#000000;">
<p style="font-family:Georgia,serif;font-size:16px;line-height:1.5;">${escapeHtml(intro)}</p>
<ul style="padding-left:18px;">${items}</ul>
<p style="font-family:Georgia,serif;font-size:16px;"><a href="${escapeHtml(input.reviewUrl)}" style="color:#C78A6E;">Open the application</a></p>
</body></html>`;
  return { subject, text, html };
}
