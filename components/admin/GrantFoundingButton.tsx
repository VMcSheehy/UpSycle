"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function GrantFoundingButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className="tbl-action"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await fetch(`/api/admin/trade/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "grant-founding" }),
        });
        setPending(false);
        router.refresh();
      }}
    >
      {pending ? "…" : "Grant founding Trade Pro"}
    </button>
  );
}
