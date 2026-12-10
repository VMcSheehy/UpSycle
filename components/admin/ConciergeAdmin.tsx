"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { CONCIERGE_PROJECT_TYPES } from "@/lib/art-forms";
import { formatPriceCents } from "@/lib/format";

export interface ConciergeAccountOption {
  id: string;
  firmName: string;
  email: string;
}

export interface ConciergeProjectView {
  id: string;
  name: string;
  projectType: string;
  status: "OPEN" | "CLOSED";
  firmName: string;
  email: string;
  orderCount: number;
  buyerPaidCents: number;
  conciergeFeeCents: number;
  sellerNetCents: number;
}

export default function ConciergeAdmin({
  accounts,
  projects,
}: {
  accounts: ConciergeAccountOption[];
  projects: ConciergeProjectView[];
}) {
  const router = useRouter();
  const [tradeProfileId, setTradeProfileId] = useState(accounts[0]?.id ?? "");
  const [name, setName] = useState("");
  const [projectType, setProjectType] = useState<(typeof CONCIERGE_PROJECT_TYPES)[number]>("hospitality");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function createProject(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tradeProfileId, name, projectType }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not create the project.");
        return;
      }
      setName("");
      router.refresh();
    } catch {
      setError("Could not create the project.");
    } finally {
      setPending(false);
    }
  }

  async function closeProject(id: string) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/concierge/${id}/close`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not close the project.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not close the project.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-10 text-[#FFEBE4]">
      <form onSubmit={createProject} className="border border-[#C78A6E] bg-[#000000] p-6">
        <h2 className="font-serif text-2xl text-[#FFFFFF]">New concierge project</h2>
        <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-[#ECB7A9]">
          Open a hospitality or commercial project for an approved trade account. Orders attached to it add a
          10% concierge fee. The buyer pays it, and UpSycle keeps it.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <label className="block text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">
            Trade account
            <select
              className="mt-2 w-full border border-[#C78A6E] bg-[#000000] px-3 py-2 text-sm normal-case tracking-normal text-[#FFEBE4]"
              value={tradeProfileId}
              onChange={(event) => setTradeProfileId(event.target.value)}
              required
            >
              {accounts.length === 0 ? <option value="">No approved trade accounts</option> : null}
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.firmName} · {account.email}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">
            Project name
            <input
              className="mt-2 w-full border border-[#C78A6E] bg-[#000000] px-3 py-2 text-sm normal-case tracking-normal text-[#FFEBE4]"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={120}
            />
          </label>
          <label className="block text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">
            Project type
            <select
              className="mt-2 w-full border border-[#C78A6E] bg-[#000000] px-3 py-2 text-sm normal-case tracking-normal text-[#FFEBE4]"
              value={projectType}
              onChange={(event) => setProjectType(event.target.value as (typeof CONCIERGE_PROJECT_TYPES)[number])}
            >
              {CONCIERGE_PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error ? <p className="mt-4 text-sm text-[#FFEBE4]">{error}</p> : null}
        <button
          type="submit"
          disabled={pending || accounts.length === 0}
          className="mt-5 bg-[#C78A6E] px-4 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-[#000000] disabled:opacity-40"
        >
          {pending ? "Saving…" : "Create project"}
        </button>
      </form>

      <div className="space-y-4">
        {projects.map((project) => (
          <article key={project.id} className="border border-[#C78A6E] bg-[#000000] p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl text-[#FFFFFF]">{project.name}</h2>
                <p className="mt-1 text-sm text-[#ECB7A9]">
                  {project.firmName} · {project.email} · {project.projectType} · {project.status}
                </p>
              </div>
              {project.status === "OPEN" ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => closeProject(project.id)}
                  className="border border-[#C78A6E] px-3 py-2 text-[0.65rem] uppercase tracking-[0.12em] text-[#FFEBE4] disabled:opacity-40"
                >
                  Close project
                </button>
              ) : null}
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">Orders</dt>
                <dd className="text-[#FFFFFF]">{project.orderCount}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">Buyer paid</dt>
                <dd className="text-[#FFFFFF]">{formatPriceCents(project.buyerPaidCents)}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">Concierge fees</dt>
                <dd className="text-[#FFFFFF]">{formatPriceCents(project.conciergeFeeCents)}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.12em] text-[#D9A188]">Seller net</dt>
                <dd className="text-[#FFFFFF]">{formatPriceCents(project.sellerNetCents)}</dd>
              </div>
            </dl>
          </article>
        ))}
        {projects.length === 0 ? <p className="text-[#ECB7A9]">No concierge projects yet.</p> : null}
      </div>
    </div>
  );
}
