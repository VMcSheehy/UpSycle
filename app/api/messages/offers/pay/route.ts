import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { commissionOffersEnabled } from "@/lib/messages/keys";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { stripeKeyMode } from "@/lib/stripe-mode";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!commissionOffersEnabled()) {
    return NextResponse.json({ error: "Custom-work deposits are not open." }, { status: 404 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (stripeKeyMode() !== "test") {
    return NextResponse.json({ error: "Commission deposits use a Stripe test key." }, { status: 503 });
  }

  let offerId: string | null = null;
  try {
    const body = (await request.json()) as { offerId?: unknown };
    offerId = typeof body.offerId === "string" ? body.offerId : null;
  } catch {
    offerId = null;
  }
  if (!offerId) return NextResponse.json({ error: "An offer is required." }, { status: 400 });

  const offer = await prisma.commissionOffer.findUnique({ where: { id: offerId } });
  if (!offer || offer.buyerId !== user.id) {
    return NextResponse.json({ error: "That offer could not be found." }, { status: 404 });
  }
  if (offer.status !== "OFFERED" || !offer.stripeCheckoutSessionId) {
    return NextResponse.json({ error: "This deposit is no longer open." }, { status: 409 });
  }
  const session = await getStripeClient().checkout.sessions.retrieve(offer.stripeCheckoutSessionId);
  if (!session.url) {
    return NextResponse.json(
      { error: "This deposit link has expired. Ask the artist to send it again." },
      { status: 409 },
    );
  }
  return NextResponse.json({ url: session.url });
}
