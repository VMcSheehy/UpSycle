import { NextResponse, type NextRequest } from "next/server";

import { confirmSignUp, getCognitoErrorMessage } from "@/lib/cognito";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

interface ConfirmSignupBody {
  email?: string;
  code?: string;
}

export async function POST(request: NextRequest) {
  let body: ConfirmSignupBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { email, code } = body;
  if (!email || !code) {
    return NextResponse.json({ error: "Email and confirmation code are required." }, { status: 400 });
  }

  try {
    await confirmSignUp(email, code);
  } catch (err) {
    return NextResponse.json({ error: getCognitoErrorMessage(err) }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { firstName: true, signupPath: true },
  });
  if (user?.signupPath === "COLLECTOR") {
    await sendAudienceEmail({
      id: "collector-welcome",
      to: email,
      firstName: user.firstName ?? "there",
    });
  }

  return NextResponse.json({ ok: true, path: user?.signupPath ?? null });
}
