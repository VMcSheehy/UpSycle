import Link from "next/link";
import { notFound } from "next/navigation";

import { ResolveFlagButton, StaffReplyForm } from "@/components/admin/MessageModeration";
import { MessageTranscript } from "@/components/messages/MessageTranscript";
import { TradeLabel } from "@/components/messages/TradeLabel";
import { requireAdmin } from "@/lib/auth";
import { orderShippingFields, personName } from "@/lib/messages/access";
import { logAdminAction } from "@/lib/messages/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminThreadPage({ params }: { params: Promise<{ threadId: string }> }) {
  const admin = await requireAdmin("/admin/messages");
  const { threadId } = await params;
  const thread = await prisma.messageThread.findUnique({
    where: { id: threadId },
    include: {
      product: { select: { title: true } },
      buyer: { select: { id: true, firstName: true, lastName: true } },
      counterparty: { select: { id: true, firstName: true, lastName: true } },
      order: { select: { shippingAddress: true, buyer: { select: { firstName: true, lastName: true } } } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { attachments: { select: { id: true, contentType: true } } },
      },
      flags: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!thread) notFound();

  await logAdminAction({
    adminId: admin.id,
    action: "view_thread",
    targetType: "message_thread",
    targetId: thread.id,
  });

  const shipping =
    thread.kind === "ORDER"
      ? orderShippingFields({
          recipient: personName(thread.order?.buyer ?? thread.buyer),
          address: thread.order?.shippingAddress ?? null,
        })
      : null;

  return (
    <section className="max-w-3xl">
      <Link href="/admin/messages" className="mb-6 inline-block text-[0.68rem] uppercase tracking-[0.12em] text-[var(--rg-core)] no-underline">
        All conversations
      </Link>
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h1 className="admin-page-title">{thread.product?.title ?? "Order thread"}</h1>
        {thread.tradeMember ? <TradeLabel /> : null}
      </div>
      <p className="mb-6 text-sm text-[var(--muted2)]">
        {personName(thread.buyer)} and {personName(thread.counterparty)}
      </p>
      {shipping ? (
        <div className="mb-6 border border-[var(--border)] p-4 text-sm text-[var(--cream)]">
          <div className="mb-1 text-[0.62rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">{shipping.label}</div>
          {shipping.lines.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      ) : null}
      {thread.flags.some((flag) => flag.status === "OPEN") ? (
        <ul className="mb-6 space-y-2">
          {thread.flags
            .filter((flag) => flag.status === "OPEN")
            .map((flag) => (
              <li key={flag.id} className="flex flex-wrap items-center justify-between gap-3 border border-[#C78A6E] px-4 py-3">
                <span className="text-[0.72rem] uppercase tracking-[0.12em] text-[#FFEBE4]">
                  {flag.kind}
                  {flag.detail ? ` — ${flag.detail}` : ""}
                </span>
                <ResolveFlagButton flagId={flag.id} label={flag.kind.toLowerCase().replace("_", " ")} />
              </li>
            ))}
        </ul>
      ) : null}
      <MessageTranscript
        messages={thread.messages}
        viewerId={admin.id}
        names={{
          [thread.buyer.id]: personName(thread.buyer),
          [thread.counterparty.id]: personName(thread.counterparty),
        }}
        showOriginal
      />
      <StaffReplyForm threadId={thread.id} />
    </section>
  );
}
