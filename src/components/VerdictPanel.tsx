import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ForensicApiResponse, ForensicScanResult } from '../types/forensic';
import { getVerdictStyle } from '../utils/forensicGuardrail';

interface VerdictPanelProps {
  scanResult: ForensicScanResult | null;
  rawApiResponse: ForensicApiResponse | null;
  isScanning: boolean;
  scanError: string | null;
  isReplayDetected: boolean;
}

const INSPECTION_CHECKLIST = [
  {
    title: 'Typography & Pixel Tampering',
    detail:
      'Detects spliced digits, mismatched font weights, baseline shifts, and compression patches behind edited amounts.',
  },
  {
    title: 'Status-Bar vs. Receipt Clock Sync',
    detail:
      'Cross-checks the phone system clock against the transfer timestamp to catch impossible future-dated receipts.',
  },
  {
    title: 'Context Match',
    detail:
      'Verifies extracted amount, currency, and recipient account against the seller order expectations.',
  },
  {
    title: 'Replay Attack Detection',
    detail:
      'Tracks scanned Transaction IDs in memory to flag reused or replayed payment proofs immediately.',
  },
];

export function VerdictPanel({
  scanResult,
  rawApiResponse,
  isScanning,
  scanError,
  isReplayDetected,
}: VerdictPanelProps) {
  const [jsonDrawerOpen, setJsonDrawerOpen] = useState(false);

  if (isScanning) {
    return (
      <section
        aria-label="Forensic Verdict and Telemetry"
        aria-busy="true"
        className="flex flex-col gap-5 rounded-xl border border-slate-800/90 bg-[#0F1624] p-6"
      >
        <div className="h-28 animate-pulse rounded-lg border border-slate-800 bg-slate-900/70" />
        <div className="space-y-2.5">
          <div className="h-4 w-44 animate-pulse rounded bg-slate-800" />
          <div className="h-14 animate-pulse rounded-lg bg-slate-900/60" />
          <div className="h-14 animate-pulse rounded-lg bg-slate-900/60" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse rounded-lg bg-slate-900/60"
            />
          ))}
        </div>
      </section>
    );
  }

  if (scanError) {
    return (
      <section
        aria-label="Forensic Verdict and Telemetry"
        className="flex flex-col gap-5 rounded-xl border border-slate-800/90 bg-[#0F1624] p-6"
      >
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-red-200"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-sm font-semibold text-red-100">
              Forensic Scan Error
            </h2>
            <p className="text-sm text-red-200/90">{scanError}</p>
          </div>
        </div>
      </section>
    );
  }

  if (!scanResult) {
    return (
      <section
        aria-label="Forensic Verdict and Telemetry"
        data-testid="verdict-empty-state"
        className="flex flex-col justify-between gap-6 rounded-xl border border-slate-800/90 bg-[#0F1624] p-6"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-slate-100">
            Forensic Inspection Pipeline
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Load a demo preset or upload a payment screenshot, then run a scan to inspect these four fraud vectors:
          </p>

          <ul className="mt-6 divide-y divide-slate-800/80 border-y border-slate-800/80">
            {INSPECTION_CHECKLIST.map((item, index) => (
              <li key={item.title} className="flex items-start gap-3.5 py-4">
                <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-400">
                  0{index + 1}.
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-slate-700/70 bg-[#0A0F1A] p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-slate-300">
            Always verify actual settled funds inside your official banking or mobile wallet app before releasing goods.
          </p>
        </div>
      </section>
    );
  }

  const verdictStyle = getVerdictStyle(scanResult.risk_level);
  const VerdictIcon =
    scanResult.risk_level === 'LOW'
      ? ShieldCheck
      : scanResult.risk_level === 'MEDIUM'
        ? AlertTriangle
        : ShieldAlert;

  const extractedRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Amount', value: scanResult.extracted.amount, mono: true },
    { label: 'Currency', value: scanResult.extracted.currency, mono: true },
    { label: 'Recipient', value: scanResult.extracted.recipient },
    { label: 'Transaction ID', value: scanResult.extracted.transaction_id, mono: true },
    { label: 'Status', value: scanResult.extracted.status },
    { label: 'Receipt Timestamp', value: scanResult.extracted.receipt_time, mono: true },
    { label: 'Phone Status-Bar Clock', value: scanResult.extracted.status_bar_time, mono: true },
  ];

  return (
    <section
      aria-label="Forensic Verdict and Telemetry"
      data-testid="verdict-results"
      className="flex flex-col gap-6 rounded-xl border border-slate-800/90 bg-[#0F1624] p-6"
    >
      {/* 1. Risk Verdict Banner */}
      <div
        data-testid="risk-verdict-banner"
        className={`rounded-lg border p-5 ${verdictStyle.bannerBg} ${verdictStyle.bannerBorder}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <VerdictIcon
              className={`mt-0.5 h-6 w-6 shrink-0 ${verdictStyle.scoreColor}`}
              aria-hidden="true"
            />
            <div>
              <div className="flex items-center gap-2.5">
                <span
                  data-testid="risk-level-label"
                  className={`font-display text-lg font-bold tracking-tight ${verdictStyle.badgeText}`}
                >
                  {verdictStyle.label}
                </span>
                {isReplayDetected && (
                  <span className="border-l border-red-400/40 pl-2.5 text-xs font-semibold text-red-200">
                    Replay Attack Guardrail Triggered
                  </span>
                )}
              </div>
              <p
                data-testid="action-advice"
                className="mt-1 text-sm font-medium text-slate-100"
              >
                {scanResult.action_advice || verdictStyle.defaultDirective}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-xs font-medium text-slate-400">
              Risk Score
            </span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span
                data-testid="risk-score-value"
                className={`font-mono text-2xl font-bold tabular-nums ${verdictStyle.scoreColor}`}
              >
                {scanResult.risk_score}
              </span>
              <span className="font-mono text-xs text-slate-400">/ 100</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Forensic Red Flags List */}
      <div>
        <h2 className="font-display text-sm font-semibold text-slate-200">
          Forensic Red Flags
        </h2>
        {scanResult.red_flags.length === 0 ? (
          <div className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>No visual or logical anomalies detected</span>
          </div>
        ) : (
          <ul
            data-testid="red-flags-list"
            className="mt-2.5 space-y-2 rounded-lg border border-slate-800 bg-[#0A0F1A] p-4"
          >
            {scanResult.red_flags.map((flag, idx) => (
              <li
                key={`${idx}-${flag.slice(0, 24)}`}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-200"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400"
                />
                <span>{flag}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 3. Extracted Receipt Fields Grid */}
      <div>
        <h2 className="font-display text-sm font-semibold text-slate-200">
          Extracted Receipt Fields
        </h2>
        <dl
          data-testid="extracted-fields-grid"
          className="mt-2.5 divide-y divide-slate-800/80 overflow-hidden rounded-lg border border-slate-800 bg-[#0A0F1A]"
        >
          {extractedRows.map((row) => (
            <div
              key={row.label}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
            >
              <dt className="text-xs font-medium text-slate-400">{row.label}</dt>
              <dd
                className={`text-sm font-medium text-slate-100 ${
                  row.mono ? 'font-mono tabular-nums' : ''
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* 4. Mandatory Verification Notice */}
      <div className="flex items-start gap-3 rounded-lg border border-sky-500/30 bg-sky-950/25 p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-sky-100/90">
          Always verify actual settled funds inside your official banking or mobile wallet app before releasing goods.
        </p>
      </div>

      {/* 5. Collapsible Gemini AI Raw JSON & Telemetry Drawer */}
      <div className="border-t border-slate-800/80 pt-3">
        <button
          type="button"
          aria-expanded={jsonDrawerOpen}
          onClick={() => setJsonDrawerOpen((prev) => !prev)}
          data-testid="toggle-raw-json"
          className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800/50 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <span>Gemini AI Raw JSON &amp; Telemetry</span>
          {jsonDrawerOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {jsonDrawerOpen && rawApiResponse && (
          <div className="mt-2 overflow-hidden rounded-lg border border-slate-800 bg-[#070B12]">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-800/80 px-4 py-2 text-xs text-slate-400 font-mono tabular-nums">
              <span>Model: {rawApiResponse.telemetry.model}</span>
              <span aria-hidden="true">·</span>
              <span>Duration: {rawApiResponse.telemetry.durationMs}ms</span>
            </div>
            <pre
              data-testid="raw-json-output"
              className="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-emerald-200/90"
            >
              {JSON.stringify(rawApiResponse, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
