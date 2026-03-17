/**
 * @fileoverview Extraction evaluation tests
 *
 * This Vitest suite measures how well the LLM extracts structured
 * expenses from receipt emails via `extractExpensesFromEmails`.
 *
 * For each dataset (golden, mock, edge):
 *   1. Loads ground truth labelled emails from the associated json files
 *   2. Filters to only those marked as receipts (extracted: true).
 *   3. Sends those emails to `extractExpensesFromEmails` in a single batch.
 *   4. Uses `scoreEmailExtraction` to compare, per email, the set of
 *      expected expenses vs. the set of extracted expenses, via greedy
 *      matching on merchant similarity and amount.
 *   5. Aggregates results with `aggregateExtractionMetrics` to get
 *      expense level precision/recall/F1 and per-field accuracy
 *   6. Logs hallucinated and missed expenses for debugging.
 *   7. Appends metrics + simple latency info into an EvalRunResult for reporting.
 */

import { describe, it, expect, afterAll } from "vitest";
import { extractExpensesFromEmails } from "@backend/services/llmService.js";
import {
  loadDataset,
  groundTruthToEmails,
  getReceiptEmails,
  type DatasetName,
} from "../src/dataLoader.js";
import {
  scoreEmailExtraction,
  aggregateExtractionMetrics,
} from "../src/scoring.js";
import { writeReport } from "../src/reportGenerator.js";
import type {
  ExtractionMetrics,
  EvalRunResult,
  LLMCallMetrics,
  EmailExtractionResult,
} from "../src/types.js";

// Collect results across all tests for the final report
const evalRuns: EvalRunResult[] = [];

afterAll(() => {
  if (evalRuns.length > 0) {
    const reportPath = writeReport(evalRuns);
    console.log(`\n📊 Extraction report written to: ${reportPath}\n`);
  }
});

// Run extraction eval on a dataset
async function runExtractionEval(datasetName: DatasetName): Promise<{
  metrics: ExtractionMetrics;
  llmCall: LLMCallMetrics;
  durationMs: number;
}> {
  const groundTruth = loadDataset(datasetName);
  // Only send receipt emails for extraction (mirrors the real pipeline)
  const receiptEntries = getReceiptEmails(groundTruth);
  const emails = groundTruthToEmails(receiptEntries);

  const start = performance.now();
  const extractedExpenses = await extractExpensesFromEmails(emails);
  const elapsed = performance.now() - start;

  // Score per-email
  const perEmail: EmailExtractionResult[] = receiptEntries.map((entry) => {
    // Get the extracted expenses for this email
    const actualForEmail = extractedExpenses.filter(
      (e) => e.emailId === entry.id,
    );
    return scoreEmailExtraction(
      entry.id,
      entry.from,
      entry.subject,
      entry.expenses,
      actualForEmail,
    );
  });

  const metrics = aggregateExtractionMetrics(perEmail);

  const llmCall: LLMCallMetrics = {
    functionName: "extractExpensesFromEmails",
    responseTimeMs: elapsed,
  };

  return { metrics, llmCall, durationMs: elapsed };
}

// Logging helper to print key metrics and examples in a readable format
function logExtractionResults(
  label: string,
  metrics: ExtractionMetrics,
  durationMs: number,
) {
  console.log(`\n=== ${label} — Extraction ===`);
  console.log(
    `  Expense Precision: ${(metrics.expensePrecision * 100).toFixed(1)}%`,
  );
  console.log(
    `  Expense Recall:    ${(metrics.expenseRecall * 100).toFixed(1)}%`,
  );
  console.log(`  Expense F1:        ${(metrics.expenseF1 * 100).toFixed(1)}%`);
  console.log(
    `  Mean Composite:    ${(metrics.meanComposite * 100).toFixed(1)}%`,
  );
  console.log(
    `  Expected: ${metrics.totalExpected}  Extracted: ${metrics.totalExtracted}  Matched: ${metrics.totalMatched}  Halluc: ${metrics.totalHallucinated}  Missed: ${metrics.totalMissed}`,
  );
  console.log(`  Duration: ${(durationMs / 1000).toFixed(1)}s`);

  console.log("  Field Accuracy:");
  for (const [field, acc] of Object.entries(metrics.fieldAccuracy)) {
    console.log(`    ${field}: ${(acc * 100).toFixed(1)}%`);
  }

  // Log per-email details for debugging
  for (const email of metrics.perEmail) {
    if (email.hallucinated.length > 0 || email.missed.length > 0) {
      console.log(
        `  ⚠ Email ${email.emailId.substring(0, 12)}: ${email.subject.substring(0, 30)}`,
      );
      if (email.hallucinated.length > 0) {
        console.log(
          `    Hallucinated: ${email.hallucinated.map((h) => `${h.merchant} $${h.amount}`).join(", ")}`,
        );
      }
      if (email.missed.length > 0) {
        console.log(
          `    Missed: ${email.missed.map((m) => `${m.merchant} $${m.amount}`).join(", ")}`,
        );
      }
    }
  }
}

describe("Extraction Eval — Golden Emails", () => {
  it("should correctly extract expenses from golden dataset", async () => {
    const { metrics, llmCall, durationMs } = await runExtractionEval("golden");

    logExtractionResults("Golden Emails", metrics, durationMs);

    evalRuns.push({
      timestamp: new Date().toISOString(),
      datasetName: "golden",
      extraction: metrics,
      llmCalls: [llmCall],
      durationMs,
    });

    // Golden dataset should be straightforward — high bar
    expect(metrics.meanComposite).toBeGreaterThanOrEqual(0.8);
    expect(metrics.expenseRecall).toBeGreaterThanOrEqual(0.8);
  });
});

describe("Extraction Eval — Mock Emails", () => {
  it("should correctly extract expenses from mock dataset", async () => {
    const { metrics, llmCall, durationMs } = await runExtractionEval("mock");

    logExtractionResults("Mock Emails", metrics, durationMs);

    evalRuns.push({
      timestamp: new Date().toISOString(),
      datasetName: "mock",
      extraction: metrics,
      llmCalls: [llmCall],
      durationMs,
    });

    // Mock dataset has real-world messy emails
    expect(metrics.meanComposite).toBeGreaterThanOrEqual(0.6);
    expect(metrics.expenseRecall).toBeGreaterThanOrEqual(0.6);
  });
});

describe("Extraction Eval — Edge Cases", () => {
  it("should handle edge-case emails for extraction", async () => {
    const { metrics, llmCall, durationMs } = await runExtractionEval("edge");

    logExtractionResults("Edge Emails", metrics, durationMs);

    evalRuns.push({
      timestamp: new Date().toISOString(),
      datasetName: "edge",
      extraction: metrics,
      llmCalls: [llmCall],
      durationMs,
    });

    expect(metrics.meanComposite).toBeGreaterThanOrEqual(0.4);
    expect(metrics.expenseRecall).toBeGreaterThanOrEqual(0.4);
  });
});
