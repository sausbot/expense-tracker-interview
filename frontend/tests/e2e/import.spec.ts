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
    await authenticatedPage.getByTestId("nav-import").click();
    await expect(authenticatedPage.getByTestId("import-heading")).toBeVisible();
  });

  test("shows import landing page with start button and history section", async ({
    authenticatedPage: page,
  }) => {
    // Verify the main import card content
    await expect(page.getByTestId("import-csv-title")).toBeVisible();
    await expect(page.getByTestId("start-import-btn")).toBeVisible();

    // Verify the 3-step feature descriptions
    await expect(page.getByTestId("feature-upload")).toBeVisible();
    await expect(page.getByTestId("feature-preview")).toBeVisible();
    await expect(page.getByTestId("feature-import")).toBeVisible();

    // Import History section
    await expect(page.getByTestId("import-history-heading")).toBeVisible();
  });

  test("opens wizard on Start Import click", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("start-import-btn").click();

    // Wizard should show step indicators
    await expect(page.getByTestId("step-upload")).toBeVisible();
    await expect(page.getByTestId("step-mapping")).toBeVisible();
    await expect(page.getByTestId("step-preview")).toBeVisible();
    await expect(page.getByTestId("step-complete")).toBeVisible();

    // Upload step content
    await expect(page.getByTestId("upload-step-title")).toBeVisible();
    await expect(page.getByTestId("select-file-label")).toBeVisible();
    await expect(page.getByTestId("cancel-import-btn")).toBeVisible();
  });

  test("cancel import returns to landing page", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("start-import-btn").click();
    await expect(page.getByTestId("upload-step-title")).toBeVisible();

    await page.getByTestId("cancel-import-btn").click();

    // Should be back on import landing
    await expect(page.getByTestId("start-import-btn")).toBeVisible();
  });
});

test.describe("Import Wizard - Full Happy Path", () => {
  test("uploads CSV, maps columns, previews, and imports successfully", async ({
    authenticatedPage: page,
  }) => {
    // First, verify the expenses don't exist yet
    await page.getByTestId("nav-expenses").click();
    await expect(page.getByTestId("expenses-heading")).toBeVisible();
    await expect(
      page
        .getByTestId("expense-description")
        .filter({ hasText: "Weekly groceries" }),
    ).not.toBeVisible();
    await expect(
      page
        .getByTestId("expense-description")
        .filter({ hasText: "Monthly bus pass" }),
    ).not.toBeVisible();
    await expect(
      page
        .getByTestId("expense-description")
        .filter({ hasText: "Office supplies" }),
    ).not.toBeVisible();

    // Navigate to import page
    await page.getByTestId("nav-import").click();
    await expect(page.getByTestId("import-heading")).toBeVisible();

    // Start wizard and upload CSV
    await page.getByTestId("start-import-btn").click();
    await expect(page.getByTestId("upload-step-title")).toBeVisible();

    // Upload the valid CSV file
    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(VALID_CSV);

    // Should auto-advance to mapping step
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Verify sample data is previewed
    await expect(page.getByTestId("sample-data")).toBeVisible();

    // Verify suggested mappings are pre-filled (headers match expected fields)
    // The CSV has Date, Description, Amount, Category headers
    const dateSelect = page.getByTestId("mapping-date");
    const amountSelect = page.getByTestId("mapping-amount");
    const descriptionSelect = page.getByTestId("mapping-description");

    // Mappings should be auto-suggested based on column names
    await expect(dateSelect).toHaveValue("Date");
    await expect(amountSelect).toHaveValue("Amount");
    await expect(descriptionSelect).toHaveValue("Description");

    // Click Continue to go to preview
    await page.getByTestId("mapping-continue-btn").click();

    // Preview step
    await expect(page.getByTestId("preview-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Verify summary stats are shown
    await expect(page.getByTestId("valid-rows-stat")).toBeVisible();
    await expect(page.getByTestId("invalid-rows-stat")).toBeVisible();
    await expect(page.getByTestId("skipped-rows-stat")).toBeVisible();

    // The valid CSV has 5 data rows — expect all valid
    await expect(page.getByTestId("valid-count")).toHaveText("5");

    // Verify the import button shows the count
    const importButton = page.getByTestId("confirm-import-btn");
    await expect(importButton).toBeVisible();

    // Click to import
    await importButton.click();

    // Complete step
    await expect(page.getByTestId("complete-step-title")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByTestId("import-summary")).toBeVisible();
    await expect(page.getByTestId("imported-count")).toHaveText("5");

    // Click "View Expenses" to navigate to expenses page
    await page.getByTestId("view-expenses-btn").click();
    await expect(page.getByTestId("expenses-heading")).toBeVisible();

    // Verify some of the imported expenses appear in the list
    await expect(
      page
        .getByTestId("expense-description")
        .filter({ hasText: "Weekly groceries" }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId("expense-description")
        .filter({ hasText: "Monthly bus pass" }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId("expense-description")
        .filter({ hasText: "Office supplies" }),
    ).toBeVisible();
  });
});

test.describe("Import Wizard - Skip/Unskip Rows", () => {
  test("can skip and unskip rows in preview step", async ({
    authenticatedPage: page,
  }) => {
    // Navigate and start import
    await page.getByTestId("nav-import").click();
    await expect(page.getByTestId("import-heading")).toBeVisible();
    await page.getByTestId("start-import-btn").click();

    // Upload valid CSV
    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(VALID_CSV);

    // Wait for mapping step and continue
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByTestId("mapping-continue-btn")).toBeEnabled();
    await page.getByTestId("mapping-continue-btn").click();

    // Wait for preview
    await expect(page.getByTestId("preview-step-title")).toBeVisible({
      timeout: 15000,
    });

    // Initially 5 valid, 0 skipped
    await expect(page.getByTestId("skipped-count")).toHaveText("0");

    // Skip the first row
    const skipButtons = page.getByRole("button", { name: /^skip$/i });
    await skipButtons.first().click();

    // Skipped count should increment to 1
    await expect(page.getByTestId("skipped-count")).toHaveText("1");

    // Valid count should decrement to 4
    await expect(page.getByTestId("valid-count")).toHaveText("4");

    // Unskip the row (button text changes to "Include")
    const includeButton = page.getByRole("button", { name: /^include$/i });
    await includeButton.first().click();

    // Back to 5 valid, 0 skipped
    await expect(page.getByTestId("valid-count")).toHaveText("5");
    await expect(page.getByTestId("skipped-count")).toHaveText("0");
  });
});

test.describe("Import Wizard - Navigation", () => {
  test("back button on mapping step returns to upload", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("nav-import").click();
    await page.getByTestId("start-import-btn").click();

    // Upload CSV to get to mapping
    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(VALID_CSV);
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Click Back
    await page.getByTestId("mapping-back-btn").click();

    // Should be back on upload step
    await expect(page.getByTestId("upload-step-title")).toBeVisible();
  });

  test("back button on preview step returns to mapping", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("nav-import").click();
    await page.getByTestId("start-import-btn").click();

    // Upload CSV
    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(VALID_CSV);
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Continue to preview
    await page.getByTestId("mapping-continue-btn").click();
    await expect(page.getByTestId("preview-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Click Back
    await page.getByTestId("preview-back-btn").click();

    // Should be back on mapping step
    await expect(page.getByTestId("mapping-step-title")).toBeVisible();
  });
});

test.describe("Import Wizard - Error Handling", () => {
  test("CSV with invalid rows shows errors in preview", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("nav-import").click();
    await page.getByTestId("start-import-btn").click();

    // Upload the mixed CSV
    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(MIXED_CSV);

    // Map columns
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("mapping-continue-btn").click();

    // Preview should show some invalid rows
    await expect(page.getByTestId("preview-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Should have at least one invalid row (missing description, invalid date, negative amount)
    const invalidText = await page.getByTestId("invalid-count").textContent();
    expect(Number(invalidText)).toBeGreaterThan(0);

    // Validation errors section should be visible
    await expect(page.getByTestId("validation-errors-heading")).toBeVisible();
  });

  test("mapping step requires all required fields", async ({
    authenticatedPage: page,
  }) => {
    await page.getByTestId("nav-import").click();
    await page.getByTestId("start-import-btn").click();

    // Upload CSV
    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(VALID_CSV);

    // Wait for mapping step
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });

    // Clear the date mapping to make it invalid
    const dateSelect = page.getByTestId("mapping-date");
    await dateSelect.selectOption("");

    // Continue button should be disabled when required fields are missing
    const continueButton = page.getByTestId("mapping-continue-btn");
    await expect(continueButton).toBeDisabled();
  });
});

test.describe("Import History", () => {
  test("shows completed import in history after successful import", async ({
    authenticatedPage: page,
  }) => {
    // First do a full import
    await page.getByTestId("nav-import").click();
    await page.getByTestId("start-import-btn").click();

    const fileInput = page.getByTestId("file-input");
    await fileInput.setInputFiles(VALID_CSV);
    await expect(page.getByTestId("mapping-step-title")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("mapping-continue-btn").click();
    await expect(page.getByTestId("preview-step-title")).toBeVisible({
      timeout: 10000,
    });

    const importButton = page.getByTestId("confirm-import-btn");
    await importButton.click();
    await expect(page.getByTestId("complete-step-title")).toBeVisible({
      timeout: 15000,
    });

    // Go back to import page to check history (navigate away first since we're still on /import with wizard)
    await page.getByTestId("nav-dashboard").click();
    await page.getByTestId("nav-import").click();
    await expect(page.getByTestId("import-heading")).toBeVisible();

    // Import history should now show the completed import
    await expect(page.getByTestId("import-history-heading")).toBeVisible();
    await expect(
      page
        .getByTestId("history-filename")
        .filter({ hasText: "valid_import.csv" }),
    ).toBeVisible();
  });
});
