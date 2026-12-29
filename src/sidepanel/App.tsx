import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  FolderSearch,
  Github,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {
  ExtensionMessage,
  RepoRef,
  ScanResult,
  Severity,
} from '../types/index.ts';
import { getSettings } from '../utils/storage.ts';
import { ExportBar } from './components/ExportBar.tsx';
import { FindingsList } from './components/FindingsList.tsx';
import { Header } from './components/Header.tsx';
import { LocalScanner } from './components/LocalScanner.tsx';
import { RiskSummary } from './components/RiskSummary.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';

type Tab = 'github' | 'local';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('github');
  const [repoRef, setRepoRef] = useState<RepoRef | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeSeverity, setActiveSeverity] = useState<Severity | 'all'>('all');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [hasToken, setHasToken] = useState(false);

  const loadActiveRepoScan = useCallback(() => {
    setIsLoading(true);
    chrome.runtime.sendMessage(
      { type: 'GET_ACTIVE_REPO_SCAN' } satisfies ExtensionMessage,
      (response?: {
        ok: boolean;
        repoRef?: RepoRef | null;
        result?: ScanResult | null;
      }) => {
        setIsLoading(false);
        if (chrome.runtime.lastError || !response?.ok) return;
        setRepoRef(response.repoRef ?? null);
        setScanResult(response.result ?? null);
        setActiveSeverity('all');
      }
    );
  }, []);

  const handleForceRescan = () => {
    if (!repoRef) return;
    setIsLoading(true);
    chrome.runtime.sendMessage(
      {
        type: 'SCAN_GITHUB_REPO',
        repoRef,
        forceRefresh: true,
      } satisfies ExtensionMessage,
      (response?: { ok: boolean; result?: ScanResult }) => {
        setIsLoading(false);
        if (chrome.runtime.lastError || !response?.ok || !response.result) return;
        setScanResult(response.result);
        setActiveSeverity('all');
      }
    );
  };

  useEffect(() => {
    getSettings().then((s) => setHasToken(Boolean(s.githubToken?.trim())));
    loadActiveRepoScan();

    const listener = (message: ExtensionMessage) => {
      if (message.type === 'SCAN_RESULT_UPDATED') {
        setScanResult(message.result);
        if (message.result.repoRef) {
          setRepoRef(message.result.repoRef);
        }
        setIsLoading(false);
        setActiveSeverity('all');
      } else if (message.type === 'GITHUB_NAVIGATED') {
        setRepoRef(message.repoRef);
        if (!message.repoRef) {
          setScanResult(null);
        }
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [loadActiveRepoScan]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Header
        hasToken={hasToken}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Segmented Pill Tab Switcher */}
      <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('github')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              activeTab === 'github'
                ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Github className="h-3.5 w-3.5" />
            Current GitHub Repo
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              activeTab === 'local'
                ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderSearch className="h-3.5 w-3.5" />
            Local Folder Scanner
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4">
        {activeTab === 'github' ? (
          <div className="space-y-3">
            {isLoading && (
              <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-xs font-semibold text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>Scanning high-risk repository files...</span>
              </div>
            )}

            {!isLoading && !repoRef && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm">
                  <Github className="h-6 w-6" />
                </div>
                <h2 className="mt-3.5 text-sm font-bold text-slate-900">
                  No GitHub Repository Active
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Open any <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-semibold text-emerald-800">github.com/owner/repo</code> page to run an automatic pre-flight security scan.
                </p>

                <div className="mt-4 space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-left text-[11px] font-medium text-slate-700">
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>VS Code auto-tasks &amp; risky settings</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Malicious npm lifecycle scripts &amp; obfuscation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Hardcoded AWS, OpenAI, Gemini &amp; GitHub keys</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('local')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  <FolderSearch className="h-3.5 w-3.5" />
                  Scan a Local Folder Instead
                </button>
              </div>
            )}

            {!isLoading && repoRef && scanResult?.error && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="space-y-2">
                    <div className="font-bold text-amber-900">
                      Unable to scan {scanResult.targetName}
                    </div>
                    <p className="text-[11px] leading-relaxed text-amber-800">
                      {scanResult.error}
                    </p>
                    {scanResult.rateLimitReset && (
                      <p className="text-[11px] text-amber-700">
                        Rate limit resets at{' '}
                        {new Date(scanResult.rateLimitReset).toLocaleTimeString()}.
                      </p>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsSettingsOpen(true)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-amber-700"
                      >
                        Add GitHub PAT
                      </button>
                      <button
                        type="button"
                        onClick={handleForceRescan}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!isLoading && scanResult && !scanResult.error && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500">
                    Scanned {new Date(scanResult.scannedAt).toLocaleTimeString()}
                  </span>
                  <button
                    type="button"
                    onClick={handleForceRescan}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm transition hover:border-emerald-400 hover:text-emerald-700"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Re-scan
                  </button>
                </div>

                <RiskSummary
                  result={scanResult}
                  activeSeverity={activeSeverity}
                  onSelectSeverity={setActiveSeverity}
                />

                <ExportBar result={scanResult} />

                <FindingsList
                  findings={scanResult.findings}
                  activeSeverity={activeSeverity}
                  onClearFilter={() => setActiveSeverity('all')}
                />
              </>
            )}
          </div>
        ) : (
          <LocalScanner />
        )}
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSaved={(s) => {
          setHasToken(Boolean(s.githubToken?.trim()));
          if (repoRef) handleForceRescan();
        }}
      />
    </div>
  );
}
