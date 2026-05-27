import { expect, test } from "@playwright/test";

test("loads the collaborative review room", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Acme Corp Launches/i })).toBeVisible({
    timeout: 20_000
  });
  await expect(page.getByLabel("Collaborative release editor")).toBeVisible();
  await expect(page.getByLabel("Demo role context")).toContainText("Customer editor");
  await expect(page.getByRole("button", { name: "Ask AI Reviewer" })).toBeVisible();
  await expect(page.getByLabel("Event inspector")).toContainText(/local|pubnub/);
});

test("AI reviewer returns human-accepted suggestions", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ask AI Reviewer" }).click();
  await expect(page.locator(".suggestion-card").first()).toBeVisible({
    timeout: 30_000
  });
  await page.getByRole("button", { name: "Accept" }).first().click();
  await expect(page.getByText("accepted").first()).toBeVisible();
});

test("local collaboration syncs edits across two windows", async ({ browser }) => {
  const context = await browser.newContext();
  const customer = await context.newPage();
  const reviewer = await context.newPage();
  const releaseId = `rel_test_${Date.now()}`;

  await customer.goto(`/?releaseId=${releaseId}`);
  await reviewer.goto(`/?persona=reviewer&releaseId=${releaseId}`);

  const customerEditor = customer.locator(".review-editor");
  const reviewerEditor = reviewer.locator(".review-editor");

  await expect(customerEditor).toContainText("Acme Signal", { timeout: 20_000 });
  await expect(reviewerEditor).toContainText("Acme Signal", { timeout: 20_000 });
  await expect(customer.locator(".presence-strip")).toContainText("Customer editor", {
    timeout: 20_000
  });
  await expect(reviewer.locator(".presence-strip")).toContainText("Pitchwire reviewer", {
    timeout: 20_000
  });
  await expect(customer.locator(".presence-strip")).not.toContainText(/\d+%,\s*\d+/);
  await expect(customer.locator(".presence-strip")).not.toContainText(/cursor \d+/);

  await customerEditor.click({ position: { x: 60, y: 60 } });
  await customer.keyboard.type("Prototype sync marker. ");
  await expect(customerEditor).toContainText("Prototype sync marker");

  await expect(reviewerEditor).toContainText("Prototype sync marker", {
    timeout: 10_000
  });

  await context.close();
});

test("late-joining reviewer hydrates the current draft and event channels are readable", async ({ browser }) => {
  const context = await browser.newContext();
  const customer = await context.newPage();
  const reviewer = await context.newPage();
  const releaseId = `rel_late_${Date.now()}`;

  await customer.goto(`/?releaseId=${releaseId}`);
  const customerEditor = customer.locator(".review-editor");
  await expect(customerEditor).toContainText("Acme Signal", { timeout: 20_000 });
  await customerEditor.click({ position: { x: 80, y: 90 } });
  await customer.keyboard.type("Late join marker. ");

  await reviewer.goto(`/?persona=reviewer&releaseId=${releaseId}`);
  const reviewerEditor = reviewer.locator(".review-editor");
  await expect(reviewerEditor).toContainText("Late join marker", { timeout: 20_000 });
  await expect(reviewer.getByLabel("Event inspector")).toContainText(`release.${releaseId}.doc`, {
    timeout: 20_000
  });

  await context.close();
});

test("presence identity and page-anchored pointer stay correct across scroll", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const customer = await context.newPage();
  const reviewer = await context.newPage();
  const releaseId = `rel_presence_${Date.now()}`;

  await customer.goto(`/?releaseId=${releaseId}`);
  await reviewer.goto(`/?persona=reviewer&releaseId=${releaseId}`);

  const customerEditor = customer.locator(".review-editor");
  const reviewerEditor = reviewer.locator(".review-editor");
  await expect(customerEditor).toContainText("Acme Signal", { timeout: 20_000 });
  await expect(reviewerEditor).toContainText("Acme Signal", { timeout: 20_000 });

  await reviewerEditor.click({ position: { x: 260, y: 90 } });
  await reviewer.keyboard.type("Reviewer identity marker. ");
  await expect(customer.locator(".remote-caret").filter({ hasText: "Maya Ortiz typing" })).toBeVisible({
    timeout: 20_000
  });
  await expect(customer.locator(".remote-caret")).not.toContainText("Nora Chen typing");

  await customerEditor.click({ position: { x: 260, y: 90 } });
  await customer.keyboard.type("Customer identity marker. ");
  await expect(reviewer.locator(".remote-caret").filter({ hasText: "Nora Chen typing" })).toBeVisible({
    timeout: 20_000
  });
  await expect(reviewer.locator(".remote-caret")).not.toContainText("Maya Ortiz typing");

  await customer.evaluate(() => window.scrollTo(0, 0));
  await reviewer.evaluate(() => window.scrollTo(0, 0));
  await customer.mouse.move(320, 520);
  const customerPointer = reviewer.locator(".remote-pointer").filter({ hasText: "Nora Chen" });
  await expect(customerPointer).toBeVisible({
    timeout: 20_000
  });

  await customer.evaluate(() => window.scrollTo(0, 320));
  await reviewer.waitForTimeout(500);
  await expect(customerPointer).toHaveCount(0, { timeout: 20_000 });

  await reviewer.evaluate(() => window.scrollTo(0, 320));
  await reviewer.waitForTimeout(500);
  await expect(customerPointer).toBeVisible({ timeout: 20_000 });
  const alignedTop = await customerPointer
    .first()
    .evaluate((el) => el.getBoundingClientRect().top);

  expect(alignedTop).toBeGreaterThan(480);
  expect(alignedTop).toBeLessThan(560);

  await context.close();
});
