import { SECURITY_RULES } from './rules.ts';
import type {
  Finding,
  RiskLevel,
  SeverityCounts,
} from '../types/index.ts';

const IGNORED_PATH_SEGMENTS = [
  'node_modules/',
  '.git/',
  'dist/',
  'build/',
  '.next/',
  '.nuxt/',
  'coverage/',
  'vendor/',
  '__pycache__/',
  '.venv/',
  'venv/',
];

const IGNORED_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.svg',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.mp4',
  '.webm',
  '.mp3',
  '.wav',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.pdf',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.wasm',
  '.lock',
];

const PLACEHOLDER_TOKENS = [
  'your_api_key',
  'your-api-key',
  'changeme',
  'example',
  'placeholder',
  'replace_me',
  'insert_here',
  'dummy',
  'test_key',
  'xxxxxxxx',
];

/**
 * Calculates Shannon entropy (bits per character) for secret detection.
 */
export function calculateShannonEntropy(value: string): number {
  if (!value || value.length === 0) return 0;
  const freq = new Map<string, number>();
  for (const ch of value) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  const len = value.length;
  for (const count of freq.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

/**
 * Checks if a candidate secret looks like an obvious placeholder or template variable.
 */
function isLikelyPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  if (PLACEHOLDER_TOKENS.some((token) => lower.includes(token))) {
    return true;
  }
  if (/^[*xX._-]+$/.test(value)) return true;
  if (value.startsWith('${') || value.startsWith('process.env')) return true;
  return false;
}

/**
 * Redacts sensitive secret tokens so full keys are never shown in plain text.
 */
export function redactSnippet(lineText: string, secretValue: string): string {
  const trimmed = lineText.trim();
  const clipped = trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed;
  if (!secretValue || secretValue.length < 8) {
    return clipped.replace(secretValue, '[REDACTED]');
  }
  const visiblePrefix = secretValue.slice(0, 4);
  const visibleSuffix = secretValue.slice(-4);
  const masked = `${visiblePrefix}••••••••${visibleSuffix}`;
  return clipped.split(secretValue).join(masked);
}

/**
 * Determines whether a path should be excluded from scanning (binaries, vendor dirs, lockfiles).
 */
export function shouldIgnorePath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
  if (IGNORED_PATH_SEGMENTS.some((seg) => normalized.includes(seg))) {
    return true;
  }
  if (
    normalized.endsWith('package-lock.json') ||
    normalized.endsWith('yarn.lock') ||
    normalized.endsWith('pnpm-lock.yaml')
  ) {
    return true;
  }
  return IGNORED_EXTENSIONS.some((ext) => normalized.endsWith(ext));
}

/**
 * Identifies high-risk target files for GitHub pre-flight scanning without cloning.
 */
export function isHighRiskTargetFile(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const lower = normalized.toLowerCase();

  if (shouldIgnorePath(lower)) return false;

  // VS Code & IDE config files
  if (lower.startsWith('.vscode/') || lower.includes('/.vscode/')) return true;

  // Package manifests & lock-adjacent scripts
  if (lower === 'package.json' || lower.endsWith('/package.json')) return true;

  // Environment files
  const baseName = lower.split('/').pop() ?? '';
  if (baseName === '.env' || baseName.startsWith('.env.')) return true;

  // Config loaders & bundler configs
  if (
    baseName.startsWith('.graphqlrc') ||
    /^(vite|next|webpack|rollup|tailwind|postcss|babel|eslint|jest|vitest)\.config\.[cm]?[jt]s$/.test(
      baseName
    )
  ) {
    return true;
  }

  // Hidden dotfiles & shell/install scripts
  if (
    baseName.startsWith('.') ||
    baseName.endsWith('.sh') ||
    baseName.endsWith('.ps1') ||
    baseName.endsWith('.bat') ||
    baseName === 'makefile' ||
    baseName === 'dockerfile'
  ) {
    return true;
  }

  return false;
}

/**
 * Scans a single file's text content against all applicable rules.
 */
export function scanFileContent(filePath: string, content: string): Finding[] {
  const normalizedPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!content || shouldIgnorePath(normalizedPath)) {
    return [];
  }

  const findings: Finding[] = [];
  const lines = content.split(/\r?\n/);

  for (const rule of SECURITY_RULES) {
    if (
      rule.filePatterns &&
      !rule.filePatterns.some((fp) => fp.test(normalizedPath))
    ) {
      continue;
    }

    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      if (!lineText || lineText.length > 5000) continue;

      const match = rule.pattern.exec(lineText);
      if (!match) continue;

      const captured = match[1] ?? match[0];

      if (rule.minMatchLength && captured.length < rule.minMatchLength) {
        continue;
      }

      if (rule.redactSecret && isLikelyPlaceholder(captured)) {
        continue;
      }

      let entropy: number | undefined;
      if (rule.entropyThreshold !== undefined) {
        entropy = calculateShannonEntropy(captured);
        if (entropy < rule.entropyThreshold) {
          continue;
        }
      }

      const snippet = rule.redactSecret
        ? redactSnippet(lineText, captured)
        : lineText.trim().slice(0, 180);

      findings.push({
        id: `${rule.id}:${normalizedPath}:${i + 1}`,
        ruleId: rule.id,
        ruleName: rule.name,
        category: rule.category,
        severity: rule.severity,
        filePath: normalizedPath,
        line: i + 1,
        column: match.index + 1,
        snippet,
        description: rule.description,
        remediation: rule.remediation,
        entropy,
      });
    }
  }

  return findings;
}

/**
 * Aggregates findings across multiple files and computes severity counts & overall risk level.
 */
export function scanFiles(
  files: Array<{ path: string; content: string }>
): {
  findings: Finding[];
  counts: SeverityCounts;
  riskLevel: RiskLevel;
} {
  const findings: Finding[] = [];
  const counts: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 };

  for (const file of files) {
    const fileFindings = scanFileContent(file.path, file.content);
    for (const f of fileFindings) {
      findings.push(f);
      counts[f.severity]++;
    }
  }

  const severityOrder: Record<Finding['severity'], number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  let riskLevel: RiskLevel = 'safe';
  if (counts.critical > 0) {
    riskLevel = 'critical';
  } else if (counts.high > 0 || counts.medium > 0 || counts.low > 0) {
    riskLevel = 'warning';
  }

  return { findings, counts, riskLevel };
}
