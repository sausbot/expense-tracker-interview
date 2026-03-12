/**
 * @fileoverview E2E tests for the CSV import wizard
 *
 * Tested scenarios:
 * - Import landing page (start button, history section)
 * - Wizard step indicators and upload step
 * - Cancel import returns to landing page
 * - Full happy path (upload, map columns, preview, import)
 * - Skip and unskip rows in preview step
 * - Back navigation (mapping → upload, preview → mapping)
 * - CSV with invalid rows shows validation errors
 * - Mapping step requires all required fields
 * - Import history shows completed imports
 */

import path from "path";
import { fileURLToPath } from "url";
import { test, expect } from "./fixtures/fixtures";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VALID_CSV = path.resolve(__dirname, "fixtures/data/valid_import.csv");
const MIXED_CSV = path.resolve(
  __dirname,
  "fixtures/data/mixed_valid_import.csv",
);

test.describe("Import Page", () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    await authenticatedPage.getByRole("link", { name: /import/i }).click();
    await expect(
      authenticatedPage.getByRole("heading", { name: /import expenses/i }),
    ).toBeVisible();
  });

  test("shows import landing page with start button and history section", async ({
    authenticatedPage: page,
  }) => {
    // Verify the main import card content
    await expect(page.getByText("Bulk Import from CSV")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /start import/i }),
    ).toBeVisible();

    // Verify the 3-step feature descriptions
    await expect(page.getByText("Upload CSV")).toBeVisible();
    await expect(page.getByText("Preview & Validate")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Import", exact: true }),
    ).toBeVisible();

    // Import History section
    await expect(
      page.getByRole("heading", { name: "Import History" }),
    ).toBeVisible();
  });

  test("opens wizard on Start Import click", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("button", { name: /start import/i }).click();

    // Wizard should show step indicators
    await expect(page.getByText("Upload", { exact: true })).toBeVisible();
    await expect(page.getByText("Map Columns")).toBeVisible();
    await expect(page.getByText("Preview")).toBeVisible();
    await expect(page.getByText("Complete")).toBeVisible();

    // Upload step content
    await expect(page.getByText("Upload CSV File")).toBeVisible();
    await expect(page.getByText("Select File")).toBeVisible();
    await expect(page.getByText("Cancel Import")).toBeVisible();
  });

  test("cancel import returns to landing page", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("button", { name: /start import/i }).click();
    await expect(page.getByText("Upload CSV File")).toBeVisible();

    await page.getByText("Cancel Import").click();

    // Should be back on import landing
    await expect(
      page.getByRole("button", { name: /start import/i }),
    ).toBeVisible();
  });
});

test.describe("Import Wizard - Full Happy Path", () => {
  test("uploads CSV, maps columns, previews, and imports successfully", async ({
    authenticatedPage: page,
  }) => {
    // Navigate to import page
    await page.getByRole("link", { name: /import/i }).click();
    await expect(
      page.getByRole("heading", { name: /import expenses/i }),
    ).toBeVisible();

    // Step 1: Start wizard and upload CSV
    await page.getByRole("button", { name: /start import/i }).click();
    await expect(page.getByText("Upload CSV File")).toBeVisible();

    // Upload the valid CSV file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(VALID_CSV);

    // Step 2: Should auto-advance to mapping step
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });

    // Verify sample data is previewed
    await expect(page.getByText("Sample Data:")).toBeVisible();

    // Verify suggested mappings are pre-filled (headers match expected fields)
    // The CSV has Date, Description, Amount, Category headers
    const dateSelect = page.locator("select").nth(0);
    const amountSelect = page.locator("select").nth(1);
    const descriptionSelect = page.locator("select").nth(2);

    // Mappings should be auto-suggested based on column names
    await expect(dateSelect).toHaveValue("Date");
    await expect(amountSelect).toHaveValue("Amount");
    await expect(descriptionSelect).toHaveValue("Description");

    // Click Continue to go to preview
    await page.getByRole("button", { name: /continue/i }).click();

    // Step 3: Preview step
    await expect(page.getByText("Preview Import")).toBeVisible({
      timeout: 10000,
    });

    // Verify summary stats are shown
    await expect(page.getByText("Valid Rows", { exact: true })).toBeVisible();
    await expect(page.getByText("Invalid Rows", { exact: true })).toBeVisible();
    await expect(page.getByText("Skipped")).toBeVisible();

    // The valid CSV has 5 data rows — expect all valid
    const validCount = page.locator(".bg-green-50.rounded-lg .text-2xl");
    await expect(validCount).toHaveText("5");

    // Verify the import button shows the count
    const importButton = page.getByRole("button", {
      name: /import \d+ expenses/i,
    });
    await expect(importButton).toBeVisible();

    // Click to import
    await importButton.click();

    // Step 4: Complete step
    await expect(page.getByText("Import Complete!")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/successfully imported/i)).toBeVisible();
    await expect(page.getByText("5")).toBeVisible(); // 5 imported

    // Click "View Expenses" to navigate to expenses page
    await page.getByRole("button", { name: /view expenses/i }).click();
    await expect(page.getByRole("heading", { name: /expenses/i })).toBeVisible({
      timeout: 5000,
    });

    // Verify some of the imported expenses appear in the list
    await expect(page.getByText("Weekly groceries")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText("Monthly bus pass")).toBeVisible();
    await expect(page.getByText("Office supplies")).toBeVisible();
  });
});

test.describe("Import Wizard - Skip/Unskip Rows", () => {
  test("can skip and unskip rows in preview step", async ({
    authenticatedPage: page,
  }) => {
    // Navigate and start import
    await page.getByRole("link", { name: /import/i }).click();
    await page.getByRole("button", { name: /start import/i }).click();

    // Upload valid CSV
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(VALID_CSV);

    // Wait for mapping step and continue
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole("button", { name: /continue/i }).click();

    // Wait for preview
    await expect(page.getByText("Preview Import")).toBeVisible({
      timeout: 10000,
    });

    // Initially 5 valid, 0 skipped
    const skippedCount = page.locator(".bg-gray-50.rounded-lg .text-2xl");
    await expect(skippedCount).toHaveText("0");

    // Skip the first row
    const skipButtons = page.getByRole("button", { name: /^skip$/i });
    await skipButtons.first().click();

    // Skipped count should increment to 1
    await expect(skippedCount).toHaveText("1");

    // Valid count should decrement to 4
    const validCount = page.locator(".bg-green-50.rounded-lg .text-2xl");
    await expect(validCount).toHaveText("4");

    // Unskip the row (button text changes to "Include")
    const includeButton = page.getByRole("button", { name: /^include$/i });
    await includeButton.first().click();

    // Back to 5 valid, 0 skipped
    await expect(validCount).toHaveText("5");
    await expect(skippedCount).toHaveText("0");
  });
});

test.describe("Import Wizard - Navigation", () => {
  test("back button on mapping step returns to upload", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("link", { name: /import/i }).click();
    await page.getByRole("button", { name: /start import/i }).click();

    // Upload CSV to get to mapping
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(VALID_CSV);
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });

    // Click Back
    await page.getByRole("button", { name: /back/i }).click();

    // Should be back on upload step
    await expect(page.getByText("Upload CSV File")).toBeVisible();
  });

  test("back button on preview step returns to mapping", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("link", { name: /import/i }).click();
    await page.getByRole("button", { name: /start import/i }).click();

    // Upload CSV
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(VALID_CSV);
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });

    // Continue to preview
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByText("Preview Import")).toBeVisible({
      timeout: 10000,
    });

    // Click Back
    await page.getByRole("button", { name: /back/i }).click();

    // Should be back on mapping step
    await expect(page.getByText("Map CSV Columns")).toBeVisible();
  });
});

test.describe("Import Wizard - Error Handling", () => {
  test("CSV with invalid rows shows errors in preview", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("link", { name: /import/i }).click();
    await page.getByRole("button", { name: /start import/i }).click();

    // Upload the mixed CSV
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(MIXED_CSV);

    // Map columns
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole("button", { name: /continue/i }).click();

    // Preview should show some invalid rows
    await expect(page.getByText("Preview Import")).toBeVisible({
      timeout: 10000,
    });

    // Should have at least one invalid row (missing description, invalid date, negative amount)
    const invalidCount = page.locator(".bg-red-50.rounded-lg .text-2xl");
    const invalidText = await invalidCount.textContent();
    expect(Number(invalidText)).toBeGreaterThan(0);

    // Validation errors section should be visible
    await expect(page.getByText("Validation Errors:")).toBeVisible();
  });

  test("mapping step requires all required fields", async ({
    authenticatedPage: page,
  }) => {
    await page.getByRole("link", { name: /import/i }).click();
    await page.getByRole("button", { name: /start import/i }).click();

    // Upload CSV
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(VALID_CSV);

    // Wait for mapping step
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });

    // Clear the date mapping to make it invalid
    const dateSelect = page.locator("select").nth(0);
    await dateSelect.selectOption("");

    // Continue button should be disabled when required fields are missing
    const continueButton = page.getByRole("button", { name: /continue/i });
    await expect(continueButton).toBeDisabled();
  });
});

test.describe("Import History", () => {
  test("shows completed import in history after successful import", async ({
    authenticatedPage: page,
  }) => {
    // First do a full import
    await page.getByRole("link", { name: /import/i }).click();
    await page.getByRole("button", { name: /start import/i }).click();

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(VALID_CSV);
    await expect(page.getByText("Map CSV Columns")).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByText("Preview Import")).toBeVisible({
      timeout: 10000,
    });

    const importButton = page.getByRole("button", {
      name: /import \d+ expenses/i,
    });
    await importButton.click();
    await expect(page.getByText("Import Complete!")).toBeVisible({
      timeout: 15000,
    });

    // Go back to import page to check history (navigate away first since we're still on /import with wizard)
    await page.getByRole("link", { name: /dashboard/i }).click();
    await page.getByRole("link", { name: /import/i }).click();
    await expect(
      page.getByRole("heading", { name: /import expenses/i }),
    ).toBeVisible();

    // Import history should now show the completed import
    await expect(page.getByText("Import History")).toBeVisible();
    await expect(page.getByText("valid_import.csv")).toBeVisible({
      timeout: 5000,
    });
  });
});
