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
import { FILTER_EXPENSES, EDIT_EXPENSE, DELETE_EXPENSE, DASHBOARD_STATS } from "./fixtures/data/expense_data";
import { DashboardPage } from "./pages/Dashboard";
import { ExpensesPage } from "./pages/Expenses";

test.describe("Dashboard", () => {
  test("shows dashboard with stats cards", async ({ authenticatedPage: page }) => {
    const dashboard = new DashboardPage(page);

    await expect(dashboard.heading).toBeVisible();
    await dashboard.expectStatsCardsVisible();
    await expect(dashboard.recentExpensesHeading).toBeVisible();
  });

  test("shows correct stats after adding expenses", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);
    const dashboard = new DashboardPage(page);

    await expenses.goto();

    await expenses.createExpense(FILTER_EXPENSES.groceryExpense);
    await expenses.expectExpenseVisible(FILTER_EXPENSES.groceryExpense.description);

    await expenses.createExpense(FILTER_EXPENSES.coffeeExpense);

    await dashboard.gotoDashboard();
    await expect(dashboard.heading).toBeVisible();

    await dashboard.expectStatsValues(DASHBOARD_STATS);

    await expenses.expectExpenseVisible(FILTER_EXPENSES.groceryExpense.description);
    await expenses.expectExpenseVisible(FILTER_EXPENSES.coffeeExpense.description);
  });

  test("can edit an expense from dashboard recent list", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);
    const dashboard = new DashboardPage(page);

    await expenses.goto();
    await expenses.createExpense(EDIT_EXPENSE);
    await expenses.expectExpenseVisible(EDIT_EXPENSE.description);

    await dashboard.gotoDashboard();
    await expenses.expectExpenseVisible(EDIT_EXPENSE.description);

    await dashboard.editExpense(EDIT_EXPENSE.description);
    await dashboard.editDescription(EDIT_EXPENSE.updated.description);

    await expenses.expectExpenseVisible(EDIT_EXPENSE.updated.description);
  });

  test("can delete an expense from dashboard recent list", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);
    const dashboard = new DashboardPage(page);

    await expenses.goto();
    await expenses.createExpense(DELETE_EXPENSE);
    await expenses.expectExpenseVisible(DELETE_EXPENSE.description);

    await dashboard.gotoDashboard();
    await expenses.expectExpenseVisible(DELETE_EXPENSE.description);

    await dashboard.deleteExpense(DELETE_EXPENSE.description);
    await dashboard.confirmDelete();

    await expenses.expectExpenseNotVisible(DELETE_EXPENSE.description);
  });
});

test.describe("Dashboard - Navigation", () => {
  test("nav links work correctly", async ({ authenticatedPage: page }) => {
    const dashboard = new DashboardPage(page);
    const expenses = new ExpensesPage(page);

    await expect(dashboard.heading).toBeVisible();

    await dashboard.gotoExpenses();
    await expect(expenses.heading).toBeVisible();

    await expenses.gotoImport();
    await expect(page.getByTestId("import-heading")).toBeVisible();

    await dashboard.gotoDashboard();
    await expect(dashboard.heading).toBeVisible();
  });
});
