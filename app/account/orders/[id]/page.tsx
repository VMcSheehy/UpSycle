import Link from "next/link";
import { notFound } from "next/navigation";

import ShippingStatusBadge from "@/components/ShippingStatusBadge";
import { requireCurrentUser } from "@/lib/current-user";
import { BUYER_FEE_LABEL } from "@/lib/buyer-fee";
import { formatDate, formatPriceCents, sellerDisplayName } from "@/lib/format";
import { orderLineCredit } from "@/lib/gallery-roster";
import { personName } from "@/lib/messages/access";
import { ensureOrderThreads } from "@/lib/messages/threads";
import { prisma } from "@/lib/prisma";
import { breakdownFromLines } from "@/lib/trade-pricing";
import { TradeOrderBreakdown } from "@/components/trade/TradeOrderBreakdown";

// Always reflects the buyer's live order/session state — no build-time prerender.
export const dynamic = "force-dynamic";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = await params;
  const user = await requireCurrentUser(`/account/orders/${id}`);

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      shippingAddress: true,
      items: {
        include: {
          product: {
            include: {
              photos: { orderBy: { position: "asc" }, take: 1 },
              galleryArtist: {
                select: { name: true, galleryProfile: { select: { galleryName: true } } },
              },
            },
          },
          sellerProfile: {
            include: {
              user: { select: { firstName: true, lastName: true, email: true } },
              galleryShop: { select: { galleryName: true } },
            },
          },
          shipment: true,
        },
      },
    },
  });

  // Not found OR belongs to a different buyer — either way, this buyer
  // shouldn't see it. 404 rather than redirect so this can't be used to
  // probe which order ids exist.
  if (!order || order.buyerId !== user.id) {
    notFound();
  }

  const tradeBreakdown = order.tradeOrder
    ? breakdownFromLines({
        tradeOrder: true,
        conciergeFeeCents: order.conciergeFeeCents,
        buyerServiceFeeCents: order.buyerServiceFeeCents,
        lines: order.items,
      })
    : null;

  await ensureOrderThreads(order.id);
  const threads = await prisma.messageThread.findMany({
    where: { orderId: order.id, buyerId: user.id },
    select: { id: true, counterparty: { select: { firstName: true, lastName: true } } },
  });

  const shipments = new Map<string, typeof order.items>();
  for (const item of order.items) {
    if (item.fulfillmentMethod !== "SHIP") continue;
    const key = item.shipmentId ?? item.id;
    const group = shipments.get(key) ?? [];
    group.push(item);
    shipments.set(key, group);
  }

  return (
    <section className="mx-auto max-w-3xl px-6 py-28">
      <Link
        href="/account/orders"
        className="mb-8 inline-block text-[0.68rem] uppercase tracking-[0.12em] text-[var(--muted)] no-underline transition-colors hover:text-[var(--rg-light)]"
      >
        &larr; Back to Order History
      </Link>

      <div className="eyebrow">Order #{order.id.slice(0, 8)}</div>
      <h1 className="sec-title">
        Placed <em>{formatDate(order.createdAt)}</em>
      </h1>

      <div className="mb-10 grid grid-cols-1 gap-6 border border-[var(--border)] bg-[var(--charcoal)] p-6 sm:grid-cols-2">
        <div>
          <div className="mb-2 text-[0.62rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">
            Shipping Address
          </div>
          {order.shippingAddress ? (
            <div className="text-[0.85rem] font-light leading-relaxed text-[var(--muted2)]">
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? <>, {order.shippingAddress.line2}</> : null}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
              <br />
              {order.shippingAddress.country}
            </div>
          ) : (
            <p className="text-[0.85rem] font-light leading-relaxed text-[var(--muted2)]">
              This order is for local pickup — no shipping address needed.
            </p>
          )}
        </div>
        <div>
          <div className="mb-2 text-[0.62rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">Order Total</div>
          <div className="grad-text font-serif text-[1.3rem] font-semibold">
            {formatPriceCents(order.totalAmountCents)}
          </div>
          <a href={`/account/orders/${order.id}/invoice`} className="btn-secondary mt-4 inline-block">
            Download invoice
          </a>
        </div>
      </div>

      {threads.length > 0 ? (
        <div className="mb-8 flex flex-col gap-2">
          {threads.map((thread) => (
            <Link key={thread.id} href={`/inbox/${thread.id}`} className="text-[0.78rem] uppercase tracking-[0.12em] text-[var(--rg-light)] no-underline">
              Message {personName(thread.counterparty)} about this order
            </Link>
          ))}
        </div>
      ) : null}

      {shipments.size > 0 ? (
        <div className="mb-8 flex flex-col gap-4">
          <div className="text-[0.62rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">Tracking</div>
          {[...shipments.values()].map((group) => {
            const first = group[0];
            if (!first) return null;
            const trackingNumber = first.shipment?.trackingNumber ?? first.trackingNumber;
            const carrier = first.carrier ?? first.shipment?.carrier;
            return (
              <div key={first.shipmentId ?? first.id} className="border border-[var(--border)] bg-[var(--charcoal)] p-5">
                <div className="mb-1 text-[0.78rem] text-[var(--cream)]">
                  {orderLineCredit({
                    artistCreditName: first.artistCreditName,
                    galleryCreditName: first.galleryCreditName,
                    galleryArtist: first.product?.galleryArtist,
                    sellerPersonalName: sellerDisplayName(first.sellerProfile),
                    sellerIsGallery: Boolean(first.sellerProfile.galleryShop),
                    galleryShopName: first.sellerProfile.galleryShop?.galleryName,
                  })}
                </div>
                <div className="mb-3 text-[0.85rem] font-light text-[var(--muted2)]">
                  {group.map((item) => item.product?.title ?? "Piece").join(", ")}
                </div>
                {trackingNumber ? (
                  <div className="text-[0.85rem] font-light leading-relaxed text-[var(--muted2)]">
                    <div>Carrier: {carrier ?? "Updating"}</div>
                    <div>Tracking number: {trackingNumber}</div>
                    <div>Estimated delivery: {first.shipment?.estimatedDelivery ?? "not available yet"}</div>
                    {first.trackingUrl ? (
                      <a className="text-[var(--rg-light)] underline" href={first.trackingUrl} target="_blank" rel="noreferrer">
                        Track shipment
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[0.85rem] font-light text-[var(--muted2)]">
                    Tracking appears here after the artist prints the prepaid label.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="mb-4 text-[0.62rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">Items</div>
      <div className="flex flex-col gap-px bg-[var(--border)]">
        {order.items.map((item) => {
          const photo = item.product?.photos[0];
          const lineTotalCents = item.unitPriceCents * item.quantity + item.shippingCostCents;

          return (
            <div key={item.id} className="flex flex-wrap items-center gap-4 bg-[var(--charcoal)] p-5">
              <div className="h-20 w-20 shrink-0 overflow-hidden bg-[var(--deep)]">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external/S3 photo URLs, no fixed domain configured yet
                  <img
                    src={photo.url}
                    alt={item.product?.title ?? "Product photo"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-center text-[0.5rem] uppercase tracking-[0.1em] text-[var(--muted)]">
                    No Photo
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1 text-[0.62rem] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
                  {orderLineCredit({
                    artistCreditName: item.artistCreditName,
                    galleryCreditName: item.galleryCreditName,
                    galleryArtist: item.product?.galleryArtist,
                    sellerPersonalName: sellerDisplayName(item.sellerProfile),
                    sellerIsGallery: Boolean(item.sellerProfile.galleryShop),
                    galleryShopName: item.sellerProfile.galleryShop?.galleryName,
                  })}
                </div>
                {item.product ? (
                  <Link
                    href={`/products/${item.product.id}`}
                    className="font-serif text-[0.98rem] text-[var(--cream)] no-underline hover:text-[var(--rg-light)]"
                  >
                    {item.product.title}
                  </Link>
                ) : (
                  <span className="font-serif text-[0.98rem] text-[var(--cream)]">
                    Product no longer available
                  </span>
                )}
                <div className="mt-1 text-[0.78rem] font-light text-[var(--muted2)]">
                  Qty {item.quantity} &middot; {formatPriceCents(item.unitPriceCents)} each &middot;{" "}
                  {item.fulfillmentMethod === "PICKUP"
                    ? "Local pickup — no shipping cost"
                    : `${formatPriceCents(item.shippingCostCents)} shipping`}
                </div>
                {item.trackingUrl ? (
                  <a
                    href={item.trackingUrl}
                    className="mt-1 inline-block text-[0.78rem] text-[var(--rg-light)]"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Track package{item.trackingNumber ? ` ${item.trackingNumber}` : ""}
                  </a>
                ) : null}
              </div>

              <div className="text-right">
                <div className="mb-2 font-serif text-[1rem] text-[var(--cream)]">
                  {formatPriceCents(lineTotalCents)}
                </div>
                <ShippingStatusBadge status={item.shippingStatus} fulfillmentMethod={item.fulfillmentMethod} />
              </div>
            </div>
          );
        })}
      </div>

      {tradeBreakdown ? (
        <div className="mt-6 border border-[#C78A6E] bg-[#000000] p-6">
          <TradeOrderBreakdown
            listPriceCents={tradeBreakdown.listPriceCents}
            tradeDiscountCents={tradeBreakdown.tradeDiscountCents}
            tradePriceCents={tradeBreakdown.tradePriceCents}
            conciergeFeeCents={tradeBreakdown.conciergeFeeCents}
            shippingCents={tradeBreakdown.shippingCents}
            sellerNetCents={tradeBreakdown.sellerNetCents}
            totalCents={order.totalAmountCents}
          />
        </div>
      ) : (
        <dl className="mt-6 space-y-2 border border-[var(--border)] bg-[var(--charcoal)] p-6 text-[0.85rem]">
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">{BUYER_FEE_LABEL}</dt>
            <dd className="text-[var(--cream)]">{formatPriceCents(order.buyerServiceFeeCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-[var(--border)] pt-2 font-semibold">
            <dt className="text-[var(--cream)]">Total</dt>
            <dd className="grad-text">{formatPriceCents(order.totalAmountCents)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
