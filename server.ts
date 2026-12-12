import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ForensicScanResult, RiskLevel } from './src/types/forensic.ts';
import {
  appendAuditLog,
  DEFAULT_LOG_FILE_PATH,
  readRecentAuditLogs,
} from './src/utils/auditLogger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MODEL_NAME = 'gemini-4-hydrogen';

const FORENSIC_SYSTEM_INSTRUCTION = `You are ReceiptGuard, a strict forensic document, UI, and payment screenshot examiner specializing in mobile banking and digital wallet transfer receipts.

Analyze the submitted mobile payment screenshot and compare it against the seller's expected order context.

Execute these 5 forensic checks rigorously:
1. EXACT FIELD EXTRACTION:
   Extract the exact visible values for:
   - amount (numeric/formatted value without currency code if separate, e.g., "5,000")
   - currency (e.g., "PKR", "USD", "AED", or "Unknown")
   - recipient (exact payee/beneficiary name shown)
   - transaction_id (exact reference / TXN ID shown, or "Missing" if absent/truncated)
   - status (exact transfer status text, e.g., "Completed", "Processing", "Pending", "Scheduled")
   - receipt_time (exact timestamp or time shown inside the receipt body, e.g., "14:08")
   - status_bar_time (exact clock shown in the phone's top status bar, e.g., "14:10", or "Not visible" if cropped out)

2. CONTEXT MATCH VERIFICATION:
   Compare the extracted amount and recipient against the seller's Expected Amount and Expected Recipient. Flag any numeric, currency, or recipient name discrepancy immediately.

3. PIXEL-LEVEL & TYPOGRAPHIC FORENSICS:
   Inspect digits, characters, and surrounding backgrounds closely for signs of editing or splicing:
   - Mismatched font family (e.g., a serif or monospace digit mixed into a sans-serif number)
   - Altered digit stroke thickness, weight, darkness, or sharpness
   - Baseline misalignment (digits shifted up or down by 1-4px relative to neighbors)
   - Uneven kerning or character spacing
   - Rectangular background color patches, box edges, blur halos, or JPEG compression artifacts behind numbers or text
   - Cropped UI edges or missing top status bar

4. CHRONOLOGICAL LOGIC CHECK:
   Compare the phone's top status-bar clock against the receipt timestamp. A screenshot cannot be captured before the transaction occurred: flag immediately if status_bar_time is earlier than receipt_time (e.g., status bar 13:50 vs receipt 14:25), or if dates conflict.

5. STATUS DECEPTION & IDENTIFIER CHECK:
   Flag "Pending", "Processing", "In Progress", "Queued", or "Scheduled" statuses—especially if disguised with green checkmarks or green badges. Flag missing, obscured, or truncated Transaction IDs.

SCORING & VERDICT GUIDELINES:
- LOW (risk_score 0–25): All fields match expected order, typography and background pixels are uniform, clock logic is valid, status is Completed/Settled, and Transaction ID is complete. Set action_advice to "SAFE TO PROCEED — Confirm in bank app".
- MEDIUM (risk_score 26–69): Minor ambiguity, partially obscured status bar, or low-confidence visual anomaly requiring manual confirmation. Set action_advice to "VERIFY CAREFULLY".
- HIGH (risk_score 70–100): Clear tampering (font mismatch, baseline shift, background patch), chronological impossibility (status bar earlier than receipt), disguised Pending/Processing status, or amount/recipient mismatch. Set action_advice to "DO NOT RELEASE GOODS — High Tampering Probability".

Be concise, objective, and specific in red_flags. If genuinely clean, return an empty red_flags array [].`;

const FORENSIC_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    risk_level: {
      type: Type.STRING,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      description: 'Overall fraud/tampering risk level.',
    },
    risk_score: {
      type: Type.INTEGER,
      description: 'Numeric risk score from 0 (clean) to 100 (confirmed tampering/fraud).',
    },
    extracted: {
      type: Type.OBJECT,
      properties: {
        amount: { type: Type.STRING },
        currency: { type: Type.STRING },
        recipient: { type: Type.STRING },
        transaction_id: { type: Type.STRING },
        status: { type: Type.STRING },
        receipt_time: { type: Type.STRING },
        status_bar_time: { type: Type.STRING },
      },
      required: [
        'amount',
        'currency',
        'recipient',
        'transaction_id',
        'status',
        'receipt_time',
        'status_bar_time',
      ],
    },
    red_flags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'List of concrete visual, typographic, chronological, status, or context anomalies.',
    },
    action_advice: {
      type: Type.STRING,
      description: 'Direct action directive for the seller.',
    },
  },
  required: ['risk_level', 'risk_score', 'extracted', 'red_flags', 'action_advice'],
};

function sanitizeRiskLevel(value: unknown): RiskLevel {
  if (value === 'LOW' || value === 'MEDIUM' || value === 'HIGH') {
    return value;
  }
  return 'MEDIUM';
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.post('/api/forensic-scan', async (req: Request, res: Response) => {
    const startedAt = Date.now();

    try {
      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        expectedAmount?: unknown;
        expectedRecipient?: unknown;
      };

      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const expectedAmount =
        typeof body.expectedAmount === 'string' ? body.expectedAmount.trim() : '';
      const expectedRecipient =
        typeof body.expectedRecipient === 'string' ? body.expectedRecipient.trim() : '';

      if (!imageBase64) {
        await appendAuditLog({
          event: 'FORENSIC_SCAN_REJECTED',
          statusCode: 400,
          durationMs: Date.now() - startedAt,
          error: 'Receipt image data is required.',
        }).catch(() => {});
        res.status(400).json({ error: 'Receipt image data is required.' });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        await appendAuditLog({
          event: 'FORENSIC_SCAN_REJECTED',
          statusCode: 400,
          durationMs: Date.now() - startedAt,
          mimeType,
          error: 'Unsupported image format.',
        }).catch(() => {});
        res.status(400).json({
          error: 'Unsupported image format. Please upload a PNG, JPG, or WEBP screenshot.',
        });
        return;
      }

      if (!expectedAmount || !expectedRecipient) {
        await appendAuditLog({
          event: 'FORENSIC_SCAN_REJECTED',
          statusCode: 400,
          durationMs: Date.now() - startedAt,
          mimeType,
          error: 'Both Expected Amount and Expected Recipient are required.',
        }).catch(() => {});
        res.status(400).json({
          error: 'Both Expected Amount and Expected Recipient are required.',
        });
        return;
      }

      const ai = getGeminiClient();

      const promptText = [
        'Perform a full forensic inspection of this mobile payment screenshot.',
        `Seller Expected Amount: ${expectedAmount}`,
        `Seller Expected Recipient: ${expectedRecipient}`,
        'Return the structured JSON verdict.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          systemInstruction: FORENSIC_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: FORENSIC_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
          seed: 42,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returned an empty forensic response. Please retry the scan.',
        });
        return;
      }

      let parsed: Partial<ForensicScanResult>;
      try {
        parsed = JSON.parse(rawText) as Partial<ForensicScanResult>;
      } catch {
        res.status(502).json({
          error: 'Gemini response could not be parsed as valid forensic JSON.',
        });
        return;
      }

      const normalizedResult: ForensicScanResult = {
        risk_level: sanitizeRiskLevel(parsed.risk_level),
        risk_score:
          typeof parsed.risk_score === 'number' && Number.isFinite(parsed.risk_score)
            ? Math.max(0, Math.min(100, Math.round(parsed.risk_score)))
            : 50,
        extracted: {
          amount: String(parsed.extracted?.amount ?? 'Unknown'),
          currency: String(parsed.extracted?.currency ?? 'Unknown'),
          recipient: String(parsed.extracted?.recipient ?? 'Unknown'),
          transaction_id: String(parsed.extracted?.transaction_id ?? 'Missing'),
          status: String(parsed.extracted?.status ?? 'Unknown'),
          receipt_time: String(parsed.extracted?.receipt_time ?? 'Unknown'),
          status_bar_time: String(parsed.extracted?.status_bar_time ?? 'Not visible'),
        },
        red_flags: Array.isArray(parsed.red_flags)
          ? parsed.red_flags.map((item) => String(item)).filter(Boolean)
          : [],
        action_advice: String(parsed.action_advice ?? 'VERIFY CAREFULLY'),
      };

      const durationMs = Date.now() - startedAt;

      await appendAuditLog({
        event: 'FORENSIC_SCAN_SUCCESS',
        statusCode: 200,
        durationMs,
        mimeType,
        imageBytes: Buffer.byteLength(imageBase64, 'base64'),
        expectedAmount,
        expectedRecipient,
        riskLevel: normalizedResult.risk_level,
        riskScore: normalizedResult.risk_score,
        transactionId: normalizedResult.extracted.transaction_id,
        redFlagsCount: normalizedResult.red_flags.length,
        model: MODEL_NAME,
      }).catch(() => {});

      res.json({
        result: normalizedResult,
        telemetry: {
          model: MODEL_NAME,
          durationMs,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unexpected forensic scan failure.';
      const status =
        message.includes('GEMINI_API_KEY') || message.includes('API_KEY') ? 500 : 502;
      await appendAuditLog({
        event: 'FORENSIC_SCAN_ERROR',
        statusCode: status,
        durationMs: Date.now() - startedAt,
        error: message,
      }).catch(() => {});
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/audit-log', async (req: Request, res: Response) => {
    try {
      const rawLimit = Number(req.query.limit);
      const limit = Number.isFinite(rawLimit)
        ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
        : 50;
      const entries = await readRecentAuditLogs(limit);
      res.json({
        logFile: path.relative(process.cwd(), DEFAULT_LOG_FILE_PATH),
        count: entries.length,
        entries,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to read audit log file.';
      res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    void appendAuditLog({
      event: 'SERVER_START',
      statusCode: 200,
      port,
    }).catch(() => {});
    console.log(`ReceiptGuard server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start ReceiptGuard server:', err);
  process.exit(1);
});
