import { expect, test } from "@playwright/test";

// Happy path on the seeded worked case (PT-1001: simvastatin + clarithromycin, myalgia with raised CK).
test("demo login → worked case → run investigation → download PDF", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Pharmacist registration number").fill("DEMO-0001");
  await page.getByLabel("Email").fill("demo@pharmatrace.test");
  await page.getByLabel("Password", { exact: true }).fill("Demo@1234");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();

  await page.goto("/patients?q=PT-1001");
  await page.getByRole("link", { name: "PT-1001" }).first().click();
  await page.getByRole("button", { name: "Run investigation" }).click();
  await expect(page).toHaveURL(/\/investigations\/[^/]+\/timeline$/);
  await expect(page.getByText("DEMONSTRATION DATA – verify against a current validated reference").first()).toBeVisible();

  await page.getByRole("link", { name: /Suspect ranking/ }).first().click();
  const top = page.getByRole("list", { name: "Ranked suspects" }).getByRole("listitem").first();
  await expect(top).toContainText("Simvastatin");
  await expect(top).toContainText("Probable contributor");
  await expect(page.locator("main")).not.toContainText(/\bthe cause\b/i);

  await page.getByRole("link", { name: /Next: PDF report/ }).click();
  await page.getByRole("button", { name: "Generate draft report" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Draft .* created/ })).toBeVisible({ timeout: 30_000 }); // snapshot + remote DB round trips

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download draft PDF" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^ADR-PT1001-.+-V1-DRAFT\.pdf$/);
  const stream = await download.createReadStream();
  const head = await new Promise<string>((resolve) => stream.once("data", (c) => resolve(c.subarray(0, 5).toString())));
  expect(head).toBe("%PDF-");
});
