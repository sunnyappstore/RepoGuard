import { Lock, Settings, ShieldCheck } from 'lucide-react';

interface HeaderProps {
  onOpenSettings: () => void;
  hasToken: boolean;
}

export function Header({ onOpenSettings, hasToken }: HeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3.5 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 shadow-sm">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-extrabold tracking-tight text-slate-900">
              RepoGuard
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              <Lock className="h-2.5 w-2.5" />
              Zero Telemetry
            </span>
          </div>
          <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-600">
            Pre-Flight Supply-Chain &amp; Secret Scanner
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenSettings}
        title="Settings (Optional GitHub PAT)"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-emerald-400 hover:bg-white hover:text-slate-900"
      >
        <Settings className="h-4 w-4" />
        {hasToken && (
          <span
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
            title="GitHub PAT configured"
          />
        )}
      </button>
    </header>
  );
}
