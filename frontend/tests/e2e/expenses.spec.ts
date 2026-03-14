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
import { ExpensesPage } from "./pages/Expenses";

test.describe("Expenses Page", () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);
    await expenses.goto();
  });

  test("shows expenses page with add button and filters", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expect(expenses.addBtn).toBeVisible();
    await expect(expenses.searchInput).toBeVisible();
    await expect(page.getByTestId("date-range-label")).toBeVisible();
    await expect(page.getByTestId("date-preset-all")).toBeVisible();
    await expect(page.getByTestId("date-preset-this-month")).toBeVisible();
    await expect(page.getByTestId("date-preset-last-month")).toBeVisible();
  });

  test("can create a new expense", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.createExpenseWithCategory(NEW_EXPENSE);

    await expenses.expectModalClosed();
    await expenses.expectExpenseVisible(NEW_EXPENSE.description);
    await expenses.expectExpenseVisible(NEW_EXPENSE.displayAmount);
    await expenses.expectExpenseVisible(NEW_EXPENSE.displayDate);
    await expenses.expectExpenseVisible(NEW_EXPENSE.category);
  });

  test("validates required fields on create", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.submitEmptyForm();

    await expect(expenses.amountError).toBeVisible();
    await expect(expenses.descriptionError).toBeVisible();
  });

  test("can edit an existing expense", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.createExpense(EDIT_EXPENSE);
    await expenses.expectExpenseVisible(EDIT_EXPENSE.description);

    await expenses.editExpense(EDIT_EXPENSE.description, EDIT_EXPENSE.updated);

    await expenses.expectModalClosed();
    await expenses.expectExpenseVisible(EDIT_EXPENSE.updated.description);
    await expenses.expectExpenseVisible(EDIT_EXPENSE.updated.displayAmount);
    await expenses.expectExpenseVisible(EDIT_EXPENSE.displayDate);
    await expenses.expectExpenseVisible(EDIT_EXPENSE.category);
  });

  test("can delete an expense with confirmation", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.createExpense(DELETE_EXPENSE);
    await expenses.expectExpenseVisible(DELETE_EXPENSE.description);

    await expenses.deleteExpense(DELETE_EXPENSE.description);
    await expenses.confirmDelete();

    await expenses.expectExpenseNotVisible(DELETE_EXPENSE.description);
  });

  test("can cancel delete confirmation", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.createExpense(KEEP_EXPENSE);
    await expenses.expectExpenseVisible(KEEP_EXPENSE.description);

    await expenses.deleteExpense(KEEP_EXPENSE.description);
    await expenses.cancelDelete();

    await expenses.expectExpenseVisible(KEEP_EXPENSE.description);
  });
});

test.describe("Expenses - Search & Filtering", () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);
    await expenses.goto();

    await expenses.createExpense(FILTER_EXPENSES.groceryExpense);
    await expenses.expectExpenseVisible(FILTER_EXPENSES.groceryExpense.description);

    await expenses.createExpense(FILTER_EXPENSES.coffeeExpense);
    await expenses.expectExpenseVisible(FILTER_EXPENSES.coffeeExpense.description);

    await expenses.createExpense(FILTER_EXPENSES.oldExpense);
    await expenses.expectExpenseVisible(FILTER_EXPENSES.oldExpense.description);
  });

  test("can search expenses by description", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.search("grocery");

    await expenses.expectExpenseVisible(FILTER_EXPENSES.groceryExpense.description);
    await expenses.expectExpenseNotVisible(FILTER_EXPENSES.coffeeExpense.description);
  });

  test("can filter by This Month preset", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.filterThisMonth();

    await expenses.expectExpenseVisible(FILTER_EXPENSES.groceryExpense.description);
    await expenses.expectExpenseVisible(FILTER_EXPENSES.coffeeExpense.description);
    await expenses.expectExpenseNotVisible(FILTER_EXPENSES.oldExpense.description);
  });

  test("can use custom date range filter", async ({ authenticatedPage: page }) => {
    const expenses = new ExpensesPage(page);

    await expenses.filterCustomRange("2025-01-01", "2025-01-31");

    await expenses.expectExpenseVisible(FILTER_EXPENSES.oldExpense.description);
    await expenses.expectExpenseNotVisible(FILTER_EXPENSES.groceryExpense.description);
  });
});
