import { type Page, type Locator, expect } from "@playwright/test";
import { BasePage } from "./Base";

export class LoginPage extends BasePage {
  readonly heading: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitBtn: Locator;
  readonly toggleBtn: Locator;
  readonly authError: Locator;
  readonly demoInfo: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByTestId("auth-heading");
    this.emailInput = page.getByTestId("email-input");
    this.passwordInput = page.getByTestId("password-input");
    this.submitBtn = page.getByTestId("auth-submit-btn");
    this.toggleBtn = page.getByTestId("auth-toggle-btn");
    this.authError = page.getByTestId("auth-error");
    this.demoInfo = page.getByTestId("demo-info");
  }

  async goto() {
    await this.page.goto("/");
  }

  async switchToRegister() {
    await this.toggleBtn.click();
    await expect(this.heading).toContainText(/create your account/i);
  }

  async register(email: string, password: string) {
    await this.switchToRegister();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitBtn.click();
  }

  async login(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitBtn.click();
  }
}
