"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SellerApprovalStatus } from "@prisma/client";

type SellerAction = "approve" | "reject" | "needs-info" | "suspend" | "reinstate" | "grant-founding" | "revoke-founding";

const CONFIRM_COPY: Record<SellerAction, string> = {
  approve: "Approve this seller? They will get an email with a link to build their storefront. The shop stays unpublished until payouts are verified.",
  reject: "Tell this applicant the roster is not a fit? They will receive an email.",
  "needs-info": "Ask this applicant for more information? They will receive an email.",
  suspend: "Suspend this seller? Their listings will no longer be purchasable.",
  reinstate: "Reinstate this seller back to Approved status?",
  "grant-founding":
    "Mark this seller for the Founding Artist offer? The first 50 sellers get 90 days free, then 50% off for 9 months. This does not charge them or change their tier.",
  "revoke-founding": "Remove Founding Artist eligibility? This does not change a plan that already started.",
};

// Client component so the Approve/Suspend/Reinstate buttons can call the
// admin API route and refresh the server-rendered list in place, without a
// full page reload. Mirrors the fetch + router.refresh() pattern already
// used by components/LogoutButton.tsx.
export default function SellerActionButtons({
  sellerId,
  status,
  foundingOffer,
}: {
  sellerId: string;
  status: SellerApprovalStatus;
  foundingOffer: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<SellerAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: SellerAction) {
    if (!window.confirm(CONFIRM_COPY[action])) return;

    setPending(action);
    setError(null);
    try {
      const res = await fetch(`/api/admin/sellers/${sellerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "That action failed. Please try again.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That action failed. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1">
        {(status === "PENDING" || status === "NEEDS_INFO") && (
          <>
            <button type="button" className="tbl-action" disabled={pending !== null} onClick={() => act("approve")}>
              {pending === "approve" ? "Approving…" : "Approve"}
            </button>
            <button type="button" className="tbl-action" disabled={pending !== null} onClick={() => act("needs-info")}>
              {pending === "needs-info" ? "Sending…" : "Needs info"}
            </button>
            <button type="button" className="tbl-action del" disabled={pending !== null} onClick={() => act("reject")}>
              {pending === "reject" ? "Sending…" : "Reject"}
            </button>
          </>
        )}
        {status !== "SUSPENDED" && status !== "PENDING" && status !== "NEEDS_INFO" && status !== "REJECTED" && (
          <button
            type="button"
            className="tbl-action del"
            disabled={pending !== null}
            onClick={() => act("suspend")}
          >
            {pending === "suspend" ? "Suspending…" : "Suspend"}
          </button>
        )}
        {status === "SUSPENDED" && (
          <button
            type="button"
            className="tbl-action"
            disabled={pending !== null}
            onClick={() => act("reinstate")}
          >
            {pending === "reinstate" ? "Reinstating…" : "Reinstate"}
          </button>
        )}
        <button
          type="button"
          className="tbl-action"
          disabled={pending !== null}
          onClick={() => act(foundingOffer ? "revoke-founding" : "grant-founding")}
        >
          {pending === "grant-founding" || pending === "revoke-founding"
            ? "Saving…"
            : foundingOffer
              ? "Remove founding offer"
              : "Grant founding offer"}
        </button>
      </div>
      {error && <p className="mt-2 text-[0.72rem] text-[var(--danger)]">{error}</p>}
    </div>
  );
}
