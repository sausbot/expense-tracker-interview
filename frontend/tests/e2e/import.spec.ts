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
import { ImportPage } from "./pages/Import";
import { ExpensesPage } from "./pages/Expenses";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VALID_CSV = path.resolve(__dirname, "fixtures/data/valid_import.csv");
const MIXED_CSV = path.resolve(__dirname, "fixtures/data/mixed_valid_import.csv");

test.describe("Import Page", () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);
    await importPage.goto();
  });

  test("shows import landing page with start button and history section", async ({
    authenticatedPage: page,
  }) => {
    const importPage = new ImportPage(page);
    await importPage.expectLandingPage();
  });

  test("opens wizard on Start Import click", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.startImport();
    await importPage.expectWizardSteps();
    await expect(page.getByTestId("select-file-label")).toBeVisible();
    await expect(importPage.cancelImportBtn).toBeVisible();
  });

  test("cancel import returns to landing page", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.startImport();
    await importPage.cancelImport();
  });
});

test.describe("Import Wizard - Full Happy Path", () => {
  test("uploads CSV, maps columns, previews, and imports successfully", async ({
    authenticatedPage: page,
  }) => {
    const expenses = new ExpensesPage(page);
    const importPage = new ImportPage(page);

    // Verify expenses don't exist yet
    await expenses.goto();
    await expenses.expectExpenseDescriptionNotVisible("Weekly groceries");
    await expenses.expectExpenseDescriptionNotVisible("Monthly bus pass");
    await expenses.expectExpenseDescriptionNotVisible("Office supplies");

    // Run import wizard
    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(VALID_CSV);
    await importPage.verifyMappings({ date: "Date", amount: "Amount", description: "Description" });
    await importPage.continueMappingStep();

    await importPage.expectPreviewStats();
    await importPage.expectValidCount("5");
    await expect(importPage.confirmImportBtn).toBeVisible();

    await importPage.confirmImport();
    await importPage.expectCompleteStep("5");

    // Verify imported expenses
    await importPage.viewExpenses();
    await expenses.expectExpenseDescriptionVisible("Weekly groceries");
    await expenses.expectExpenseDescriptionVisible("Monthly bus pass");
    await expenses.expectExpenseDescriptionVisible("Office supplies");
  });
});

test.describe("Import Wizard - Skip/Unskip Rows", () => {
  test("can skip and unskip rows in preview step", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(VALID_CSV);
    await expect(importPage.mappingContinueBtn).toBeEnabled();
    await importPage.continueMappingStep();

    await importPage.expectSkippedCount("0");
    await importPage.skipFirstRow();
    await importPage.expectSkippedCount("1");
    await importPage.expectValidCount("4");

    await importPage.includeFirstRow();
    await importPage.expectValidCount("5");
    await importPage.expectSkippedCount("0");
  });
});

test.describe("Import Wizard - Navigation", () => {
  test("back button on mapping step returns to upload", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(VALID_CSV);
    await importPage.goBackFromMapping();
  });

  test("back button on preview step returns to mapping", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(VALID_CSV);
    await importPage.continueMappingStep();
    await importPage.goBackFromPreview();
  });
});

test.describe("Import Wizard - Error Handling", () => {
  test("CSV with invalid rows shows errors in preview", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(MIXED_CSV);
    await importPage.continueMappingStep();
    await importPage.expectValidationErrors();
  });

  test("mapping step requires all required fields", async ({ authenticatedPage: page }) => {
    const importPage = new ImportPage(page);

    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(VALID_CSV);
    await importPage.clearDateMapping();
    await importPage.expectMappingContinueDisabled();
  });
});

test.describe("Import History", () => {
  test("shows completed import in history after successful import", async ({
    authenticatedPage: page,
  }) => {
    const importPage = new ImportPage(page);

    await importPage.goto();
    await importPage.startImport();
    await importPage.uploadCSV(VALID_CSV);
    await importPage.continueMappingStep();
    await importPage.confirmImport();

    // Navigate away and back to see history
    await importPage.gotoDashboard();
    await importPage.goto();
    await expect(importPage.historyHeading).toBeVisible();
    await importPage.expectHistoryEntry("valid_import.csv");
  });
});
