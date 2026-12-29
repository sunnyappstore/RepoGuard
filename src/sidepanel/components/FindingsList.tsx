import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  KeyRound,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { Finding, Severity } from '../../types/index.ts';

interface FindingsListProps {
  findings: Finding[];
  activeSeverity: Severity | 'all';
  onClearFilter: () => void;
}

const SEVERITY_BADGE: Record<Severity, string> = {
  critical: 'border-rose-200 bg-rose-50 text-rose-700',
  high: 'border-orange-200 bg-orange-50 text-orange-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-700',
  low: 'border-sky-200 bg-sky-50 text-sky-700',
};

export function FindingsList({
  findings,
  activeSeverity,
  onClearFilter,
}: FindingsListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    findings[0]?.id ?? null
  );

  const filtered =
    activeSeverity === 'all'
      ? findings
      : findings.filter((f) => f.severity === activeSeverity);

  if (findings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
        <p className="text-xs font-medium leading-relaxed text-slate-600">
          No supply-chain malware patterns, suspicious auto-tasks, or leaked secrets were detected in the scanned files.
        </p>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
        <p className="text-xs text-slate-600">
          No <span className="font-semibold text-slate-900">{activeSeverity}</span> findings.
        </p>
        <button
          type="button"
          onClick={onClearFilter}
          className="mt-2 text-xs font-semibold text-emerald-600 hover:underline"
        >
          Show all {findings.length} findings
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Findings ({filtered.length})
        </h3>
        {activeSeverity !== 'all' && (
          <button
            type="button"
            onClick={onClearFilter}
            className="text-[11px] font-semibold text-emerald-600 hover:underline"
          >
            Clear filter
          </button>
        )}
      </div>

      {filtered.map((finding) => {
        const isOpen = expandedId === finding.id;
        return (
          <div
            key={finding.id}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300"
          >
            <button
              type="button"
              onClick={() => setExpandedId(isOpen ? null : finding.id)}
              className="flex w-full items-start gap-2.5 p-3 text-left"
            >
              {isOpen ? (
                <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${SEVERITY_BADGE[finding.severity]}`}
                  >
                    {finding.severity}
                  </span>
                  <span className="truncate text-xs font-bold text-slate-900">
                    {finding.ruleName}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <FileCode2 className="h-3 w-3 shrink-0" />
                  <span className="truncate font-mono">
                    {finding.filePath}:{finding.line}
                  </span>
                </div>
              </div>
            </button>

            {isOpen && (
              <div className="space-y-2.5 border-t border-slate-200 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                  {finding.category === 'secret' ? (
                    <KeyRound className="h-3.5 w-3.5 text-rose-500" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  <span className="capitalize">{finding.category}</span>
                  {finding.entropy !== undefined && (
                    <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      entropy: {finding.entropy}
                    </span>
                  )}
                </div>

                <p className="leading-relaxed text-slate-700">
                  {finding.description}
                </p>

                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Redacted Snippet
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100">
                    {finding.snippet}
                  </pre>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                    <Wrench className="h-3.5 w-3.5" />
                    Recommended Remediation
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-emerald-900">
                    {finding.remediation}
                  </p>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
