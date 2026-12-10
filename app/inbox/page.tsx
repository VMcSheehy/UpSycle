import Link from "next/link";

import { TradeLabel } from "@/components/messages/TradeLabel";
import { requireCurrentUser } from "@/lib/current-user";
import { formatDate } from "@/lib/format";
import { personName } from "@/lib/messages/access";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const user = await requireCurrentUser("/inbox");
  const threads = await prisma.messageThread.findMany({
    where: { OR: [{ buyerId: user.id }, { counterpartyUserId: user.id }] },
    orderBy: { lastMessageAt: "desc" },
    include: {
      product: { select: { title: true } },
      buyer: { select: { id: true, firstName: true, lastName: true } },
      counterparty: { select: { id: true, firstName: true, lastName: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, createdAt: true } },
    },
  });

  return (
    <section className="mx-auto max-w-3xl px-6 py-28">
      <div className="eyebrow">Messages</div>
      <h1 className="sec-title">Inbox</h1>
      <p className="mb-8 max-w-xl text-[0.92rem] font-light leading-relaxed text-[var(--muted2)]">
        Notes about a work stay on UpSycle. After a purchase, the order thread keeps the conversation with the shipment.
      </p>
      {threads.length === 0 ? (
        <p className="text-[0.92rem] font-light text-[#ECB7A9]">When you ask about a work, the conversation will be here.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {threads.map((thread) => {
            const other = thread.buyerId === user.id ? thread.counterparty : thread.buyer;
            const preview = thread.messages[0]?.body ?? "No notes yet.";
            const subject = thread.product?.title ?? (thread.kind === "ORDER" ? "Order" : "Conversation");
            return (
              <li key={thread.id}>
                <Link
                  href={`/inbox/${thread.id}`}
                  className="block border border-[#C78A6E]/35 bg-[#000000] px-5 py-4 no-underline transition-colors hover:border-[#C78A6E]"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-3">
                    <span className="font-serif text-[1.15rem] text-[#FFEBE4]">{personName(other)}</span>
                    {thread.tradeMember ? <TradeLabel /> : null}
                    <span className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
                      {thread.kind === "ORDER" ? "Order" : "Work"}
                    </span>
                  </div>
                  <div className="text-[0.78rem] uppercase tracking-[0.12em] text-[#ECB7A9]">{subject}</div>
                  <p className="mt-2 line-clamp-2 text-[0.88rem] font-light text-[#FFFFFF]">{preview}</p>
                  <div className="mt-2 text-[0.68rem] text-[#D9A188]">{formatDate(thread.lastMessageAt)}</div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
