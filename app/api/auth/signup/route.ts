import { Role } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";

import { publicAuthError } from "@/lib/auth-errors";
import { deleteUnconfirmedUser, signUp } from "@/lib/cognito";
import { logError } from "@/lib/log";
import { newsletterOptInRequested, upsertNewsletterOptIn } from "@/lib/newsletter";
import { prisma } from "@/lib/prisma";
import { AUTH_WINDOW_MS, SIGNUP_LIMIT, rateLimitResponse } from "@/lib/rate-limit";
import { clientIp, clientUserAgent } from "@/lib/request-meta";
import { SUPPORT_EMAIL } from "@/lib/support-email";
import { parseSignupPath, requiredTerms, type SignupPathId } from "@/lib/terms";
import { attributionForWrite } from "@/lib/attribution-request";

export const dynamic = "force-dynamic";

interface SignupAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

interface SignupBody {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  address?: SignupAddress;
  newsletterOptIn?: unknown;
  path?: string;
  acceptedTerms?: boolean;
  marketingOptIn?: boolean;
}

const ROLE_FOR_PATH: Record<SignupPathId, Role> = {
  ARTIST: "SELLER",
  GALLERY: "GALLERY",
  DESIGNER: "DESIGNER",
  COLLECTOR: "BUYER",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function addressIsComplete(address: SignupAddress | undefined): boolean {
  return Boolean(address?.line1?.trim() && address.city?.trim() && address.state?.trim() && address.postalCode?.trim());
}

function validate(body: Partial<SignupBody>, path: SignupPathId | null): string | null {
  if (!path) return "Choose Independent Artist, Gallery, Interior Designer, or Collector.";
  if (!body.email || !EMAIL_RE.test(body.email)) {
    return "Please enter a valid email address.";
  }
  if (!body.password || body.password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (!body.firstName?.trim()) {
    return "First name is required.";
  }
  if (!body.lastName?.trim()) {
    return "Last name is required.";
  }
  if (body.acceptedTerms !== true) {
    return "Please accept the Terms & Conditions and Privacy Policy.";
  }
  if (path === "COLLECTOR" && body.address && !addressIsComplete(body.address)) {
    return "Please finish the shipping address or leave it blank. We can collect it at checkout.";
  }
  return null;
}

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, "buyer-signup", SIGNUP_LIMIT, AUTH_WINDOW_MS);
  if (limited) return limited;

  let body: Partial<SignupBody>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const path = parseSignupPath(typeof body.path === "string" ? body.path : null);
  const validationError = validate(body, path);
  if (validationError || !path) {
    return NextResponse.json({ error: validationError ?? "Choose a path." }, { status: 400 });
  }

  const { email, password, firstName, lastName, address } = body as SignupBody;

  // 1. Cognito owns the credential — this is the source of truth for
  // whether the account is allowed to exist.
  let userSub: string;
  try {
    const result = await signUp({ email, password, firstName, lastName });
    userSub = result.userSub;
  } catch (err) {
    logError("auth.signup", err);
    return NextResponse.json({ error: publicAuthError(err, "signup") }, { status: 400 });
  }

  // 2. Mirror the minimal profile into Postgres: User + BUYER role +
  // shipping address. Done in a transaction so we never end up with a User
  // row missing its role or address.
  const attribution = await attributionForWrite();
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          cognitoSub: userSub,
          email,
          firstName,
          lastName,
          ...(attribution ? { attribution } : {}),
        },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { signupPath: path, marketingOptIn: body.marketingOptIn === true },
      });
      await tx.userRole.create({
        data: { userId: user.id, role: ROLE_FOR_PATH[path] },
      });
      if (path !== "COLLECTOR") {
        await tx.userRole.create({
          data: { userId: user.id, role: Role.BUYER },
        });
      }
      if (path === "COLLECTOR" && address && addressIsComplete(address)) {
        await tx.address.create({
          data: {
            userId: user.id,
            line1: address.line1,
            line2: address.line2 || null,
            city: address.city,
            state: address.state,
            postalCode: address.postalCode,
            country: address.country || "US",
            isDefault: true,
          },
        });
      }
      await tx.termsAcceptance.createMany({
        data: requiredTerms(path).map((doc) => ({
          userId: user.id,
          document: doc.document,
          version: doc.version,
          ipAddress: clientIp(request),
          userAgent: clientUserAgent(request),
          signupPath: path,
        })),
      });
      if (newsletterOptInRequested(body.newsletterOptIn)) {
        await upsertNewsletterOptIn(tx, { email, userId: user.id, source: "buyer_signup" });
      }
    });
  } catch (err) {
    console.error("Failed to persist buyer profile after Cognito signup", err);
    const rolledBack = await deleteUnconfirmedUser(email);
    return NextResponse.json(
      {
        error: rolledBack
          ? "We couldn't finish creating your account. Please try signing up again."
          : `Your account was created but we couldn't save your profile. Please contact ${SUPPORT_EMAIL} before signing in.`,
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, email });
}
