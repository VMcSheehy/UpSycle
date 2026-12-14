import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { formatDate, sellerDisplayName } from "@/lib/format";
import { orderLineParts } from "@/lib/gallery-roster";
import { buildInvoice, invoiceNumberForOrder, renderInvoicePdf } from "@/lib/invoice";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to download this invoice." }, { status: 401 });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      buyer: { select: { firstName: true, lastName: true, email: true } },
      shippingAddress: true,
      shipments: true,
      items: {
        include: {
          product: {
            select: {
              title: true,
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
        },
      },
    },
  });
  if (!order || order.buyerId !== user.id) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const shippingCents = order.shipments.length
    ? order.shipments.reduce((sum, shipment) => sum + shipment.buyerShippingCents, 0)
    : order.items.reduce((sum, item) => sum + item.shippingCostCents, 0);
  const insuranceCents = order.shipments.reduce((sum, shipment) => sum + shipment.insuranceCents, 0);
  const buyerName = [order.buyer.firstName, order.buyer.lastName].filter(Boolean).join(" ") || order.buyer.email;
  const invoice = buildInvoice({
    invoiceNumber: invoiceNumberForOrder(order.id),
    orderNumber: order.id,
    issuedOn: formatDate(order.createdAt),
    buyerName,
    buyerEmail: order.buyer.email,
    shippingAddress: order.shippingAddress
      ? {
          name: buyerName,
          line1: order.shippingAddress.line1,
          line2: order.shippingAddress.line2,
          city: order.shippingAddress.city,
          state: order.shippingAddress.state,
          postalCode: order.shippingAddress.postalCode,
          country: order.shippingAddress.country,
        }
      : null,
    pieces: order.items.map((item) => {
      const parts = orderLineParts({
        artistCreditName: item.artistCreditName,
        galleryCreditName: item.galleryCreditName,
        galleryArtist: item.product?.galleryArtist,
        sellerPersonalName: sellerDisplayName(item.sellerProfile),
        sellerIsGallery: Boolean(item.sellerProfile.galleryShop),
        galleryShopName: item.sellerProfile.galleryShop?.galleryName,
      });
      return {
        title: item.product?.title ?? "Piece",
        artist: parts.artist,
        gallery: parts.gallery,
        priceCents: item.unitPriceCents * item.quantity,
      };
    }),
    shippingCents,
    insuranceCents,
    buyerServiceFeeCents: order.buyerServiceFeeCents,
    conciergeFeeCents: order.conciergeFeeCents,
    taxCents: order.taxCents,
    cardLast4: order.cardLast4,
    totalCents: order.totalAmountCents,
  });

  const logo = await readFile(path.join(process.cwd(), "public/brand/logo-invoice.png"));
  const pdf = await renderInvoicePdf(invoice, logo);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="upsycle-${invoice.invoiceNumber}.pdf"`,
    },
  });
}
