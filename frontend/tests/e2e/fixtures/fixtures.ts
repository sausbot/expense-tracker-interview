import { test as base, expect, type Page } from "@playwright/test";
import { LoginPage } from "../pages/Login";

/**
 * Generate a unique test user for each test run to avoid collisions.
 */
function generateTestUser() {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return {
    email: `test-${id}@example.com`,
    password: "TestPass123!",
  };
}

/**
 * Register and log in a new user, returning the authenticated page.
 */
async function registerAndLogin(page: Page) {
  const user = generateTestUser();
  const loginPage = new LoginPage(page);

  await loginPage.goto();
  await expect(loginPage.heading).toBeVisible();
  await loginPage.register(user.email, user.password);
  await expect(page.getByTestId("dashboard-heading")).toBeVisible();

  return user;
}

/**
 * Log in with existing credentials.
 */
async function login(page: Page, email: string, password: string) {
  const loginPage = new LoginPage(page);

  await loginPage.goto();
  await expect(loginPage.emailInput).toBeVisible();
  await loginPage.login(email, password);
  await expect(page.getByTestId("dashboard-heading")).toBeVisible();
}

/**
 * Extended test fixture that provides an authenticated page and test user.
 */
export const test = base.extend<{
  authenticatedPage: Page;
  testUser: { email: string; password: string };
}>({
  testUser: async ({}, use) => {
    const user = generateTestUser();
    await use(user);
  },

  authenticatedPage: async ({ page }, use) => {
    await registerAndLogin(page);
    await use(page);
  },
});

export { expect, registerAndLogin, login, generateTestUser };
