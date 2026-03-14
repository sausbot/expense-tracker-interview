import { type Page, type Locator } from "@playwright/test";

export class BasePage {
  readonly page: Page;
  readonly navDashboard: Locator;
  readonly navExpenses: Locator;
  readonly navImport: Locator;
  readonly logoutBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.navDashboard = page.getByTestId("nav-dashboard");
    this.navExpenses = page.getByTestId("nav-expenses");
    this.navImport = page.getByTestId("nav-import");
    this.logoutBtn = page.getByTestId("logout-btn");
  }

  async gotoDashboard() {
    await this.navDashboard.click();
  }

  async gotoExpenses() {
    await this.navExpenses.click();
  }

  async gotoImport() {
    await this.navImport.click();
  }

  async logout() {
    await this.logoutBtn.click();
  }
}
