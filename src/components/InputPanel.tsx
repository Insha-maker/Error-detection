import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Clock,
  FileWarning,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import type { DemoPresetId, LoadedReceiptImage } from '../types/forensic';

interface InputPanelProps {
  expectedAmount: string;
  expectedRecipient: string;
  onExpectedAmountChange: (val: string) => void;
  onExpectedRecipientChange: (val: string) => void;
  loadedImage: LoadedReceiptImage | null;
  onSelectPreset: (presetId: DemoPresetId) => void;
  onUploadFile: (file: File) => void;
  uploadError: string | null;
  cachedTxnCount: number;
  onResetReplayHistory: () => void;
  onRunScan: () => void;
  isScanning: boolean;
}

const DEMO_PRESETS: Array<{
  id: DemoPresetId;
  label: string;
  icon: typeof ShieldCheck;
}> = [
  { id: 'genuine', label: 'Genuine Transfer', icon: ShieldCheck },
  { id: 'edited_amount', label: 'Edited Amount Scam', icon: FileWarning },
  { id: 'clock_trap', label: 'Clock & Status Trap', icon: Clock },
];

export function InputPanel({
  expectedAmount,
  expectedRecipient,
  onExpectedAmountChange,
  onExpectedRecipientChange,
  loadedImage,
  onSelectPreset,
  onUploadFile,
  uploadError,
  cachedTxnCount,
  onResetReplayHistory,
  onRunScan,
  isScanning,
}: InputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onUploadFile(file);
    }
  };

  const canScan =
    Boolean(loadedImage) &&
    expectedAmount.trim().length > 0 &&
    expectedRecipient.trim().length > 0 &&
    !isScanning;

  return (
    <section
      aria-label="Input and Evidence"
      className="flex flex-col gap-4 rounded-xl border border-slate-800/90 bg-[#0F1624] p-5"
    >
      {/* 1. Seller Order Context */}
      <div>
        <h2 className="font-display text-sm font-semibold text-slate-200">
          Seller Order Context
        </h2>
        <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="expected-amount"
              className="text-xs font-medium text-slate-400"
            >
              Expected Amount
            </label>
            <input
              id="expected-amount"
              type="text"
              value={expectedAmount}
              onChange={(e) => onExpectedAmountChange(e.target.value)}
              placeholder="e.g. 5,000"
              className="h-10 rounded-lg border border-slate-700/80 bg-[#090D16] px-3.5 font-mono text-sm tabular-nums text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="expected-recipient"
              className="text-xs font-medium text-slate-400"
            >
              Expected Recipient
            </label>
            <input
              id="expected-recipient"
              type="text"
              value={expectedRecipient}
              onChange={(e) => onExpectedRecipientChange(e.target.value)}
              placeholder="e.g. Ali Traders"
              className="h-10 rounded-lg border border-slate-700/80 bg-[#090D16] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>
      </div>

      <div className="h-px bg-slate-800/80" />

      {/* 2. One-Click Demo Presets */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-200 whitespace-nowrap">
            One-Click Demo Presets
          </h2>
          <span className="text-xs text-slate-500 whitespace-nowrap">
            HTML5 Canvas Evidence
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {DEMO_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const isActive = loadedImage?.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                  isActive
                    ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-200'
                    : 'border-slate-700/80 bg-[#0B101B] text-slate-300 hover:border-slate-600 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Custom Screenshot Dropzone */}
      <div>
        <h2 className="font-display text-sm font-semibold text-slate-200">
          Upload Payment Screenshot
        </h2>
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`mt-2 rounded-lg border border-dashed p-3 text-center transition-colors ${
            isDragging
              ? 'border-emerald-400 bg-emerald-500/10'
              : 'border-slate-700/80 bg-[#0A0F1A] hover:border-slate-600'
          }`}
        >
          <input
            ref={fileInputRef}
            id="receipt-file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-1 py-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded"
          >
            <UploadCloud className="h-5 w-5 text-slate-400" aria-hidden="true" />
            <span className="text-sm font-medium text-slate-200">
              Drop screenshot here or browse file
            </span>
            <span className="text-xs text-slate-500">
              Supports PNG, JPG, and WEBP
            </span>
          </button>
        </div>
        {uploadError && (
          <p role="alert" className="mt-2 text-xs text-red-400">
            {uploadError}
          </p>
        )}
      </div>

      {/* 4. Image Preview Box + Reset Replay History */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-200">
            Evidence Preview
          </h2>
          <button
            type="button"
            onClick={onResetReplayHistory}
            data-testid="reset-replay-history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 underline-offset-4 transition-colors hover:text-emerald-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded px-1 py-0.5 whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>
              Reset Replay History ({cachedTxnCount} cached)
            </span>
          </button>
        </div>

        <div
          data-testid="receipt-preview-box"
          className="mt-2 flex min-h-[168px] items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-[#080C14] p-3"
        >
          {loadedImage ? (
            <div className="flex flex-col items-center gap-2">
              <img
                src={loadedImage.dataUrl}
                alt={`Loaded payment receipt preview: ${loadedImage.sourceName}`}
                referrerPolicy="no-referrer"
                className="max-h-[340px] w-auto rounded-md border border-slate-700/60 object-contain"
              />
              <span className="font-mono text-xs text-slate-400">
                {loadedImage.sourceName}
              </span>
            </div>
          ) : (
            <div className="flex max-w-xs flex-col items-center gap-1.5 text-center">
              <ScanSearch className="h-7 w-7 text-slate-600" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-300">
                No payment screenshot loaded
              </p>
              <p className="text-xs text-slate-500">
                Select one of the Demo Presets above or drop a custom mobile receipt image to begin.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 5. Primary CTA Button */}
      <button
        type="button"
        onClick={onRunScan}
        disabled={!canScan}
        data-testid="run-forensic-scan"
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 whitespace-nowrap"
      >
        {isScanning ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Scanning Receipt with Gemini Vision...</span>
          </>
        ) : (
          <>
            <ScanSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Run Gemini Forensic Scan</span>
          </>
        )}
      </button>
    </section>
  );
}
