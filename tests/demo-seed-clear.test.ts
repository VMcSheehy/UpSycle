import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("demo seed cleanup", () => {
  it("removes concierge projects before the trade profiles that they reference", () => {
    const source = readFileSync("prisma/seed-demo.ts", "utf8");
    const clearStart = source.indexOf("async function clearDemo");
    const clearEnd = source.indexOf("async function seedPlans");
    const clear = source.slice(clearStart, clearEnd);
    const projectDelete = clear.indexOf("conciergeProject.deleteMany");
    const userDelete = clear.indexOf("user.deleteMany");
    expect(projectDelete).toBeGreaterThan(-1);
    expect(userDelete).toBeGreaterThan(projectDelete);
    expect(clear.indexOf("connectTransfer.deleteMany")).toBeGreaterThan(-1);
    expect(clear.indexOf("connectTransfer.deleteMany")).toBeLessThan(userDelete);
    expect(clear.indexOf("conciergeProjectId: null")).toBeLessThan(projectDelete);
  });
});
