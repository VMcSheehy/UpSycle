import { NextResponse } from "next/server";

import { requireAdminApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdminApiUser();
  if (admin instanceof NextResponse) return admin;
  const form = await request.formData();
  const kind = String(form.get("kind") ?? "");
  if (kind !== "ARTIST_OF_WEEK" && kind !== "FEATURED") {
    return NextResponse.json({ error: "Choose Artist of the Week or Featured." }, { status: 400 });
  }
  if (kind === "ARTIST_OF_WEEK") {
    await prisma.homepageCuration.updateMany({
      where: { kind: "ARTIST_OF_WEEK", active: true },
      data: { active: false },
    });
  }
  await prisma.homepageCuration.create({
    data: {
      kind,
      sellerProfileId: String(form.get("sellerProfileId") ?? "") || null,
      productId: String(form.get("productId") ?? "") || null,
      portraitUrl: String(form.get("portraitUrl") ?? "") || null,
      studioPhotoUrl: String(form.get("studioPhotoUrl") ?? "") || null,
    },
  });
  return NextResponse.redirect(new URL("/admin/homepage", request.url), 303);
}
