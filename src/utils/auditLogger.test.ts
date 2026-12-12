import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  appendAuditLog,
  buildAuditLogEntry,
  readRecentAuditLogs,
  redactSensitiveText,
} from './auditLogger';

test('redactSensitiveText masks API keys in error messages', () => {
  const raw = 'Request failed with key AIzaSyD1234567890abcdefghijklmno and api_key=secret123';
  const sanitized = redactSensitiveText(raw);
  assert.equal(
    sanitized,
    'Request failed with key [REDACTED_API_KEY] and api_key=[REDACTED]',
  );
});

test('buildAuditLogEntry populates scan metadata and timestamp', () => {
  const entry = buildAuditLogEntry({
    event: 'FORENSIC_SCAN_SUCCESS',
    statusCode: 200,
    durationMs: 1234,
    mimeType: 'image/png',
    imageBytes: 42000,
    expectedAmount: '5,000',
    expectedRecipient: 'Ali Traders',
    riskLevel: 'LOW',
    riskScore: 0,
    transactionId: 'TXN-89420194',
    redFlagsCount: 0,
    model: 'gemini-4-hydrogen',
  });

  assert.equal(entry.event, 'FORENSIC_SCAN_SUCCESS');
  assert.equal(entry.statusCode, 200);
  assert.equal(entry.transactionId, 'TXN-89420194');
  assert.ok(typeof entry.timestamp === 'string' && entry.timestamp.includes('T'));
});

test('appendAuditLog writes NDJSON and readRecentAuditLogs returns parsed entries', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'receiptguard-log-'));
  const logFile = path.join(tempDir, 'test.log');

  try {
    await appendAuditLog(
      {
        event: 'SERVER_START',
        statusCode: 200,
        port: 3000,
      },
      logFile,
    );
    await appendAuditLog(
      {
        event: 'FORENSIC_SCAN_ERROR',
        statusCode: 500,
        error: 'Failure using AIzaSyTestKey1234567890abcdefghij',
      },
      logFile,
    );

    const entries = await readRecentAuditLogs(10, logFile);
    assert.equal(entries.length, 2);
    assert.equal(entries[0].event, 'SERVER_START');
    assert.equal(entries[1].event, 'FORENSIC_SCAN_ERROR');
    assert.match(entries[1].error ?? '', /\[REDACTED_API_KEY\]/);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});
