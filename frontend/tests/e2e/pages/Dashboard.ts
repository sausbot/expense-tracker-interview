import { type Page, type Locator, expect } from "@playwright/test";
import { BasePage } from "./Base";

export class DashboardPage extends BasePage {
  readonly heading: Locator;
  readonly monthlySpendingLabel: Locator;
  readonly monthlySpendingValue: Locator;
  readonly totalExpensesLabel: Locator;
  readonly totalExpensesValue: Locator;
  readonly avgExpenseLabel: Locator;
  readonly avgExpenseValue: Locator;
  readonly recentExpensesHeading: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByTestId("dashboard-heading");
    this.monthlySpendingLabel = page.getByTestId("monthly-spending-label");
    this.monthlySpendingValue = page.getByTestId("monthly-spending-value");
    this.totalExpensesLabel = page.getByTestId("total-expenses-label");
    this.totalExpensesValue = page.getByTestId("total-expenses-value");
    this.avgExpenseLabel = page.getByTestId("avg-expense-label");
    this.avgExpenseValue = page.getByTestId("avg-expense-value");
    this.recentExpensesHeading = page.getByTestId("recent-expenses-heading");
  }

  async expectStatsCardsVisible() {
    await expect(this.monthlySpendingLabel).toBeVisible();
    await expect(this.totalExpensesLabel).toBeVisible();
    await expect(this.avgExpenseLabel).toBeVisible();
  }

  async expectStatsValues(stats: {
    totalCount: string;
    monthlySpending: string;
    avgExpense: string;
  }) {
    await expect(this.totalExpensesValue).toContainText(stats.totalCount);
    await expect(this.monthlySpendingValue).toContainText(stats.monthlySpending);
    await expect(this.avgExpenseValue).toContainText(stats.avgExpense);
  }

  getExpenseRow(description: string) {
    return this.page.locator("li").filter({ hasText: description });
  }

  async editExpense(description: string) {
    const row = this.getExpenseRow(description);
    await row.getByTestId("edit-expense-btn").click();
  }

  async deleteExpense(description: string) {
    const row = this.getExpenseRow(description);
    await row.getByTestId("delete-expense-btn").click();
  }

  async confirmDelete() {
    await expect(this.page.getByTestId("confirm-message")).toBeVisible();
    await this.page.getByTestId("confirm-action-btn").click();
  }

  async editDescription(newDescription: string) {
    await expect(this.page.getByTestId("modal-title")).toContainText(/edit expense/i);
    await this.page.getByTestId("description-input").clear();
    await this.page.getByTestId("description-input").fill(newDescription);
    await this.page.getByTestId("form-submit-btn").click();
  }
}
