# RepoGuard: GitHub Repo Security Scanner

A lightweight, 100% client-side Chrome Extension (Manifest V3) that performs pre-flight security scans on GitHub repositories and local project folders—with zero telemetry.

👉 **[Install RepoGuard on the Chrome Web Store](https://chromewebstore.google.com/detail/nddeaiomcpbfcooonmmmabfdclpjjofd)**

## Features
- **GitHub Live Pre-Flight Scanner:** Inspects high-risk files (`.vscode/tasks.json`, `.vscode/settings.json`, `package.json` lifecycle scripts, `.env*`, bundler configs) without cloning and injects a status badge (`Safe`, `Warnings`, or `Critical Risk`).
- **Local Folder Scanner:** Drag and drop any local repository folder to scan offline in your browser.
- **Secret & Supply-Chain Detection:** Detects leaked API keys, tokens, private keys, obfuscated `eval(atob(...))` loaders, and Trojan Source BiDi characters with automatic snippet redaction.
- **Export Reports:** Download findings as Markdown (`.md`) or JSON.

## Development
```bash
npm install
npm test
npm run build
```

Load the generated `dist/` folder as an unpacked extension in `chrome://extensions`.

## Privacy Policy
See [PRIVACY_POLICY.md](./PRIVACY_POLICY.md).
