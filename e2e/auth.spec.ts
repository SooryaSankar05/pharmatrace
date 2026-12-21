import { expect, test, type Page } from "@playwright/test";

const DEMO = { regNo: "DEMO-0001", email: "demo@pharmatrace.test", password: "Demo@1234" };
const ADMIN = { regNo: "ADMIN-0001", email: "admin@pharmatrace.test", password: "Admin@1234" };
const PENDING = { regNo: "PEND-0002", email: "pending@pharmatrace.test", password: "Pending@1234" };

async function login(page: Page, c: { regNo: string; email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Pharmacist registration number").fill(c.regNo);
  await page.getByLabel("Email").fill(c.email);
  await page.getByLabel("Password", { exact: true }).fill(c.password);
  await page.getByRole("button", { name: "Login" }).click();
}

test.describe.configure({ mode: "serial" });

test("protected pages redirect to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByText("Demo account – synthetic data only")).toBeVisible();
});

test("wrong password shows a generic error", async ({ page }) => {
  await login(page, { ...DEMO, password: "Wrong@1234" });
  await expect(page.locator("main").getByRole("alert")).toHaveText("Invalid registration number, email or password.");
});

test("demo login reaches the dashboard; logout revokes the session", async ({ page, context }) => {
  await login(page, DEMO);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByText("Decision support only – pharmacist review required")).toBeVisible();
  const cookies = await context.cookies();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);

  // Replaying the old session cookie must not work: the server-side session row is gone.
  await context.addCookies(cookies);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("non-admins cannot open admin pages", async ({ page }) => {
  await login(page, DEMO);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pharmacists" })).toHaveCount(0);
  // Streaming has already sent 200 when notFound() runs inside Suspense; assert on content instead.
  await page.goto("/admin/audit");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("pending pharmacist sees the verification screen; admin verifies them", async ({ browser }) => {
  const pending = await browser.newPage();
  await login(pending, PENDING);
  await expect(pending.getByText("Verification pending")).toBeVisible();
  await pending.goto("/dashboard");
  await expect(pending).toHaveURL(/verification-pending/);

  const admin = await browser.newPage();
  await login(admin, ADMIN);
  await admin.getByRole("link", { name: "Pharmacists" }).first().click();
  await admin.getByRole("button", { name: "Verify Pending Pharmacist (PEND-0002)" }).first().click();
  await expect(admin.getByRole("button", { name: "Suspend Pending Pharmacist (PEND-0002)" }).first()).toBeVisible();

  await pending.goto("/dashboard");
  await expect(pending.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();

  // Patients belong to the pharmacist who registered them: the demo user's patients are invisible to others,
  // even by direct URL, while admins see every patient.
  await admin.goto("/patients?q=PT-1001");
  await admin.getByRole("link", { name: "PT-1001" }).first().click();
  await admin.waitForURL(/\/patients\/[^/?]+$/);
  const patientUrl = admin.url();
  await pending.goto("/patients");
  await expect(pending.getByText("No patients yet")).toBeVisible();
  await pending.goto(patientUrl);
  await expect(pending.getByText("This page could not be found.")).toBeVisible();
  await admin.goto("/admin/pharmacists");

  // Suspension signs them out immediately.
  await admin.getByRole("button", { name: "Suspend Pending Pharmacist (PEND-0002)" }).first().click();
  await expect(admin.getByRole("button", { name: "Reinstate Pending Pharmacist (PEND-0002)" }).first()).toBeVisible();
  await pending.goto("/dashboard");
  await expect(pending).toHaveURL(/\/login/);

  await admin.goto("/admin/audit?action=SUSPEND");
  await expect(admin.getByRole("cell", { name: "SUSPEND", exact: true }).first()).toBeVisible();
});

test("repeated failures are rate limited", async ({ page }) => {
  const regNo = `RL-${Date.now()}`;
  for (let i = 0; i < 5; i++) {
    await login(page, { regNo, email: "nobody@pharmatrace.test", password: "Wrong@1234" });
    await expect(page.locator("main").getByRole("alert")).toContainText("Invalid");
  }
  await login(page, { regNo, email: "nobody@pharmatrace.test", password: "Wrong@1234" });
  await expect(page.locator("main").getByRole("alert")).toContainText("Too many failed attempts");
});

test("mobile: sidebar collapses into a keyboard-accessible drawer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, ADMIN);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  const open = page.getByRole("button", { name: "Open navigation" });
  await open.click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await expect(drawer.getByRole("link", { name: "Audit log" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(open).toBeFocused();
  await open.press("Enter");
  await drawer.getByRole("link", { name: "Pharmacists" }).click();
  await expect(page).toHaveURL(/\/admin\/pharmacists/);
  await expect(drawer).toBeHidden();
});
