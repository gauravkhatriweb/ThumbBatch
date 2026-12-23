// High-performance MV3 Background Coordinator for ThumbBatch.
// Features:
// - MV3 Service Worker lifecycle recovery via chrome.storage.session + chrome.alarms watchdog
// - Unified single-fetch Offscreen caching (zero duplicate downloads between scan & ZIP export!)
// - Smart priority-ordered probing (1 request on hit instead of 4x fan-out) + lazy preset re-probing
// - Adaptive bounded concurrency & HTTP 429 throttling backoff
// - Virtualized grid window slicing (GET_VIRTUAL_WINDOW) for constant O(1) Side Panel DOM
// - Built-in performance telemetry (time-to-first/50/250/500, cache hits, ZIP ms, heap samples)

import {
  isYouTubeUrl,
  parseChannelUrl,
  buildChannelTabUrl,
  isSameChannel
} from './lib/youtube.js';
import {
  SCAN_STATUS,
  THUMB_STATUS,
  DEFAULT_PAGE_SIZE,
  createScanSession,
  addDiscoveredItems,
  updateItemThumbStatus,
  evaluateItemQuality,
  toggleItemSelection,
  setSelectionForIds,
  getFilteredPage,
  getFilteredRange,
  exportSessionSnapshot,
  restoreSessionSnapshot,
  serializeSessionSummary
} from './lib/scan-state.js';
import {
  QUALITY_PRESETS,
  QUALITY_PRESET_CONFIG,
  probeVideoVariantSummary
} from './lib/thumbnail-resolver.js';
import { OUTPUT_FORMATS, OUTPUT_FORMAT_META } from './lib/image-format.js';
import { DEFAULT_CONCURRENCY, clampConcurrency } from './lib/concurrency.js';
import {
  markScanStarted,
  recordDiscoveryMilestone,
  markScanFinished,
  recordDomStats,
  recordNetworkStats,
  recordExportMetrics
} from './lib/perf-metrics.js';
import { toFriendlyError, formatThumbnailCount } from './lib/friendly-messages.js';

const SETTINGS_KEY = 'thumbbatch_settings';
const SESSION_SNAPSHOT_KEY = 'thumbbatch_active_session';
const PENDING_DOWNLOADS_KEY = 'thumbbatch_pending_blob_downloads';
const WATCHDOG_ALARM_NAME = 'thumbbatch_job_watchdog';

let session = createScanSession();
let internalNavigating = false;
const sidePanelPorts = new Set();

// Background verification queue (configurable bounded concurrency + adaptive 429 throttle)
const verifyQueue = [];
const verifyQueuedIds = new Set();
let verifyWorkersActive = 0;
let verifyThrottleUntil = 0;
let verifyEffectiveConcurrency = DEFAULT_CONCURRENCY;
let verifyHealthyStreak = 0;

// Track offscreen blob downloads across worker restarts so blob URLs are always cleanly revoked
// and download completion is ONLY announced after Chrome confirms state === 'complete'.
const downloadIdToBlobUrl = new Map();
const downloadTracker = new Map(); // downloadId -> { sessionId, state: 'in_progress'|'complete'|'interrupted', error: string|null }

// Debounced session snapshot persistence for MV3 service worker recovery
let snapshotTimer = null;

// --- Settings Persistence (chrome.storage.local) ---

function sanitizeQualityPreset(val) {
  return QUALITY_PRESET_CONFIG[val] ? val : QUALITY_PRESETS.BEST;
}

function sanitizeOutputFormat(val) {
  return OUTPUT_FORMAT_META[val] ? val : OUTPUT_FORMATS.ORIGINAL;
}

async function loadSettings() {
  try {
    const stored = await chrome.storage.local.get(SETTINGS_KEY);
    const settings = stored?.[SETTINGS_KEY] || {};
    return {
      maxItems: typeof settings.maxItems === 'number' && settings.maxItems > 0 ? settings.maxItems : null,
      qualityPreset: sanitizeQualityPreset(settings.qualityPreset),
      allowFallback: settings.allowFallback !== undefined ? Boolean(settings.allowFallback) : true,
      outputFormat: sanitizeOutputFormat(settings.outputFormat),
      concurrency: clampConcurrency(settings.concurrency ?? DEFAULT_CONCURRENCY)
    };
  } catch {
    return {
      maxItems: null,
      qualityPreset: QUALITY_PRESETS.BEST,
      allowFallback: true,
      outputFormat: OUTPUT_FORMATS.ORIGINAL,
      concurrency: DEFAULT_CONCURRENCY
    };
  }
}

async function saveSettings(partial) {
  const current = await loadSettings();
  const next = {
    maxItems: partial.maxItems !== undefined
      ? (typeof partial.maxItems === 'number' && partial.maxItems > 0 ? partial.maxItems : null)
      : current.maxItems,
    qualityPreset: partial.qualityPreset !== undefined
      ? sanitizeQualityPreset(partial.qualityPreset)
      : current.qualityPreset,
    allowFallback: partial.allowFallback !== undefined
      ? Boolean(partial.allowFallback)
      : current.allowFallback,
    outputFormat: partial.outputFormat !== undefined
      ? sanitizeOutputFormat(partial.outputFormat)
      : current.outputFormat,
    concurrency: partial.concurrency !== undefined
      ? clampConcurrency(partial.concurrency)
      : current.concurrency
  };
  try {
    await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  } catch {
    // Ignore storage failures
  }
  return next;
}

// --- MV3 Session Persistence & Service Worker Recovery ---

function hasSessionStorage() {
  return Boolean(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session);
}

async function persistSessionSnapshotNow() {
  if (snapshotTimer) {
    clearTimeout(snapshotTimer);
    snapshotTimer = null;
  }
  if (!hasSessionStorage()) return;
  try {
    await chrome.storage.session.set({
      [SESSION_SNAPSHOT_KEY]: exportSessionSnapshot(session)
    });
  } catch {
    // Gracefully ignore if session storage quota exceeded on extreme multi-thousand channels
  }
}

function scheduleSessionPersist() {
  if (!hasSessionStorage() || snapshotTimer) return;
  snapshotTimer = setTimeout(() => {
    snapshotTimer = null;
    persistSessionSnapshotNow();
  }, 800);
}

async function persistPendingDownloads() {
  if (!hasSessionStorage()) return;
  try {
    await chrome.storage.session.set({
      [PENDING_DOWNLOADS_KEY]: Array.from(downloadIdToBlobUrl.entries())
    });
  } catch {
    // Ignore
  }
}

function syncWatchdogAlarm() {
  if (typeof chrome === 'undefined' || !chrome.alarms) return;
  const jobActive =
    session.status === SCAN_STATUS.SCANNING ||
    session.status === SCAN_STATUS.STARTING ||
    session.status === SCAN_STATUS.SWITCHING_TAB ||
    session.exportState.active;

  try {
    if (jobActive) {
      chrome.alarms.create(WATCHDOG_ALARM_NAME, { periodInMinutes: 0.5 });
    } else {
      chrome.alarms.clear(WATCHDOG_ALARM_NAME);
    }
  } catch {
    // Ignore alarm errors
  }
}

async function hydrateOnWorkerWake() {
  const settings = await loadSettings();

  if (hasSessionStorage()) {
    try {
      const stored = await chrome.storage.session.get([SESSION_SNAPSHOT_KEY, PENDING_DOWNLOADS_KEY]);
      if (Array.isArray(stored?.[PENDING_DOWNLOADS_KEY])) {
        for (const [id, url] of stored[PENDING_DOWNLOADS_KEY]) {
          downloadIdToBlobUrl.set(id, url);
        }
      }

      if (stored?.[SESSION_SNAPSHOT_KEY]) {
        session = restoreSessionSnapshot(stored[SESSION_SNAPSHOT_KEY]);

        // If worker restarted mid-scan, ping content script to verify live scanner state
        if (
          session.status === SCAN_STATUS.SCANNING ||
          session.status === SCAN_STATUS.STARTING ||
          session.status === SCAN_STATUS.SWITCHING_TAB
        ) {
          let scannerStillAlive = false;
          if (session.tabId !== null) {
            try {
              const ping = await chrome.tabs.sendMessage(session.tabId, { type: 'SCANNER_PING' });
              scannerStillAlive = Boolean(ping?.ok && ping.active && ping.sessionId === session.sessionId);
            } catch {
              scannerStillAlive = false;
            }
          }
          if (!scannerStillAlive) {
            session.status = SCAN_STATUS.PAUSED;
            session.statusMessage = `Recovered ${session.counts.discovered} discovered videos after browser idle. Click Resume Scanning to continue.`;
            await persistSessionSnapshotNow();
          }
        }
      }
    } catch {
      // Fresh session fallback
    }
  }

  session.maxItems = settings.maxItems;
  session.qualityPreset = settings.qualityPreset;
  session.allowFallback = settings.allowFallback;
  session.outputFormat = settings.outputFormat;
  session.concurrency = settings.concurrency;
  verifyEffectiveConcurrency = settings.concurrency;
  syncWatchdogAlarm();
}

const sessionReady = hydrateOnWorkerWake().catch(() => {});

// --- Toolbar Badge & Side Panel Broadcasting ---

function updateActionBadge() {
  try {
    const active =
      session.status === SCAN_STATUS.SCANNING ||
      session.status === SCAN_STATUS.STARTING ||
      session.status === SCAN_STATUS.SWITCHING_TAB;

    if (session.exportState.active) {
      chrome.action.setBadgeText({ text: 'ZIP' });
      chrome.action.setBadgeBackgroundColor({ color: '#2563eb' });
    } else if (active) {
      const count = session.counts.discovered;
      chrome.action.setBadgeText({ text: count > 999 ? '999+' : String(count) });
      chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
    } else if (session.status === SCAN_STATUS.PAUSED || session.status === SCAN_STATUS.LIMIT_REACHED) {
      chrome.action.setBadgeText({ text: 'II' });
      chrome.action.setBadgeBackgroundColor({ color: '#d97706' });
    } else if (session.counts.discovered > 0 && (session.status === SCAN_STATUS.COMPLETED || session.status === SCAN_STATUS.COMPLETED_STALLED)) {
      const count = session.counts.discovered;
      chrome.action.setBadgeText({ text: count > 999 ? '999+' : String(count) });
      chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch {
    // Ignore badge API errors
  }
}

function broadcast(message) {
  for (const port of sidePanelPorts) {
    try {
      port.postMessage(message);
    } catch {
      sidePanelPorts.delete(port);
    }
  }
}

function broadcastSummary({ immediatePersist = false } = {}) {
  updateActionBadge();
  syncWatchdogAlarm();
  if (immediatePersist) persistSessionSnapshotNow();
  else scheduleSessionPersist();
  broadcast({
    type: 'SESSION_SUMMARY',
    summary: serializeSessionSummary(session)
  });
}

// --- Offscreen Document Helpers ---

async function ensureOffscreenDocument() {
  if (!chrome.offscreen?.createDocument) return false;
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });
  if (contexts.length > 0) return true;

  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['BLOBS'],
    justification: 'Unified single-fetch thumbnail cache, streaming ZIP archives, format conversion, and Blob download URL lifecycle.'
  });
  return true;
}

// --- Smart Priority-Ordered Background Probe Queue (Unified Single-Fetch Cache!) ---

function enqueueVerification(items, { forceReprobe = false } = {}) {
  for (const item of items) {
    if (!item || !item.id || verifyQueuedIds.has(item.id)) continue;
    if (!forceReprobe && item.variants) {
      const ev = evaluateItemQuality(item, session.qualityPreset, session.allowFallback);
      if (!ev.pending) continue;
    }
    verifyQueuedIds.add(item.id);
    verifyQueue.push(item.id);
  }
  pumpVerifyQueue();
}

function clearVerifyQueue() {
  verifyQueue.length = 0;
  verifyQueuedIds.clear();
}

async function probeSingleVideoViaUnifiedCache(item) {
  const knownVariants = item.variants || null;
  const probeParams = {
    videoId: item.id,
    qualityPreset: session.qualityPreset,
    allowFallback: session.allowFallback,
    knownVariants,
    // Keep full verified bytes in Offscreen's 64 MB LRU cache so Download ZIP does ZERO duplicate HTTP fetches!
    rangeProbeOnly: false
  };

  // Prefer Offscreen Document's unified 64 MB single-fetch cache when available
  try {
    const hasOffscreen = await ensureOffscreenDocument();
    if (hasOffscreen) {
      const offRes = await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'OFFSCREEN_PROBE_VIDEO',
        ...probeParams
      });
      if (offRes && typeof offRes.ok === 'boolean' && offRes.variants) {
        if (offRes.netStats) recordNetworkStats(session.metrics, offRes.netStats);
        return offRes;
      }
    }
  } catch {
    // Fall back to in-worker priority probing (e.g., tests or offscreen unavailable)
  }

  return await probeVideoVariantSummary(item.id, {
    qualityPreset: session.qualityPreset,
    allowFallback: session.allowFallback,
    rangeProbeOnly: true,
    keepBytes: false,
    knownVariants,
    onStats: (delta) => recordNetworkStats(session.metrics, delta),
    onThrottle: (retryAfterSeconds) => handleVerifyThrottle(retryAfterSeconds)
  });
}

function handleVerifyThrottle(retryAfterSeconds = null) {
  verifyHealthyStreak = 0;
  verifyEffectiveConcurrency = Math.max(2, Math.floor(verifyEffectiveConcurrency / 2));
  const pauseMs = retryAfterSeconds ? Math.min(8000, retryAfterSeconds * 1000) : 750;
  verifyThrottleUntil = Math.max(verifyThrottleUntil, Date.now() + pauseMs);
}

function pumpVerifyQueue() {
  const capturedSessionId = session.sessionId;
  const maxConc = clampConcurrency(session.concurrency);
  if (verifyEffectiveConcurrency > maxConc) verifyEffectiveConcurrency = maxConc;

  const now = Date.now();
  if (now < verifyThrottleUntil) {
    setTimeout(() => {
      if (session.sessionId === capturedSessionId) pumpVerifyQueue();
    }, verifyThrottleUntil - now);
    return;
  }

  while (verifyWorkersActive < verifyEffectiveConcurrency && verifyQueue.length > 0) {
    const videoId = verifyQueue.shift();
    verifyQueuedIds.delete(videoId);
    const item = session.itemsById.get(videoId);
    if (!item) continue;

    verifyWorkersActive++;

    probeSingleVideoViaUnifiedCache(item)
      .then((res) => {
        if (session.sessionId !== capturedSessionId) return;
        const liveItem = session.itemsById.get(videoId);
        if (!liveItem) return;

        verifyHealthyStreak++;
        if (verifyEffectiveConcurrency < maxConc && verifyHealthyStreak >= 10) {
          verifyEffectiveConcurrency++;
          verifyHealthyStreak = 0;
        }

        if (res.ok && res.best) {
          const previewVariant =
            res.variants.mqdefault?.ok ? res.variants.mqdefault :
            res.variants.hqdefault?.ok ? res.variants.hqdefault :
            res.best;

          updateItemThumbStatus(session, videoId, THUMB_STATUS.LOADED, {
            previewUrl: previewVariant.url,
            variants: res.variants,
            unavailableVariants: res.unavailableVariants,
            resolvedUrl: res.best.url,
            resolvedQuality: res.best.variant,
            width: res.best.width,
            height: res.best.height
          });
        } else {
          updateItemThumbStatus(session, videoId, THUMB_STATUS.UNAVAILABLE, {
            variants: res.variants,
            unavailableVariants: res.unavailableVariants
          });
        }

        scheduleSessionPersist();
        const qualityEval = evaluateItemQuality(liveItem, session.qualityPreset, session.allowFallback);
        const summary = serializeSessionSummary(session);
        broadcast({
          type: 'THUMB_STATUS_UPDATED',
          videoId,
          thumbStatus: liveItem.thumbStatus,
          previewUrl: liveItem.previewUrl,
          qualityEval,
          counts: summary.counts,
          qualityStats: summary.qualityStats,
          metrics: summary.metrics
        });
      })
      .catch(() => {
        // Leave item recoverable for export
      })
      .finally(() => {
        verifyWorkersActive = Math.max(0, verifyWorkersActive - 1);
        if (verifyQueue.length > 0 && session.sessionId === capturedSessionId) {
          pumpVerifyQueue();
        }
      });
  }
}

// --- Content Scanner Injection & Messaging ---

async function ensureScannerInjected(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['channel-scanner.js']
  });
}

async function sendToScanner(tabId, message) {
  await ensureScannerInjected(tabId);
  return await chrome.tabs.sendMessage(tabId, message);
}

async function waitForTabComplete(tabId, timeoutMs = 10000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      resolve(ok);
    };

    const onUpdated = (updatedTabId, info) => {
      if (updatedTabId === tabId && info.status === 'complete') {
        finish(true);
      }
    };

    chrome.tabs.onUpdated.addListener(onUpdated);
    const timer = setTimeout(() => finish(false), timeoutMs);
  });
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function inspectTab(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const url = tab?.url || '';
  if (!isYouTubeUrl(url)) {
    return { ok: false, notYouTube: true, url };
  }

  try {
    const resp = await sendToScanner(tabId, { type: 'SCANNER_INSPECT_PAGE' });
    return { ok: true, tab, metadata: resp?.metadata || null };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to inspect YouTube tab.', url };
  }
}

async function navigateTabToContentType(tabId, channelBaseUrl, targetTab) {
  internalNavigating = true;
  try {
    try {
      const switchRes = await sendToScanner(tabId, {
        type: 'SCANNER_SWITCH_TAB',
        targetTab
      });
      if (switchRes?.ok) {
        return { ok: true, metadata: switchRes.metadata };
      }
      if (switchRes?.reason === 'tab_not_found') {
        return { ok: false, reason: 'tab_not_found' };
      }
    } catch {
      // Fall through to direct URL navigation
    }

    const targetUrl = buildChannelTabUrl(channelBaseUrl, targetTab);
    if (!targetUrl) return { ok: false, reason: 'invalid_url' };

    await chrome.tabs.update(tabId, { url: targetUrl });
    await waitForTabComplete(tabId, 10000);
    await sleep(900);

    const inspected = await inspectTab(tabId);
    if (!inspected.ok) return { ok: false, reason: 'inspect_failed' };
    return { ok: true, metadata: inspected.metadata };
  } finally {
    internalNavigating = false;
  }
}

// --- Scan Lifecycle Orchestration ---

async function startScanOnTab({ tabId, windowId, scanMode = null, maxItems = undefined, preserveSession = false }) {
  const settings = await loadSettings();
  const effectiveMaxItems = maxItems !== undefined ? maxItems : settings.maxItems;

  if (session.tabId !== null && (session.status === SCAN_STATUS.SCANNING || session.status === SCAN_STATUS.PAUSED)) {
    try {
      await chrome.tabs.sendMessage(session.tabId, { type: 'SCANNER_STOP' });
    } catch {
      // Old tab may have closed or navigated
    }
  }

  let resolvedTabId = tabId;
  let resolvedWindowId = windowId;
  if (resolvedTabId == null) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || tabs.length === 0) {
      session.status = SCAN_STATUS.ERROR;
      session.statusMessage = 'No active browser tab found.';
      broadcastSummary({ immediatePersist: true });
      return { ok: false, error: session.statusMessage };
    }
    resolvedTabId = tabs[0].id;
    resolvedWindowId = tabs[0].windowId;
  }

  const inspected = await inspectTab(resolvedTabId);
  if (!inspected.ok) {
    session.status = SCAN_STATUS.ERROR;
    session.statusMessage = inspected.notYouTube
      ? 'Open a YouTube channel or listing page to scan thumbnails.'
      : (inspected.error || 'Could not access the active YouTube tab.');
    broadcastSummary({ immediatePersist: true });
    return { ok: false, error: session.statusMessage };
  }

  const meta = inspected.metadata;
  const parsedLoc = parseChannelUrl(inspected.tab.url);

  if (meta.accessRestriction) {
    clearVerifyQueue();
    session = createScanSession({
      tabId: resolvedTabId,
      windowId: resolvedWindowId,
      channelKey: meta.channelKey || parsedLoc.channelKey,
      channelBaseUrl: meta.channelBaseUrl || parsedLoc.channelBaseUrl,
      channelName: meta.channelName,
      channelHandle: meta.channelHandle,
      availableTabs: meta.availableTabs,
      scanMode: scanMode || 'videos',
      activeTab: meta.activeTab || 'videos',
      status: SCAN_STATUS.RESTRICTED,
      endOfFeedReached: true,
      statusMessage: meta.accessRestriction,
      exposedTotal: meta.exposedTotal,
      maxItems: effectiveMaxItems,
      qualityPreset: settings.qualityPreset,
      allowFallback: settings.allowFallback,
      outputFormat: settings.outputFormat,
      concurrency: settings.concurrency,
      startedAt: Date.now()
    });
    broadcastSummary({ immediatePersist: true });
    return { ok: true, restricted: true, message: meta.accessRestriction };
  }

  let effectiveMode = scanMode;
  if (!effectiveMode) {
    if (meta.isChannel) {
      if (meta.activeTab === 'videos' || meta.activeTab === 'shorts' || meta.activeTab === 'streams') {
        effectiveMode = meta.activeTab;
      } else {
        effectiveMode = 'videos';
      }
    } else {
      effectiveMode = 'page';
    }
  }

  let tabQueue = [];
  if (!meta.isChannel || effectiveMode === 'page') {
    effectiveMode = 'page';
    tabQueue = ['page'];
  } else if (effectiveMode === 'all') {
    const available = meta.availableTabs.filter((t) => t === 'videos' || t === 'shorts' || t === 'streams');
    tabQueue = available.length > 0 ? available : ['videos'];
  } else {
    tabQueue = [effectiveMode];
  }

  if (!preserveSession) {
    clearVerifyQueue();
    verifyEffectiveConcurrency = settings.concurrency;
    session = createScanSession({
      tabId: resolvedTabId,
      windowId: resolvedWindowId,
      channelKey: meta.channelKey || parsedLoc.channelKey,
      channelBaseUrl: meta.channelBaseUrl || parsedLoc.channelBaseUrl,
      channelName: meta.channelName,
      channelHandle: meta.channelHandle,
      availableTabs: meta.availableTabs,
      scanMode: effectiveMode,
      tabQueue: tabQueue.slice(1),
      activeTab: tabQueue[0],
      status: SCAN_STATUS.STARTING,
      statusMessage: `Preparing to scan ${meta.channelName}...`,
      exposedTotal: meta.exposedTotal,
      maxItems: effectiveMaxItems,
      qualityPreset: settings.qualityPreset,
      allowFallback: settings.allowFallback,
      outputFormat: settings.outputFormat,
      concurrency: settings.concurrency,
      startedAt: Date.now()
    });
    markScanStarted(session.metrics);
  } else {
    session.tabId = resolvedTabId;
    session.windowId = resolvedWindowId;
    session.maxItems = effectiveMaxItems;
    session.status = SCAN_STATUS.STARTING;
  }

  broadcastSummary({ immediatePersist: true });
  return await launchCurrentTabScan(tabQueue[0]);
}

async function launchCurrentTabScan(targetTab) {
  const capturedSessionId = session.sessionId;
  session.activeTab = targetTab;

  if (targetTab === 'videos' || targetTab === 'shorts' || targetTab === 'streams') {
    const inspected = await inspectTab(session.tabId);
    if (!inspected.ok) {
      session.status = SCAN_STATUS.ERROR;
      session.statusMessage = inspected.error || 'Lost access to the YouTube tab.';
      broadcastSummary({ immediatePersist: true });
      return { ok: false, error: session.statusMessage };
    }

    if (inspected.metadata.activeTab !== targetTab) {
      session.status = SCAN_STATUS.SWITCHING_TAB;
      session.statusMessage = `Switching to ${formatTabLabel(targetTab)} tab...`;
      broadcastSummary();

      const navResult = await navigateTabToContentType(session.tabId, session.channelBaseUrl, targetTab);
      if (session.sessionId !== capturedSessionId) return { ok: false, cancelled: true };

      if (!navResult.ok) {
        if (navResult.reason === 'tab_not_found' && session.tabQueue.length > 0) {
          const nextTab = session.tabQueue.shift();
          return await launchCurrentTabScan(nextTab);
        }
        if (navResult.reason === 'tab_not_found') {
          session.status = SCAN_STATUS.COMPLETED;
          session.endOfFeedReached = true;
          markScanFinished(session.metrics);
          session.statusMessage = `This channel does not have a ${formatTabLabel(targetTab)} tab.`;
          broadcastSummary({ immediatePersist: true });
          return { ok: true, skippedMissingTab: true };
        }
        session.status = SCAN_STATUS.ERROR;
        session.statusMessage = `Could not switch to the ${formatTabLabel(targetTab)} tab.`;
        broadcastSummary({ immediatePersist: true });
        return { ok: false, error: session.statusMessage };
      }

      if (navResult.metadata?.exposedTotal && !session.exposedTotal) {
        session.exposedTotal = navResult.metadata.exposedTotal;
      }
    }
  }

  session.status = SCAN_STATUS.SCANNING;
  session.statusMessage = targetTab === 'videos'
    ? 'Scanning your channel...'
    : `Scanning ${formatTabLabel(targetTab).toLowerCase()}...`;
  broadcastSummary();

  try {
    await sendToScanner(session.tabId, {
      type: 'SCANNER_START',
      sessionId: session.sessionId,
      targetContentType: targetTab,
      expectedChannelKey: session.channelKey,
      maxItems: session.maxItems,
      alreadySeenIds: session.itemOrder
    });
    return { ok: true, sessionId: session.sessionId };
  } catch (err) {
    session.status = SCAN_STATUS.ERROR;
    session.statusMessage = err?.message || 'Could not start channel scanner on this tab.';
    broadcastSummary({ immediatePersist: true });
    return { ok: false, error: session.statusMessage };
  }
}

async function pauseScan() {
  if (session.status !== SCAN_STATUS.SCANNING && session.status !== SCAN_STATUS.STARTING) {
    return { ok: false };
  }
  try {
    if (session.tabId !== null) {
      await chrome.tabs.sendMessage(session.tabId, { type: 'SCANNER_PAUSE' });
    }
  } catch {
    // Tab may already be gone
  }
  session.status = SCAN_STATUS.PAUSED;
  session.statusMessage = `${formatThumbnailCount(session.counts.discovered)} collected so far.`;
  broadcastSummary({ immediatePersist: true });
  return { ok: true };
}

async function resumeScan({ removeLimit = false } = {}) {
  if (
    session.status !== SCAN_STATUS.PAUSED &&
    session.status !== SCAN_STATUS.LIMIT_REACHED &&
    session.status !== SCAN_STATUS.OFFLINE &&
    session.status !== SCAN_STATUS.NAVIGATED_AWAY
  ) {
    return { ok: false };
  }

  if (removeLimit) {
    session.maxItems = null;
    await saveSettings({ maxItems: null });
  }

  try {
    const tab = await chrome.tabs.get(session.tabId);
    if (!tab || !isYouTubeUrl(tab.url)) {
      session.status = SCAN_STATUS.NAVIGATED_AWAY;
      session.statusMessage = 'Return to the channel tab to resume scanning, or export the thumbnails already collected.';
      broadcastSummary({ immediatePersist: true });
      return { ok: false };
    }
    if (session.channelKey && !isSameChannel(tab.url, session.channelBaseUrl)) {
      session.status = SCAN_STATUS.NAVIGATED_AWAY;
      session.statusMessage = 'The tab is on a different channel. Export current results or click Scan Again.';
      broadcastSummary({ immediatePersist: true });
      return { ok: false };
    }
  } catch {
    session.status = SCAN_STATUS.TAB_CLOSED;
    session.statusMessage = 'The scanned YouTube tab was closed. Already-discovered thumbnails remain available to download.';
    broadcastSummary({ immediatePersist: true });
    return { ok: false };
  }

  session.status = SCAN_STATUS.SCANNING;
  session.statusMessage = `Resuming scan (${formatTabLabel(session.activeTab)})...`;
  broadcastSummary();

  try {
    await sendToScanner(session.tabId, {
      type: 'SCANNER_START',
      sessionId: session.sessionId,
      targetContentType: session.activeTab,
      expectedChannelKey: session.channelKey,
      maxItems: session.maxItems,
      alreadySeenIds: session.itemOrder
    });
    return { ok: true };
  } catch (err) {
    session.status = SCAN_STATUS.ERROR;
    session.statusMessage = err?.message || 'Could not resume scanning on this tab.';
    broadcastSummary({ immediatePersist: true });
    return { ok: false };
  }
}

async function stopScan() {
  try {
    if (session.tabId !== null) {
      await chrome.tabs.sendMessage(session.tabId, { type: 'SCANNER_STOP' });
    }
  } catch {
    // Ignore
  }
  session.tabQueue = [];
  if (
    session.status === SCAN_STATUS.SCANNING ||
    session.status === SCAN_STATUS.PAUSED ||
    session.status === SCAN_STATUS.STARTING ||
    session.status === SCAN_STATUS.SWITCHING_TAB ||
    session.status === SCAN_STATUS.LIMIT_REACHED
  ) {
    session.status = SCAN_STATUS.STOPPED;
    markScanFinished(session.metrics);
    session.statusMessage = `${formatThumbnailCount(session.counts.discovered)} collected.`;
  }
  broadcastSummary({ immediatePersist: true });
  return { ok: true };
}

async function clearResults() {
  try {
    if (session.tabId !== null) {
      await chrome.tabs.sendMessage(session.tabId, { type: 'SCANNER_STOP' });
    }
  } catch {
    // Ignore
  }
  clearVerifyQueue();
  chrome.runtime.sendMessage({ target: 'offscreen', type: 'OFFSCREEN_CLEAR_CACHE' }).catch(() => {});

  session = createScanSession({
    tabId: session.tabId,
    windowId: session.windowId,
    channelName: session.channelName,
    channelBaseUrl: session.channelBaseUrl,
    channelKey: session.channelKey,
    availableTabs: session.availableTabs,
    exposedTotal: session.exposedTotal,
    maxItems: session.maxItems,
    qualityPreset: session.qualityPreset,
    allowFallback: session.allowFallback,
    outputFormat: session.outputFormat,
    concurrency: session.concurrency,
    status: SCAN_STATUS.IDLE,
    statusMessage: 'Results cleared. Ready to scan.'
  });
  broadcastSummary({ immediatePersist: true });
  return { ok: true };
}

function formatTabLabel(tab) {
  if (tab === 'videos') return 'Videos';
  if (tab === 'shorts') return 'Shorts';
  if (tab === 'streams') return 'Live';
  if (tab === 'all') return 'All Channel Tabs';
  return 'Page';
}

// --- Scanner Event Handler ---

async function handleScannerEvent(msg) {
  if (!msg || msg.sessionId !== session.sessionId) return;

  if (msg.event === 'BATCH') {
    if (msg.domStats) {
      recordDomStats(session.metrics, msg.domStats.inspected, msg.domStats.skipped);
    }
    const { addedCount, limitReached, newlyAdded } = addDiscoveredItems(session, msg.items, { autoSelect: true });
    session.scrollCycles = msg.scrollCycles ?? session.scrollCycles;
    session.stagnantAttempts = 0;

    if (addedCount > 0) {
      recordDiscoveryMilestone(session.metrics, session.counts.discovered);
      session.statusMessage = `${formatThumbnailCount(session.counts.discovered)} collected.`;
      enqueueVerification(newlyAdded);
      scheduleSessionPersist();
      broadcast({
        type: 'ITEMS_ADDED',
        addedCount,
        summary: serializeSessionSummary(session)
      });
      updateActionBadge();
    }

    if (limitReached) {
      session.status = SCAN_STATUS.LIMIT_REACHED;
      session.statusMessage = `Paused at configured limit (${session.maxItems} videos). Click Resume to continue without a limit.`;
      broadcastSummary({ immediatePersist: true });
    }
    return;
  }

  if (msg.event === 'HEARTBEAT') {
    session.scrollCycles = msg.scrollCycles ?? session.scrollCycles;
    session.stagnantAttempts = msg.stagnantAttempts ?? 0;
    if (msg.spinnerActive && msg.stagnantAttempts > 0) {
      session.statusMessage = `Waiting for YouTube to load more ${formatTabLabel(session.activeTab)} (attempt ${msg.stagnantAttempts})...`;
    }
    broadcastSummary();
    return;
  }

  if (msg.event === 'LIMIT_REACHED') {
    session.status = SCAN_STATUS.LIMIT_REACHED;
    session.statusMessage = `Paused at configured limit (${msg.maxItems} videos). Click Resume to continue without a limit.`;
    broadcastSummary({ immediatePersist: true });
    return;
  }

  if (msg.event === 'END_OF_FEED' || msg.event === 'STALLED') {
    if (!session.completedTabs.includes(session.activeTab)) {
      session.completedTabs.push(session.activeTab);
    }

    if (session.tabQueue.length > 0) {
      const nextTab = session.tabQueue.shift();
      await launchCurrentTabScan(nextTab);
      return;
    }

    session.endOfFeedReached = true;
    markScanFinished(session.metrics);
    if (msg.event === 'END_OF_FEED') {
      session.status = SCAN_STATUS.COMPLETED;
      session.statusMessage = `${formatThumbnailCount(session.counts.discovered)} ready to download.`;
    } else {
      session.status = SCAN_STATUS.COMPLETED_STALLED;
      session.statusMessage = msg.message || `${formatThumbnailCount(session.counts.discovered)} ready to download.`;
    }
    broadcastSummary({ immediatePersist: true });
    return;
  }

  if (msg.event === 'RESTRICTED') {
    session.status = SCAN_STATUS.RESTRICTED;
    session.endOfFeedReached = true;
    markScanFinished(session.metrics);
    session.statusMessage = msg.message || 'This channel or section has no publicly accessible videos.';
    broadcastSummary({ immediatePersist: true });
    return;
  }

  if (msg.event === 'NAVIGATED_AWAY') {
    session.status = SCAN_STATUS.NAVIGATED_AWAY;
    session.statusMessage = msg.message || 'Navigation detected — scan paused with discovered thumbnails preserved.';
    broadcastSummary({ immediatePersist: true });
    return;
  }

  if (msg.event === 'OFFLINE') {
    session.status = SCAN_STATUS.OFFLINE;
    session.statusMessage = msg.message || 'Network offline — scan paused.';
    broadcastSummary({ immediatePersist: true });
    return;
  }

  if (msg.event === 'ERROR') {
    session.status = SCAN_STATUS.ERROR;
    session.statusMessage = msg.message || 'An error occurred while scanning.';
    broadcastSummary({ immediatePersist: true });
  }
}

// --- Resilient Streaming Bulk ZIP Export ---

function reconcileExportDownloadStates() {
  const ex = session.exportState;
  const ids = Array.isArray(ex.downloadIds) ? ex.downloadIds : [];
  if (ids.length === 0) return false;

  let anyInProgress = false;
  let anyInterrupted = false;
  let allCancelled = true;
  let firstError = null;

  for (const id of ids) {
    const entry = downloadTracker.get(id);
    if (!entry || entry.state === 'in_progress') {
      anyInProgress = true;
    } else if (entry.state === 'interrupted') {
      anyInterrupted = true;
      if (entry.error !== 'USER_CANCELED') {
        allCancelled = false;
        if (!firstError && entry.error) firstError = entry.error;
      }
    }
  }

  if (anyInProgress) {
    ex.active = true;
    ex.phase = 'saving';
    ex.message = ids.length > 1 ? `Saving ${ids.length} ZIP files...` : 'Saving ZIP...';
    return false;
  }

  // All download parts have reached a terminal Chrome state (complete or interrupted)
  ex.active = false;
  for (const id of ids) {
    downloadTracker.delete(id);
  }
  ex.downloadIds = [];

  if (anyInterrupted) {
    if (allCancelled) {
      ex.phase = 'cancelled';
      ex.errorCode = 'USER_CANCELED';
      ex.message = 'Download cancelled.';
    } else {
      ex.phase = 'error';
      ex.errorCode = firstError || 'DOWNLOAD_FAILED';
      ex.message = toFriendlyError(firstError, 'Your download could not be completed. Try again.');
    }
  } else {
    ex.phase = 'completed';
    ex.errorCode = null;
    ex.message = ex.completionDetail ? `Download completed — ${ex.completionDetail}` : 'Download completed.';
  }
  return true;
}

async function startBulkZipExport({
  contentType = 'all',
  customItems = null,
  channelName = null,
  scopeLabel = null,
  qualityPreset = null,
  allowFallback = null,
  outputFormat = null,
  concurrency = null
} = {}) {
  if (session.exportState.active) {
    return { ok: false, error: 'An export is already in progress.' };
  }

  let itemsToExport;
  if (Array.isArray(customItems) && customItems.length > 0) {
    itemsToExport = customItems;
  } else {
    itemsToExport = [];
    for (const id of session.itemOrder) {
      if (!session.selectedIds.has(id)) continue;
      const item = session.itemsById.get(id);
      if (!item) continue;
      if (contentType !== 'all' && item.contentType !== contentType) continue;
      // Pass compact knownVariants so Offscreen NEVER re-probes known 404s!
      itemsToExport.push({
        id: item.id,
        title: item.title,
        contentType: item.contentType,
        url: item.url,
        variants: item.variants
      });
    }
  }

  if (itemsToExport.length === 0) {
    return { ok: false, error: 'No selected thumbnails to download.' };
  }

  const effectiveQuality = sanitizeQualityPreset(qualityPreset || session.qualityPreset);
  const effectiveFallback = allowFallback !== null && allowFallback !== undefined
    ? Boolean(allowFallback)
    : session.allowFallback;
  const effectiveFormat = sanitizeOutputFormat(outputFormat || session.outputFormat);
  const effectiveConcurrency = clampConcurrency(concurrency ?? session.concurrency);

  session.exportState = {
    active: true,
    phase: 'downloading',
    completed: 0,
    total: itemsToExport.length,
    succeeded: 0,
    fallbackUsed: 0,
    failed: 0,
    partCurrent: 1,
    partTotal: Math.max(1, Math.ceil(itemsToExport.length / 250)),
    downloadIds: [],
    completionDetail: '',
    errorCode: null,
    message: `Preparing your download (0 of ${itemsToExport.length})...`
  };
  broadcastSummary();

  try {
    await ensureOffscreenDocument();
    const res = await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'OFFSCREEN_EXPORT_ZIP',
      sessionId: session.sessionId,
      items: itemsToExport,
      channelName: channelName || session.channelName || 'YouTube',
      scopeLabel: scopeLabel || (contentType === 'all' ? session.scanMode : contentType) || 'Thumbnails',
      qualityPreset: effectiveQuality,
      allowFallback: effectiveFallback,
      outputFormat: effectiveFormat,
      concurrency: effectiveConcurrency
    });

    if (res?.perf) {
      recordExportMetrics(session.metrics, res.perf);
    }

    if (res?.ok) {
      session.exportState.succeeded = res.succeeded;
      session.exportState.fallbackUsed = res.fallbackUsed || 0;
      session.exportState.failed = res.failed;
      session.exportState.completed = res.completed;

      const details = [];
      if (res.fallbackUsed > 0) details.push(`${res.fallbackUsed} via fallback`);
      if (res.skippedNoQuality > 0) details.push(`${res.skippedNoQuality} skipped (quality unavailable)`);
      const otherFailed = (res.failed || 0) - (res.skippedNoQuality || 0);
      if (otherFailed > 0) details.push(`${otherFailed} unavailable`);
      const detailStr = details.length > 0 ? ` (${details.join(', ')})` : '';
      const partText = res.partsCreated > 1 ? ` across ${res.partsCreated} ZIP files` : '';
      const fmtLabel = OUTPUT_FORMAT_META[effectiveFormat]?.shortLabel || effectiveFormat;
      const thumbNoun = res.succeeded === 1 ? 'thumbnail' : 'thumbnails';
      session.exportState.completionDetail = `${res.succeeded} ${thumbNoun}${partText}${detailStr} · ${fmtLabel}`;

      const downloadIds = Array.isArray(res.downloadIds) ? res.downloadIds : [];
      if (downloadIds.length > 0) {
        session.exportState.downloadIds = downloadIds;
        const settled = reconcileExportDownloadStates();
        broadcastSummary({ immediatePersist: true });
        return {
          ...res,
          downloadIds,
          downloadState: settled ? session.exportState.phase : 'saving',
          message: session.exportState.message
        };
      }

      session.exportState.active = false;
      session.exportState.phase = 'completed';
      session.exportState.message = `Download completed — ${session.exportState.completionDetail}`;
      broadcastSummary({ immediatePersist: true });
      return { ...res, downloadState: 'completed', message: session.exportState.message };
    } else if (res?.cancelled) {
      session.exportState.active = false;
      session.exportState.phase = 'cancelled';
      session.exportState.message = 'Download cancelled.';
    } else {
      session.exportState.active = false;
      session.exportState.phase = 'error';
      session.exportState.errorCode = res?.error || 'EXPORT_FAILED';
      session.exportState.message = toFriendlyError(res?.error, 'Some thumbnails could not be downloaded. Try again.');
    }
    broadcastSummary({ immediatePersist: true });
    return res;
  } catch (err) {
    session.exportState.active = false;
    session.exportState.phase = 'error';
    session.exportState.errorCode = err?.message || 'EXPORT_EXCEPTION';
    session.exportState.message = toFriendlyError(err, 'Some thumbnails could not be downloaded. Try again.');
    broadcastSummary({ immediatePersist: true });
    return { ok: false, error: session.exportState.message };
  }
}

async function cancelBulkZipExport() {
  if (!session.exportState.active) return { ok: true };
  try {
    await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'OFFSCREEN_CANCEL_EXPORT'
    });
  } catch {
    // Ignore
  }
  if (Array.isArray(session.exportState.downloadIds) && chrome.downloads?.cancel) {
    for (const id of session.exportState.downloadIds) {
      try {
        chrome.downloads.cancel(id);
      } catch {
        // Ignore
      }
    }
  }
  session.exportState.active = false;
  session.exportState.phase = 'cancelled';
  session.exportState.downloadIds = [];
  session.exportState.message = 'Download cancelled.';
  broadcastSummary({ immediatePersist: true });
  return { ok: true };
}

// --- Chrome Event Listeners ---

if (typeof chrome !== 'undefined' && chrome.alarms?.onAlarm) {
  chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name !== WATCHDOG_ALARM_NAME) return;
    await sessionReady;
    const isScanning =
      session.status === SCAN_STATUS.SCANNING ||
      session.status === SCAN_STATUS.STARTING;

    if (!isScanning && !session.exportState.active) {
      chrome.alarms.clear(WATCHDOG_ALARM_NAME);
      return;
    }

    // Verify scanned tab still exists while active
    if (isScanning && session.tabId !== null) {
      try {
        await chrome.tabs.get(session.tabId);
      } catch {
        session.status = SCAN_STATUS.TAB_CLOSED;
        session.statusMessage = 'Scanned tab was closed. All discovered thumbnails remain ready to download.';
        broadcastSummary({ immediatePersist: true });
      }
    }
  });
}

chrome.runtime.onConnect.addListener(async (port) => {
  if (port.name !== 'thumbbatch-sidepanel') return;
  await sessionReady;
  sidePanelPorts.add(port);
  try {
    port.postMessage({
      type: 'SESSION_SUMMARY',
      summary: serializeSessionSummary(session)
    });
  } catch {
    sidePanelPorts.delete(port);
    return;
  }
  port.onDisconnect.addListener(() => {
    sidePanelPorts.delete(port);
  });
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  await sessionReady;
  if (tabId !== session.tabId || internalNavigating) return;
  if (!changeInfo.url) return;

  const isRunning =
    session.status === SCAN_STATUS.SCANNING ||
    session.status === SCAN_STATUS.STARTING;

  if (!isRunning) return;

  if (!isYouTubeUrl(changeInfo.url) || (session.channelBaseUrl && !isSameChannel(changeInfo.url, session.channelBaseUrl))) {
    chrome.tabs.sendMessage(tabId, { type: 'SCANNER_STOP' }).catch(() => {});
    session.status = SCAN_STATUS.NAVIGATED_AWAY;
    session.statusMessage = 'You navigated away from this channel. All discovered thumbnails were kept.';
    broadcastSummary({ immediatePersist: true });
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await sessionReady;
  if (tabId !== session.tabId) return;
  const isRunning =
    session.status === SCAN_STATUS.SCANNING ||
    session.status === SCAN_STATUS.STARTING ||
    session.status === SCAN_STATUS.PAUSED;

  if (isRunning) {
    session.status = SCAN_STATUS.TAB_CLOSED;
    session.statusMessage = 'Scanned tab was closed. All discovered thumbnails remain ready to download.';
    broadcastSummary({ immediatePersist: true });
  }
});

chrome.downloads.onChanged.addListener(async (delta) => {
  await sessionReady;
  if (!delta) return;
  const state = delta.state?.current;
  if (state !== 'complete' && state !== 'interrupted') return;

  if (downloadIdToBlobUrl.has(delta.id)) {
    const blobUrl = downloadIdToBlobUrl.get(delta.id);
    downloadIdToBlobUrl.delete(delta.id);
    persistPendingDownloads();
    chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'OFFSCREEN_REVOKE_BLOB_URL',
      blobUrl
    }).catch(() => {});
  }

  if (downloadTracker.has(delta.id)) {
    const entry = downloadTracker.get(delta.id);
    entry.state = state;
    entry.error = delta.error?.current || null;
    if (
      session.exportState.downloadIds?.includes(delta.id) &&
      reconcileExportDownloadStates()
    ) {
      broadcastSummary({ immediatePersist: true });
    }
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string') return false;
  if (msg.target === 'offscreen') return false;

  if (msg.type === 'SCANNER_EVENT') {
    sessionReady.then(() => handleScannerEvent(msg));
    return false;
  }

  if (msg.type === 'OFFSCREEN_EXPORT_PROGRESS') {
    sessionReady.then(() => {
      if (msg.sessionId === session.sessionId && session.exportState.active) {
        session.exportState.phase = msg.phase || 'downloading';
        session.exportState.completed = msg.completed;
        session.exportState.total = msg.total;
        session.exportState.succeeded = msg.succeeded;
        session.exportState.fallbackUsed = msg.fallbackUsed || 0;
        session.exportState.failed = msg.failed;
        session.exportState.partCurrent = msg.partCurrent;
        session.exportState.partTotal = msg.partTotal;
        const partNote = msg.partTotal > 1 ? ` (Part ${msg.partCurrent} of ${msg.partTotal})` : '';
        if (msg.phase === 'zipping') {
          session.exportState.message = `Preparing your download${partNote}...`;
        } else {
          session.exportState.message = `Processing thumbnails (${msg.completed.toLocaleString()} of ${msg.total.toLocaleString()})${partNote}`;
        }
        broadcast({
          type: 'EXPORT_PROGRESS',
          exportState: { ...session.exportState }
        });
      }
    });
    return false;
  }

  if (msg.type === 'OFFSCREEN_TRIGGER_DOWNLOAD') {
    chrome.downloads.download(
      { url: msg.blobUrl, filename: msg.filename },
      (downloadId) => {
        if (chrome.runtime.lastError || downloadId == null) {
          chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'OFFSCREEN_REVOKE_BLOB_URL',
            blobUrl: msg.blobUrl
          }).catch(() => {});
          sendResponse({ ok: false, error: chrome.runtime.lastError?.message || 'Download failed' });
        } else {
          downloadIdToBlobUrl.set(downloadId, msg.blobUrl);
          downloadTracker.set(downloadId, {
            sessionId: msg.sessionId || session.sessionId,
            state: 'in_progress',
            error: null
          });
          persistPendingDownloads();
          sendResponse({ ok: true, downloadId });
        }
      }
    );
    return true;
  }

  // Handle all async state-dependent RPCs safely after sessionReady hydration
  (async () => {
    await sessionReady;

    if (msg.type === 'GET_STATE') {
      const settings = await loadSettings();
      session.maxItems = settings.maxItems;
      session.qualityPreset = settings.qualityPreset;
      session.allowFallback = settings.allowFallback;
      session.outputFormat = settings.outputFormat;
      session.concurrency = settings.concurrency;
      sendResponse({ ok: true, summary: serializeSessionSummary(session), settings });
      return;
    }

    if (msg.type === 'GET_VIRTUAL_WINDOW') {
      const result = getFilteredRange(session, {
        contentType: msg.contentType || 'all',
        query: msg.query || '',
        thumbFilter: msg.thumbFilter || 'all',
        startIndex: msg.startIndex ?? 0,
        endIndex: msg.endIndex ?? 35
      });
      sendResponse({ ok: true, ...result });
      return;
    }

    if (msg.type === 'GET_PAGE_ITEMS') {
      const result = getFilteredPage(session, {
        contentType: msg.contentType || 'all',
        query: msg.query || '',
        thumbFilter: msg.thumbFilter || 'all',
        page: msg.page || 1,
        pageSize: msg.pageSize || DEFAULT_PAGE_SIZE
      });
      sendResponse({
        ok: true,
        ...result,
        selectedIds: result.items.filter((item) => session.selectedIds.has(item.id)).map((item) => item.id)
      });
      return;
    }

    if (msg.type === 'INSPECT_ACTIVE_TAB') {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs || tabs.length === 0) {
        sendResponse({ ok: false, error: 'No active tab.' });
        return;
      }
      const res = await inspectTab(tabs[0].id);
      sendResponse({
        ...res,
        tabId: tabs[0].id,
        windowId: tabs[0].windowId,
        summary: serializeSessionSummary(session)
      });
      return;
    }

    if (msg.type === 'START_CHANNEL_SCAN') {
      sendResponse(await startScanOnTab({
        tabId: msg.tabId ?? null,
        windowId: msg.windowId ?? null,
        scanMode: msg.scanMode ?? null,
        maxItems: msg.maxItems
      }));
      return;
    }

    if (msg.type === 'PAUSE_SCAN') {
      sendResponse(await pauseScan());
      return;
    }

    if (msg.type === 'RESUME_SCAN') {
      sendResponse(await resumeScan({ removeLimit: Boolean(msg.removeLimit) }));
      return;
    }

    if (msg.type === 'STOP_SCAN') {
      sendResponse(await stopScan());
      return;
    }

    if (msg.type === 'CLEAR_RESULTS') {
      sendResponse(await clearResults());
      return;
    }

    if (msg.type === 'SCAN_AGAIN') {
      sendResponse(await startScanOnTab({
        tabId: msg.tabId ?? null,
        windowId: msg.windowId ?? null,
        scanMode: msg.scanMode || session.scanMode || 'videos',
        maxItems: msg.maxItems
      }));
      return;
    }

    if (msg.type === 'UPDATE_SETTINGS') {
      const partial = {};
      const qualityChanged = 'qualityPreset' in msg && msg.qualityPreset !== session.qualityPreset;
      if ('maxItems' in msg) partial.maxItems = msg.maxItems;
      if ('qualityPreset' in msg) partial.qualityPreset = msg.qualityPreset;
      if ('allowFallback' in msg) partial.allowFallback = msg.allowFallback;
      if ('outputFormat' in msg) partial.outputFormat = msg.outputFormat;
      if ('concurrency' in msg) partial.concurrency = msg.concurrency;

      const settings = await saveSettings(partial);
      session.maxItems = settings.maxItems;
      session.qualityPreset = settings.qualityPreset;
      session.allowFallback = settings.allowFallback;
      session.outputFormat = settings.outputFormat;
      session.concurrency = settings.concurrency;
      verifyEffectiveConcurrency = settings.concurrency;

      // Lazily probe ONLY items whose newly chosen preset variant wasn't probed yet
      if (qualityChanged && session.itemOrder.length > 0) {
        const needsProbe = [];
        for (const id of session.itemOrder) {
          const it = session.itemsById.get(id);
          if (!it || it.thumbStatus === THUMB_STATUS.UNAVAILABLE) continue;
          const ev = evaluateItemQuality(it, session.qualityPreset, session.allowFallback);
          if (ev.pending) needsProbe.push(it);
        }
        if (needsProbe.length > 0) {
          enqueueVerification(needsProbe, { forceReprobe: true });
        }
      }

      broadcastSummary({ immediatePersist: true });
      sendResponse({ ok: true, settings, summary: serializeSessionSummary(session) });
      return;
    }

    if (msg.type === 'TOGGLE_SELECTION') {
      const nowSelected = toggleItemSelection(session, msg.videoId);
      broadcastSummary({ immediatePersist: true });
      sendResponse({ ok: true, selected: nowSelected, selectedCount: session.selectedIds.size });
      return;
    }

    if (msg.type === 'SET_SELECTION_BATCH') {
      if (Array.isArray(msg.ids)) {
        setSelectionForIds(session, msg.ids, Boolean(msg.selected));
      } else if (msg.scope === 'filtered') {
        const filtered = getFilteredPage(session, {
          contentType: msg.contentType || 'all',
          query: msg.query || '',
          thumbFilter: msg.thumbFilter || 'all',
          page: 1,
          pageSize: 1
        });
        setSelectionForIds(session, filtered.filteredIds, Boolean(msg.selected));
      } else if (msg.scope === 'range' && msg.startIndex != null && msg.endIndex != null) {
        const range = getFilteredRange(session, {
          contentType: msg.contentType || 'all',
          query: msg.query || '',
          thumbFilter: msg.thumbFilter || 'all',
          startIndex: Math.min(msg.startIndex, msg.endIndex),
          endIndex: Math.max(msg.startIndex, msg.endIndex)
        });
        setSelectionForIds(session, range.items.map((i) => i.id), Boolean(msg.selected));
      }
      broadcastSummary({ immediatePersist: true });
      sendResponse({ ok: true, selectedCount: session.selectedIds.size });
      return;
    }

    if (msg.type === 'REPORT_THUMB_STATUS') {
      const item = session.itemsById.get(msg.videoId);
      if (item && item.variants && msg.thumbStatus === THUMB_STATUS.LOADED) {
        sendResponse({ ok: false });
        return;
      }
      const updated = updateItemThumbStatus(session, msg.videoId, msg.thumbStatus, {
        previewUrl: msg.previewUrl
      });
      if (updated) {
        scheduleSessionPersist();
        const summary = serializeSessionSummary(session);
        broadcast({
          type: 'THUMB_STATUS_UPDATED',
          videoId: msg.videoId,
          thumbStatus: msg.thumbStatus,
          previewUrl: msg.previewUrl,
          qualityEval: evaluateItemQuality(session.itemsById.get(msg.videoId), session.qualityPreset, session.allowFallback),
          counts: summary.counts,
          qualityStats: summary.qualityStats,
          metrics: summary.metrics
        });
      }
      sendResponse({ ok: updated });
      return;
    }

    if (msg.type === 'BULK_EXPORT_ZIP') {
      sendResponse(await startBulkZipExport({
        contentType: msg.contentType || 'all',
        customItems: msg.customItems || null,
        channelName: msg.channelName || null,
        scopeLabel: msg.scopeLabel || null,
        qualityPreset: msg.qualityPreset ?? null,
        allowFallback: msg.allowFallback ?? null,
        outputFormat: msg.outputFormat ?? null,
        concurrency: msg.concurrency ?? null
      }));
      return;
    }

    if (msg.type === 'CANCEL_EXPORT') {
      sendResponse(await cancelBulkZipExport());
      return;
    }

    sendResponse({ ok: false, error: `Unknown message type: ${msg.type}` });
  })().catch((err) => {
    sendResponse({ ok: false, error: err?.message || String(err) });
  });

  return true;
});
