# ReceiptGuard — Instant AI Payment Screenshot Forensics

ReceiptGuard is a full-stack cybersecurity web application that detects fake, edited, and replayed mobile banking or digital wallet payment screenshots in seconds using **Gemini Multimodal Vision** paired with **deterministic replay-attack and order-context guardrails**.

---

## Table of Contents

1. [Overview & Problem Statement](#1-overview--problem-statement)
2. [Key Features](#2-key-features)
3. [Tech Stack](#3-tech-stack)
4. [Project Structure](#4-project-structure)
5. [Architecture & Data Flow](#5-architecture--data-flow)
6. [Built-in HTML5 Canvas Demo Presets](#6-built-in-html5-canvas-demo-presets)
7. [API Specification (`POST /api/forensic-scan`)](#7-api-specification-post-apiforensic-scan)
8. [Gemini Multimodal Vision Configuration](#8-gemini-multimodal-vision-configuration)
9. [Deterministic Guardrail Logic](#9-deterministic-guardrail-logic)
10. [UI & Design System](#10-ui--design-system)
11. [Environment Variables & Local Setup](#11-environment-variables--local-setup)
12. [Testing, Linting & Production Build](#12-testing-linting--production-build)
13. [Security & Operational Guidelines](#13-security--operational-guidelines)

---

## 1. Overview & Problem Statement

Merchants, e-commerce sellers, and peer-to-peer marketplaces frequently accept mobile wallet and bank transfer screenshots as proof of payment before dispatching goods. Fraudsters exploit this workflow with:

- **Digit & Font Splicing:** Editing `PKR 500` to `PKR 5,000` using mismatched fonts, weights, or background color patches.
- **Chronological & Status Spoofing:** Presenting a screenshot whose top phone status-bar clock is earlier than the receipt timestamp, or disguising a `Processing`/`Pending` transfer behind a green checkmark badge.
- **Replay Attacks:** Resubmitting an old, genuine payment receipt (`TXN-89420194`) across multiple orders.
- **Order Context Mismatches:** Sending a screenshot for a lower amount or a different recipient account.

ReceiptGuard combines multimodal visual inspection on the server with deterministic client-side guardrails to give sellers an immediate, structured verdict (`LOW RISK`, `MEDIUM RISK`, or `HIGH RISK`) and a numeric risk score (`0–100`).

---

## 2. Key Features

- **Seller Order Context Verification:** Side-by-side `Expected Amount` (default: `5,000`) and `Expected Recipient` (default: `Ali Traders`) inputs cross-checked against the receipt.
- **One-Click HTML5 Canvas Demo Presets:** Three offscreen Canvas generators (`Genuine Transfer`, `Edited Amount Scam`, `Clock & Status Trap`) so evaluators can test realistic receipts immediately without external files.
- **Custom Screenshot Upload:** Drag-and-drop or file-picker dropzone accepting `PNG`, `JPG`, and `WEBP` images.
- **Structured Forensic Verdict Panel:**
  - High-contrast **Risk Verdict Banner** (`LOW RISK`, `MEDIUM RISK`, `HIGH RISK`) with `0–100` score and seller action directive.
  - **Forensic Red Flags** list detailing exact visual, typographic, chronological, status, or context anomalies.
  - **Extracted Receipt Fields** table displaying `Amount`, `Currency`, `Recipient`, `Transaction ID`, `Status`, `Receipt Timestamp`, and `Phone Status-Bar Clock` in tabular monospace numerals.
  - **Mandatory Verification Notice** reminding sellers to confirm settled funds inside their official banking app.
  - **Collapsible "Gemini AI Raw JSON & Telemetry" Drawer** exposing the live structured JSON returned by Gemini along with model name and scan duration.
- **Deterministic In-Memory Replay Attack Guardrail:** Tracks scanned Transaction IDs in an in-memory `Set<string>` for the active session, displays the live cached count, flags duplicate Transaction IDs as `HIGH RISK`, and provides a **Reset Replay History** control.

---

## 3. Tech Stack

| Layer | Technology | Version / Purpose |
| :--- | :--- | :--- |
| **Frontend** | React + TypeScript | `react ^19.0.1`, `typescript ^7.0.2` |
| **Styling** | Tailwind CSS v4 | `tailwindcss ^4.3.3`, `@tailwindcss/vite ^4.3.3` |
| **Icons** | Lucide React | `lucide-react ^0.546.0` |
| **Build Tool** | Vite | `vite ^8.3.0`, `@vitejs/plugin-react ^6.1.1` |
| **Backend Server** | Express + Node.js | `express ^4.21.2`, Node.js `v22+` (`tsx ^4.21.0` in dev) |
| **AI SDK & Model** | Google Gen AI SDK | `@google/genai` (`gemini-4-hydrogen` multimodal vision) |
| **Unit Testing** | Node Built-in Test Runner | `node:test` + `node:assert/strict` executed via `tsx --test` |

---

## 4. Project Structure

```text
/
├── .env.example                       # Environment variable template (GEMINI_API_KEY, APP_URL)
├── .gitignore                         # Git ignore rules
├── index.html                         # HTML shell, SEO/OG meta tags, and Google Fonts imports
├── metadata.json                      # Application manifest & server-side Gemini capability declaration
├── package.json                       # Scripts (dev, start, build, preview, clean, lint) & dependencies
├── tsconfig.json                      # TypeScript compiler configuration
├── vite.config.ts                     # Vite + React + Tailwind v4 configuration
├── server.ts                          # Express server, /api/forensic-scan route, and Vite/static hosting
├── README.md                          # Complete project documentation
└── src/
    ├── main.tsx                       # React root mount
    ├── index.css                      # Tailwind CSS v4 import & custom font theme variables
    ├── App.tsx                        # Workspace state orchestration & scan lifecycle
    ├── types/
    │   └── forensic.ts                # Shared TypeScript interfaces & union types
    ├── components/
    │   ├── Header.tsx                 # Top bar (Shield icon, title, Gemini badge, subtitle)
    │   ├── InputPanel.tsx             # Left column: Context inputs, presets, dropzone, preview, scan CTA
    │   └── VerdictPanel.tsx           # Right column: Checklist, loading/error states, verdict, JSON drawer
    └── utils/
        ├── receiptGenerator.ts        # Offscreen HTML5 Canvas generators for the 3 demo presets
        ├── forensicGuardrail.ts       # Pure replay detection, context mismatch, & verdict styling logic
        ├── forensicGuardrail.test.ts  # Deterministic unit tests for guardrail functions
        ├── auditLogger.ts             # NDJSON audit log writer, key redaction, & tail reader
        └── auditLogger.test.ts        # Unit tests for audit logging and redaction
```

> Runtime audit logs are written automatically to `logs/receiptguard.log` (gitignored via `*.log`).

---

## 5. Architecture & Data Flow

```text
+-------------------------------------------------------------------------+
|                        Browser (React + Vite SPA)                       |
|                                                                         |
|  1. Seller Context (Expected Amount, Expected Recipient)                |
|  2. Evidence Source:                                                    |
|     - Offscreen HTML5 Canvas Preset (receiptGenerator.ts)               |
|     - OR Custom PNG / JPG / WEBP Upload                                 |
|  3. POST /api/forensic-scan { imageBase64, mimeType, expected* }        |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                    Express Backend (server.ts :3000)                    |
|                                                                         |
|  1. Validates MIME type (png/jpeg/webp) & non-empty expected fields     |
|  2. Calls GoogleGenAI (@google/genai) with process.env.GEMINI_API_KEY   |
|  3. Enforces systemInstruction + JSON responseSchema (gemini-4-hydrogen)|
|  4. Returns { result: ForensicScanResult, telemetry }                   |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|              Deterministic Guardrails (forensicGuardrail.ts)            |
|                                                                         |
|  1. Numeric Amount Check (parseNumericAmount vs Expected Amount)        |
|  2. Recipient Substring/Normalized Check (vs Expected Recipient)        |
|  3. Replay Attack Check (normalized transaction_id in seen Set<string>) |
|  4. Records valid new transaction_id into session Set<string>           |
|  5. Renders Risk Verdict Banner, Red Flags, Fields Grid, & Raw JSON     |
+-------------------------------------------------------------------------+
```

---

## 6. Built-in HTML5 Canvas Demo Presets

`src/utils/receiptGenerator.ts` renders 2x-scaled `440×780` (`880×1560` physical pixels) mobile banking receipts (`MeezanPay Digital` e-Receipts) directly onto an offscreen `<canvas>` element and exports them as PNG data URLs:

| Preset ID | Button Label | Transaction ID | Amount | Receipt Time | Status-Bar Clock | Status & Visual Anomaly |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `genuine` | **Genuine Transfer** | `TXN-89420194` | `PKR 5,000` | `12 Dec 2026 · 14:08` | `14:10` | Clean `Completed` receipt with uniform sans-serif typography and valid clock progression (`14:10 > 14:08`). |
| `edited_amount` | **Edited Amount Scam** | `TXN-89420195` | `PKR 5,000` (tampered from `500`) | `12 Dec 2026 · 14:12` | `14:14` | Off-color `#EEF2F7` rectangular patch (`rgba(148,163,184,0.35)` border) over `,00 0`, uneven spacing, and final `0` rendered in serif `Georgia 40px` shifted `+2.5px` off baseline. |
| `clock_trap` | **Clock & Status Trap** | `TXN-89420196` | `PKR 5,000` | `12 Dec 2026 · 14:25` | `13:50` | Chronological impossibility (`13:50` phone clock is 35 minutes earlier than `14:25` transfer) and `Processing` status disguised inside a green badge with a green checkmark icon. |

---

## 7. API Specification (`POST /api/forensic-scan`)

### Request Body (`application/json`, max 16 MB)

```json
{
  "imageBase64": "<base64-encoded image bytes without data URL prefix>",
  "mimeType": "image/png",
  "expectedAmount": "5,000",
  "expectedRecipient": "Ali Traders"
}
```

- `mimeType` allowlist: `image/png`, `image/jpeg`, `image/webp`.
- `expectedAmount` and `expectedRecipient` must be non-empty strings.

### Success Response (`200 OK`)

```json
{
  "result": {
    "risk_level": "HIGH",
    "risk_score": 95,
    "extracted": {
      "amount": "5,000",
      "currency": "PKR",
      "recipient": "Ali Traders",
      "transaction_id": "TXN-89420195",
      "status": "Completed",
      "receipt_time": "12 Dec 2026 · 14:12",
      "status_bar_time": "14:14"
    },
    "red_flags": [
      "Visible rectangular gray background patch with distinct box edges surrounding ',00 0' in the amount field",
      "Font family mismatch on the final '0' in '5,000', which uses a serif typeface instead of the sans-serif font used for '5,00'"
    ],
    "action_advice": "DO NOT RELEASE GOODS — High Tampering Probability"
  },
  "telemetry": {
    "model": "gemini-4-hydrogen",
    "durationMs": 6420,
    "timestamp": "2026-12-12T09:20:50.429Z"
  }
}
```

### Error Responses

- `400 Bad Request`: Missing `imageBase64`, unsupported `mimeType`, or missing order context fields.
- `500 Internal Server Error`: `GEMINI_API_KEY` is missing or invalid on the server.
- `502 Bad Gateway`: Upstream Gemini API failure or malformed/empty response.

### Audit Logfile & Inspection Endpoint (`GET /api/audit-log`)

Every server startup and forensic scan attempt appends a structured NDJSON line to `logs/receiptguard.log` via `src/utils/auditLogger.ts`:

- **Events logged:** `SERVER_START`, `FORENSIC_SCAN_SUCCESS`, `FORENSIC_SCAN_REJECTED`, `FORENSIC_SCAN_ERROR`.
- **Privacy & secret safety:** Raw base64 image payloads and API keys are never written to disk; error strings are sanitized with `redactSensitiveText()`.

Example `logs/receiptguard.log` line:

```json
{"timestamp":"2026-12-12T10:38:08.234Z","event":"FORENSIC_SCAN_SUCCESS","statusCode":200,"durationMs":5957,"mimeType":"image/png","imageBytes":68412,"expectedAmount":"5,000","expectedRecipient":"Ali Traders","riskLevel":"LOW","riskScore":0,"transactionId":"TXN-89420194","redFlagsCount":0,"model":"gemini-4-hydrogen"}
```

- **Tail endpoint:** `GET /api/audit-log?limit=50` returns up to `200` recent entries:

```json
{
  "logFile": "logs/receiptguard.log",
  "count": 1,
  "entries": [
    {
      "timestamp": "2026-12-12T10:38:08.234Z",
      "event": "SERVER_START",
      "statusCode": 200,
      "port": 3000
    }
  ]
}
```

---

## 8. Gemini Multimodal Vision Configuration

Configured in `server.ts`:

- **SDK:** `@google/genai` (`GoogleGenAI`) with `User-Agent: aistudio-build`.
- **Model:** `gemini-4-hydrogen`.
- **Thinking Configuration:** `thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM }` and `seed: 42` for deterministic, balanced multimodal reasoning.
- **Structured Output:** `responseMimeType: 'application/json'` with a strict `responseSchema` using `Type` (`OBJECT`, `STRING`, `INTEGER`, `ARRAY`) requiring all 7 extracted receipt fields and top-level verdict fields.
- **System Instruction Checks:**
  1. **Exact Field Extraction:** `amount`, `currency`, `recipient`, `transaction_id`, `status`, `receipt_time`, `status_bar_time`.
  2. **Context Match Verification:** Cross-checks extracted amount and recipient against seller expectations.
  3. **Pixel-Level & Typographic Forensics:** Inspects mismatched font families, altered stroke weights, baseline shifts (`1–4px`), uneven kerning, rectangular background patches, and cropped UI edges.
  4. **Chronological Logic Check:** Flags when `status_bar_time` precedes `receipt_time` or dates conflict.
  5. **Status Deception & Identifier Check:** Flags `Pending`, `Processing`, `In Progress`, `Queued`, or `Scheduled` disguised with green checkmarks, as well as missing or truncated Transaction IDs.

---

## 9. Deterministic Guardrail Logic

Implemented as pure functions in `src/utils/forensicGuardrail.ts` and executed immediately after the API response returns:

1. **Transaction ID Normalization (`normalizeTransactionId`, `isValidTransactionId`)**:
   - Trims whitespace, collapses internal spaces, and uppercases IDs (`" txn-89420194 "` → `"TXN-89420194"`).
   - Rejects placeholders (`""`, `"N/A"`, `"NONE"`, `"UNKNOWN"`, `"NULL"`, `"MISSING"`, `"-"`) and strings shorter than 4 characters.
2. **Deterministic Order Context Verification (`applyReplayAndContextGuardrails`)**:
   - **Amount Mismatch:** Parses numeric values (`parseNumericAmount`) and flags if `|expected - extracted| > 0.01`, elevating `LOW` risk to `HIGH` (`risk_score >= 85`) with directive `"DO NOT RELEASE GOODS — Amount Does Not Match Seller Order"`.
   - **Recipient Mismatch:** Normalizes punctuation/casing (`normalizeRecipient`) and checks containment between expected and extracted recipient names, elevating `LOW` risk to `HIGH` (`risk_score >= 85`) on mismatch.
3. **In-Memory Replay Attack Detection**:
   - Checks `seenTransactionIds.has(normalizedTxnId)`.
   - When a duplicate Transaction ID is detected:
     - Prepends `"Replay attack detected: Transaction ID <ID> has already been scanned in this session."` to `red_flags`.
     - Forces `risk_level = 'HIGH'`, `risk_score >= 95`, and `action_advice = 'DO NOT RELEASE GOODS — Duplicate Transaction ID (Replay Scam)'`.
   - When a valid new Transaction ID passes, it is added to the React `Set<string>` state (`seenTransactionIds`), incrementing the counter shown on `Reset Replay History (<N> cached)`.

---

## 10. UI & Design System

- **Palette (Dark-Mode Cybersecurity Aesthetic):**
  - Primary Canvas: `#090D16`
  - Header Surface: `#0B101B`
  - Structural Panels: `#0F1624` with `1px` `border-slate-800/90`
  - Inner Recessed Wells: `#0A0F1A` / `#080C14`
  - Semantic Risk Colors (always paired with explicit text labels and icons):
    - **LOW RISK:** Emerald (`emerald-500` / `emerald-950/45`)
    - **MEDIUM RISK:** Amber (`amber-500` / `amber-950/45`)
    - **HIGH RISK:** Crimson Red (`red-500` / `red-950/50`)
- **Typography (`index.html` & `src/index.css`):**
  - Display / Headings: `Plus Jakarta Sans`
  - Body Copy: `DM Sans`
  - Tabular Numerals, Timestamps, Transaction IDs & JSON: `JetBrains Mono` (`tabular-nums`)
- **Responsive Layout:**
  - Desktop (`>= lg`): Balanced 12-column grid (`6 / 6` split) keeping Seller Context, Presets, Dropzone, Preview, and primary Scan CTA accessible within a `1440×900` viewport.
  - Mobile (`< lg`): Clean single-column vertical stack with `>= 42px` touch targets and zero horizontal overflow.

---

## 11. Environment Variables & Local Setup

### Environment Variables (`.env.example`)

```bash
# Required for server-side Gemini Multimodal Vision API calls
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# Optional runtime host URL
APP_URL="MY_APP_URL"
```

> **Note:** `GEMINI_API_KEY` is read exclusively on the server (`server.ts`) and is never exposed to client-side code.

### Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   Create a `.env` file based on `.env.example` and set `GEMINI_API_KEY`.
3. **Start development server (Express + Vite middleware on port `3000`):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## 12. Testing, Linting & Production Build

- **Run All Unit Tests (`node:test`, 10 tests total):**
  ```bash
  npx --yes tsx --test src/utils/forensicGuardrail.test.ts src/utils/auditLogger.test.ts
  ```
  - `forensicGuardrail.test.ts` (7 tests): Transaction ID normalization/validation, numeric amount parsing, clean scan pass-through, duplicate Transaction ID replay detection, expected amount mismatch, and recipient mismatch.
  - `auditLogger.test.ts` (3 tests): API key redaction in error strings, structured log entry generation, and NDJSON file append/tail reads.

- **TypeScript Type Checking:**
  ```bash
  npm run lint
  ```

- **Production Build & Start:**
  ```bash
  npm run build
  NODE_ENV=production npm start
  ```
  `vite build` compiles the client SPA into `dist/`, and `node server.ts` serves `/api/forensic-scan`, `/api/audit-log`, and static production assets on port `3000`.

---

## 13. Security & Operational Guidelines

- **Server-Side AI Execution:** All `@google/genai` SDK calls execute inside Express (`server.ts`); the browser only communicates with `/api/forensic-scan`.
- **Strict Input Validation:** File uploads and API requests enforce an explicit `image/png`, `image/jpeg`, `image/webp` MIME allowlist and `16mb` JSON payload ceiling.
- **Sanitized Audit Logging:** `logs/receiptguard.log` records metadata and verdicts only—never base64 image payloads or credentials—and redacts any key-like patterns via `redactSensitiveText()`.
- **No Silent Mock Fallbacks:** Missing API keys or upstream Gemini errors propagate directly as structured HTTP `500`/`502` responses displayed in the UI alert banner.
- **Human-in-the-Loop Policy:** AI screenshot forensics are a fraud-screening layer; sellers are always advised in the UI to verify actual settled funds inside their official banking or mobile wallet application before releasing goods.
