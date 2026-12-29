import { useRef, useState } from 'react';
import { FolderOpen, Loader2, ShieldCheck, UploadCloud } from 'lucide-react';
import { scanFiles, shouldIgnorePath } from '../../scanner/engine.ts';
import type { ScanResult, Severity } from '../../types/index.ts';
import { ExportBar } from './ExportBar.tsx';
import { FindingsList } from './FindingsList.tsx';
import { RiskSummary } from './RiskSummary.tsx';

const MAX_LOCAL_FILE_BYTES = 512 * 1024; // 512 KB per file

interface CollectedFile {
  path: string;
  file: File;
}

async function readDirectoryEntry(
  entry: FileSystemEntry,
  prefix = ''
): Promise<CollectedFile[]> {
  const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
  if (shouldIgnorePath(fullPath)) return [];

  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    const file = await new Promise<File>((resolve, reject) =>
      fileEntry.file(resolve, reject)
    );
    return [{ path: fullPath, file }];
  }

  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const reader = dirEntry.createReader();
    const entries: FileSystemEntry[] = [];
    while (true) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject)
      );
      if (batch.length === 0) break;
      entries.push(...batch);
    }
    const nested = await Promise.all(
      entries.map((child) => readDirectoryEntry(child, fullPath))
    );
    return nested.flat();
  }

  return [];
}

const PROTECTION_TAGS = [
  '.vscode/tasks.json',
  'package.json hooks',
  '.env secrets',
  'Obfuscated eval()',
  'API Keys & PATs',
];

export function LocalScanner() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [activeSeverity, setActiveSeverity] = useState<Severity | 'all'>('all');

  const processCollectedFiles = async (
    collected: CollectedFile[],
    rootName: string
  ) => {
    setIsScanning(true);
    setActiveSeverity('all');
    try {
      const eligible = collected.filter(
        (item) =>
          !shouldIgnorePath(item.path) &&
          item.file.size > 0 &&
          item.file.size <= MAX_LOCAL_FILE_BYTES
      );

      const loaded: Array<{ path: string; content: string }> = [];
      for (const item of eligible) {
        try {
          const text = await item.file.text();
          if (text.includes('\u0000')) continue;
          loaded.push({ path: item.path, content: text });
        } catch {
          // Skip unreadable files
        }
      }

      const { findings, counts, riskLevel } = scanFiles(loaded);
      setResult({
        source: 'local',
        targetName: rootName,
        scannedAt: Date.now(),
        filesScanned: loaded.length,
        totalFilesInTree: collected.length,
        findings,
        counts,
        riskLevel,
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const collected: CollectedFile[] = [];
    let rootName = 'Local Folder';

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const relPath = file.webkitRelativePath || file.name;
      if (i === 0 && relPath.includes('/')) {
        rootName = relPath.split('/')[0];
      }
      collected.push({ path: relPath, file });
    }

    await processCollectedFiles(collected, rootName);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    const items = e.dataTransfer.items;
    if (!items || items.length === 0) return;

    const collected: CollectedFile[] = [];
    let rootName = 'Dropped Folder';

    const entries: FileSystemEntry[] = [];
    for (let i = 0; i < items.length; i++) {
      const entry = items[i].webkitGetAsEntry?.();
      if (entry) entries.push(entry);
    }

    if (entries.length === 1) {
      rootName = entries[0].name;
    }

    for (const entry of entries) {
      const files = await readDirectoryEntry(entry);
      collected.push(...files);
    }

    if (collected.length > 0) {
      await processCollectedFiles(collected, rootName);
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex min-h-[250px] flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-all ${
          isDragging
            ? 'border-emerald-500 bg-emerald-50/70 shadow-sm'
            : 'border-slate-300 bg-slate-50/80 hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={handleInputChange}
          className="hidden"
          {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600 shadow-sm">
          {isScanning ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        <h3 className="mt-4 text-sm font-bold text-slate-900">
          {isScanning ? 'Scanning local repository...' : 'Drop a repository folder here'}
        </h3>
        <p className="mt-2 max-w-[270px] text-xs font-medium leading-relaxed text-slate-600">
          Runs 100% in your browser. Automatically ignores{' '}
          <code className="font-semibold text-slate-900">node_modules/</code>,{' '}
          <code className="font-semibold text-slate-900">.git/</code>, and{' '}
          <code className="font-semibold text-slate-900">dist/</code>.
        </p>

        <button
          type="button"
          disabled={isScanning}
          onClick={() => inputRef.current?.click()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <FolderOpen className="h-4 w-4" />
          Select Local Folder
        </button>
      </div>

      {!result && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Active Detection Coverage
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {PROTECTION_TAGS.map((tag) => (
              <span
                key={tag}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-slate-700"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <RiskSummary
            result={result}
            activeSeverity={activeSeverity}
            onSelectSeverity={setActiveSeverity}
          />
          <ExportBar result={result} />
          <FindingsList
            findings={result.findings}
            activeSeverity={activeSeverity}
            onClearFilter={() => setActiveSeverity('all')}
          />
        </div>
      )}
    </div>
  );
}
