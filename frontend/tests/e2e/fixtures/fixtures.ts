import { test as base, expect, type Page } from "@playwright/test";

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

  await page.goto("/");
  // Should land on login since not authenticated
  await expect(page.getByTestId("auth-heading")).toBeVisible();

  // Switch to register mode via the toggle link
  await page.getByTestId("auth-toggle-btn").click();
  await expect(page.getByTestId("auth-heading")).toContainText(
    /create your account/i,
  );

  // Fill registration form
  await page.getByTestId("email-input").fill(user.email);
  await page.getByTestId("password-input").fill(user.password);

  // Submit — the submit button text is "Register" in register mode
  await page.getByTestId("auth-submit-btn").click();

  // Wait for dashboard to load
  await expect(page.getByTestId("dashboard-heading")).toBeVisible({
    timeout: 10000,
  });

  return user;
}

/**
 * Log in with existing credentials.
 */
async function login(page: Page, email: string, password: string) {
  await page.goto("/");
  await expect(page.getByTestId("email-input")).toBeVisible({
    timeout: 10000,
  });

  await page.getByTestId("email-input").fill(email);
  await page.getByTestId("password-input").fill(password);
  await page.getByTestId("auth-submit-btn").click();

  await expect(page.getByTestId("dashboard-heading")).toBeVisible({
    timeout: 10000,
  });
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
    const user = await registerAndLogin(page);
    await use(page);
  },
});

export { expect, registerAndLogin, login, generateTestUser };
