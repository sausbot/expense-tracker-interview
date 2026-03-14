import { type Page, type Locator, expect } from "@playwright/test";
import { BasePage } from "./Base";

export class ExpensesPage extends BasePage {
  readonly heading: Locator;
  readonly addBtn: Locator;
  readonly searchInput: Locator;
  readonly modalTitle: Locator;
  readonly amountInput: Locator;
  readonly descriptionInput: Locator;
  readonly dateInput: Locator;
  readonly categorySelect: Locator;
  readonly formSubmitBtn: Locator;
  readonly amountError: Locator;
  readonly descriptionError: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByTestId("expenses-heading");
    this.addBtn = page.getByTestId("add-expense-btn");
    this.searchInput = page.getByTestId("search-input");
    this.modalTitle = page.getByTestId("modal-title");
    this.amountInput = page.getByTestId("amount-input");
    this.descriptionInput = page.getByTestId("description-input");
    this.dateInput = page.getByTestId("date-input");
    this.categorySelect = page.getByTestId("category-select");
    this.formSubmitBtn = page.getByTestId("form-submit-btn");
    this.amountError = page.getByTestId("amount-error");
    this.descriptionError = page.getByTestId("description-error");
  }

  async goto() {
    await this.gotoExpenses();
    await expect(this.heading).toBeVisible();
  }

  async createExpense(data: { amount: string; description: string; date: string }) {
    await this.addBtn.click();
    await this.amountInput.fill(data.amount);
    await this.descriptionInput.fill(data.description);
    await this.dateInput.fill(data.date);
    await this.formSubmitBtn.click();
  }

  async createExpenseWithCategory(data: { amount: string; description: string; date: string }) {
    await this.addBtn.click();
    await this.amountInput.fill(data.amount);
    await this.descriptionInput.fill(data.description);
    await this.dateInput.fill(data.date);
    await this.categorySelect.selectOption({ index: 0 });
    await this.formSubmitBtn.click();
  }

  getExpenseRow(description: string) {
    return this.page.locator("li").filter({ hasText: description });
  }

  async editExpense(
    oldDescription: string,
    newData: { description?: string; amount?: string },
  ) {
    const row = this.getExpenseRow(oldDescription);
    await row.getByTestId("edit-expense-btn").click();
    await expect(this.modalTitle).toContainText(/edit expense/i);
    if (newData.description) {
      await this.descriptionInput.clear();
      await this.descriptionInput.fill(newData.description);
    }
    if (newData.amount) {
      await this.amountInput.clear();
      await this.amountInput.fill(newData.amount);
    }
    await this.formSubmitBtn.click();
  }

  async deleteExpense(description: string) {
    const row = this.getExpenseRow(description);
    await row.getByTestId("delete-expense-btn").click();
  }

  async confirmDelete() {
    await expect(this.page.getByTestId("modal-title")).toContainText("Delete Expense");
    await expect(this.page.getByTestId("confirm-message")).toBeVisible();
    await this.page.getByTestId("confirm-action-btn").click();
  }

  async cancelDelete() {
    await this.page.getByTestId("confirm-cancel-btn").click();
  }

  async search(term: string) {
    await this.searchInput.fill(term);
  }

  async filterThisMonth() {
    await this.page.getByTestId("date-preset-this-month").click();
  }

  async filterCustomRange(startDate: string, endDate: string) {
    await this.page.getByTestId("date-preset-custom").click();
    await expect(this.page.getByTestId("start-date-input")).toBeVisible();
    await this.page.getByTestId("start-date-input").fill(startDate);
    await this.page.getByTestId("end-date-input").fill(endDate);
  }

  async submitEmptyForm() {
    await this.addBtn.click();
    await expect(this.modalTitle).toContainText(/add expense/i);
    await this.dateInput.fill("");
    await this.formSubmitBtn.click();
  }

  async expectExpenseVisible(text: string) {
    await expect(this.page.getByText(text)).toBeVisible();
  }

  async expectExpenseNotVisible(text: string) {
    await expect(this.page.getByText(text)).not.toBeVisible();
  }

  async expectExpenseDescriptionVisible(text: string) {
    await expect(
      this.page.getByTestId("expense-description").filter({ hasText: text }),
    ).toBeVisible();
  }

  async expectExpenseDescriptionNotVisible(text: string) {
    await expect(
      this.page.getByTestId("expense-description").filter({ hasText: text }),
    ).not.toBeVisible();
  }

  async expectModalClosed() {
    await expect(this.modalTitle).not.toBeVisible();
  }
}
