import { Download, FileJson, FileText } from 'lucide-react';
import type { ScanResult } from '../../types/index.ts';
import {
  downloadTextFile,
  generateJsonReport,
  generateMarkdownReport,
} from '../../utils/exportReport.ts';

interface ExportBarProps {
  result: ScanResult;
}

export function ExportBar({ result }: ExportBarProps) {
  const safeBaseName = result.targetName
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  const handleExportMarkdown = () => {
    const md = generateMarkdownReport(result);
    downloadTextFile(
      `repoguard-${safeBaseName || 'report'}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportJson = () => {
    const json = generateJsonReport(result);
    downloadTextFile(
      `repoguard-${safeBaseName || 'report'}.json`,
      json,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="flex items-center gap-2 pt-1">
      <button
        type="button"
        onClick={handleExportMarkdown}
        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-700"
      >
        <FileText className="h-3.5 w-3.5" />
        Export Markdown (.md)
      </button>
      <button
        type="button"
        onClick={handleExportJson}
        className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-sky-400 hover:bg-sky-50/50 hover:text-sky-700"
      >
        <FileJson className="h-3.5 w-3.5" />
        <Download className="h-3 w-3" />
        JSON
      </button>
    </div>
  );
}
