# Chrome Web Store Listing Pack — RepoGuard

## 1. Store Title (41 / 45 characters)
```text
RepoGuard: GitHub Repo Security Scanner
```

## 2. Summary (130 / 132 characters)
```text
Pre-flight GitHub & local repo security scanner. Detect supply-chain malware, suspicious VS Code tasks & leaked API keys locally.
```

## 3. Category & Language
- **Category:** Developer Tools
- **Language:** English

## 4. Detailed Description (Policy-Compliant)
```text
RepoGuard is a privacy-first pre-flight security scanner for GitHub repositories and local project folders. Before you clone a repository, run npm install, or open a project in an editor, RepoGuard inspects high-risk configuration and script files directly in your browser with zero telemetry.

How RepoGuard helps developers:
• Real-Time GitHub Pre-Flight Badge: Automatically inspects public repositories you browse without cloning and displays a status badge (Safe, Warnings, or Critical Risk) next to the repository header.
• Supply-Chain & Script Auditing: Checks workspace task definitions, package lifecycle hooks, bundler configurations, and obfuscated scripts for unexpected command execution or hidden characters.
• Credential Leak Detection: Scans environment and configuration files for accidentally committed API keys, access tokens, and private keys, with automatic redaction in previews so sensitive values are never shown in full.
• Local Folder Scanner: Drag and drop any local project folder to scan it completely offline in your browser while skipping dependency and build directories.
• Actionable Reports: Review each finding with its file path, line number, redacted snippet, and recommended remediation step, and export reports as Markdown or JSON.

Privacy first:
All scanning runs locally in your browser. RepoGuard does not collect, store, or transmit your code or personal data to any external server. You can optionally add a personal access token in Settings (stored only in local browser storage) if you need higher API rate limits or want to scan private repositories.
```

## 5. Chrome Web Store Permission Justifications (for Reviewer Tab)
- **Single Purpose Description:**
  > Scans GitHub repositories and user-selected local folders in the browser to detect supply-chain malware patterns, risky IDE auto-tasks, and leaked API keys before cloning or opening code.
- **`storage`:**
  > Used strictly to store user preferences (optional GitHub PAT, cache TTL, max files) and temporary repository scan cache locally in `chrome.storage.local`.
- **`sidePanel`:**
  > Displays the RepoGuard security report, findings breakdown, local folder scanner, and settings UI alongside the active GitHub tab.
- **`activeTab`:**
  > Allows the extension to associate the Side Panel with the currently active browser tab when the user clicks the toolbar icon or RepoGuard badge.
- **Host Permissions (`https://github.com/*`, `https://api.github.com/*`):**
  > `https://github.com/*` is used by the content script to detect repository navigation and inject the RepoGuard status badge. `https://api.github.com/*` is used to fetch the repository file tree and high-risk target files for client-side scanning.
- **Remote Code:**
  > No remote code is used. All scanning rules and UI logic are bundled locally inside the extension package.
