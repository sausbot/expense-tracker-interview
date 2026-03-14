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
import {
  NEW_EXPENSE,
  EDIT_EXPENSE,
  DELETE_EXPENSE,
  KEEP_EXPENSE,
  FILTER_EXPENSES,
} from "./fixtures/data/expense_data";

test.describe("Expenses Page", () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    await authenticatedPage.getByTestId("nav-expenses").click();
    await expect(
      authenticatedPage.getByTestId("expenses-heading"),
    ).toBeVisible();
  });

  test("shows expenses page with add button and filters", async ({
    authenticatedPage: page,
  }) => {
    await expect(page.getByTestId("add-expense-btn")).toBeVisible();
    await expect(page.getByTestId("search-input")).toBeVisible();
    await expect(page.getByTestId("date-range-label")).toBeVisible();

    // Date filter presets
    await expect(page.getByTestId("date-preset-all")).toBeVisible();
    await expect(page.getByTestId("date-preset-this-month")).toBeVisible();
    await expect(page.getByTestId("date-preset-last-month")).toBeVisible();
  });

  test("can create a new expense", async ({ authenticatedPage: page }) => {
    await page.getByTestId("add-expense-btn").click();

    // Modal should open with "Add Expense" title
    await expect(page.getByTestId("modal-title")).toContainText(/add expense/i);

    // Fill the expense form
    await page.getByTestId("amount-input").fill(NEW_EXPENSE.amount);
    await page.getByTestId("description-input").fill(NEW_EXPENSE.description);
    await page.getByTestId("date-input").fill(NEW_EXPENSE.date);

    // Select a category (first available)
    const categorySelect = page.getByTestId("category-select");
    await categorySelect.selectOption({ index: 0 });

    // Submit
    await page.getByTestId("form-submit-btn").click();

    // Modal should close
    await expect(page.getByTestId("modal-title")).not.toBeVisible();

    // Expense should appear in the list
    await expect(page.getByText(NEW_EXPENSE.description)).toBeVisible();
    await expect(page.getByText(NEW_EXPENSE.displayAmount)).toBeVisible();
    await expect(page.getByText(NEW_EXPENSE.displayDate)).toBeVisible();
    await expect(page.getByText(NEW_EXPENSE.category)).toBeVisible();
  });

  test("validates required fields on create", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("add-expense-btn").click();
    await expect(page.getByTestId("modal-title")).toContainText(/add expense/i);

    // Clear the date field and submit with empty form
    await page.getByTestId("date-input").fill("");
    await page.getByTestId("form-submit-btn").click();

    // Should show validation errors
    await expect(page.getByTestId("amount-error")).toBeVisible();
    await expect(page.getByTestId("description-error")).toBeVisible();
  });

  test("can edit an existing expense", async ({ authenticatedPage: page }) => {
    // First create an expense
    await page.getByTestId("add-expense-btn").click();
    await page.getByTestId("amount-input").fill(EDIT_EXPENSE.amount);
    await page.getByTestId("description-input").fill(EDIT_EXPENSE.description);
    await page.getByTestId("date-input").fill(EDIT_EXPENSE.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(page.getByText(EDIT_EXPENSE.description)).toBeVisible();

    // Click edit on the expense (pencil icon button)
    const expenseRow = page
      .locator("li")
      .filter({ hasText: EDIT_EXPENSE.description });
    await expenseRow.getByTestId("edit-expense-btn").click();

    // Modal should open with "Edit Expense" title
    await expect(page.getByTestId("modal-title")).toContainText(
      /edit expense/i,
    );

    // Update the description
    await page.getByTestId("description-input").clear();
    await page
      .getByTestId("description-input")
      .fill(EDIT_EXPENSE.updated.description);
    await page.getByTestId("amount-input").clear();
    await page.getByTestId("amount-input").fill(EDIT_EXPENSE.updated.amount);

    // Submit
    await page.getByTestId("form-submit-btn").click();

    // Modal should close and updated values should show
    await expect(page.getByTestId("modal-title")).not.toBeVisible();
    await expect(
      page.getByText(EDIT_EXPENSE.updated.description),
    ).toBeVisible();
    await expect(
      page.getByText(EDIT_EXPENSE.updated.displayAmount),
    ).toBeVisible();
  });

  test("can delete an expense with confirmation", async ({
    authenticatedPage: page,
  }) => {
    // First create an expense
    await page.getByTestId("add-expense-btn").click();
    await page.getByTestId("amount-input").fill(DELETE_EXPENSE.amount);
    await page
      .getByTestId("description-input")
      .fill(DELETE_EXPENSE.description);
    await page.getByTestId("date-input").fill(DELETE_EXPENSE.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(page.getByText(DELETE_EXPENSE.description)).toBeVisible();

    // Click delete on the expense
    const expenseRow = page
      .locator("li")
      .filter({ hasText: DELETE_EXPENSE.description });
    await expenseRow.getByTestId("delete-expense-btn").click();

    // Confirmation dialog should appear
    await expect(page.getByTestId("modal-title")).toContainText(
      "Delete Expense",
    );
    await expect(page.getByTestId("confirm-message")).toBeVisible();

    // Confirm deletion
    await page.getByTestId("confirm-action-btn").click();

    // Expense should disappear from the list
    await expect(page.getByText(DELETE_EXPENSE.description)).not.toBeVisible();
  });

  test("can cancel delete confirmation", async ({
    authenticatedPage: page,
  }) => {
    // Create an expense
    await page.getByTestId("add-expense-btn").click();
    await page.getByTestId("amount-input").fill(KEEP_EXPENSE.amount);
    await page.getByTestId("description-input").fill(KEEP_EXPENSE.description);
    await page.getByTestId("date-input").fill(KEEP_EXPENSE.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(page.getByText(KEEP_EXPENSE.description)).toBeVisible();

    // Click delete
    const expenseRow = page
      .locator("li")
      .filter({ hasText: KEEP_EXPENSE.description });
    await expenseRow.getByTestId("delete-expense-btn").click();

    // Cancel the confirmation
    await page.getByTestId("confirm-cancel-btn").click();

    // Expense should still be there
    await expect(page.getByText(KEEP_EXPENSE.description)).toBeVisible();
  });
});

test.describe("Expenses - Search & Filtering", () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    // Create a few expenses for filtering
    await page.getByTestId("nav-expenses").click();
    await expect(page.getByTestId("expenses-heading")).toBeVisible();

    // Create expense 1: this month
    await page.getByTestId("add-expense-btn").click();
    await page
      .getByTestId("amount-input")
      .fill(FILTER_EXPENSES.groceryExpense.amount);
    await page
      .getByTestId("description-input")
      .fill(FILTER_EXPENSES.groceryExpense.description);
    await page
      .getByTestId("date-input")
      .fill(FILTER_EXPENSES.groceryExpense.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(
      page.getByText(FILTER_EXPENSES.groceryExpense.description),
    ).toBeVisible();

    // Create expense 2: this month
    await page.getByTestId("add-expense-btn").click();
    await page
      .getByTestId("amount-input")
      .fill(FILTER_EXPENSES.coffeeExpense.amount);
    await page
      .getByTestId("description-input")
      .fill(FILTER_EXPENSES.coffeeExpense.description);
    await page
      .getByTestId("date-input")
      .fill(FILTER_EXPENSES.coffeeExpense.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(
      page.getByText(FILTER_EXPENSES.coffeeExpense.description),
    ).toBeVisible();

    // Create expense 3: different month
    await page.getByTestId("add-expense-btn").click();
    await page
      .getByTestId("amount-input")
      .fill(FILTER_EXPENSES.oldExpense.amount);
    await page
      .getByTestId("description-input")
      .fill(FILTER_EXPENSES.oldExpense.description);
    await page.getByTestId("date-input").fill(FILTER_EXPENSES.oldExpense.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(
      page.getByText(FILTER_EXPENSES.oldExpense.description),
    ).toBeVisible();
  });

  test("can search expenses by description", async ({
    authenticatedPage: page,
  }) => {
    // Type in search box
    await page.getByTestId("search-input").fill("grocery");

    // Should show matching expense
    await expect(
      page.getByText(FILTER_EXPENSES.groceryExpense.description),
    ).toBeVisible();

    // Should not show non-matching expense
    await expect(
      page.getByText(FILTER_EXPENSES.coffeeExpense.description),
    ).not.toBeVisible();
  });

  test("can filter by This Month preset", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("date-preset-this-month").click();

    // Should show this month's expenses
    await expect(
      page.getByText(FILTER_EXPENSES.groceryExpense.description),
    ).toBeVisible();
    await expect(
      page.getByText(FILTER_EXPENSES.coffeeExpense.description),
    ).toBeVisible();

    // Should not show old purchase (Jan 2025)
    await expect(
      page.getByText(FILTER_EXPENSES.oldExpense.description),
    ).not.toBeVisible();
  });

  test("can use custom date range filter", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("date-preset-custom").click();

    // Custom date inputs should appear
    await expect(page.getByTestId("start-date-input")).toBeVisible();
    await expect(page.getByTestId("end-date-input")).toBeVisible();

    // Set a range that includes only the old purchase
    await page.getByTestId("start-date-input").fill("2025-01-01");
    await page.getByTestId("end-date-input").fill("2025-01-31");

    // Should show only old purchase
    await expect(
      page.getByText(FILTER_EXPENSES.oldExpense.description),
    ).toBeVisible();
    await expect(
      page.getByText(FILTER_EXPENSES.groceryExpense.description),
    ).not.toBeVisible();
  });
});
