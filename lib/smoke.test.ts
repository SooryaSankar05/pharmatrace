import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

// Phase 0 toolchain check (path alias + vitest); replaced by clinical tests in Phase 1.
describe("toolchain", () => {
  it("resolves @ alias", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });
});
