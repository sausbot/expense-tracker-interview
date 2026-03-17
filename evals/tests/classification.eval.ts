/**
 * @fileoverview Classification evaluation tests
 *
 * This Vitest suite measures how well the LLM classifies emails
 * as receipt emails via `filterReceiptEmails`.
 *
 * For each dataset (golden, mock, edge):
 *   1. Loads ground-truth labelled emails from associated json file
 *   2. Converts them to the Email shape the backend llmService expects.
 *   3. Calls `filterReceiptEmails` once on the whole batch.
 *   4. Compares predicted receipt IDs to ground truth using
 *      `scoreClassification`, computing precision, recall, and F1.
 *   5. Logs false positives and false negatives to stdout for debugging.
 *   6. Appends metrics + simple latency info into an EvalRunResult for reporting
 */

import { describe, it, expect, afterAll } from "vitest";
import { filterReceiptEmails } from "@backend/services/llmService.js";
import {
  loadDataset,
  groundTruthToEmails,
  type DatasetName,
} from "../src/dataLoader.js";
import { scoreClassification } from "../src/scoring.js";
import { writeReport } from "../src/reportGenerator.js";
import type {
  ClassificationMetrics,
  EvalRunResult,
  LLMCallMetrics,
} from "../src/types.js";

// Collect results across all tests for the final report
const evalRuns: EvalRunResult[] = [];

afterAll(() => {
  if (evalRuns.length > 0) {
    const reportPath = writeReport(evalRuns, { classificationOnly: true });
    console.log(`\n📊 Classification report written to: ${reportPath}\n`);
  }
});

// Run classification eval on a dataset
async function runClassificationEval(datasetName: DatasetName): Promise<{
  metrics: ClassificationMetrics;
  llmCall: LLMCallMetrics;
  durationMs: number;
}> {
  const groundTruth = loadDataset(datasetName);
  const emails = groundTruthToEmails(groundTruth);

  const start = performance.now();
  const result = await filterReceiptEmails(emails);
  const elapsed = performance.now() - start;

  const metrics = scoreClassification(groundTruth, result.receiptEmailIds);

  const llmCall: LLMCallMetrics = {
    functionName: "filterReceiptEmails",
    responseTimeMs: elapsed,
  };

  return { metrics, llmCall, durationMs: elapsed };
}

// Logging helper to print key metrics and examples in a readable format
function logClassificationMetrics(
  label: string,
  metrics: ClassificationMetrics,
  durationMs: number,
) {
  console.log(`\n=== ${label} ===`);
  console.log(`  Precision: ${(metrics.precision * 100).toFixed(1)}%`);
  console.log(`  Recall:    ${(metrics.recall * 100).toFixed(1)}%`);
  console.log(`  F1:        ${(metrics.f1 * 100).toFixed(1)}%`);
  console.log(
    `  TP: ${metrics.truePositives.length}  FP: ${metrics.falsePositives.length}  FN: ${metrics.falseNegatives.length}  TN: ${metrics.trueNegatives.length}`,
  );
  console.log(`  Duration:  ${(durationMs / 1000).toFixed(1)}s`);

  if (metrics.falsePositives.length > 0) {
    console.log(`  ⚠ False Positives: ${metrics.falsePositives.join(", ")}`);
  }
  if (metrics.falseNegatives.length > 0) {
    console.log(`  ⚠ False Negatives: ${metrics.falseNegatives.join(", ")}`);
  }
}

describe("Classification Eval — Golden Emails", () => {
  it("should correctly identify receipt emails in golden dataset", async () => {
    const { metrics, llmCall, durationMs } =
      await runClassificationEval("golden");

    logClassificationMetrics(
      "Golden Emails — Classification",
      metrics,
      durationMs,
    );

    evalRuns.push({
      timestamp: new Date().toISOString(),
      datasetName: "golden",
      classification: metrics,
      llmCalls: [llmCall],
      durationMs,
    });

    expect(metrics.f1).toBeGreaterThanOrEqual(0.8);
  });
});

describe("Classification Eval — Mock Emails", () => {
  it("should correctly identify receipt emails in mock dataset", async () => {
    const { metrics, llmCall, durationMs } =
      await runClassificationEval("mock");

    logClassificationMetrics(
      "Mock Emails — Classification",
      metrics,
      durationMs,
    );

    evalRuns.push({
      timestamp: new Date().toISOString(),
      datasetName: "mock",
      classification: metrics,
      llmCalls: [llmCall],
      durationMs,
    });

    expect(metrics.f1).toBeGreaterThanOrEqual(0.2);
  });
});

describe("Classification Eval — Edge Cases", () => {
  it("should correctly classify edge-case emails", async () => {
    const { metrics, llmCall, durationMs } =
      await runClassificationEval("edge");

    logClassificationMetrics(
      "Edge Emails — Classification",
      metrics,
      durationMs,
    );

    evalRuns.push({
      timestamp: new Date().toISOString(),
      datasetName: "edge",
      classification: metrics,
      llmCalls: [llmCall],
      durationMs,
    });

    expect(metrics.f1).toBeGreaterThanOrEqual(0.6);
  });
});
