/**
 * @fileoverview E2E tests for the expenses page
 *
 * Tested scenarios:
 * - Expenses page layout (add button, filters)
 * - Create a new expense
 * - Validate required fields on create
 * - Edit an existing expense
 * - Delete an expense with confirmation
 * - Cancel delete confirmation
 * - Search expenses by description
 * - Filter by This Month preset
 * - Custom date range filter
 */
import { test, expect } from "./fixtures/fixtures";

test.describe("Expenses Page", () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    await authenticatedPage.getByRole("link", { name: /expenses/i }).click();
    await expect(
      authenticatedPage.getByRole("heading", { name: /expenses/i }),
    ).toBeVisible();
  });

  test("shows expenses page with add button and filters", async ({
    authenticatedPage: page,
  }) => {
    await expect(
      page.getByRole("button", { name: /add expense/i }),
    ).toBeVisible();
    await expect(page.getByPlaceholder(/search expenses/i)).toBeVisible();
    await expect(page.getByText("Date Range")).toBeVisible();

    // Date filter presets
    await expect(page.getByRole("button", { name: "All Time" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "This Month" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Last Month" }),
    ).toBeVisible();
  });

  test("can create a new expense", async ({ authenticatedPage: page }) => {
    await page.getByRole("button", { name: /add expense/i }).click();

    // Modal should open with "Add Expense" title
    await expect(
      page.getByRole("heading", { name: /add expense/i }),
    ).toBeVisible();

    // Fill the expense form
    await page.locator("#amount").fill("42.50");
    await page.locator("#description").fill("Test lunch expense");
    await page.locator("#date").fill("2025-06-15");

    // Select a category (first available)
    const categorySelect = page.locator("#category");
    await categorySelect.selectOption({ index: 0 });

    // Submit
    await page.getByRole("button", { name: /create/i }).click();

    // Modal should close
    await expect(
      page.getByRole("heading", { name: /add expense/i }),
    ).not.toBeVisible({ timeout: 5000 });

    // Expense should appear in the list
    await expect(page.getByText("Test lunch expense")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText("$42.50")).toBeVisible();
  });

  test("validates required fields on create", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("button", { name: /add expense/i }).click();
    await expect(
      page.getByRole("heading", { name: /add expense/i }),
    ).toBeVisible();

    // Clear the date field and submit with empty form
    await page.locator("#date").fill("");
    await page.getByRole("button", { name: /create/i }).click();

    // Should show validation errors
    await expect(page.getByText("Amount must be greater than 0")).toBeVisible();
    await expect(page.getByText("Description is required")).toBeVisible();
  });

  test("can edit an existing expense", async ({ authenticatedPage: page }) => {
    // First create an expense
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("25.00");
    await page.locator("#description").fill("Expense to edit");
    await page.locator("#date").fill("2025-06-10");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Expense to edit")).toBeVisible({
      timeout: 5000,
    });

    // Click edit on the expense (pencil icon button)
    const expenseRow = page
      .locator("li")
      .filter({ hasText: "Expense to edit" });
    await expenseRow.getByTitle("Edit").click();

    // Modal should open with "Edit Expense" title
    await expect(
      page.getByRole("heading", { name: /edit expense/i }),
    ).toBeVisible();

    // Update the description
    await page.locator("#description").clear();
    await page.locator("#description").fill("Updated expense name");
    await page.locator("#amount").clear();
    await page.locator("#amount").fill("30.00");

    // Submit
    await page.getByRole("button", { name: /update/i }).click();

    // Modal should close and updated values should show
    await expect(
      page.getByRole("heading", { name: /edit expense/i }),
    ).not.toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Updated expense name")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText("$30.00")).toBeVisible();
  });

  test("can delete an expense with confirmation", async ({
    authenticatedPage: page,
  }) => {
    // First create an expense
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("15.00");
    await page.locator("#description").fill("Expense to delete");
    await page.locator("#date").fill("2025-06-20");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Expense to delete")).toBeVisible({
      timeout: 5000,
    });

    // Click delete on the expense
    const expenseRow = page
      .locator("li")
      .filter({ hasText: "Expense to delete" });
    await expenseRow.getByTitle("Delete").click();

    // Confirmation dialog should appear
    await expect(page.getByText("Delete Expense")).toBeVisible();
    await expect(page.getByText(/are you sure/i)).toBeVisible();

    // Confirm deletion
    await page
      .locator("div.z-50")
      .getByRole("button", { name: /^delete$/i })
      .click();

    // Expense should disappear from the list
    await expect(page.getByText("Expense to delete")).not.toBeVisible({
      timeout: 5000,
    });
  });

  test("can cancel delete confirmation", async ({
    authenticatedPage: page,
  }) => {
    // Create an expense
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("10.00");
    await page.locator("#description").fill("Keep this expense");
    await page.locator("#date").fill("2025-06-25");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Keep this expense")).toBeVisible({
      timeout: 5000,
    });

    // Click delete
    const expenseRow = page
      .locator("li")
      .filter({ hasText: "Keep this expense" });
    await expenseRow.getByTitle("Delete").click();

    // Cancel the confirmation
    await page.getByRole("button", { name: /cancel/i }).click();

    // Expense should still be there
    await expect(page.getByText("Keep this expense")).toBeVisible();
  });
});

test.describe("Expenses - Search & Filtering", () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    // Create a few expenses for filtering
    await page.getByRole("link", { name: /expenses/i }).click();
    await expect(
      page.getByRole("heading", { name: /expenses/i }),
    ).toBeVisible();

    // Create expense 1: this month
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("100.00");
    await page.locator("#description").fill("Searchable grocery run");
    await page.locator("#date").fill("2026-03-05");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Searchable grocery run")).toBeVisible({
      timeout: 5000,
    });

    // Create expense 2: this month
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("50.00");
    await page.locator("#description").fill("Coffee meeting");
    await page.locator("#date").fill("2026-03-10");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Coffee meeting")).toBeVisible({
      timeout: 5000,
    });

    // Create expense 3: different month
    await page.getByRole("button", { name: /add expense/i }).click();
    await page.locator("#amount").fill("200.00");
    await page.locator("#description").fill("Old purchase");
    await page.locator("#date").fill("2025-01-15");
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page.getByText("Old purchase")).toBeVisible({ timeout: 5000 });
  });

  test("can search expenses by description", async ({
    authenticatedPage: page,
  }) => {
    // Type in search box
    await page.getByPlaceholder(/search expenses/i).fill("grocery");

    // Should show matching expense
    await expect(page.getByText("Searchable grocery run")).toBeVisible({
      timeout: 5000,
    });

    // Should not show non-matching expense
    await expect(page.getByText("Coffee meeting")).not.toBeVisible();
  });

  test("can filter by This Month preset", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("button", { name: "This Month" }).click();

    // Should show this month's expenses
    await expect(page.getByText("Searchable grocery run")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText("Coffee meeting")).toBeVisible();

    // Should not show old purchase (Jan 2025)
    await expect(page.getByText("Old purchase")).not.toBeVisible();
  });

  test("can use custom date range filter", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("button", { name: "Custom" }).click();

    // Custom date inputs should appear
    await expect(page.locator("#startDate")).toBeVisible();
    await expect(page.locator("#endDate")).toBeVisible();

    // Set a range that includes only the old purchase
    await page.locator("#startDate").fill("2025-01-01");
    await page.locator("#endDate").fill("2025-01-31");

    // Should show only old purchase
    await expect(page.getByText("Old purchase")).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Searchable grocery run")).not.toBeVisible();
  });
});
