/** @fileoverview Data loaders for evaluation framework: JSON ground truth loading and test case assembly utilities. */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { GroundTruthEmail, Email } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../data");

/**
 * Load ground truth from a JSON file in the data/ directory.
 * Each file is an array of GroundTruthEmail entries.
 */
export function loadGroundTruth(filename: string): GroundTruthEmail[] {
  const filePath = path.join(DATA_DIR, filename);
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as GroundTruthEmail[];
}

/**
 * Convert ground-truth entries into Email objects suitable for
 * passing to the LLM functions (filterReceiptEmails, extractExpensesFromEmails).
 */
export function groundTruthToEmails(entries: GroundTruthEmail[]): Email[] {
  return entries.map((e) => ({
    id: e.id,
    from: e.from,
    subject: e.subject,
    date: e.date,
    body: e.body,
  }));
}

/**
 * Filter ground truth to only receipt emails (those with expected expenses).
 */
export function getReceiptEmails(
  entries: GroundTruthEmail[],
): GroundTruthEmail[] {
  return entries.filter((e) => e.extracted);
}

/**
 * Get the set of email IDs that are receipts in the ground truth.
 */
export function getReceiptIds(entries: GroundTruthEmail[]): string[] {
  return entries.filter((e) => e.extracted).map((e) => e.id);
}

// Dataset presets for easy loading in tests
export type DatasetName = "mock" | "golden" | "edge";

const DATASET_FILES: Record<DatasetName, string> = {
  mock: "mock_emails.json",
  golden: "golden_emails.json",
  edge: "edge_emails.json",
};

export function loadDataset(name: DatasetName): GroundTruthEmail[] {
  return loadGroundTruth(DATASET_FILES[name]);
}

/**
 * Load all three datasets combined.
 */
export function loadAllDatasets(): {
  mock: GroundTruthEmail[];
  golden: GroundTruthEmail[];
  edge: GroundTruthEmail[];
} {
  return {
    mock: loadDataset("mock"),
    golden: loadDataset("golden"),
    edge: loadDataset("edge"),
  };
}
