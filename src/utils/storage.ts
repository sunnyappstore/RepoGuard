import type { RepoGuardSettings, RepoRef, ScanResult } from '../types/index.ts';

const SETTINGS_KEY = 'repoguard_settings';
const CACHE_KEY = 'repoguard_scan_cache';
const ACTIVE_REPO_KEY = 'repoguard_active_repo';

const DEFAULT_SETTINGS: RepoGuardSettings = {
  githubToken: '',
  cacheTtlMinutes: 15,
  maxFilesToScan: 35,
};

export async function getSettings(): Promise<RepoGuardSettings> {
  const data = await chrome.storage.local.get(SETTINGS_KEY);
  return {
    ...DEFAULT_SETTINGS,
    ...(data[SETTINGS_KEY] as Partial<RepoGuardSettings> | undefined),
  };
}

export async function saveSettings(
  partial: Partial<RepoGuardSettings>
): Promise<RepoGuardSettings> {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

function getRepoCacheKey(repoRef: RepoRef): string {
  return `${repoRef.owner.toLowerCase()}/${repoRef.repo.toLowerCase()}`;
}

export async function getCachedScan(
  repoRef: RepoRef,
  ttlMinutes: number
): Promise<ScanResult | null> {
  const data = await chrome.storage.local.get(CACHE_KEY);
  const cache = (data[CACHE_KEY] as Record<string, ScanResult> | undefined) ?? {};
  const entry = cache[getRepoCacheKey(repoRef)];
  if (!entry) return null;

  const ageMs = Date.now() - entry.scannedAt;
  if (ageMs > ttlMinutes * 60 * 1000) {
    return null;
  }
  return entry;
}

export async function setCachedScan(
  repoRef: RepoRef,
  result: ScanResult
): Promise<void> {
  const data = await chrome.storage.local.get(CACHE_KEY);
  const cache = (data[CACHE_KEY] as Record<string, ScanResult> | undefined) ?? {};
  const key = getRepoCacheKey(repoRef);
  cache[key] = result;

  // Keep cache bounded to the 25 most recent repositories
  const keys = Object.keys(cache);
  if (keys.length > 25) {
    keys.sort((a, b) => cache[a].scannedAt - cache[b].scannedAt);
    for (let i = 0; i < keys.length - 25; i++) {
      delete cache[keys[i]];
    }
  }

  await chrome.storage.local.set({ [CACHE_KEY]: cache });
}

export async function clearScanCache(): Promise<void> {
  await chrome.storage.local.remove(CACHE_KEY);
}

export async function setActiveRepo(repoRef: RepoRef | null): Promise<void> {
  await chrome.storage.local.set({ [ACTIVE_REPO_KEY]: repoRef });
}

export async function getActiveRepo(): Promise<RepoRef | null> {
  const data = await chrome.storage.local.get(ACTIVE_REPO_KEY);
  return (data[ACTIVE_REPO_KEY] as RepoRef | null | undefined) ?? null;
}
