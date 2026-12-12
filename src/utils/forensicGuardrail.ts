import type { ForensicScanResult, RiskLevel } from '../types/forensic';

const INVALID_TXN_TOKENS = new Set([
  '',
  'N/A',
  'NA',
  'NONE',
  'UNKNOWN',
  'NULL',
  'UNDEFINED',
  '-',
  '--',
  'NOT FOUND',
  'MISSING',
]);

export function normalizeTransactionId(rawId: string | undefined | null): string {
  if (!rawId) {
    return '';
  }
  return rawId.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function isValidTransactionId(rawId: string | undefined | null): boolean {
  const normalized = normalizeTransactionId(rawId);
  if (!normalized || INVALID_TXN_TOKENS.has(normalized)) {
    return false;
  }
  return normalized.length >= 4;
}

export function clampRiskScore(score: number): number {
  if (!Number.isFinite(score)) {
    return 50;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function parseNumericAmount(rawAmount: string | undefined | null): number | null {
  if (!rawAmount) {
    return null;
  }
  const cleaned = rawAmount.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  if (!cleaned) {
    return null;
  }
  const parsed = Number(cleaned[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeRecipient(rawRecipient: string | undefined | null): string {
  if (!rawRecipient) {
    return '';
  }
  return rawRecipient
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface GuardrailEvaluation {
  result: ForensicScanResult;
  isReplay: boolean;
  normalizedTxnId: string | null;
}

export function applyReplayAndContextGuardrails(
  scan: ForensicScanResult,
  seenTransactionIds: ReadonlySet<string>,
  expectedAmount: string,
  expectedRecipient: string,
): GuardrailEvaluation {
  const redFlags = [...scan.red_flags];
  let riskLevel: RiskLevel = scan.risk_level;
  let riskScore = clampRiskScore(scan.risk_score);
  let actionAdvice = scan.action_advice;
  let isReplay = false;

  const normalizedTxnId = isValidTransactionId(scan.extracted.transaction_id)
    ? normalizeTransactionId(scan.extracted.transaction_id)
    : null;

  // Deterministic Amount Mismatch Guardrail
  const expectedAmtNum = parseNumericAmount(expectedAmount);
  const extractedAmtNum = parseNumericAmount(scan.extracted.amount);
  if (
    expectedAmtNum !== null &&
    extractedAmtNum !== null &&
    Math.abs(expectedAmtNum - extractedAmtNum) > 0.01
  ) {
    const hasAmountFlag = redFlags.some((flag) =>
      /amount|discrepancy|mismatch|expected/i.test(flag),
    );
    if (!hasAmountFlag) {
      redFlags.push(
        `Amount mismatch: receipt shows "${scan.extracted.amount}" but seller expected "${expectedAmount}".`,
      );
    }
    if (riskLevel === 'LOW') {
      riskLevel = 'HIGH';
    }
    riskScore = Math.max(riskScore, 85);
    actionAdvice = 'DO NOT RELEASE GOODS — Amount Does Not Match Seller Order';
  }

  // Deterministic Recipient Mismatch Guardrail
  const normExpectedRecipient = normalizeRecipient(expectedRecipient);
  const normExtractedRecipient = normalizeRecipient(scan.extracted.recipient);
  if (
    normExpectedRecipient.length > 0 &&
    normExtractedRecipient.length > 0 &&
    !normExtractedRecipient.includes(normExpectedRecipient) &&
    !normExpectedRecipient.includes(normExtractedRecipient)
  ) {
    const hasRecipientFlag = redFlags.some((flag) =>
      /recipient|payee|beneficiary|mismatch/i.test(flag),
    );
    if (!hasRecipientFlag) {
      redFlags.push(
        `Recipient mismatch: receipt shows "${scan.extracted.recipient}" instead of "${expectedRecipient}".`,
      );
    }
    if (riskLevel === 'LOW') {
      riskLevel = 'HIGH';
    }
    riskScore = Math.max(riskScore, 85);
    actionAdvice = 'DO NOT RELEASE GOODS — Recipient Mismatch Detected';
  }

  // Deterministic Replay Attack Guardrail
  if (normalizedTxnId && seenTransactionIds.has(normalizedTxnId)) {
    isReplay = true;
    redFlags.unshift(
      `Replay attack detected: Transaction ID ${normalizedTxnId} has already been scanned in this session.`,
    );
    riskLevel = 'HIGH';
    riskScore = Math.max(riskScore, 95);
    actionAdvice = 'DO NOT RELEASE GOODS — Duplicate Transaction ID (Replay Scam)';
  }

  // Ensure consistency between risk_level and score bounds
  if (riskLevel === 'HIGH') {
    riskScore = Math.max(riskScore, 70);
  } else if (riskLevel === 'MEDIUM') {
    riskScore = Math.max(riskScore, 35);
  }

  return {
    result: {
      risk_level: riskLevel,
      risk_score: clampRiskScore(riskScore),
      extracted: scan.extracted,
      red_flags: redFlags,
      action_advice: actionAdvice,
    },
    isReplay,
    normalizedTxnId,
  };
}

export interface VerdictStyle {
  label: string;
  defaultDirective: string;
  bannerBg: string;
  bannerBorder: string;
  badgeText: string;
  scoreColor: string;
}

export function getVerdictStyle(riskLevel: RiskLevel): VerdictStyle {
  switch (riskLevel) {
    case 'LOW':
      return {
        label: 'LOW RISK',
        defaultDirective: 'SAFE TO PROCEED — Confirm in bank app',
        bannerBg: 'bg-emerald-950/45',
        bannerBorder: 'border-emerald-500/40',
        badgeText: 'text-emerald-300',
        scoreColor: 'text-emerald-400',
      };
    case 'MEDIUM':
      return {
        label: 'MEDIUM RISK',
        defaultDirective: 'VERIFY CAREFULLY',
        bannerBg: 'bg-amber-950/45',
        bannerBorder: 'border-amber-500/45',
        badgeText: 'text-amber-300',
        scoreColor: 'text-amber-400',
      };
    case 'HIGH':
      return {
        label: 'HIGH RISK',
        defaultDirective: 'DO NOT RELEASE GOODS — High Tampering Probability',
        bannerBg: 'bg-red-950/50',
        bannerBorder: 'border-red-500/50',
        badgeText: 'text-red-300',
        scoreColor: 'text-red-400',
      };
  }
}
