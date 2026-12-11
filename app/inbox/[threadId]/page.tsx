import Link from "next/link";
import { notFound } from "next/navigation";

import { MessageComposer } from "@/components/messages/MessageComposer";
import { MessageTranscript } from "@/components/messages/MessageTranscript";
import { OfferForm, PayDepositButton } from "@/components/messages/OfferForm";
import { BlockButton } from "@/components/messages/ThreadActions";
import { TradeLabel } from "@/components/messages/TradeLabel";
import { requireCurrentUser } from "@/lib/current-user";
import { formatPriceCents } from "@/lib/format";
import { orderShippingFields, personName, threadParticipant } from "@/lib/messages/access";
import { commissionOffersEnabled } from "@/lib/messages/keys";
import { participantMessageSelect } from "@/lib/messages/threads";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ThreadPage({ params }: { params: Promise<{ threadId: string }> }) {
  const { threadId } = await params;
  const user = await requireCurrentUser(`/inbox/${threadId}`);
  const thread = await prisma.messageThread.findUnique({
    where: { id: threadId },
    include: {
      product: { select: { id: true, title: true } },
      buyer: { select: { id: true, firstName: true, lastName: true } },
      counterparty: { select: { id: true, firstName: true, lastName: true } },
      sellerProfile: { select: { userId: true } },
      order: {
        select: {
          shippingAddress: true,
          buyer: { select: { firstName: true, lastName: true } },
        },
      },
      messages: { orderBy: { createdAt: "asc" }, select: participantMessageSelect },
      offers: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!thread || !threadParticipant(thread, user.id)) notFound();

  const otherId = thread.buyerId === user.id ? thread.counterpartyUserId : thread.buyerId;
  const block = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: user.id, blockedId: otherId },
        { blockerId: otherId, blockedId: user.id },
      ],
    },
  });
  const other = thread.buyerId === user.id ? thread.counterparty : thread.buyer;
  const subject = thread.product?.title ?? "Order";
  const shipping =
    thread.kind === "ORDER"
      ? orderShippingFields({
          recipient: personName(thread.order?.buyer ?? thread.buyer),
          address: thread.order?.shippingAddress ?? null,
        })
      : null;
  const artistCanOffer =
    commissionOffersEnabled() &&
    thread.sellerProfile?.userId === user.id &&
    thread.counterpartyUserId === user.id;

  return (
    <section className="mx-auto max-w-3xl px-6 py-28">
      <Link href="/inbox" className="mb-8 inline-block text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188] no-underline">
        Inbox
      </Link>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[clamp(1.8rem,3vw,2.4rem)] font-normal text-[#FFEBE4]">{subject}</h1>
        {thread.tradeMember ? <TradeLabel /> : null}
      </div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.82rem] uppercase tracking-[0.12em] text-[#ECB7A9]">With {personName(other)}</p>
        <BlockButton userId={otherId} blockedByMe={block?.blockerId === user.id} />
      </div>

      {shipping ? (
        <div className="mb-8 border border-[#C78A6E]/40 px-5 py-4">
          <div className="mb-2 text-[0.62rem] uppercase tracking-[0.14em] text-[#C78A6E]">{shipping.label}</div>
          {shipping.lines.map((line) => (
            <div key={line} className="text-[0.9rem] font-light text-[#FFEBE4]">
              {line}
            </div>
          ))}
          <p className="mt-3 text-[0.75rem] font-light text-[#ECB7A9]">
            These are the shipping details already on the order. Payment off the platform stays covered in the notes below.
          </p>
        </div>
      ) : null}

      <MessageTranscript
        messages={thread.messages}
        viewerId={user.id}
        names={{
          [thread.buyer.id]: personName(thread.buyer),
          [thread.counterparty.id]: personName(thread.counterparty),
        }}
        canReport
      />

      {thread.offers.length > 0 ? (
        <ul className="mt-8 flex flex-col gap-3">
          {thread.offers.map((offer) => (
            <li key={offer.id} className="border border-[#C78A6E]/40 px-5 py-4">
              <div className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
                {offer.status === "PAID" ? "Deposit paid" : offer.status === "CANCELED" ? "Deposit closed" : "Deposit offered"}
              </div>
              <div className="mt-1 font-serif text-[1.2rem] text-[#FFEBE4]">{offer.title}</div>
              <p className="mt-2 text-[0.88rem] font-light text-[#FFFFFF]">{offer.description}</p>
              <div className="mt-2 text-[0.85rem] text-[#ECB7A9]">{formatPriceCents(offer.depositCents)}</div>
              {offer.status === "OFFERED" && offer.buyerId === user.id ? <PayDepositButton offerId={offer.id} /> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {block ? (
        <p className="mt-8 text-[0.88rem] font-light text-[#ECB7A9]">This conversation is closed.</p>
      ) : (
        <MessageComposer
          endpoint={`/api/messages/threads/${thread.id}`}
          label="Your note"
          placeholder="Write about the work."
        />
      )}
      {artistCanOffer ? <OfferForm threadId={thread.id} /> : null}
      {thread.product ? (
        <Link href={`/products/${thread.product.id}`} className="mt-8 inline-block text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188] no-underline">
          View the work
        </Link>
      ) : null}
    </section>
  );
}
