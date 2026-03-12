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
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    // Switch to register
    await page.getByRole("button", { name: /register/i }).click();
    await expect(
      page.getByRole("heading", { name: /create your account/i }),
    ).toBeVisible();

    // Fill form
    await page.getByPlaceholder("Email address").fill(user.email);
    await page.getByPlaceholder("Password").fill(user.password);

    // Submit
    await page.getByRole("button", { name: /^register$/i }).click();

    // Should land on dashboard
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10000 },
    );

    // Nav should be visible
    await expect(page.getByText("ExpenseTracker")).toBeVisible();
    await expect(page.getByRole("link", { name: /dashboard/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /expenses/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /import/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /logout/i })).toBeVisible();
  });

  base("shows error when registering with existing email", async ({ page }) => {
    // First register a user
    const user = await registerAndLogin(page);

    // Logout
    await page.getByRole("button", { name: /logout/i }).click();
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    // Try to register again with same email
    await page.getByRole("button", { name: /register/i }).click();
    await page.getByPlaceholder("Email address").fill(user.email);
    await page.getByPlaceholder("Password").fill(user.password);
    await page.getByRole("button", { name: /^register$/i }).click();

    // Should show error
    await expect(page.locator(".bg-red-50")).toBeVisible({ timeout: 5000 });
  });
});

base.describe("Authentication - Login", () => {
  base("can login with valid credentials", async ({ page }) => {
    // Register first
    const user = await registerAndLogin(page);

    // Logout
    await page.getByRole("button", { name: /logout/i }).click();
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    // Login
    await login(page, user.email, user.password);

    // Should be on dashboard
    await expect(
      page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible();
  });

  base("shows error with wrong password", async ({ page }) => {
    // Register first
    const user = await registerAndLogin(page);

    // Logout
    await page.getByRole("button", { name: /logout/i }).click();
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    // Try login with wrong password
    await page.getByPlaceholder("Email address").fill(user.email);
    await page.getByPlaceholder("Password").fill("wrongpassword");
    await page.getByRole("button", { name: /sign in/i }).click();

    // Should show error
    await expect(page.locator(".bg-red-50")).toBeVisible({ timeout: 5000 });
  });

  base("login page shows demo account info", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("demo@example.com")).toBeVisible();
  });
});

base.describe("Authentication - Logout", () => {
  base("logout returns to login page", async ({ page }) => {
    await registerAndLogin(page);

    // Verify on dashboard
    await expect(
      page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible();

    // Logout
    await page.getByRole("button", { name: /logout/i }).click();

    // Should be on login page
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    // Nav should not be visible
    await expect(
      page.getByRole("link", { name: /dashboard/i }),
    ).not.toBeVisible();
  });
});

base.describe("Authentication - Route Protection", () => {
  base(
    "unauthenticated user sees login page on all routes",
    async ({ page }) => {
      // Try going directly to protected routes
      await page.goto("/expenses");
      await expect(
        page.getByRole("heading", { name: /sign in/i }),
      ).toBeVisible();

      await page.goto("/import");
      await expect(
        page.getByRole("heading", { name: /sign in/i }),
      ).toBeVisible();

      await page.goto("/");
      await expect(
        page.getByRole("heading", { name: /sign in/i }),
      ).toBeVisible();
    },
  );
});
