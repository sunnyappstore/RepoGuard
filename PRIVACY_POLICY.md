# Privacy Policy for RepoGuard

**Last Updated:** December 29, 2026

RepoGuard ("the Extension") is a 100% client-side, privacy-first security scanner for GitHub repositories and local project folders.

## 1. Zero Telemetry & Local Processing
- RepoGuard executes all security rules, entropy checks, and file scanning **locally inside your browser**.
- We do **not** operate any backend server, analytics service, or telemetry pipeline.
- Your source code, local file paths, scan findings, and GitHub Personal Access Tokens are **never** transmitted to any third party.

## 2. Data Stored Locally
- Using `chrome.storage.local`, RepoGuard stores only:
  - Your optional GitHub Personal Access Token (PAT), if you choose to enter one in Settings.
  - Your scan preferences (Cache TTL, max files per repo).
  - Temporary cached scan results for GitHub repositories you visit (to avoid hitting GitHub API rate limits).
- You can clear cached data or remove your token at any time from the RepoGuard Settings modal or by uninstalling the extension.

## 3. External Network Requests
- When you browse a GitHub repository (`https://github.com/*`), RepoGuard communicates **only** with the official GitHub REST API (`https://api.github.com/*`) to fetch the repository file tree and inspect high-risk target files.
- When using the **Local Folder Scanner**, zero network requests are made.

## 4. Contact
If you have any questions about this Privacy Policy, please contact the developer via the support link on the Chrome Web Store listing.
