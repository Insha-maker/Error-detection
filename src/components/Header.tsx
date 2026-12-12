import { ShieldCheck } from 'lucide-react';

export function Header() {
  return (
    <header className="border-b border-slate-800/80 bg-[#0B101B]">
      <div className="mx-auto flex max-w-[1380px] flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap">
                ReceiptGuard
              </h1>
            </div>
            <span className="text-xs font-medium text-emerald-300/90 sm:border-l sm:border-slate-700 sm:pl-3 whitespace-nowrap">
              Powered by Gemini Multimodal Vision
            </span>
          </div>
          <p className="text-sm text-slate-400">
            Spot edited payment screenshots, font tampering, and replay scams in seconds.
          </p>
        </div>
      </div>
    </header>
  );
}
