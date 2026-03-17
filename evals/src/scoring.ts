/** @fileoverview Scoring utilities for LLM email expense classification and extraction evaluation. */

import type {
  BatchExtractedExpense,
  ClassificationMetrics,
  EmailExtractionResult,
  ExpectedExpense,
  ExpenseMatchResult,
  ExtractionMetrics,
  FieldScores,
  GroundTruthEmail,
} from "./types.js";
import { FIELD_WEIGHTS } from "./types.js";

// String similarity

/**
 * Compute Levenshtein distance between two strings.
 * Standard dynamic-programming approach, O(m*n).
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0),
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      );
    }
  }
  return dp[m][n];
}

/**
 * Levenshtein similarity ratio ∈ [0, 1].
 * 1.0 = identical, 0.0 = completely different.
 */
export function levenshteinSimilarity(a: string, b: string): number {
  if (a.length === 0 && b.length === 0) return 1.0;
  const maxLen = Math.max(a.length, b.length);
  return 1.0 - levenshteinDistance(a, b) / maxLen;
}

// Field level scoring

/** Amount match: exact after rounding to 2dp. */
export function scoreAmount(expected: number, actual: number): number {
  return Math.round(expected * 100) === Math.round(actual * 100) ? 1 : 0;
}

/**
 * Date match: normalise both to YYYY-MM-DD and compare.
 * Handles various formats gracefully.
 */
export function normalizeDate(raw: string): string {
  // Already YYYY-MM-DD?
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  // DD/MM/YYYY
  const ddmmyyyy = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  // Try parsing with Date (handles "January 5th, 2025", RFC2822 etc.)
  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return raw; // can't normalise return as-is
}

export function scoreDate(expected: string, actual: string): number {
  return normalizeDate(expected) === normalizeDate(actual) ? 1 : 0;
}

/** Category match: case-insensitive exact match. */
export function scoreCategory(expected: string, actual: string): number {
  return expected.toLowerCase().trim() === actual.toLowerCase().trim() ? 1 : 0;
}

/** Merchant match: Levenshtein ratio (case-insensitive). */
export function scoreMerchant(expected: string, actual: string): number {
  return levenshteinSimilarity(
    expected.toLowerCase().trim(),
    actual.toLowerCase().trim(),
  );
}

/** Description match: Levenshtein ratio (case-insensitive). Informational only. */
export function scoreDescription(expected: string, actual: string): number {
  return levenshteinSimilarity(
    expected.toLowerCase().trim(),
    actual.toLowerCase().trim(),
  );
}

/** Composite weighted score for a matched expense pair. */
export function computeFieldScores(
  expected: ExpectedExpense,
  actual: BatchExtractedExpense,
): FieldScores {
  const amount = scoreAmount(expected.amount, actual.amount);
  const date = scoreDate(expected.date, actual.date);
  const category = scoreCategory(expected.category, actual.category);
  const merchant = scoreMerchant(expected.merchant, actual.merchant);
  const description = scoreDescription(
    expected.description,
    actual.description,
  );

  const composite =
    FIELD_WEIGHTS.amount * amount +
    FIELD_WEIGHTS.date * date +
    FIELD_WEIGHTS.category * category +
    FIELD_WEIGHTS.merchant * merchant +
    FIELD_WEIGHTS.description * description;

  return { amount, date, category, merchant, description, composite };
}

// Expense set matching

/**
 * Scores how well an extracted expense matches a ground truth expense (0–1),
 * combining merchant similarity (60%) and amount match (40%).
 * Used for greedy pairing in multi-expense emails.
 */
function pairScore(
  expected: ExpectedExpense,
  actual: BatchExtractedExpense,
): number {
  const merchantSim = scoreMerchant(expected.merchant, actual.merchant);
  const amountMatch = scoreAmount(expected.amount, actual.amount);
  // Weight merchant higher for pairing since amounts might be similar across expenses
  return merchantSim * 0.6 + amountMatch * 0.4;
}

/**
 * Greedy best-match pairing between expected and actual expense sets.
 * For each round, find the best (expected, actual) pair and lock it in.
 * Returns matched pairs, hallucinated actuals, and missed expecteds.
 */
export function matchExpenses(
  expected: ExpectedExpense[],
  actual: BatchExtractedExpense[],
): {
  matches: ExpenseMatchResult[];
  hallucinated: BatchExtractedExpense[];
  missed: ExpectedExpense[];
} {
  const usedExpected = new Set<number>();
  const usedActual = new Set<number>();
  const matches: ExpenseMatchResult[] = [];

  // Build score matrix
  const scores: { ei: number; ai: number; score: number }[] = [];
  for (let ei = 0; ei < expected.length; ei++) {
    for (let ai = 0; ai < actual.length; ai++) {
      scores.push({ ei, ai, score: pairScore(expected[ei], actual[ai]) });
    }
  }

  // Sort descending by score for greedy matching for the multi expense per email case
  scores.sort((a, b) => b.score - a.score);

  // Minimum threshold for a valid match (avoid pairing completely unrelated expenses)
  const MATCH_THRESHOLD = 0.3;

  for (const { ei, ai, score } of scores) {
    if (usedExpected.has(ei) || usedActual.has(ai)) continue;
    if (score < MATCH_THRESHOLD) continue;

    const fieldScores = computeFieldScores(expected[ei], actual[ai]);
    matches.push({
      expectedExpense: expected[ei],
      actualExpense: actual[ai],
      fieldScores,
      matched: true,
    });
    usedExpected.add(ei);
    usedActual.add(ai);
  }

  // Unmatched expected = missed: these are ground truth expenses that the model failed to extract.
  // They represent false negatives in extraction evaluation.
  const missed = expected.filter((_, i) => !usedExpected.has(i));

  // Unmatched actual = hallucinated: these are extracted expenses that do not correspond to any ground truth.
  // They represent false positives or hallucinations by the model.
  const hallucinated = actual.filter((_, i) => !usedActual.has(i));

  return { matches, hallucinated, missed };
}

// Classification scoring

/**
 * Score classification results against ground truth.
 * @param groundTruth  Array of labelled emails
 * @param predictedReceiptIds  Email IDs the LLM flagged as receipts
 */
export function scoreClassification(
  groundTruth: GroundTruthEmail[],
  predictedReceiptIds: string[],
): ClassificationMetrics {
  const predictedSet = new Set(predictedReceiptIds);

  const truePositives: string[] = [];
  const falsePositives: string[] = [];
  const falseNegatives: string[] = [];
  const trueNegatives: string[] = [];

  for (const email of groundTruth) {
    const isActualReceipt = email.extracted;
    const wasPredicted = predictedSet.has(email.id);

    if (isActualReceipt && wasPredicted) truePositives.push(email.id);
    else if (!isActualReceipt && wasPredicted) falsePositives.push(email.id);
    else if (isActualReceipt && !wasPredicted) falseNegatives.push(email.id);
    else trueNegatives.push(email.id);
  }

  const precision =
    truePositives.length + falsePositives.length > 0
      ? truePositives.length / (truePositives.length + falsePositives.length)
      : 0;

  const recall =
    truePositives.length + falseNegatives.length > 0
      ? truePositives.length / (truePositives.length + falseNegatives.length)
      : 0;

  const f1 =
    precision + recall > 0
      ? (2 * (precision * recall)) / (precision + recall)
      : 0;

  return {
    precision,
    recall,
    f1,
    truePositives,
    falsePositives,
    falseNegatives,
    trueNegatives,
    total: groundTruth.length,
  };
}

// Extraction scoring

/**
 * Score extraction results for a single email.
 *
 * Note: The expense-level precision, recall, and F1 scores are based on expense matches using merchant, amount, date, and category fields.
 * The description field is NOT included in the matching criteria or F1 calculation; it is reported separately as field accuracy.
 */
export function scoreEmailExtraction(
  emailId: string,
  from: string,
  subject: string,
  expectedExpenses: ExpectedExpense[],
  actualExpenses: BatchExtractedExpense[],
): EmailExtractionResult {
  const { matches, hallucinated, missed } = matchExpenses(
    expectedExpenses,
    actualExpenses,
  );

  const matchedCount = matches.length;
  const totalActual = actualExpenses.length;
  const totalExpected = expectedExpenses.length;

  const expensePrecision = totalActual > 0 ? matchedCount / totalActual : 0;
  const expenseRecall = totalExpected > 0 ? matchedCount / totalExpected : 0;
  const expenseF1 =
    expensePrecision + expenseRecall > 0
      ? (2 * (expensePrecision * expenseRecall)) /
        (expensePrecision + expenseRecall)
      : 0;

  const composites = matches.map((m) => m.fieldScores!.composite);
  const meanComposite =
    composites.length > 0
      ? composites.reduce((sum, c) => sum + c, 0) / composites.length
      : 0;

  return {
    emailId,
    from,
    subject,
    expectedExpenses,
    actualExpenses,
    matches,
    hallucinated,
    missed,
    expensePrecision,
    expenseRecall,
    expenseF1,
    meanComposite,
  };
}

/**
 * Aggregate extraction metrics across multiple emails.
 *
 * Note: The expense-level metrics (precision, recall, F1) do NOT include the description field in their calculation.
 * Description accuracy is reported separately in the fieldAccuracy object.
 */
export function aggregateExtractionMetrics(
  perEmail: EmailExtractionResult[],
): ExtractionMetrics {
  let totalExpected = 0;
  let totalExtracted = 0;
  let totalMatched = 0;
  let totalHallucinated = 0;
  let totalMissed = 0;

  // Accumulators for field accuracy
  const fieldTotals = {
    amount: 0,
    date: 0,
    category: 0,
    merchant: 0,
    description: 0,
  };
  let matchCount = 0;

  for (const email of perEmail) {
    totalExpected += email.expectedExpenses.length;
    totalExtracted += email.actualExpenses.length;
    totalMatched += email.matches.length;
    totalHallucinated += email.hallucinated.length;
    totalMissed += email.missed.length;

    for (const m of email.matches) {
      if (m.fieldScores) {
        fieldTotals.amount += m.fieldScores.amount;
        fieldTotals.date += m.fieldScores.date;
        fieldTotals.category += m.fieldScores.category;
        fieldTotals.merchant += m.fieldScores.merchant;
        fieldTotals.description += m.fieldScores.description;
        matchCount++;
      }
    }
  }

  const expensePrecision =
    totalExtracted > 0 ? totalMatched / totalExtracted : 0;
  const expenseRecall = totalExpected > 0 ? totalMatched / totalExpected : 0;
  const expenseF1 =
    expensePrecision + expenseRecall > 0
      ? (2 * (expensePrecision * expenseRecall)) /
        (expensePrecision + expenseRecall)
      : 0;

  const safeDiv = (n: number) => (matchCount > 0 ? n / matchCount : 0);
  const fieldAccuracy = {
    amount: safeDiv(fieldTotals.amount),
    date: safeDiv(fieldTotals.date),
    category: safeDiv(fieldTotals.category),
    merchant: safeDiv(fieldTotals.merchant),
    description: safeDiv(fieldTotals.description),
  };

  // Compute overall mean composite from per-email means (weighted by match count)
  const allComposites = perEmail.flatMap((e) =>
    e.matches.map((m) => m.fieldScores!.composite),
  );
  const meanComposite =
    allComposites.length > 0
      ? allComposites.reduce((s, c) => s + c, 0) / allComposites.length
      : 0;

  return {
    perEmail,
    expensePrecision,
    expenseRecall,
    expenseF1,
    meanComposite,
    fieldAccuracy,
    totalExpected,
    totalExtracted,
    totalMatched,
    totalHallucinated,
    totalMissed,
  };
}
