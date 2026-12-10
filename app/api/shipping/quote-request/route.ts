// A buyer asks for a white-glove delivery quote. The request is stored on the
// listing even when email is not configured. The seller or an admin enters
// the amount, and the buyer pays it at checkout before the work ships.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { sendTextEmail } from "@/lib/order-email";
import { prisma } from "@/lib/prisma";
import { isQuoteOnlyShipping } from "@/lib/shipping";

interface QuoteRequestBody {
  productId?: string;
  buyerName?: string;
  buyerEmail?: string;
  postalCode?: string;
  message?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let body: QuoteRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const user = await getCurrentUser();
  const buyerName = body.buyerName?.trim() || [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  const buyerEmail = (body.buyerEmail?.trim() || user?.email || "").toLowerCase();
  const postalCode = body.postalCode?.trim() ?? "";
  const message = body.message?.trim() || null;
  if (!buyerName || !EMAIL_RE.test(buyerEmail) || !/^\d{5}(-\d{4})?$/.test(postalCode)) {
    return NextResponse.json({ error: "Enter your name, email, and ZIP code." }, { status: 400 });
  }

  const product = await prisma.product.findUnique({
    where: { id: body.productId },
    include: { sellerProfile: { include: { user: { select: { email: true } } } } },
  });
  if (!product || !isQuoteOnlyShipping(product)) {
    return NextResponse.json({ error: "That listing does not take delivery quotes." }, { status: 404 });
  }

  const quote = await prisma.shippingQuoteRequest.create({
    data: {
      productId: product.id,
      sellerProfileId: product.sellerProfileId,
      buyerName,
      buyerEmail,
      postalCode,
      message,
      buyerId: user?.id ?? null,
      status: "REQUESTED",
    },
  });

  await sendTextEmail({
    to: product.sellerProfile.user.email,
    subject: `White-glove delivery quote requested for ${product.title}`,
    text: `${buyerName} (${buyerEmail}) asked for a white-glove delivery quote on "${product.title}" to ZIP ${postalCode}.${message ? ` Message: ${message}` : ""} Enter the amount in your shop so the buyer can pay it before the work ships.`,
  });

  return NextResponse.json({ ok: true, id: quote.id });
}
