// Seller or admin enters the white-glove amount the buyer will pay.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { isAdmin } from "@/lib/auth";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { getApprovedSeller } from "@/lib/require-seller";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const [seller, user] = await Promise.all([getApprovedSeller(), getCurrentUser()]);
  const admin = user ? await isAdmin(user.id) : false;
  if (!seller && !admin) {
    return NextResponse.json({ error: "You must be the seller or an admin to enter a quote." }, { status: 401 });
  }

  let body: { quotedAmountCents?: number; sellerNote?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!Number.isInteger(body.quotedAmountCents) || (body.quotedAmountCents ?? 0) <= 0) {
    return NextResponse.json({ error: "Enter the delivery amount in cents." }, { status: 400 });
  }

  const existing = await prisma.shippingQuoteRequest.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Quote not found." }, { status: 404 });
  if (!admin && existing.sellerProfileId !== seller?.sellerProfile.id) {
    return NextResponse.json({ error: "Quote not found." }, { status: 404 });
  }
  if (existing.status === "PAID") {
    return NextResponse.json({ error: "This quote has already been paid." }, { status: 409 });
  }

  const quote = await prisma.shippingQuoteRequest.update({
    where: { id },
    data: {
      status: "QUOTED",
      quotedAmountCents: body.quotedAmountCents,
      quotedAt: new Date(),
      quotedByUserId: user?.id ?? null,
      sellerNote: body.sellerNote?.trim() || existing.sellerNote,
    },
  });
  return NextResponse.json({ quote });
}
