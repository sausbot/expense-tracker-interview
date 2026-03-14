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

base.describe("Authentication - Registration", () => {
  base("can register a new account and land on dashboard", async ({ page }) => {
    const user = generateTestUser();

    await page.goto("/");
    await expect(page.getByTestId("auth-heading")).toBeVisible();

    // Switch to register
    await page.getByTestId("auth-toggle-btn").click();
    await expect(page.getByTestId("auth-heading")).toContainText(
      /create your account/i,
    );

    // Fill form
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("password-input").fill(user.password);

    // Submit
    await page.getByTestId("auth-submit-btn").click();

    // Should land on dashboard
    await expect(page.getByTestId("dashboard-heading")).toBeVisible({
      timeout: 10000,
    });

    // Nav should be visible
    await expect(page.getByTestId("app-name")).toBeVisible();
    await expect(page.getByTestId("nav-dashboard")).toBeVisible();
    await expect(page.getByTestId("nav-expenses")).toBeVisible();
    await expect(page.getByTestId("nav-import")).toBeVisible();
    await expect(page.getByTestId("logout-btn")).toBeVisible();
  });

  base("shows error when registering with existing email", async ({ page }) => {
    // First register a user
    const user = await registerAndLogin(page);

    // Logout
    await page.getByTestId("logout-btn").click();
    await expect(page.getByTestId("auth-heading")).toBeVisible();

    // Try to register again with same email
    await page.getByTestId("auth-toggle-btn").click();
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("auth-submit-btn").click();

    // Should show error
    await expect(page.getByTestId("auth-error")).toBeVisible();
  });
});

base.describe("Authentication - Login", () => {
  base("can login with valid credentials", async ({ page }) => {
    // Register first
    const user = await registerAndLogin(page);

    // Logout
    await page.getByTestId("logout-btn").click();
    await expect(page.getByTestId("auth-heading")).toBeVisible();

    // Login
    await login(page, user.email, user.password);

    // Should be on dashboard
    await expect(page.getByTestId("dashboard-heading")).toBeVisible();
  });

  base("shows error with wrong password", async ({ page }) => {
    // Register first
    const user = await registerAndLogin(page);

    // Logout
    await page.getByTestId("logout-btn").click();
    await expect(page.getByTestId("auth-heading")).toBeVisible();

    // Try login with wrong password
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("password-input").fill("wrongpassword");
    await page.getByTestId("auth-submit-btn").click();

    // Should show error
    await expect(page.getByTestId("auth-error")).toBeVisible();
  });

  base("login page shows demo account info", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("demo-info")).toBeVisible();
  });
});

base.describe("Authentication - Logout", () => {
  base("logout returns to login page", async ({ page }) => {
    await registerAndLogin(page);

    // Verify on dashboard
    await expect(page.getByTestId("dashboard-heading")).toBeVisible();

    // Logout
    await page.getByTestId("logout-btn").click();

    // Should be on login page
    await expect(page.getByTestId("auth-heading")).toBeVisible();

    // Nav should not be visible
    await expect(page.getByTestId("nav-dashboard")).not.toBeVisible();
  });
});

base.describe("Authentication - Route Protection", () => {
  base(
    "unauthenticated user sees login page on all routes",
    async ({ page }) => {
      // Try going directly to protected routes
      await page.goto("/expenses");
      await expect(page.getByTestId("auth-heading")).toBeVisible();

      await page.goto("/import");
      await expect(page.getByTestId("auth-heading")).toBeVisible();

      await page.goto("/");
      await expect(page.getByTestId("auth-heading")).toBeVisible();
    },
  );
});
