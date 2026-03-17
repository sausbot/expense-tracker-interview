# Evaluation Framework & Scoring for LLM Email Expense Extraction

### Overview

Two distinct eval tracks targeting the two LLM functions in `backend/src/services/llmService.ts`, with separate scoring strategies, shared infrastructure for reporting, and explicit ground truth creation as a prerequisite step.

---

### Step 0: Ground Truth Creation

**Why first:** You can't score extraction without expected outputs.

- **Classification ground truth**
  - golden emails contain what should be straightforward extractions
  - mock_emails contain mixed data 
  - edge_emails contain edge cases

- **Synthetic edge cases** — ensure these are covered
  - Foreign currency (€, £, ¥)
  - Refunds / negative amounts
  - Typos in merchant names
  - Missing amount or date
  - Misleading content (ads that mention prices, shipping-only notifications)
  - Multiple purchases in one email body
  - Non-standard date formats (DD/MM/YYYY, "January 5th, 2025")
- Pair each dataset csv with the ground truth json file of human labelled extractions

---

### Step 1: Shared Infrastructure (`evals/src/`)

- **Test runner** — Vitest-based, but with custom scoring logic layered on top
- **Scoring utilities** (`evals/src/scoring.ts`):
  - String similarity (Levenshtein ratio for merchant/description matching)
  - Amount tolerance (exact match after rounding to 2 decimal places)
  - Date normalization + exact match
  - Category exact match (case-insensitive)
  - Expense set matching (Hungarian algorithm or greedy best-match to pair expected ↔ actual expenses)
- **Data loaders** (`evals/src/dataLoader.ts`):
  - CSV parser for email data
  - JSON loader for ground truth
  - Combine email + ground truth into test cases
- **Report generator** (`evals/src/reportGenerator.ts`):
  - Collects results from both eval tracks
  - Outputs HTML report to `evals/reports/report.html`
  - Includes tables, per-case breakdowns, aggregate metrics, and trend charts (comparison across runs via timestamped JSON snapshots)

---

### Step 2: Eval Track A — Classification (`filterReceiptEmails`)

**What it tests:** Does the LLM correctly identify which emails are receipts?

**Metrics (email-level):**
| Metric | Definition |
|--------|-----------|
| **Precision** | Of emails the LLM flagged as receipts, how many actually are? |
| **Recall** | Of actual receipt emails, how many did the LLM flag? |
| **F1** | Harmonic mean of precision and recall |
| **False positives** | List of specific emails incorrectly flagged (with `from`/`subject` for debugging) |
| **False negatives** | List of receipt emails the LLM missed |

**Test cases:**
1. mock_emails.csv + mock_emails.json (mixed dataset)
2. edge_emails.csv + edge_ground_truth.json (edge cases)
3. golden_emails.csv + golden_emails.json (straightforward cases)

**Consistency measurement (Will leave out for now):**
- Run each test case **3 times**
- Report mean ± std dev for precision/recall/F1
- Flag any email where classification flips between runs

---

### Step 3: Eval Track B — Extraction (`extractExpensesFromEmails`)

**What it tests:** Given receipt emails, does the LLM correctly extract structured expense data?

**Two-layer scoring:**

#### Layer 1: Expense-level matching
- For each email, compare the **set** of extracted expenses to the **set** of expected expenses
- Match expenses using a greedy best-match on (merchant similarity + amount match) to pair them
  | Metric | Definition |
  |--------|-----------|
  | **Expense precision** | Of expenses the LLM extracted, how many match an expected expense? |
  | **Expense recall** | Of expected expenses, how many were extracted? |
  | **Expense F1** | Harmonic mean of precision and recall |
  | **Hallucinated expenses** | Extracted expenses with no match in ground truth |
  | **Missed expenses** | Ground truth expenses not found in output |
  
  **Note:** Expense-level precision, recall, and F1 are based on expense matches using merchant, amount, date, and category fields. The description field is NOT included in the matching criteria or F1 calculation; it is included in the composite score (see below) and reported separately as field accuracy.

#### Layer 2: Field-level accuracy (per matched expense pair)
For each matched (expected, actual) pair, score individual fields:

| Field | Scoring method | Score range |
|-------|---------------|-------------|
| **amount** | Exact match after rounding to 2dp | 0 or 1 |
| **date** | Exact match after normalization to YYYY-MM-DD | 0 or 1 |
| **category** | Exact match (case-insensitive) | 0 or 1 |
| **merchant** | Levenshtein similarity ratio | 0.0–1.0 (threshold ≥0.7 for "match") |
| **description** | Levenshtein similarity ratio | 0.0–1.0 (informational, no threshold) |

**Composite score per expense:** weighted average of field scores (e.g., amount 30%, date 20%, category 20%, merchant 20%, description 10%)

**Aggregate metrics:**
- Mean composite score across all matched expenses
- Per-field accuracy rates across all test cases

**Consistency measurement (Left for future implementation)**
- 3 runs per test case
- Report variance in expense count, field values, and composite scores

---

### Step 4: Latency & Cost Tracking (left for future implementation)

Instrument each LLM call to capture:
- **Response time** (ms) per call
- **Token usage** (prompt tokens, completion tokens) — available from Gemini API response metadata
- **Estimated cost** per call (based on Gemini pricing)
- Aggregate: avg/p95 latency, total tokens, total cost per eval run

Include in HTML report as a dedicated section.

---

### Step 6: HTML Report

Auto-generated after each eval run to `evals/reports/report_<timestamp>.html` plus a `report_latest.html` symlink.

**Sections:**
1. **Summary dashboard** — overall F1 for classification and extraction, pass/fail counts, qualitative grade
2. **Classification results** — precision/recall/F1 table, false positive/negative lists
3. **Extraction results** — per-email breakdown with field scores, expense-level matching details
4. **Field accuracy heatmap** — which fields are weakest across all test cases
5. **Edge case results** — pass/fail per edge case with notes
6. **Consistency analysis** — variance across multiple runs, flagged flaky cases
7. **Latency & cost** — per-call timings, token usage, cost estimates
8. **Trend comparison** — if previous run snapshots exist, show regression/improvement

**Qualitative grading thresholds:**
| Grade | Classification F1 | Extraction composite |
|-------|-------------------|---------------------|
| Excellent | ≥ 0.95 | ≥ 0.90 |
| Good | ≥ 0.85 | ≥ 0.75 |
| Needs review | ≥ 0.70 | ≥ 0.60 |
| Poor | < 0.70 | < 0.60 |

---

### Step 7: File Structure

```
evals/
├── data/
│   ├── mock_emails.csv                  # existing, has classification labels
│   ├── mock_emails.json                 # hand-labeled expected extractions
│   ├── edge_emails.csv                  # edge case emails
│   ├── edge_ground_truth.json           # expected outputs for synthetics
│   ├── golden_emails.csv                # straightforward extractions
│   └── golden_emails.json               # expected outputs
├── src/
│   ├── score.ts                         # string similarity, matching, metrics
│   ├── dataLoader.ts                    # CSV/JSON parsing, test case assembly
│   ├── reportGenerator.ts               # HTML report builder
│   └── types.ts                         # eval-specific types
├── tests/
│   ├── classification.eval.ts           # Track A: filterReceiptEmails
│   └── extraction.eval.ts               # Track B: extractExpensesFromEmails
├── reports/
│   ├── report_latest.html               # generated
│   └── snapshots/                       # timestamped JSON for trend tracking
├── package.json                         # vitest + eval dependencies
└── vitest.config.ts                     # eval-specific config (longer timeouts)
```

---

### Step 8: Execution & Iteration

1. `GEMINI_API_KEY` in `backend/.env` is required
2. `npm run eval` from `evals/` runs both tracks, generates report
3. `npm run eval:classification` or `npm run eval:extraction` to run individually
4. Review report, iterate on:
   - Ground truth corrections (LLM might be right and labels wrong)
   - Prompt tuning in llmService.ts based on systematic failure patterns
   - Scoring thresholds (merchant similarity cutoff, composite weights)
5. Commit snapshot JSONs for trend tracking across iterations

---
