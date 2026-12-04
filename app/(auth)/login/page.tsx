import { Suspense } from "react";

import LoginForm from "./LoginForm";
import { isDemoMode } from "@/lib/demo-mode";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  if (isDemoMode()) {
    return (
      <section className="px-6 py-36 md:px-14">
        <div className="mx-auto max-w-xl border border-[#C78A6E] bg-[#000000] p-8 text-[#FFEBE4]">
          <p className="text-[0.65rem] uppercase tracking-[0.18em] text-[#C78A6E]">Demo</p>
          <h1 className="mt-3 font-serif text-4xl">Use the role bar</h1>
          <p className="mt-4 text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">
            This preview does not call Cognito. Choose Collector, Artist, Gallery, Designer, or Admin in the bar at the top.
          </p>
        </div>
      </section>
    );
  }
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
