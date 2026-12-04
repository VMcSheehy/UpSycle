import { NextRequest, NextResponse } from "next/server";

import { DEMO_ROLE_COOKIE } from "@/lib/auth-constants";
import { isDemoMode, isDemoRole } from "@/lib/demo-mode";

export const dynamic = "force-dynamic";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export async function GET(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const role = request.nextUrl.searchParams.get("role");
  const response = NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url));
  if (!role || role === "visitor") {
    response.cookies.set(DEMO_ROLE_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  }
  if (!isDemoRole(role)) {
    return NextResponse.json({ error: "Unknown demo role." }, { status: 400 });
  }

  response.cookies.set(DEMO_ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
