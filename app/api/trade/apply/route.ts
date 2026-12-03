import { NextResponse, type NextRequest } from "next/server";
import { Role } from "@prisma/client";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { clientIp, clientUserAgent } from "@/lib/request-meta";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { requiredTerms } from "@/lib/terms";
import { validateTradeApplication, type TradeApplicationInput } from "@/lib/validation/pathApplications";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errors: ["Please sign in to apply."] }, { status: 401 });

  let body: TradeApplicationInput;
  try {
    body = (await request.json()) as TradeApplicationInput;
  } catch {
    return NextResponse.json({ errors: ["Request body must be valid JSON."] }, { status: 400 });
  }
  const errors = validateTradeApplication(body);
  if (errors.length > 0) return NextResponse.json({ errors }, { status: 400 });

  const existing = await prisma.tradeProfile.findUnique({ where: { userId: user.id } });
  if (existing) return NextResponse.json({ errors: ["You already have a trade application."] }, { status: 409 });

  await prisma.$transaction(async (tx) => {
    const hasRole = await tx.userRole.findUnique({ where: { userId_role: { userId: user.id, role: Role.DESIGNER } } });
    if (!hasRole) await tx.userRole.create({ data: { userId: user.id, role: Role.DESIGNER } });
    await tx.tradeProfile.create({
      data: {
        userId: user.id,
        firmName: body.firmName!.trim(),
        websiteUrl: body.websiteUrl!.trim(),
        roleTitle: body.roleTitle!.trim(),
        yearsInPractice: body.yearsInPractice!,
        city: body.city!.trim(),
        state: body.state!.trim(),
        serviceArea: body.serviceArea!.trim(),
        projectTypes: body.projectTypes ?? [],
        typicalBudget: body.typicalBudget?.trim() || null,
        memberships: body.memberships?.trim() || null,
        resaleCertificateUrl: body.resaleCertificateUrl?.trim() || null,
        approvalStatus: "PENDING",
      },
    });
    await tx.termsAcceptance.createMany({
      data: requiredTerms("DESIGNER").map((doc) => ({
        userId: user.id,
        document: doc.document,
        version: doc.version,
        ipAddress: clientIp(request),
        userAgent: clientUserAgent(request),
        signupPath: "DESIGNER" as const,
      })),
    });
  });

  await sendAudienceEmail({
    id: "designer-welcome",
    to: user.email,
    firstName: user.firstName ?? "there",
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
