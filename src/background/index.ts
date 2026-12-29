import type { ExtensionMessage, RepoRef, ScanResult } from '../types/index.ts';
import { scanGitHubRepository } from '../utils/githubApi.ts';
import { getActiveRepo, setActiveRepo } from '../utils/storage.ts';

// Open Side Panel automatically when user clicks the toolbar icon
if (chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(() => {
      // Ignore if unsupported in older Chrome builds
    });
}

const inflightScans = new Map<string, Promise<ScanResult>>();

async function runCoalescedScan(
  repoRef: RepoRef,
  forceRefresh = false
): Promise<ScanResult> {
  const key = `${repoRef.owner.toLowerCase()}/${repoRef.repo.toLowerCase()}`;
  if (!forceRefresh && inflightScans.has(key)) {
    return inflightScans.get(key)!;
  }

  const promise = scanGitHubRepository(repoRef, forceRefresh).finally(() => {
    inflightScans.delete(key);
  });
  inflightScans.set(key, promise);

  const result = await promise;
  // Notify any open Side Panel views
  chrome.runtime
    .sendMessage({ type: 'SCAN_RESULT_UPDATED', result } satisfies ExtensionMessage)
    .catch(() => {
      // Side panel might not be open; ignore
    });
  return result;
}

chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, sender, sendResponse) => {
    if (message.type === 'SCAN_GITHUB_REPO') {
      setActiveRepo(message.repoRef)
        .then(() => runCoalescedScan(message.repoRef, message.forceRefresh))
        .then((result) => sendResponse({ ok: true, result }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Scan failed',
          })
        );
      return true;
    }

    if (message.type === 'GITHUB_NAVIGATED') {
      setActiveRepo(message.repoRef).then(() => sendResponse({ ok: true }));
      return true;
    }

    if (message.type === 'GET_ACTIVE_REPO_SCAN') {
      getActiveRepo()
        .then(async (repoRef) => {
          if (!repoRef) {
            sendResponse({ ok: true, repoRef: null, result: null });
            return;
          }
          const result = await runCoalescedScan(repoRef, false);
          sendResponse({ ok: true, repoRef, result });
        })
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to load active repo',
          })
        );
      return true;
    }

    if (message.type === 'OPEN_SIDEPANEL') {
      const windowId = sender.tab?.windowId;
      if (message.repoRef) {
        setActiveRepo(message.repoRef).catch(() => {});
      }
      if (windowId !== undefined && chrome.sidePanel?.open) {
        chrome.sidePanel
          .open({ windowId })
          .then(() => sendResponse({ ok: true }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Could not open side panel',
            })
          );
        return true;
      }
      sendResponse({ ok: false, error: 'No windowId available' });
      return false;
    }

    return false;
  }
);
