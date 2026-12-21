import { expect, test } from "@playwright/test";

// Phase 0 smoke test; the real happy-path test arrives in Phase 7.
test("home page renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "PharmaTrace" })).toBeVisible();
});
