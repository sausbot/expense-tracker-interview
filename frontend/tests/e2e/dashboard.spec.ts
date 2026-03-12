/**
 * @fileoverview E2E tests for the dashboard page
 *
 * Tested scenarios:
 * - Dashboard stats cards display
 * - Correct stats after adding expenses
 * - Edit an expense from dashboard recent list
 * - Delete an expense from dashboard recent list
 * - Navigation between pages
 */

import { test, expect } from "./fixtures/fixtures";

test.describe("Dashboard", () => {
  test("shows dashboard with stats cards", async ({
    authenticatedPage: page,
  }) => {
    // Should already be on dashboard after auth
    await expect(
      page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible();

    // Stats cards
    await expect(page.getByText(/spending/i)).toBeVisible();
    await expect(page.getByText("Total Expenses")).toBeVisible();
    await expect(page.getByText("Avg per Expense")).toBeVisible();

    // Recent Expenses section
    await expect(page.getByText("Recent Expenses")).toBeVisible();
  });

  test("shows correct stats after adding expenses", async ({
    authenticatedPage: page,
  }) => {
    // Go to Expenses and create some
    await page.getByRole("link", { name: /expenses/i }).click();
    await expect(
      page.getByRole("heading", { name: /expenses/i }),
    ).toBeVisible();

    // Create expense 1
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("100.00");
    await page.locator("#description").fill("Dashboard test expense 1");
    await page.locator("#date").fill("2026-03-01");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Dashboard test expense 1")).toBeVisible({
      timeout: 5000,
    });

    // Create expense 2
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("50.00");
    await page.locator("#description").fill("Dashboard test expense 2");
    await page.locator("#date").fill("2026-03-05");
    await page.getByRole("button", { name: /create/i }).click();

    // Navigate back to dashboard
    await page.getByRole("link", { name: /dashboard/i }).click();
    await expect(
      page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible();

    // Total expenses should show 2
    await expect(page.getByText("2", { exact: true })).toBeVisible();

    // Monthly spending should show $150.00
    await expect(page.getByText("$150.00")).toBeVisible();

    // Average should show $75.00
    await expect(page.getByText("$75.00")).toBeVisible();

    // Recent expenses should list both
    await expect(page.getByText("Dashboard test expense 1")).toBeVisible();
    await expect(page.getByText("Dashboard test expense 2")).toBeVisible();
  });

  test("can edit an expense from dashboard recent list", async ({
    authenticatedPage: page,
  }) => {
    // Create an expense first
    await page.getByRole("link", { name: /expenses/i }).click();
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("35.00");
    await page.locator("#description").fill("Dashboard edit test");
    await page.locator("#date").fill("2026-03-10");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Dashboard edit test")).toBeVisible({
      timeout: 5000,
    });

    // Go to dashboard
    await page.getByRole("link", { name: /dashboard/i }).click();
    await expect(page.getByText("Dashboard edit test")).toBeVisible({
      timeout: 5000,
    });

    // Click edit on the expense in the recent list
    const expenseRow = page
      .locator("li")
      .filter({ hasText: "Dashboard edit test" });
    await expenseRow.getByTitle("Edit").click();

    // Edit modal should open
    await expect(
      page.getByRole("heading", { name: /edit expense/i }),
    ).toBeVisible();

    // Update description
    await page.locator("#description").clear();
    await page.locator("#description").fill("Dashboard edited");
    await page.getByRole("button", { name: /update/i }).click();

    // Should see updated text
    await expect(page.getByText("Dashboard edited")).toBeVisible({
      timeout: 5000,
    });
  });

  test("can delete an expense from dashboard recent list", async ({
    authenticatedPage: page,
  }) => {
    // Create an expense first
    await page.getByRole("link", { name: /expenses/i }).click();
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("20.00");
    await page.locator("#description").fill("Dashboard delete test");
    await page.locator("#date").fill("2026-03-12");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Dashboard delete test")).toBeVisible({
      timeout: 5000,
    });

    // Go to dashboard
    await page.getByRole("link", { name: /dashboard/i }).click();
    await expect(page.getByText("Dashboard delete test")).toBeVisible({
      timeout: 5000,
    });

    // Click delete on the expense
    const expenseRow = page
      .locator("li")
      .filter({ hasText: "Dashboard delete test" });
    await expenseRow.getByTitle("Delete").click();

    // Confirmation dialog
    await expect(page.getByText(/are you sure/i)).toBeVisible();
    await page
      .locator("div.z-50")
      .getByRole("button", { name: /^delete$/i })
      .click();

    // Expense should be gone
    await expect(page.getByText("Dashboard delete test")).not.toBeVisible({
      timeout: 5000,
    });
  });
});

test.describe("Dashboard - Navigation", () => {
  test("nav links work correctly", async ({ authenticatedPage: page }) => {
    // Start on dashboard
    await expect(
      page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible();

    // Navigate to Expenses
    await page.getByRole("link", { name: /expenses/i }).click();
    await expect(
      page.getByRole("heading", { name: /expenses/i }),
    ).toBeVisible();

    // Navigate to Import
    await page.getByRole("link", { name: /import/i }).click();
    await expect(
      page.getByRole("heading", { name: /import expenses/i }),
    ).toBeVisible();

    // Navigate back to Dashboard
    await page.getByRole("link", { name: /dashboard/i }).click();
    await expect(
      page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible();
  });
});
