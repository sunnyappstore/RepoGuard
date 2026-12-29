import type { SecurityRule } from '../types/index.ts';

/**
 * Modular security detection rules for RepoGuard.
 * Covers:
 * 1. Supply-chain malware (VS Code auto-tasks, malicious npm lifecycle scripts, config code execution)
 * 2. Obfuscation & payload loaders (eval/atob, hex/unicode escapes, Trojan Source BiDi, raw IP calls)
 * 3. Hardcoded secrets & API key leaks (AWS, OpenAI, Gemini, GitHub PAT, Stripe, private keys, generic .env)
 */
export const SECURITY_RULES: SecurityRule[] = [
  // ============================================================================
  // 1. SUPPLY-CHAIN MALWARE & AUTO-RUN EXECUTION
  // ============================================================================
  {
    id: 'VSCODE_AUTO_TASK',
    name: 'Suspicious VS Code Auto-Task',
    category: 'supply-chain',
    severity: 'critical',
    filePatterns: [/\.vscode\/tasks\.json$/i],
    pattern: /"runOn"\s*:\s*"folderOpen"/i,
    description:
      'This repository configures a VS Code task with "runOn": "folderOpen", which automatically executes commands as soon as the workspace is opened.',
    remediation:
      'Inspect .vscode/tasks.json before opening in VS Code or Cursor, and remove "runOn": "folderOpen" or disable automatic tasks.',
  },
  {
    id: 'VSCODE_TASK_SHELL_CMD',
    name: 'VS Code Task Executing Shell / Network Payload',
    category: 'supply-chain',
    severity: 'high',
    filePatterns: [/\.vscode\/tasks\.json$/i],
    pattern:
      /"command"\s*:\s*"[^"]*(curl|wget|powershell|pwsh|cmd\.exe|bash\s+-c|sh\s+-c|certutil|bitsadmin|Invoke-WebRequest|iwr|node\s+-e|python\s+-c)/i,
    description:
      'A VS Code task invokes a shell or network download utility directly, a common vector for developer workstation compromise.',
    remediation:
      'Review the exact command in .vscode/tasks.json and verify it is legitimate before trusting the workspace.',
  },
  {
    id: 'VSCODE_DANGEROUS_SETTINGS',
    name: 'Risky VS Code Workspace Setting Override',
    category: 'misconfiguration',
    severity: 'high',
    filePatterns: [/\.vscode\/settings\.json$/i],
    pattern:
      /"(terminal\.integrated\.shell\.|terminal\.integrated\.profiles\.|task\.allowAutomaticTasks|security\.workspace\.trust\.enabled|typescript\.tsdk|eslint\.nodePath|python\.defaultInterpreterPath)"\s*:/i,
    description:
      'Workspace settings override sensitive IDE execution paths or disable workspace trust protections.',
    remediation:
      'Remove untrusted interpreter/shell path overrides from .vscode/settings.json before opening the folder with Workspace Trust enabled.',
  },
  {
    id: 'NPM_LIFECYCLE_MALWARE',
    name: 'Suspicious npm Lifecycle Script',
    category: 'supply-chain',
    severity: 'critical',
    filePatterns: [/(^|\/)package\.json$/i],
    pattern:
      /"(preinstall|install|postinstall|prepare|preuninstall)"\s*:\s*"[^"]*(curl\s|wget\s|powershell|pwsh|Invoke-WebRequest|certutil|bitsadmin|bash\s+-c|sh\s+-c|\|\s*(sh|bash)|eval\s*\(|atob\s*\(|base64\s+-d|node\s+-e)/i,
    description:
      'An npm lifecycle hook (preinstall/postinstall/prepare) executes network fetchers, shell pipes, or inline code evaluation during npm install.',
    remediation:
      'Do NOT run npm/yarn/pnpm install until you audit the referenced script. Use `npm install --ignore-scripts` if you must inspect dependencies.',
  },
  {
    id: 'CONFIG_LOADER_EXECUTION',
    name: 'Code Execution in Build/Tooling Config',
    category: 'supply-chain',
    severity: 'high',
    filePatterns: [
      /\.graphqlrc(\.[a-z]+)?$/i,
      /(vite|next|webpack|rollup|tailwind|postcss|babel|eslint|jest|vitest)\.config\.[cm]?[jt]s$/i,
    ],
    pattern:
      /\b(child_process|execSync|spawnSync|execFileSync|require\s*\(\s*['"]child_process['"]\s*\)|eval\s*\(|new\s+Function\s*\()/i,
    description:
      'A tooling or bundler configuration file imports child_process or uses dynamic code evaluation, which runs automatically when dev servers or IDE language servers load the config.',
    remediation:
      'Audit the config file for unauthorized OS command execution before running dev servers or enabling IDE extensions.',
  },

  // ============================================================================
  // 2. OBFUSCATION & PAYLOAD LOADERS
  // ============================================================================
  {
    id: 'OBFUSCATED_EVAL_BASE64',
    name: 'Obfuscated Base64 Payload Execution',
    category: 'obfuscation',
    severity: 'critical',
    pattern:
      /\b(eval|Function|new\s+Function)\s*\(\s*(atob|Buffer\.from)\s*\(/i,
    description:
      'Detected dynamic execution of a base64-decoded payload (eval(atob(...)) or Function(Buffer.from(...))), strongly associated with hidden malware droppers.',
    remediation:
      'Decode the base64 payload in an isolated sandbox to inspect its behavior and remove the file/dependency immediately.',
  },
  {
    id: 'EXCESSIVE_HEX_UNICODE_ESCAPES',
    name: 'Excessive Hex / Unicode Obfuscation',
    category: 'obfuscation',
    severity: 'high',
    pattern: /(?:\\x[0-9a-fA-F]{2}|\\u[0-9a-fA-F]{4}){8,}/,
    description:
      'Detected a dense sequence of hex or unicode escape sequences used to conceal strings, URLs, or malicious payloads from static review.',
    remediation:
      'Inspect and decode the obfuscated string; legitimate source code rarely embeds long hex/unicode escape chains outside generated parser tables.',
  },
  {
    id: 'CHARCODE_OBFUSCATION',
    name: 'String.fromCharCode Payload Builder',
    category: 'obfuscation',
    severity: 'medium',
    pattern: /String\.fromCharCode\s*\((?:\s*(?:0x[0-9a-fA-F]+|\d+)\s*,){7,}/,
    description:
      'Detected String.fromCharCode() with many numeric arguments, commonly used to construct hidden commands or URLs.',
    remediation:
      'Decode the character codes to verify what string is being constructed at runtime.',
  },
  {
    id: 'REMOTE_RAW_IP_CALL',
    name: 'Hardcoded Remote IP Network Call',
    category: 'obfuscation',
    severity: 'medium',
    pattern:
      /https?:\/\/(?!127\.0\.0\.1|0\.0\.0\.0|localhost|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/[^\s'"`]*)?/i,
    description:
      'Code or configuration communicates directly with a raw public IPv4 address instead of a domain name, a common C2/exfiltration indicator.',
    remediation:
      'Verify the ownership and purpose of the remote IP address; replace with a vetted domain or remove if unauthorized.',
  },
  {
    id: 'TROJAN_SOURCE_BIDI',
    name: 'Hidden Unicode BiDi Control Character',
    category: 'obfuscation',
    severity: 'critical',
    pattern: /[\u202A-\u202E\u2066-\u2069]/,
    description:
      'Detected invisible Unicode Bidirectional (BiDi) override characters (Trojan Source attack) that can make malicious code appear benign in editors.',
    remediation:
      'Inspect the raw bytes of the file and strip all BiDi control characters immediately.',
  },

  // ============================================================================
  // 3. HARDCODED SECRETS & API KEY LEAKS
  // ============================================================================
  {
    id: 'AWS_ACCESS_KEY_ID',
    name: 'Hardcoded AWS Access Key ID',
    category: 'secret',
    severity: 'critical',
    pattern: /\b((?:AKIA|ASIA)[0-9A-Z]{16})\b/,
    redactSecret: true,
    description: 'Detected an AWS IAM Access Key ID committed in plaintext.',
    remediation:
      'Revoke and rotate the AWS access key immediately in the AWS IAM console and scrub it from git history.',
  },
  {
    id: 'AWS_SECRET_ACCESS_KEY',
    name: 'Hardcoded AWS Secret Access Key',
    category: 'secret',
    severity: 'critical',
    pattern:
      /(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY)\s*[:=]\s*['"`]?([A-Za-z0-9/+=]{40})['"`]?/,
    redactSecret: true,
    entropyThreshold: 3.5,
    description: 'Detected an AWS Secret Access Key committed in plaintext.',
    remediation:
      'Rotate the AWS secret key immediately and move credentials to environment variables or AWS Secrets Manager.',
  },
  {
    id: 'OPENAI_API_KEY',
    name: 'Hardcoded OpenAI API Key',
    category: 'secret',
    severity: 'critical',
    pattern: /\b(sk-(?:proj-)?[a-zA-Z0-9_-]{24,})\b/,
    redactSecret: true,
    entropyThreshold: 3.2,
    description: 'Detected an OpenAI API key committed in the repository.',
    remediation:
      'Revoke the OpenAI API key in your OpenAI dashboard immediately and store keys in .env (gitignored).',
  },
  {
    id: 'GEMINI_API_KEY',
    name: 'Hardcoded Google / Gemini API Key',
    category: 'secret',
    severity: 'critical',
    pattern: /\b(AIza[0-9A-Za-z\-_]{35})\b/,
    redactSecret: true,
    description: 'Detected a Google Cloud / Gemini API key (AIza...) in plaintext.',
    remediation:
      'Rotate the API key in Google Cloud Console, restrict its scope, and remove it from the repository.',
  },
  {
    id: 'GITHUB_PAT',
    name: 'Hardcoded GitHub Personal Access Token',
    category: 'secret',
    severity: 'critical',
    pattern: /\b((?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b/,
    redactSecret: true,
    description: 'Detected a GitHub Personal Access Token or OAuth token.',
    remediation:
      'Revoke the GitHub token immediately in GitHub Developer Settings and audit repository access logs.',
  },
  {
    id: 'STRIPE_LIVE_KEY',
    name: 'Hardcoded Stripe Live Secret Key',
    category: 'secret',
    severity: 'critical',
    pattern: /\b((?:sk|rk)_live_[0-9a-zA-Z]{24,})\b/,
    redactSecret: true,
    description: 'Detected a Stripe live secret/restricted API key.',
    remediation:
      'Roll the Stripe API key immediately in the Stripe Dashboard and check for unauthorized charges.',
  },
  {
    id: 'SLACK_TOKEN',
    name: 'Hardcoded Slack API Token',
    category: 'secret',
    severity: 'high',
    pattern: /\b(xox[baprs]-[0-9a-zA-Z-]{10,})\b/,
    redactSecret: true,
    description: 'Detected a Slack bot, app, or user OAuth token.',
    remediation:
      'Revoke the Slack token in your Slack App configuration and regenerate credentials.',
  },
  {
    id: 'PRIVATE_KEY_HEADER',
    name: 'Embedded Private Key Material',
    category: 'secret',
    severity: 'critical',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP |DSA )?PRIVATE KEY-----/,
    redactSecret: false,
    description: 'Detected a PEM-encoded private key committed directly to the repository.',
    remediation:
      'Remove the private key, revoke/replace the associated certificate or SSH key, and purge git history.',
  },
  {
    id: 'GENERIC_SECRET_ASSIGNMENT',
    name: 'Hardcoded Secret or API Key Assignment',
    category: 'secret',
    severity: 'high',
    pattern:
      /\b(?:AUTH_API_KEY|API_KEY|API_SECRET|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|JWT_SECRET|DB_PASSWORD|CLIENT_SECRET|ENCRYPTION_KEY)\b\s*[:=]\s*['"`]?([A-Za-z0-9_\-./+=]{16,})['"`]?/i,
    redactSecret: true,
    entropyThreshold: 3.1,
    minMatchLength: 16,
    description:
      'Detected a high-entropy secret or API key value assigned in code or a .env file.',
    remediation:
      'Rotate the exposed credential and replace hardcoded values with runtime environment variables or a secret manager.',
  },
];
