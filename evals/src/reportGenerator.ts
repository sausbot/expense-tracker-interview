/** @fileoverview HTML report generator for evaluation results and snapshot management. */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type {
  ClassificationMetrics,
  ExtractionMetrics,
  EvalRunResult,
  LLMCallMetrics,
  QualitativeGrade,
} from "./types.js";
import { gradeClassification, gradeExtraction } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORTS_DIR = path.resolve(__dirname, "../reports");
const SNAPSHOTS_DIR = path.join(REPORTS_DIR, "snapshots");

// Ensure directories exist
function ensureDirs() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.mkdirSync(SNAPSHOTS_DIR, { recursive: true });
}

// Snapshot persistence

export function saveSnapshot(
  runs: EvalRunResult[],
  opts?: { classificationOnly?: boolean },
): string {
  ensureDirs();
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  // Use 'classification' for classification-only, 'extraction' for extraction/full eval
  const prefix = opts?.classificationOnly
    ? "classification_snapshot_"
    : "extraction_snapshot_";
  const filename = `${prefix}${ts}.json`;
  const filePath = path.join(SNAPSHOTS_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(runs, null, 2));
  return filePath;
}

export function loadPreviousSnapshots(): EvalRunResult[][] {
  ensureDirs();
  const files = fs
    .readdirSync(SNAPSHOTS_DIR)
    .filter((f) => f.startsWith("snapshot_") && f.endsWith(".json"))
    .sort();

  return files.map((f) => {
    const raw = fs.readFileSync(path.join(SNAPSHOTS_DIR, f), "utf-8");
    return JSON.parse(raw) as EvalRunResult[];
  });
}

// HTML helpers
function gradeColor(grade: QualitativeGrade): string {
  switch (grade) {
    case "Excellent":
      return "#22c55e";
    case "Good":
      return "#3b82f6";
    case "Needs review":
      return "#f59e0b";
    case "Poor":
      return "#ef4444";
  }
}

function pct(n: number): string {
  return (n * 100).toFixed(1) + "%";
}

function num(n: number, dp = 3): string {
  return n.toFixed(dp);
}

function badge(grade: QualitativeGrade): string {
  return `<span style="background:${gradeColor(grade)};color:#fff;padding:2px 10px;border-radius:4px;font-weight:600;">${grade}</span>`;
}

// Section renderers
function renderSummary(runs: EvalRunResult[]): string {
  const sections: string[] = [];
  for (const run of runs) {
    const classGrade = run.classification
      ? gradeClassification(run.classification.f1)
      : null;
    const extractGrade = run.extraction
      ? gradeExtraction(run.extraction.meanComposite)
      : null;

    sections.push(`
      <div class="card">
        <h3>${run.datasetName}</h3>
        <p>Duration: ${(run.durationMs / 1000).toFixed(1)}s</p>
        ${run.classification ? `<p>Classification F1: <strong>${pct(run.classification.f1)}</strong> ${badge(classGrade!)}</p>` : ""}
        ${run.extraction ? `<p>Extraction Composite: <strong>${pct(run.extraction.meanComposite)}</strong> ${badge(extractGrade!)}</p>` : ""}
      </div>
    `);
  }
  return `<section><h2>Summary Dashboard</h2><div class="grid">${sections.join("")}</div></section>`;
}

function renderClassification(
  metrics: ClassificationMetrics,
  datasetName: string,
): string {
  const grade = gradeClassification(metrics.f1);
  return `
    <section>
      <h2>Classification Results — ${datasetName}</h2>
      <p>Grade: ${badge(grade)}</p>
      <table>
        <thead><tr><th>Metric</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Precision</td><td>${pct(metrics.precision)}</td></tr>
          <tr><td>Recall</td><td>${pct(metrics.recall)}</td></tr>
          <tr><td>F1</td><td>${pct(metrics.f1)}</td></tr>
          <tr><td>True Positives</td><td>${metrics.truePositives.length}</td></tr>
          <tr><td>False Positives</td><td>${metrics.falsePositives.length}</td></tr>
          <tr><td>False Negatives</td><td>${metrics.falseNegatives.length}</td></tr>
          <tr><td>True Negatives</td><td>${metrics.trueNegatives.length}</td></tr>
          <tr><td>Total Emails</td><td>${metrics.total}</td></tr>
        </tbody>
      </table>
      ${
        metrics.falsePositives.length > 0
          ? `
        <h4>False Positives (incorrectly flagged as receipts)</h4>
        <ul>${metrics.falsePositives.map((id) => `<li><code>${id}</code></li>`).join("")}</ul>
      `
          : ""
      }
      ${
        metrics.falseNegatives.length > 0
          ? `
        <h4>False Negatives (receipts missed)</h4>
        <ul>${metrics.falseNegatives.map((id) => `<li><code>${id}</code></li>`).join("")}</ul>
      `
          : ""
      }
    </section>
  `;
}

function renderExtraction(
  metrics: ExtractionMetrics,
  datasetName: string,
): string {
  const grade = gradeExtraction(metrics.meanComposite);

  const perEmailRows = metrics.perEmail
    .map(
      (e) => `
    <tr>
      <td title="${e.emailId}"><code>${e.emailId.substring(0, 12)}…</code></td>
      <td>${e.subject.substring(0, 40)}</td>
      <td>${e.expectedExpenses.length}</td>
      <td>${e.actualExpenses.length}</td>
      <td>${e.matches.length}</td>
      <td>${e.hallucinated.length}</td>
      <td>${e.missed.length}</td>
      <td>${pct(e.expenseF1)}</td>
      <td>${pct(e.meanComposite)}</td>
    </tr>
  `,
    )
    .join("");

  return `
    <section>
      <h2>Extraction Results — ${datasetName}</h2>
      <p>Grade: ${badge(grade)}</p>
      <table>
        <thead><tr><th>Metric</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Expense Precision</td><td>${pct(metrics.expensePrecision)}</td></tr>
          <tr><td>Expense Recall</td><td>${pct(metrics.expenseRecall)}</td></tr>
          <tr><td>Expense F1</td><td>${pct(metrics.expenseF1)}</td></tr>
          <tr><td>Mean Composite Score</td><td>${pct(metrics.meanComposite)}</td></tr>
          <tr><td>Total Expected</td><td>${metrics.totalExpected}</td></tr>
          <tr><td>Total Extracted</td><td>${metrics.totalExtracted}</td></tr>
          <tr><td>Total Matched</td><td>${metrics.totalMatched}</td></tr>
          <tr><td>Hallucinated</td><td>${metrics.totalHallucinated}</td></tr>
          <tr><td>Missed</td><td>${metrics.totalMissed}</td></tr>
        </tbody>
      </table>

      <h3>Field Accuracy Heatmap</h3>
      <table>
        <thead><tr><th>Field</th><th>Accuracy</th><th>Bar</th></tr></thead>
        <tbody>
          ${Object.entries(metrics.fieldAccuracy)
            .map(
              ([field, acc]) => `
            <tr>
              <td>${field}</td>
              <td>${pct(acc)}</td>
              <td><div style="background:${acc >= 0.8 ? "#22c55e" : acc >= 0.6 ? "#f59e0b" : "#ef4444"};width:${Math.round(acc * 200)}px;height:18px;border-radius:3px;"></div></td>
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>

      <h3>Per-Email Breakdown</h3>
      <table class="small">
        <thead>
          <tr><th>Email ID</th><th>Subject</th><th>Expected</th><th>Extracted</th><th>Matched</th><th>Halluc.</th><th>Missed</th><th>F1</th><th>Composite</th></tr>
        </thead>
        <tbody>${perEmailRows}</tbody>
      </table>
    </section>
  `;
}

function renderLatencyCost(llmCalls: LLMCallMetrics[]): string {
  if (llmCalls.length === 0) return "";

  const times = llmCalls.map((c) => c.responseTimeMs).sort((a, b) => a - b);
  const avg = times.reduce((s, t) => s + t, 0) / times.length;
  const p95 = times[Math.floor(times.length * 0.95)] ?? times[times.length - 1];
  const totalTokens = llmCalls.reduce((s, c) => s + (c.totalTokens ?? 0), 0);
  const totalCost = llmCalls.reduce((s, c) => s + (c.estimatedCostUsd ?? 0), 0);

  const rows = llmCalls
    .map(
      (c) => `
    <tr>
      <td>${c.functionName}</td>
      <td>${c.responseTimeMs.toFixed(0)} ms</td>
      <td>${c.promptTokens ?? "—"}</td>
      <td>${c.completionTokens ?? "—"}</td>
      <td>${c.totalTokens ?? "—"}</td>
      <td>${c.estimatedCostUsd != null ? "$" + c.estimatedCostUsd.toFixed(4) : "—"}</td>
    </tr>
  `,
    )
    .join("");

  return `
    <section>
      <h2>Latency &amp; Cost</h2>
      <table>
        <thead><tr><th>Metric</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Avg Response Time</td><td>${avg.toFixed(0)} ms</td></tr>
          <tr><td>P95 Response Time</td><td>${p95.toFixed(0)} ms</td></tr>
          <tr><td>Total Tokens</td><td>${totalTokens}</td></tr>
          <tr><td>Estimated Total Cost</td><td>$${totalCost.toFixed(4)}</td></tr>
        </tbody>
      </table>
      <h3>Per-Call Details</h3>
      <table class="small">
        <thead><tr><th>Function</th><th>Time</th><th>Prompt Tokens</th><th>Completion</th><th>Total</th><th>Est. Cost</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </section>
  `;
}

function renderTrend(
  currentRuns: EvalRunResult[],
  previousSnapshots: EvalRunResult[][],
): string {
  if (previousSnapshots.length === 0) return "";

  // Build a simple table showing the most recent prior run vs current
  const prevRuns = previousSnapshots[previousSnapshots.length - 1];

  const rows: string[] = [];
  for (const curr of currentRuns) {
    const prev = prevRuns.find((p) => p.datasetName === curr.datasetName);
    if (!prev) continue;

    const classF1Curr = curr.classification?.f1;
    const classF1Prev = prev.classification?.f1;
    const extCompCurr = curr.extraction?.meanComposite;
    const extCompPrev = prev.extraction?.meanComposite;

    const delta = (c?: number, p?: number) => {
      if (c == null || p == null) return "—";
      const d = c - p;
      const arrow = d > 0 ? "▲" : d < 0 ? "▼" : "→";
      const color = d > 0 ? "#22c55e" : d < 0 ? "#ef4444" : "#888";
      return `<span style="color:${color}">${arrow} ${(d * 100).toFixed(1)}pp</span>`;
    };

    rows.push(`
      <tr>
        <td>${curr.datasetName}</td>
        <td>${classF1Curr != null ? pct(classF1Curr) : "—"}</td>
        <td>${classF1Prev != null ? pct(classF1Prev) : "—"}</td>
        <td>${delta(classF1Curr, classF1Prev)}</td>
        <td>${extCompCurr != null ? pct(extCompCurr) : "—"}</td>
        <td>${extCompPrev != null ? pct(extCompPrev) : "—"}</td>
        <td>${delta(extCompCurr, extCompPrev)}</td>
      </tr>
    `);
  }

  if (rows.length === 0) return "";

  return `
    <section>
      <h2>Trend Comparison (vs previous run)</h2>
      <table>
        <thead>
          <tr>
            <th>Dataset</th>
            <th>Class. F1 (now)</th><th>Class. F1 (prev)</th><th>Δ</th>
            <th>Extr. Comp (now)</th><th>Extr. Comp (prev)</th><th>Δ</th>
          </tr>
        </thead>
        <tbody>${rows.join("")}</tbody>
      </table>
    </section>
  `;
}

// Main report generator

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; padding: 24px; max-width: 1200px; margin: 0 auto; }
  h1 { font-size: 1.8em; margin-bottom: 4px; }
  h2 { font-size: 1.3em; margin: 24px 0 12px; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px; }
  h3 { font-size: 1.1em; margin: 16px 0 8px; }
  h4 { font-size: 1em; margin: 12px 0 6px; }
  .subtitle { color: #64748b; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; background: #fff; border-radius: 6px; overflow: hidden; }
  th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
  th { background: #f1f5f9; font-weight: 600; font-size: 0.85em; text-transform: uppercase; letter-spacing: 0.03em; }
  table.small th, table.small td { padding: 4px 8px; font-size: 0.85em; }
  code { background: #f1f5f9; padding: 1px 4px; border-radius: 3px; font-size: 0.9em; }
  ul { margin: 4px 0 12px 20px; }
  section { margin-bottom: 16px; }
`;

export function generateReport(
  runs: EvalRunResult[],
  opts?: { classificationOnly?: boolean },
): string {
  const previousSnapshots = loadPreviousSnapshots();
  const allLlmCalls = runs.flatMap((r) => r.llmCalls);

  let body = renderSummary(runs);

  for (const run of runs) {
    if (run.classification) {
      body += renderClassification(run.classification, run.datasetName);
    }
    if (!opts?.classificationOnly && run.extraction) {
      body += renderExtraction(run.extraction, run.datasetName);
    }
  }

  if (!opts?.classificationOnly) {
    body += renderLatencyCost(allLlmCalls);
    body += renderTrend(runs, previousSnapshots);
  }

  const isClassification = !!opts?.classificationOnly;
  // Use 'Classification Report' or 'Extraction Report' for headers/titles
  const reportTitle = isClassification
    ? "Classification Report"
    : "Extraction Report";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${reportTitle} — ${new Date().toISOString().slice(0, 19)}</title>
  <style>${CSS}</style>
</head>
<body>
  <h1>LLM Email Eval ${reportTitle}</h1>
  <p class="subtitle">Generated at ${new Date().toISOString()} | ${runs.length} dataset(s)</p>
  ${body}
</body>
</html>`;

  return html;
}

/**
 * Write the HTML report to disk and save a snapshot.
 * Returns the path to the HTML report.
 */

export function writeReport(
  runs: EvalRunResult[],
  opts?: { classificationOnly?: boolean },
): string {
  ensureDirs();

  const html = generateReport(runs, opts);
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const isClassification = !!opts?.classificationOnly;
  // Use 'classification' for classification-only, 'extraction' for extraction/full eval
  const prefix = isClassification
    ? "classification_report_"
    : "extraction_report_";
  const reportPath = path.join(REPORTS_DIR, `${prefix}${ts}.html`);
  fs.writeFileSync(reportPath, html);

  // Save JSON snapshot for trend tracking
  saveSnapshot(runs, opts);

  return reportPath;
}
