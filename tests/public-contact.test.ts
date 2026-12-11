import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/support-email";

const OLD_PHONE = /695-2784|\(760\)\s*695/;

function walk(dir: string, into: string[]) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next") continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, into);
      continue;
    }
    if (/\.(tsx|ts)$/.test(entry)) into.push(full);
  }
}

describe("public contact", () => {
  it("uses the Fallbrook phone and keeps the support inbox", () => {
    expect(SUPPORT_PHONE).toBe("(442) 419-0834");
    expect(SUPPORT_EMAIL).toBe("support@upsyclemarket.com");
    const files: string[] = [];
    for (const dir of ["app", "components", "lib"]) walk(dir, files);
    const stale = files.filter((file) => OLD_PHONE.test(readFileSync(file, "utf8")));
    expect(stale).toEqual([]);
    for (const file of [
      "app/terms/page.tsx",
      "app/privacy/page.tsx",
      "app/acceptable-use/page.tsx",
      "app/returns/page.tsx",
      "app/shipping/page.tsx",
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain("(442) 419-0834");
      expect(source).toContain("support@upsyclemarket.com");
      expect(source).toContain("UpSycle Market LLC");
      expect(source).toContain("3020 Alta Vista Dr.");
      expect(source).toContain("Fallbrook, CA 92028");
    }
    for (const file of ["app/contact/page.tsx", "components/Footer.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain("SUPPORT_PHONE");
      expect(source).toContain("OPERATOR_NAME");
      expect(source).toContain("OPERATOR_STREET");
      expect(source).toContain("OPERATOR_CITY_LINE");
      expect(source).toContain("SUPPORT_EMAIL");
    }
  });
});
