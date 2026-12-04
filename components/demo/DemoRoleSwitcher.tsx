"use client";

import { usePathname, useSearchParams } from "next/navigation";

import { DEMO_ROLES, type DemoRole } from "@/lib/demo-mode";

const LABELS: Record<DemoRole | "visitor", string> = {
  visitor: "Visitor",
  collector: "Collector",
  artist: "Artist",
  gallery: "Gallery",
  designer: "Designer",
  admin: "Admin",
};

export default function DemoRoleSwitcher({ active }: { active: DemoRole | "visitor" }) {
  const path = usePathname() || "/";
  const redirectTo = useSearchParams().get("redirectTo");
  const next = path === "/login" && redirectTo?.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : path;
  const roles = ["visitor", ...DEMO_ROLES] as const;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#C78A6E] bg-[#000000] px-4 py-2 md:px-14">
      <span className="text-[0.58rem] font-medium uppercase tracking-[0.16em] text-[#C78A6E]">Demo</span>
      {roles.map((role) => {
        const selected = role === active;
        const href = `/api/demo/session?role=${role}&next=${encodeURIComponent(next)}`;
        return (
          <a
            key={role}
            href={href}
            className={
              selected
                ? "bg-[#C78A6E] px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.12em] text-[#000000] no-underline"
                : "border border-[#C78A6E] px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.12em] text-[#FFEBE4] no-underline"
            }
          >
            {LABELS[role]}
          </a>
        );
      })}
    </div>
  );
}
