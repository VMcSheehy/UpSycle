import { redirect } from "next/navigation";

import SignupForm from "@/components/auth/SignupForm";
import { parseSignupPath } from "@/lib/terms";

export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ path?: string }>;
}) {
  const { path: raw } = await searchParams;
  const path = parseSignupPath(raw);
  if (!path) redirect("/join");
  return <SignupForm path={path} />;
}
