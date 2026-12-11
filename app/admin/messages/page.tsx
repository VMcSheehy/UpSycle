import Link from "next/link";

import { TradeLabel } from "@/components/messages/TradeLabel";
import { personName } from "@/lib/messages/access";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminMessagesPage() {
  const threads = await prisma.messageThread.findMany({
    orderBy: { lastMessageAt: "desc" },
    include: {
      product: { select: { title: true } },
      buyer: { select: { firstName: true, lastName: true } },
      counterparty: { select: { firstName: true, lastName: true } },
      flags: { where: { status: "OPEN" }, select: { id: true, kind: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true } },
    },
  });
  const flagged = threads.filter((thread) => thread.flags.length > 0);
  const rest = threads.filter((thread) => thread.flags.length === 0);

  return (
    <section>
      <div className="eyebrow">Messages</div>
      <h1 className="admin-page-title">Conversations</h1>
      <p className="mb-8 max-w-2xl text-sm font-light text-[var(--muted2)]">
        Flagged threads are listed first. Originals of covered notes are visible only in the thread.
      </p>
      <ThreadGroup title="Flagged" threads={flagged} empty="No open flags." />
      <ThreadGroup title="All other threads" threads={rest} empty="No other conversations." />
    </section>
  );
}

function ThreadGroup({
  title,
  threads,
  empty,
}: {
  title: string;
  threads: Array<{
    id: string;
    kind: string;
    tradeMember: boolean;
    product: { title: string } | null;
    buyer: { firstName: string | null; lastName: string | null };
    counterparty: { firstName: string | null; lastName: string | null };
    flags: { id: string; kind: string }[];
    messages: { body: string }[];
  }>;
  empty: string;
}) {
  return (
    <div className="mb-10">
      <h2 className="mb-4 font-serif text-2xl text-[var(--cream)]">{title}</h2>
      {threads.length === 0 ? <p className="text-sm text-[var(--muted2)]">{empty}</p> : null}
      <ul className="space-y-3">
        {threads.map((thread) => (
          <li key={thread.id}>
            <Link href={`/admin/messages/${thread.id}`} className="block border border-[var(--border)] p-4 no-underline">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="text-[var(--cream)]">
                  {personName(thread.buyer)} and {personName(thread.counterparty)}
                </span>
                {thread.tradeMember ? <TradeLabel /> : null}
                <span className="text-[0.62rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">
                  {thread.kind === "ORDER" ? "Order" : thread.product?.title ?? "Work"}
                </span>
              </div>
              {thread.flags.length > 0 ? (
                <div className="mb-1 text-[0.68rem] uppercase tracking-[0.12em] text-[#C78A6E]">
                  {thread.flags.map((flag) => flag.kind).join(" · ")}
                </div>
              ) : null}
              <p className="text-sm font-light text-[var(--muted2)]">{thread.messages[0]?.body ?? "No notes yet."}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
