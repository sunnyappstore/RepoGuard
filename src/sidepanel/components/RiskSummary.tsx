import { AlertTriangle, CheckCircle2, FileSearch, ShieldAlert } from 'lucide-react';
import type { ScanResult, Severity } from '../../types/index.ts';

interface RiskSummaryProps {
  result: ScanResult;
  activeSeverity: Severity | 'all';
  onSelectSeverity: (sev: Severity | 'all') => void;
}

export function RiskSummary({
  result,
  activeSeverity,
  onSelectSeverity,
}: RiskSummaryProps) {
  const securityScore = Math.max(
    0,
    100 -
      result.counts.critical * 35 -
      result.counts.high * 18 -
      result.counts.medium * 8 -
      result.counts.low * 3
  );

  const bannerConfig = {
    safe: {
      border: 'border-emerald-200',
      bg: 'bg-emerald-50/80',
      text: 'text-emerald-800',
      subtext: 'text-emerald-900/80',
      barBg: 'bg-emerald-200/70',
      bar: 'bg-emerald-600',
      badge: 'border-emerald-300 bg-white text-emerald-700',
      icon: CheckCircle2,
      title: 'Pre-Flight Check Passed',
      subtitle: `Scanned ${result.filesScanned} target files (${result.totalFilesInTree} total in repo). No threats detected.`,
    },
    warning: {
      border: 'border-amber-200',
      bg: 'bg-amber-50/80',
      text: 'text-amber-800',
      subtext: 'text-amber-900/80',
      barBg: 'bg-amber-200/70',
      bar: 'bg-amber-500',
      badge: 'border-amber-300 bg-white text-amber-700',
      icon: AlertTriangle,
      title: `${result.findings.length} Security Warning${result.findings.length === 1 ? '' : 's'} Found`,
      subtitle: `Scanned ${result.filesScanned} target files. Review findings before cloning or opening.`,
    },
    critical: {
      border: 'border-rose-200',
      bg: 'bg-rose-50/80',
      text: 'text-rose-800',
      subtext: 'text-rose-900/80',
      barBg: 'bg-rose-200/70',
      bar: 'bg-rose-600',
      badge: 'border-rose-300 bg-white text-rose-700',
      icon: ShieldAlert,
      title: 'Critical Supply-Chain or Secret Risk',
      subtitle: `Detected ${result.counts.critical} critical issue${result.counts.critical === 1 ? '' : 's'} across ${result.filesScanned} scanned files.`,
    },
  }[result.riskLevel];

  const BannerIcon = bannerConfig.icon;

  const cards: Array<{
    key: Severity;
    label: string;
    count: number;
    activeClass: string;
    dotClass: string;
  }> = [
    {
      key: 'critical',
      label: 'Critical',
      count: result.counts.critical,
      activeClass: 'border-rose-400 bg-rose-50 ring-1 ring-rose-300',
      dotClass: 'bg-rose-500',
    },
    {
      key: 'high',
      label: 'High',
      count: result.counts.high,
      activeClass: 'border-orange-400 bg-orange-50 ring-1 ring-orange-300',
      dotClass: 'bg-orange-500',
    },
    {
      key: 'medium',
      label: 'Medium',
      count: result.counts.medium,
      activeClass: 'border-amber-400 bg-amber-50 ring-1 ring-amber-300',
      dotClass: 'bg-amber-500',
    },
    {
      key: 'low',
      label: 'Low',
      count: result.counts.low,
      activeClass: 'border-sky-400 bg-sky-50 ring-1 ring-sky-300',
      dotClass: 'bg-sky-500',
    },
  ];

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border p-4 shadow-sm ${bannerConfig.border} ${bannerConfig.bg}`}>
        <div className="flex items-start gap-3">
          <BannerIcon className={`mt-0.5 h-5 w-5 shrink-0 ${bannerConfig.text}`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className={`text-sm font-bold ${bannerConfig.text}`}>
                {bannerConfig.title}
              </h2>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums ${bannerConfig.badge}`}
              >
                Score {securityScore}/100
              </span>
            </div>
            <p className={`mt-1 text-xs leading-relaxed ${bannerConfig.subtext}`}>
              {bannerConfig.subtitle}
            </p>

            <div className={`mt-2.5 h-1.5 w-full overflow-hidden rounded-full ${bannerConfig.barBg}`}>
              <div
                className={`h-full rounded-full transition-all duration-500 ${bannerConfig.bar}`}
                style={{ width: `${Math.max(6, securityScore)}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-600">
              <FileSearch className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate font-mono font-medium text-slate-800">
                {result.targetName}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {cards.map((card) => {
          const isActive = activeSeverity === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onSelectSeverity(isActive ? 'all' : card.key)}
              className={`rounded-xl border p-2.5 text-left shadow-sm transition ${
                isActive
                  ? card.activeClass
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${card.dotClass}`} />
                <span className="text-[11px] font-semibold text-slate-600">
                  {card.label}
                </span>
              </div>
              <div className="mt-1.5 text-xl font-extrabold tabular-nums text-slate-900">
                {card.count}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
