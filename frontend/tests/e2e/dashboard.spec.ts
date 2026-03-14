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
import {
  FILTER_EXPENSES,
  EDIT_EXPENSE,
  DELETE_EXPENSE,
  DASHBOARD_STATS,
} from "./fixtures/data/expense_data";

test.describe("Dashboard", () => {
  test("shows dashboard with stats cards", async ({
    authenticatedPage: page,
  }) => {
    // Should already be on dashboard after auth
    await expect(page.getByTestId("dashboard-heading")).toBeVisible();

    // Stats cards
    await expect(page.getByTestId("monthly-spending-label")).toBeVisible();
    await expect(page.getByTestId("total-expenses-label")).toBeVisible();
    await expect(page.getByTestId("avg-expense-label")).toBeVisible();

    // Recent Expenses section
    await expect(page.getByTestId("recent-expenses-heading")).toBeVisible();
  });

  test("shows correct stats after adding expenses", async ({
    authenticatedPage: page,
  }) => {
    // Go to Expenses and create some
    await page.getByTestId("nav-expenses").click();
    await expect(page.getByTestId("expenses-heading")).toBeVisible();

    // Create expense 1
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

    // Create expense 2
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

    // Navigate back to dashboard
    await page.getByTestId("nav-dashboard").click();
    await expect(page.getByTestId("dashboard-heading")).toBeVisible();

    // Total expenses count
    await expect(page.getByTestId("total-expenses-value")).toContainText(
      DASHBOARD_STATS.totalCount,
    );

    // Monthly spending total
    await expect(page.getByTestId("monthly-spending-value")).toContainText(
      DASHBOARD_STATS.monthlySpending,
    );

    // Average expense
    await expect(page.getByTestId("avg-expense-value")).toContainText(
      DASHBOARD_STATS.avgExpense,
    );

    // Recent expenses should list both
    await expect(
      page.getByText(FILTER_EXPENSES.groceryExpense.description),
    ).toBeVisible();
    await expect(
      page.getByText(FILTER_EXPENSES.coffeeExpense.description),
    ).toBeVisible();
  });

  test("can edit an expense from dashboard recent list", async ({
    authenticatedPage: page,
  }) => {
    // Create an expense first
    await page.getByTestId("nav-expenses").click();
    await page.getByTestId("add-expense-btn").click();
    await page.getByTestId("amount-input").fill(EDIT_EXPENSE.amount);
    await page.getByTestId("description-input").fill(EDIT_EXPENSE.description);
    await page.getByTestId("date-input").fill(EDIT_EXPENSE.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(page.getByText(EDIT_EXPENSE.description)).toBeVisible();

    // Go to dashboard
    await page.getByTestId("nav-dashboard").click();
    await expect(page.getByText(EDIT_EXPENSE.description)).toBeVisible();

    // Click edit on the expense in the recent list
    const expenseRow = page
      .locator("li")
      .filter({ hasText: EDIT_EXPENSE.description });
    await expenseRow.getByTestId("edit-expense-btn").click();

    // Edit modal should open
    await expect(page.getByTestId("modal-title")).toContainText(
      /edit expense/i,
    );

    // Update description
    await page.getByTestId("description-input").clear();
    await page
      .getByTestId("description-input")
      .fill(EDIT_EXPENSE.updated.description);
    await page.getByTestId("form-submit-btn").click();

    // Should see updated text
    await expect(
      page.getByText(EDIT_EXPENSE.updated.description),
    ).toBeVisible();
  });

  test("can delete an expense from dashboard recent list", async ({
    authenticatedPage: page,
  }) => {
    // Create an expense first
    await page.getByTestId("nav-expenses").click();
    await page.getByTestId("add-expense-btn").click();
    await page.getByTestId("amount-input").fill(DELETE_EXPENSE.amount);
    await page
      .getByTestId("description-input")
      .fill(DELETE_EXPENSE.description);
    await page.getByTestId("date-input").fill(DELETE_EXPENSE.date);
    await page.getByTestId("form-submit-btn").click();
    await expect(page.getByText(DELETE_EXPENSE.description)).toBeVisible();

    // Go to dashboard
    await page.getByTestId("nav-dashboard").click();
    await expect(page.getByText(DELETE_EXPENSE.description)).toBeVisible();

    // Click delete on the expense
    const expenseRow = page
      .locator("li")
      .filter({ hasText: DELETE_EXPENSE.description });
    await expenseRow.getByTestId("delete-expense-btn").click();

    // Confirmation dialog
    await expect(page.getByTestId("confirm-message")).toBeVisible();
    await page.getByTestId("confirm-action-btn").click();

    // Expense should be gone
    await expect(page.getByText(DELETE_EXPENSE.description)).not.toBeVisible();
  });
});

test.describe("Dashboard - Navigation", () => {
  test("nav links work correctly", async ({ authenticatedPage: page }) => {
    // Start on dashboard
    await expect(page.getByTestId("dashboard-heading")).toBeVisible();

    // Navigate to Expenses
    await page.getByTestId("nav-expenses").click();
    await expect(page.getByTestId("expenses-heading")).toBeVisible();

    // Navigate to Import
    await page.getByTestId("nav-import").click();
    await expect(page.getByTestId("import-heading")).toBeVisible();

    // Navigate back to Dashboard
    await page.getByTestId("nav-dashboard").click();
    await expect(page.getByTestId("dashboard-heading")).toBeVisible();
  });
});
