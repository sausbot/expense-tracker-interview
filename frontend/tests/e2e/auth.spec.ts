/**
 * @fileoverview E2E tests for authentication flows
 *
 * Tested scenarios:
 * - Registration (new account, duplicate email error)
 * - Login (valid credentials, wrong password, demo account info)
 * - Logout (returns to login page)
 * - Route protection (unauthenticated redirect)
 */

import {
  expect,
  registerAndLogin,
  login,
  generateTestUser,
} from "./fixtures/fixtures";
import { test as base } from "@playwright/test";
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";

base.describe("Authentication - Registration", () => {
  base("can register a new account and land on dashboard", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const dashboard = new DashboardPage(page);
    const user = generateTestUser();

    await loginPage.goto();
    await expect(loginPage.heading).toBeVisible();
    await loginPage.register(user.email, user.password);

    await expect(dashboard.heading).toBeVisible();
    await expect(page.getByTestId("app-name")).toBeVisible();
    await expect(dashboard.navDashboard).toBeVisible();
    await expect(dashboard.navExpenses).toBeVisible();
    await expect(dashboard.navImport).toBeVisible();
    await expect(dashboard.logoutBtn).toBeVisible();
  });

  base("shows error when registering with existing email", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const user = await registerAndLogin(page);

    await loginPage.logout();
    await expect(loginPage.heading).toBeVisible();

    await loginPage.register(user.email, user.password);
    await expect(loginPage.authError).toBeVisible();
  });
});

base.describe("Authentication - Login", () => {
  base("can login with valid credentials", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const dashboard = new DashboardPage(page);
    const user = await registerAndLogin(page);

    await loginPage.logout();
    await expect(loginPage.heading).toBeVisible();

    await login(page, user.email, user.password);
    await expect(dashboard.heading).toBeVisible();
  });

  base("shows error with wrong password", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const user = await registerAndLogin(page);

    await loginPage.logout();
    await expect(loginPage.heading).toBeVisible();

    await loginPage.login(user.email, "wrongpassword");
    await expect(loginPage.authError).toBeVisible();
  });

  base("login page shows demo account info", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await expect(loginPage.demoInfo).toBeVisible();
  });
});

base.describe("Authentication - Logout", () => {
  base("logout returns to login page", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const dashboard = new DashboardPage(page);
    await registerAndLogin(page);

    await expect(dashboard.heading).toBeVisible();
    await loginPage.logout();

    await expect(loginPage.heading).toBeVisible();
    await expect(dashboard.navDashboard).not.toBeVisible();
  });
});

base.describe("Authentication - Route Protection", () => {
  base(
    "unauthenticated user sees login page on all routes",
    async ({ page }) => {
      const loginPage = new LoginPage(page);

      await page.goto("/expenses");
      await expect(loginPage.heading).toBeVisible();

      await page.goto("/import");
      await expect(loginPage.heading).toBeVisible();

      await page.goto("/");
      await expect(loginPage.heading).toBeVisible();
    },
  );
});
