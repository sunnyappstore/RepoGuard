import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import type { RepoGuardSettings } from '../../types/index.ts';
import { clearScanCache, getSettings, saveSettings } from '../../utils/storage.ts';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (settings: RepoGuardSettings) => void;
}

export function SettingsModal({ isOpen, onClose, onSaved }: SettingsModalProps) {
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [cacheTtl, setCacheTtl] = useState(15);
  const [maxFiles, setMaxFiles] = useState(35);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    getSettings().then((s) => {
      setToken(s.githubToken ?? '');
      setCacheTtl(s.cacheTtlMinutes);
      setMaxFiles(s.maxFilesToScan);
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await saveSettings({
      githubToken: token.trim(),
      cacheTtlMinutes: Math.max(1, Math.min(120, Number(cacheTtl) || 15)),
      maxFilesToScan: Math.max(5, Math.min(100, Number(maxFiles) || 35)),
    });
    onSaved(updated);
    onClose();
  };

  const handleClearCache = async () => {
    await clearScanCache();
    setStatusMsg('Scan cache cleared.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">RepoGuard Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-800">
              GitHub Personal Access Token (Optional)
            </label>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Increases GitHub API rate limit from 60 to 5,000 requests/hour. Stored locally in{' '}
              <code className="text-slate-700">chrome.storage.local</code> and never sent anywhere except{' '}
              <code className="text-slate-700">api.github.com</code>.
            </p>
            <div className="relative mt-2">
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_... or github_pat_..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-3 pr-9 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                title={showToken ? 'Hide token' : 'Show token'}
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800">
                Cache TTL (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={cacheTtl}
                onChange={(e) => setCacheTtl(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-800">
                Max Target Files / Repo
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={maxFiles}
                onChange={(e) => setMaxFiles(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-medium text-emerald-800">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>100% client-side execution. Zero telemetry.</span>
            </div>
          </div>

          {statusMsg && (
            <p className="text-[11px] font-semibold text-emerald-600">{statusMsg}</p>
          )}

          <div className="flex items-center justify-between border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Cache
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
