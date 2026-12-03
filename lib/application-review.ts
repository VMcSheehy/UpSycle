export type ReviewAction = "approve" | "reject" | "needs-info" | "suspend" | "reinstate";

const REVIEW_ACTIONS: ReviewAction[] = ["approve", "reject", "needs-info", "suspend", "reinstate"];

export function isReviewAction(value: unknown): value is ReviewAction {
  return typeof value === "string" && (REVIEW_ACTIONS as string[]).includes(value);
}

export type ApplicationStatus = "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED" | "NEEDS_INFO";

export function reviewTransition(current: ApplicationStatus, action: ReviewAction): ApplicationStatus | null {
  if (action === "approve" && (current === "PENDING" || current === "NEEDS_INFO")) return "APPROVED";
  if (action === "reject" && (current === "PENDING" || current === "NEEDS_INFO")) return "REJECTED";
  if (action === "needs-info" && (current === "PENDING" || current === "NEEDS_INFO")) return "NEEDS_INFO";
  if (action === "suspend" && current !== "SUSPENDED" && current !== "REJECTED") return "SUSPENDED";
  if (action === "reinstate" && current === "SUSPENDED") return "APPROVED";
  return null;
}
