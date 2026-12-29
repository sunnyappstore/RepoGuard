import { isHighRiskTargetFile, scanFiles } from '../scanner/engine.ts';
import type { RepoRef, ScanResult } from '../types/index.ts';
import { getCachedScan, getSettings, setCachedScan } from './storage.ts';

interface GitHubTreeItem {
  path: string;
  type: 'blob' | 'tree' | string;
  sha: string;
  size?: number;
}

interface GitHubTreeResponse {
  tree: GitHubTreeItem[];
  truncated?: boolean;
}

interface GitHubRepoResponse {
  default_branch: string;
  private?: boolean;
}

export class GitHubRateLimitError extends Error {
  resetTimestamp?: number;
  constructor(message: string, resetTimestamp?: number) {
    super(message);
    this.name = 'GitHubRateLimitError';
    this.resetTimestamp = resetTimestamp;
  }
}

function buildHeaders(token?: string, accept = 'application/vnd.github+json'): HeadersInit {
  const headers: Record<string, string> = {
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token && token.trim().length > 0) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(url: string, token?: string): Promise<T> {
  const res = await fetch(url, { headers: buildHeaders(token) });
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const resetHeader = res.headers.get('x-ratelimit-reset');
    const resetTs = resetHeader ? Number(resetHeader) * 1000 : undefined;
    if (remaining === '0' || res.status === 429) {
      throw new GitHubRateLimitError(
        'GitHub API rate limit exceeded. Add an optional GitHub PAT in Settings for higher limits (5,000 req/hr).',
        resetTs
      );
    }
  }
  if (res.status === 409) {
    throw new Error('This repository is empty and has no files to scan yet.');
  }
  if (res.status === 404) {
    throw new Error(
      token && token.trim().length > 0
        ? 'Repository not found (404), or your GitHub PAT lacks read access to this repository.'
        : 'Repository is Private or not found (404). Click "Add GitHub PAT" below to scan private repositories.'
    );
  }
  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}): ${res.statusText || 'Request failed'}`);
  }
  return (await res.json()) as T;
}

async function fetchBlobRawText(
  owner: string,
  repo: string,
  sha: string,
  token?: string
): Promise<string> {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(sha)}`;
  const res = await fetch(url, {
    headers: buildHeaders(token, 'application/vnd.github.raw+json'),
  });
  if (res.status === 403 || res.status === 429) {
    const resetHeader = res.headers.get('x-ratelimit-reset');
    throw new GitHubRateLimitError(
      'GitHub API rate limit exceeded while fetching file contents.',
      resetHeader ? Number(resetHeader) * 1000 : undefined
    );
  }
  if (!res.ok) {
    return '';
  }
  return await res.text();
}

/**
 * Performs a pre-flight security scan of a GitHub repository without cloning it.
 * Inspects high-risk target files from the repository's git tree via GitHub REST API.
 */
export async function scanGitHubRepository(
  repoRef: RepoRef,
  forceRefresh = false
): Promise<ScanResult> {
  const settings = await getSettings();
  const targetName = `${repoRef.owner}/${repoRef.repo}`;

  if (!forceRefresh) {
    const cached = await getCachedScan(repoRef, settings.cacheTtlMinutes);
    if (cached) {
      return cached;
    }
  }

  try {
    const repoMeta = await fetchGitHubJson<GitHubRepoResponse>(
      `https://api.github.com/repos/${encodeURIComponent(repoRef.owner)}/${encodeURIComponent(repoRef.repo)}`,
      settings.githubToken
    );

    const branch = repoRef.branch || repoMeta.default_branch || 'main';
    const treeData = await fetchGitHubJson<GitHubTreeResponse>(
      `https://api.github.com/repos/${encodeURIComponent(repoRef.owner)}/${encodeURIComponent(repoRef.repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      settings.githubToken
    );

    const allBlobs = (treeData.tree ?? []).filter((item) => item.type === 'blob');
    const highRiskFiles = allBlobs
      .filter((item) => {
        if ((item.size ?? 0) > 512 * 1024) return false; // Skip files > 512 KB
        return isHighRiskTargetFile(item.path);
      })
      .slice(0, settings.maxFilesToScan);

    // Fetch target files in bounded concurrent batches of 6
    const fetchedFiles: Array<{ path: string; content: string }> = [];
    const batchSize = 6;
    for (let i = 0; i < highRiskFiles.length; i += batchSize) {
      const batch = highRiskFiles.slice(i, i + batchSize);
      const contents = await Promise.all(
        batch.map((item) =>
          fetchBlobRawText(repoRef.owner, repoRef.repo, item.sha, settings.githubToken)
        )
      );
      batch.forEach((item, idx) => {
        if (contents[idx]) {
          fetchedFiles.push({ path: item.path, content: contents[idx] });
        }
      });
    }

    const { findings, counts, riskLevel } = scanFiles(fetchedFiles);

    const result: ScanResult = {
      source: 'github',
      targetName,
      repoRef: { ...repoRef, branch },
      scannedAt: Date.now(),
      filesScanned: fetchedFiles.length,
      totalFilesInTree: allBlobs.length,
      findings,
      counts,
      riskLevel,
      truncated: Boolean(treeData.truncated),
    };

    await setCachedScan(repoRef, result);
    return result;
  } catch (err) {
    if (err instanceof GitHubRateLimitError) {
      return {
        source: 'github',
        targetName,
        repoRef,
        scannedAt: Date.now(),
        filesScanned: 0,
        totalFilesInTree: 0,
        findings: [],
        counts: { critical: 0, high: 0, medium: 0, low: 0 },
        riskLevel: 'warning',
        error: err.message,
        rateLimitReset: err.resetTimestamp,
      };
    }

    return {
      source: 'github',
      targetName,
      repoRef,
      scannedAt: Date.now(),
      filesScanned: 0,
      totalFilesInTree: 0,
      findings: [],
      counts: { critical: 0, high: 0, medium: 0, low: 0 },
      riskLevel: 'warning',
      error: err instanceof Error ? err.message : 'Unknown error scanning repository',
    };
  }
}
