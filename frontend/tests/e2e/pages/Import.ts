import { type Page, type Locator, expect } from "@playwright/test";
import { BasePage } from "./Base";

export class ImportPage extends BasePage {
  readonly heading: Locator;
  readonly importCsvTitle: Locator;
  readonly startImportBtn: Locator;
  readonly fileInput: Locator;
  readonly cancelImportBtn: Locator;
  readonly uploadStepTitle: Locator;
  readonly mappingStepTitle: Locator;
  readonly previewStepTitle: Locator;
  readonly completeStepTitle: Locator;
  readonly mappingContinueBtn: Locator;
  readonly mappingBackBtn: Locator;
  readonly previewBackBtn: Locator;
  readonly confirmImportBtn: Locator;
  readonly viewExpensesBtn: Locator;
  readonly validCount: Locator;
  readonly invalidCount: Locator;
  readonly skippedCount: Locator;
  readonly importSummary: Locator;
  readonly importedCount: Locator;
  readonly historyHeading: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByTestId("import-heading");
    this.importCsvTitle = page.getByTestId("import-csv-title");
    this.startImportBtn = page.getByTestId("start-import-btn");
    this.fileInput = page.getByTestId("file-input");
    this.cancelImportBtn = page.getByTestId("cancel-import-btn");
    this.uploadStepTitle = page.getByTestId("upload-step-title");
    this.mappingStepTitle = page.getByTestId("mapping-step-title");
    this.previewStepTitle = page.getByTestId("preview-step-title");
    this.completeStepTitle = page.getByTestId("complete-step-title");
    this.mappingContinueBtn = page.getByTestId("mapping-continue-btn");
    this.mappingBackBtn = page.getByTestId("mapping-back-btn");
    this.previewBackBtn = page.getByTestId("preview-back-btn");
    this.confirmImportBtn = page.getByTestId("confirm-import-btn");
    this.viewExpensesBtn = page.getByTestId("view-expenses-btn");
    this.validCount = page.getByTestId("valid-count");
    this.invalidCount = page.getByTestId("invalid-count");
    this.skippedCount = page.getByTestId("skipped-count");
    this.importSummary = page.getByTestId("import-summary");
    this.importedCount = page.getByTestId("imported-count");
    this.historyHeading = page.getByTestId("import-history-heading");
  }

  async goto() {
    await this.gotoImport();
    await expect(this.heading).toBeVisible();
  }

  async startImport() {
    await this.startImportBtn.click();
    await expect(this.uploadStepTitle).toBeVisible();
  }

  async uploadCSV(filePath: string) {
    await this.fileInput.setInputFiles(filePath);
    await expect(this.mappingStepTitle).toBeVisible();
  }

  async verifyMappings(expected: { date: string; amount: string; description: string }) {
    await expect(this.page.getByTestId("sample-data")).toBeVisible();
    await expect(this.page.getByTestId("mapping-date")).toHaveValue(expected.date);
    await expect(this.page.getByTestId("mapping-amount")).toHaveValue(expected.amount);
    await expect(this.page.getByTestId("mapping-description")).toHaveValue(expected.description);
  }

  async continueMappingStep() {
    await this.mappingContinueBtn.click();
    await expect(this.previewStepTitle).toBeVisible();
  }

  async goBackFromMapping() {
    await this.mappingBackBtn.click();
    await expect(this.uploadStepTitle).toBeVisible();
  }

  async goBackFromPreview() {
    await this.previewBackBtn.click();
    await expect(this.mappingStepTitle).toBeVisible();
  }

  async confirmImport() {
    await this.confirmImportBtn.click();
    await expect(this.completeStepTitle).toBeVisible({ timeout: 15_000 });
  }

  async cancelImport() {
    await this.cancelImportBtn.click();
    await expect(this.startImportBtn).toBeVisible();
  }

  async expectPreviewStats() {
    await expect(this.page.getByTestId("valid-rows-stat")).toBeVisible();
    await expect(this.page.getByTestId("invalid-rows-stat")).toBeVisible();
    await expect(this.page.getByTestId("skipped-rows-stat")).toBeVisible();
  }

  async expectValidCount(count: string) {
    await expect(this.validCount).toHaveText(count);
  }

  async expectSkippedCount(count: string) {
    await expect(this.skippedCount).toHaveText(count);
  }

  async expectCompleteStep(importedCountText: string) {
    await expect(this.importSummary).toBeVisible();
    await expect(this.importedCount).toHaveText(importedCountText);
  }

  async viewExpenses() {
    await this.viewExpensesBtn.click();
    await expect(this.page.getByTestId("expenses-heading")).toBeVisible();
  }

  async skipFirstRow() {
    await this.page.getByRole("button", { name: /^skip$/i }).first().click();
  }

  async includeFirstRow() {
    await this.page.getByRole("button", { name: /^include$/i }).first().click();
  }

  async clearDateMapping() {
    await this.page.getByTestId("mapping-date").selectOption("");
  }

  async expectMappingContinueDisabled() {
    await expect(this.mappingContinueBtn).toBeDisabled();
  }

  async expectWizardSteps() {
    await expect(this.page.getByTestId("step-upload")).toBeVisible();
    await expect(this.page.getByTestId("step-mapping")).toBeVisible();
    await expect(this.page.getByTestId("step-preview")).toBeVisible();
    await expect(this.page.getByTestId("step-complete")).toBeVisible();
  }

  async expectLandingPage() {
    await expect(this.importCsvTitle).toBeVisible();
    await expect(this.startImportBtn).toBeVisible();
    await expect(this.page.getByTestId("feature-upload")).toBeVisible();
    await expect(this.page.getByTestId("feature-preview")).toBeVisible();
    await expect(this.page.getByTestId("feature-import")).toBeVisible();
    await expect(this.historyHeading).toBeVisible();
  }

  async expectHistoryEntry(filename: string) {
    await expect(
      this.page.getByTestId("history-filename").filter({ hasText: filename }),
    ).toBeVisible();
  }

  async expectValidationErrors() {
    const invalidText = await this.invalidCount.textContent();
    expect(Number(invalidText)).toBeGreaterThan(0);
    await expect(this.page.getByTestId("validation-errors-heading")).toBeVisible();
  }
}
