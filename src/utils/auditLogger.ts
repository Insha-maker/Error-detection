import fs from 'node:fs/promises';
import path from 'node:path';
import type { RiskLevel } from '../types/forensic.ts';

export type AuditEventType =
  | 'SERVER_START'
  | 'FORENSIC_SCAN_SUCCESS'
  | 'FORENSIC_SCAN_REJECTED'
  | 'FORENSIC_SCAN_ERROR';

export interface AuditLogInput {
  event: AuditEventType;
  statusCode: number;
  durationMs?: number;
  mimeType?: string;
  imageBytes?: number;
  expectedAmount?: string;
  expectedRecipient?: string;
  riskLevel?: RiskLevel;
  riskScore?: number;
  transactionId?: string;
  redFlagsCount?: number;
  model?: string;
  error?: string;
  port?: number;
}

export interface AuditLogEntry extends AuditLogInput {
  timestamp: string;
}

export function redactSensitiveText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/(api[_-]?key\s*[=:]\s*)[^\s,;]+/gi, '$1[REDACTED]');
}

export function buildAuditLogEntry(input: AuditLogInput): AuditLogEntry {
  const entry: AuditLogEntry = {
    timestamp: new Date().toISOString(),
    event: input.event,
    statusCode: input.statusCode,
  };

  if (typeof input.port === 'number') entry.port = input.port;
  if (typeof input.durationMs === 'number') entry.durationMs = input.durationMs;
  if (input.mimeType) entry.mimeType = input.mimeType;
  if (typeof input.imageBytes === 'number') entry.imageBytes = input.imageBytes;
  if (input.expectedAmount) entry.expectedAmount = input.expectedAmount;
  if (input.expectedRecipient) entry.expectedRecipient = input.expectedRecipient;
  if (input.riskLevel) entry.riskLevel = input.riskLevel;
  if (typeof input.riskScore === 'number') entry.riskScore = input.riskScore;
  if (input.transactionId) entry.transactionId = input.transactionId;
  if (typeof input.redFlagsCount === 'number') entry.redFlagsCount = input.redFlagsCount;
  if (input.model) entry.model = input.model;
  if (input.error) entry.error = redactSensitiveText(input.error);

  return entry;
}

export function formatAuditLogLine(input: AuditLogInput): string {
  return `${JSON.stringify(buildAuditLogEntry(input))}\n`;
}

export const DEFAULT_LOG_FILE_PATH = path.resolve(
  process.cwd(),
  'logs',
  'receiptguard.log',
);

export async function appendAuditLog(
  input: AuditLogInput,
  logFilePath: string = DEFAULT_LOG_FILE_PATH,
): Promise<void> {
  const dir = path.dirname(logFilePath);
  await fs.mkdir(dir, { recursive: true });
  await fs.appendFile(logFilePath, formatAuditLogLine(input), 'utf8');
}

export async function readRecentAuditLogs(
  limit: number = 50,
  logFilePath: string = DEFAULT_LOG_FILE_PATH,
): Promise<AuditLogEntry[]> {
  try {
    const raw = await fs.readFile(logFilePath, 'utf8');
    const lines = raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const recent = lines.slice(-Math.max(1, limit));
    return recent
      .map((line) => {
        try {
          return JSON.parse(line) as AuditLogEntry;
        } catch {
          return null;
        }
      })
      .filter((entry): entry is AuditLogEntry => entry !== null);
  } catch (err: unknown) {
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'ENOENT'
    ) {
      return [];
    }
    throw err;
  }
}
