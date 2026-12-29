export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type RuleCategory =
  | 'supply-chain'
  | 'secret'
  | 'obfuscation'
  | 'misconfiguration';

export interface SecurityRule {
  id: string;
  name: string;
  category: RuleCategory;
  severity: Severity;
  description: string;
  remediation: string;
  /** Optional regex tested against normalized file path; if omitted, applies to all scanned files. */
  filePatterns?: RegExp[];
  /** Regex pattern to match against file content (or line-by-line). */
  pattern: RegExp;
  /** If true, matched secret value will be aggressively redacted in snippet previews. */
  redactSecret?: boolean;
  /** Minimum Shannon entropy required on capture group 1 (or full match) to trigger. */
  entropyThreshold?: number;
  /** Minimum length of the matched token/secret. */
  minMatchLength?: number;
}

export interface Finding {
  id: string;
  ruleId: string;
  ruleName: string;
  category: RuleCategory;
  severity: Severity;
  filePath: string;
  line: number;
  column: number;
  snippet: string;
  description: string;
  remediation: string;
  entropy?: number;
}

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export type RiskLevel = 'safe' | 'warning' | 'critical';

export interface RepoRef {
  owner: string;
  repo: string;
  branch?: string;
}

export type ScanStatus = 'idle' | 'scanning' | 'complete' | 'error' | 'rate_limited';

export interface ScanResult {
  source: 'github' | 'local';
  targetName: string;
  repoRef?: RepoRef;
  scannedAt: number;
  filesScanned: number;
  totalFilesInTree: number;
  findings: Finding[];
  counts: SeverityCounts;
  riskLevel: RiskLevel;
  truncated?: boolean;
  error?: string;
  rateLimitReset?: number;
}

export interface RepoGuardSettings {
  githubToken?: string;
  cacheTtlMinutes: number;
  maxFilesToScan: number;
}

export type ExtensionMessage =
  | { type: 'SCAN_GITHUB_REPO'; repoRef: RepoRef; forceRefresh?: boolean }
  | { type: 'GET_ACTIVE_REPO_SCAN' }
  | { type: 'OPEN_SIDEPANEL'; repoRef?: RepoRef }
  | { type: 'SCAN_RESULT_UPDATED'; result: ScanResult }
  | { type: 'GITHUB_NAVIGATED'; repoRef: RepoRef | null };
