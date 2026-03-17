/** @fileoverview Types for LLM email expense extraction evaluation. */

import type {
  Email,
  BatchExtractedExpense,
} from "@backend/services/llmService.js";

export type { Email, BatchExtractedExpense };

// Ground-truth data shapes

/** A single expected expense from the ground-truth JSON. */
export interface ExpectedExpense {
  merchant: string;
  amount: number;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
}

/** One entry in *_emails.json an email with labelled ground truth. */
export interface GroundTruthEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  body: string;
  threadId: string;
  extracted: boolean; // Whether this email is a receipt or not
  expenses: ExpectedExpense[]; // Expected expenses to be extracted (empty array if not a receipt)
}

// Scoring types

/** Classification metrics for a single eval run. */
export interface ClassificationMetrics {
  precision: number;
  recall: number;
  f1: number;
  truePositives: string[]; // email IDs correctly flagged
  falsePositives: string[]; // email IDs incorrectly flagged
  falseNegatives: string[]; // receipt email IDs missed
  trueNegatives: string[]; // non-receipt IDs correctly ignored
  total: number;
}

/** Per-field scores for a matched (expected, actual) expense pair. */
export interface FieldScores {
  amount: number; // 0 or 1
  date: number; // 0 or 1
  category: number; // 0 or 1
  merchant: number; // 0.0–1.0 (Levenshtein ratio)
  description: number; // 0.0–1.0 (informational)
  composite: number; // weighted average
}

/** Result of matching one expected expense to one actual expense. */
export interface ExpenseMatchResult {
  expectedExpense: ExpectedExpense;
  actualExpense: BatchExtractedExpense | null;
  fieldScores: FieldScores | null;
  matched: boolean;
}

/** Extraction metrics for a single email. */
export interface EmailExtractionResult {
  emailId: string;
  from: string;
  subject: string;
  expectedExpenses: ExpectedExpense[];
  actualExpenses: BatchExtractedExpense[];
  matches: ExpenseMatchResult[];
  hallucinated: BatchExtractedExpense[]; // actual with no match
  missed: ExpectedExpense[]; // expected with no match
  expensePrecision: number;
  expenseRecall: number;
  expenseF1: number;
  meanComposite: number;
}

/** Aggregate extraction metrics across all emails. */
export interface ExtractionMetrics {
  perEmail: EmailExtractionResult[];
  expensePrecision: number;
  expenseRecall: number;
  expenseF1: number;
  meanComposite: number;
  fieldAccuracy: {
    amount: number;
    date: number;
    category: number;
    merchant: number;
    description: number;
  };
  totalExpected: number;
  totalExtracted: number;
  totalMatched: number;
  totalHallucinated: number;
  totalMissed: number;
}

// Latency & cost tracking

export interface LLMCallMetrics {
  functionName: string;
  responseTimeMs: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
}

// Report types

export type QualitativeGrade = "Excellent" | "Good" | "Needs review" | "Poor";

export interface EvalRunResult {
  timestamp: string;
  datasetName: string;
  classification?: ClassificationMetrics;
  extraction?: ExtractionMetrics;
  llmCalls: LLMCallMetrics[];
  durationMs: number;
}

export interface EvalReport {
  runs: EvalRunResult[];
  generatedAt: string;
}

// Field weight configuration

export const FIELD_WEIGHTS = {
  amount: 0.3,
  date: 0.2,
  category: 0.2,
  merchant: 0.2,
  description: 0.1,
} as const;

// Grading thresholds

export function gradeClassification(f1: number): QualitativeGrade {
  if (f1 >= 0.95) return "Excellent";
  if (f1 >= 0.85) return "Good";
  if (f1 >= 0.7) return "Needs review";
  return "Poor";
}

export function gradeExtraction(composite: number): QualitativeGrade {
  if (composite >= 0.9) return "Excellent";
  if (composite >= 0.75) return "Good";
  if (composite >= 0.6) return "Needs review";
  return "Poor";
}
