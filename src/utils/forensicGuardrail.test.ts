import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyReplayAndContextGuardrails,
  isValidTransactionId,
  normalizeTransactionId,
  parseNumericAmount,
} from './forensicGuardrail';
import type { ForensicScanResult } from '../types/forensic';

function makeCleanScan(overrides?: Partial<ForensicScanResult>): ForensicScanResult {
  return {
    risk_level: 'LOW',
    risk_score: 8,
    extracted: {
      amount: '5,000',
      currency: 'PKR',
      recipient: 'Ali Traders',
      transaction_id: 'TXN-89420194',
      status: 'Completed',
      receipt_time: '14:08',
      status_bar_time: '14:10',
    },
    red_flags: [],
    action_advice: 'SAFE TO PROCEED — Confirm in bank app',
    ...overrides,
  };
}

test('normalizeTransactionId trims, collapses spaces, and uppercases', () => {
  assert.equal(normalizeTransactionId('  txn-89420194  '), 'TXN-89420194');
  assert.equal(normalizeTransactionId('txn  1234'), 'TXN 1234');
});

test('isValidTransactionId rejects placeholder or empty values', () => {
  assert.equal(isValidTransactionId(''), false);
  assert.equal(isValidTransactionId('N/A'), false);
  assert.equal(isValidTransactionId('Unknown'), false);
  assert.equal(isValidTransactionId('TXN-89420194'), true);
});

test('parseNumericAmount extracts comma-formatted currency values', () => {
  assert.equal(parseNumericAmount('PKR 5,000'), 5000);
  assert.equal(parseNumericAmount('5,000.00'), 5000);
  assert.equal(parseNumericAmount('500'), 500);
  assert.equal(parseNumericAmount('N/A'), null);
});

test('applyReplayAndContextGuardrails passes clean first-time scan', () => {
  const seen = new Set<string>();
  const evaluation = applyReplayAndContextGuardrails(
    makeCleanScan(),
    seen,
    '5,000',
    'Ali Traders',
  );

  assert.equal(evaluation.isReplay, false);
  assert.equal(evaluation.normalizedTxnId, 'TXN-89420194');
  assert.equal(evaluation.result.risk_level, 'LOW');
  assert.equal(evaluation.result.risk_score, 8);
  assert.equal(evaluation.result.red_flags.length, 0);
});

test('applyReplayAndContextGuardrails detects duplicate transaction ID as HIGH RISK replay attack', () => {
  const seen = new Set<string>(['TXN-89420194']);
  const evaluation = applyReplayAndContextGuardrails(
    makeCleanScan({
      extracted: {
        amount: '5,000',
        currency: 'PKR',
        recipient: 'Ali Traders',
        transaction_id: ' txn-89420194 ',
        status: 'Completed',
        receipt_time: '14:08',
        status_bar_time: '14:10',
      },
    }),
    seen,
    '5,000',
    'Ali Traders',
  );

  assert.equal(evaluation.isReplay, true);
  assert.equal(evaluation.result.risk_level, 'HIGH');
  assert.ok(evaluation.result.risk_score >= 95);
  assert.match(evaluation.result.red_flags[0], /Replay attack detected/i);
  assert.match(evaluation.result.action_advice, /DO NOT RELEASE GOODS/i);
});

test('applyReplayAndContextGuardrails flags expected amount discrepancy', () => {
  const seen = new Set<string>();
  const evaluation = applyReplayAndContextGuardrails(
    makeCleanScan(),
    seen,
    '15,000',
    'Ali Traders',
  );

  assert.equal(evaluation.result.risk_level, 'HIGH');
  assert.ok(evaluation.result.risk_score >= 85);
  assert.ok(
    evaluation.result.red_flags.some((flag) => /Amount mismatch/i.test(flag)),
  );
});

test('applyReplayAndContextGuardrails flags recipient discrepancy', () => {
  const seen = new Set<string>();
  const evaluation = applyReplayAndContextGuardrails(
    makeCleanScan(),
    seen,
    '5,000',
    'Bilal Electronics',
  );

  assert.equal(evaluation.result.risk_level, 'HIGH');
  assert.ok(evaluation.result.risk_score >= 85);
  assert.ok(
    evaluation.result.red_flags.some((flag) => /Recipient mismatch/i.test(flag)),
  );
});
