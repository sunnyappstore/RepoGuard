import type { ScanResult } from '../types/index.ts';

export function generateMarkdownReport(result: ScanResult): string {
  const dateStr = new Date(result.scannedAt).toISOString();
  const lines: string[] = [
    `# RepoGuard Pre-Flight Security Report`,
    ``,
    `- **Target:** \`${result.targetName}\` (${result.source === 'github' ? 'GitHub Repository' : 'Local Directory'})`,
    `- **Scanned At:** ${dateStr}`,
    `- **Overall Risk Level:** **${result.riskLevel.toUpperCase()}**`,
    `- **Files Scanned:** ${result.filesScanned} / ${result.totalFilesInTree}`,
    ``,
    `## Severity Breakdown`,
    ``,
    `| Severity | Count |`,
    `| --- | ---: |`,
    `| Critical | ${result.counts.critical} |`,
    `| High | ${result.counts.high} |`,
    `| Medium | ${result.counts.medium} |`,
    `| Low | ${result.counts.low} |`,
    ``,
  ];

  if (result.findings.length === 0) {
    lines.push(`## Findings`, ``, `No security issues detected in scanned target files.`);
  } else {
    lines.push(`## Findings (${result.findings.length})`, ``);
    result.findings.forEach((f, idx) => {
      lines.push(
        `### ${idx + 1}. [${f.severity.toUpperCase()}] ${f.ruleName}`,
        `- **File:** \`${f.filePath}:${f.line}\``,
        `- **Category:** \`${f.category}\``,
        `- **Description:** ${f.description}`,
        `- **Redacted Snippet:**`,
        `  \`\`\`text`,
        `  ${f.snippet}`,
        `  \`\`\``,
        `- **Remediation:** ${f.remediation}`,
        ``
      );
    });
  }

  lines.push(`---`, `*Generated locally by RepoGuard (100% client-side, zero telemetry).*`);
  return lines.join('\n');
}

export function generateJsonReport(result: ScanResult): string {
  return JSON.stringify(result, null, 2);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
