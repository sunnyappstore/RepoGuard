import type { ExtensionMessage, RepoRef, ScanResult } from '../types/index.ts';

const BADGE_HOST_ID = 'repoguard-badge-host';

const RESERVED_OWNER_PATHS = new Set([
  'settings',
  'marketplace',
  'explore',
  'notifications',
  'pulls',
  'issues',
  'sponsors',
  'orgs',
  'topics',
  'search',
  'login',
  'signup',
  'features',
  'pricing',
  'enterprise',
  'collections',
  'events',
  'trending',
  'about',
  'security',
  'codespaces',
  'copilot',
]);

let lastUrl = '';
let currentRepoKey = '';

function parseGitHubRepoUrl(urlStr: string): RepoRef | null {
  try {
    const url = new URL(urlStr);
    if (url.hostname !== 'github.com') return null;

    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;

    const [owner, repo] = parts;
    if (!owner || !repo) return null;
    if (RESERVED_OWNER_PATHS.has(owner.toLowerCase())) return null;
    if (owner.startsWith('.') || repo.startsWith('.')) return null;

    // Detect optional branch in /tree/{branch}
    let branch: string | undefined;
    if (parts[2] === 'tree' && parts[3]) {
      branch = parts[3];
    }

    return { owner, repo, branch };
  } catch {
    return null;
  }
}

function getOrCreateBadgeContainer(): ShadowRoot | null {
  // Prefer repository header title container across GitHub UI variants
  const anchor =
    document.querySelector('#repo-title-component') ||
    document.querySelector('#repository-container-header strong[itemprop="name"]')?.parentElement ||
    document.querySelector('#repository-container-header .d-flex.flex-wrap.flex-items-center') ||
    document.querySelector('#repository-container-header h1') ||
    document.querySelector('.AppHeader-context-full') ||
    document.querySelector('h1.public, h1.private');

  if (!anchor) return null;

  let host = document.getElementById(BADGE_HOST_ID);
  if (!host) {
    host = document.createElement('span');
    host.id = BADGE_HOST_ID;
    host.style.display = 'inline-flex';
    host.style.alignItems = 'center';
    host.style.marginLeft = '10px';
    host.style.verticalAlign = 'middle';
    host.attachShadow({ mode: 'open' });
    anchor.appendChild(host);
  }
  return host.shadowRoot;
}

function removeBadge(): void {
  const host = document.getElementById(BADGE_HOST_ID);
  if (host) host.remove();
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBadge(
  state: 'scanning' | 'safe' | 'warning' | 'critical' | 'error',
  label: string,
  tooltip: string,
  repoRef: RepoRef
): void {
  const shadow = getOrCreateBadgeContainer();
  if (!shadow) return;

  const palette: Record<
    typeof state,
    { bg: string; border: string; text: string; dot: string }
  > = {
    scanning: {
      bg: '#0f172a',
      border: '#0284c7',
      text: '#7dd3fc',
      dot: '#38bdf8',
    },
    safe: {
      bg: '#064e3b',
      border: '#10b981',
      text: '#ecfdf5',
      dot: '#34d399',
    },
    warning: {
      bg: '#78350f',
      border: '#f59e0b',
      text: '#fef3c7',
      dot: '#fbbf24',
    },
    critical: {
      bg: '#881337',
      border: '#f43f5e',
      text: '#ffe4e6',
      dot: '#fb7185',
    },
    error: {
      bg: '#1e293b',
      border: '#64748b',
      text: '#f1f5f9',
      dot: '#94a3b8',
    },
  };

  const c = palette[state];

  shadow.innerHTML = `
    <style>
      .rg-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 10px;
        border-radius: 9999px;
        border: 1px solid ${c.border};
        background: ${c.bg};
        color: ${c.text};
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        font-weight: 600;
        line-height: 18px;
        cursor: pointer;
        transition: transform 0.12s ease, filter 0.12s ease;
        user-select: none;
        white-space: nowrap;
      }
      .rg-badge:hover {
        filter: brightness(1.15);
        transform: translateY(-0.5px);
      }
      .rg-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: ${c.dot};
        box-shadow: 0 0 6px ${c.dot};
        ${state === 'scanning' ? 'animation: rg-pulse 1.2s infinite ease-in-out;' : ''}
      }
      @keyframes rg-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.4; transform: scale(0.8); }
      }
    </style>
    <button type="button" class="rg-badge" title="${escapeHtml(tooltip)}">
      <span class="rg-dot"></span>
      <span>${escapeHtml(label)}</span>
    </button>
  `;

  const btn = shadow.querySelector('.rg-badge');
  btn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    chrome.runtime.sendMessage({
      type: 'OPEN_SIDEPANEL',
      repoRef,
    } satisfies ExtensionMessage);
  });
}

function updateBadgeFromResult(result: ScanResult, repoRef: RepoRef): void {
  if (result.error) {
    const isRateLimit = result.error.toLowerCase().includes('rate limit');
    renderBadge(
      'error',
      isRateLimit ? 'RepoGuard: Rate Limited' : 'RepoGuard: Scan Error',
      result.error,
      repoRef
    );
    return;
  }

  const totalFindings = result.findings.length;
  if (result.riskLevel === 'critical') {
    renderBadge(
      'critical',
      `RepoGuard: Critical Risk (${totalFindings})`,
      `${result.counts.critical} Critical, ${result.counts.high} High — Click to inspect in Side Panel`,
      repoRef
    );
  } else if (result.riskLevel === 'warning') {
    renderBadge(
      'warning',
      `RepoGuard: ${totalFindings} Warning${totalFindings === 1 ? '' : 's'}`,
      `Scanned ${result.filesScanned} target files — Click to inspect in Side Panel`,
      repoRef
    );
  } else {
    renderBadge(
      'safe',
      'RepoGuard: Safe',
      `Scanned ${result.filesScanned} high-risk target files with 0 issues — Click to view report`,
      repoRef
    );
  }
}

function handleNavigation(): void {
  const href = window.location.href;
  const repoRef = parseGitHubRepoUrl(href);

  if (!repoRef) {
    if (currentRepoKey !== '') {
      currentRepoKey = '';
      removeBadge();
      chrome.runtime
        .sendMessage({ type: 'GITHUB_NAVIGATED', repoRef: null } satisfies ExtensionMessage)
        .catch(() => {});
    }
    return;
  }

  const repoKey = `${repoRef.owner.toLowerCase()}/${repoRef.repo.toLowerCase()}`;
  const badgeExists = Boolean(document.getElementById(BADGE_HOST_ID));

  if (repoKey === currentRepoKey && badgeExists) {
    return;
  }

  currentRepoKey = repoKey;
  renderBadge(
    'scanning',
    'RepoGuard: Scanning...',
    'Inspecting high-risk files for supply-chain malware and leaked secrets',
    repoRef
  );

  chrome.runtime.sendMessage(
    { type: 'SCAN_GITHUB_REPO', repoRef } satisfies ExtensionMessage,
    (response?: { ok: boolean; result?: ScanResult }) => {
      if (chrome.runtime.lastError || !response?.ok || !response.result) {
        return;
      }
      // Ensure user hasn't navigated away during the async scan
      if (currentRepoKey === repoKey) {
        updateBadgeFromResult(response.result, repoRef);
      }
    }
  );
}

// Listen for GitHub SPA navigation (Turbo Drive + History API + DOM mutations)
window.addEventListener('turbo:load', handleNavigation);
window.addEventListener('turbo:render', handleNavigation);
window.addEventListener('popstate', handleNavigation);

const observer = new MutationObserver(() => {
  if (
    window.location.href !== lastUrl ||
    (currentRepoKey !== '' && !document.getElementById(BADGE_HOST_ID))
  ) {
    lastUrl = window.location.href;
    handleNavigation();
  }
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
});

// Initial run
lastUrl = window.location.href;
handleNavigation();
