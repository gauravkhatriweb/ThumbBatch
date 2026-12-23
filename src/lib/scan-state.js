// Pure, deterministic channel scan state management with lossless deduplication,
// content-type filtering, selection preservation, virtualized window slicing,
// quality/format preferences, performance metrics, and MV3 session snapshot recovery.

import {
  QUALITY_PRESETS,
  selectVariantFromProbed,
  formatCompactBadge,
  formatResolutionLabel
} from './thumbnail-resolver.js';
import { OUTPUT_FORMATS } from './image-format.js';
import { DEFAULT_CONCURRENCY, clampConcurrency } from './concurrency.js';
import { createPerfMetrics, serializePerfMetrics } from './perf-metrics.js';

export const SCAN_STATUS = {
  IDLE: 'idle',
  STARTING: 'starting',
  SCANNING: 'scanning',
  SWITCHING_TAB: 'switching_tab',
  PAUSED: 'paused',
  LIMIT_REACHED: 'limit_reached',
  COMPLETED: 'completed',
  COMPLETED_STALLED: 'completed_stalled',
  STOPPED: 'stopped',
  NAVIGATED_AWAY: 'navigated_away',
  TAB_CLOSED: 'tab_closed',
  RESTRICTED: 'restricted',
  OFFLINE: 'offline',
  ERROR: 'error'
};

export const THUMB_STATUS = {
  PENDING: 'pending',
  LOADED: 'loaded',
  UNAVAILABLE: 'unavailable'
};

export const DEFAULT_PAGE_SIZE = 48;

export function createScanSession(overrides = {}) {
  return {
    sessionId: overrides.sessionId || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    tabId: overrides.tabId ?? null,
    windowId: overrides.windowId ?? null,
    channelKey: overrides.channelKey || null,
    channelBaseUrl: overrides.channelBaseUrl || null,
    channelName: overrides.channelName || 'YouTube Channel',
    channelHandle: overrides.channelHandle || null,
    availableTabs: Array.isArray(overrides.availableTabs) ? [...overrides.availableTabs] : [],
    scanMode: overrides.scanMode || 'videos',
    tabQueue: Array.isArray(overrides.tabQueue) ? [...overrides.tabQueue] : [],
    completedTabs: Array.isArray(overrides.completedTabs) ? [...overrides.completedTabs] : [],
    activeTab: overrides.activeTab || 'videos',
    status: overrides.status || SCAN_STATUS.IDLE,
    statusMessage: overrides.statusMessage || 'Ready to scan channel.',
    endOfFeedReached: Boolean(overrides.endOfFeedReached),
    exposedTotal: overrides.exposedTotal || null,
    maxItems: overrides.maxItems ?? null,

    // Session-consistent quality, format, & concurrency preferences
    qualityPreset: overrides.qualityPreset || QUALITY_PRESETS.BEST,
    allowFallback: overrides.allowFallback !== undefined ? Boolean(overrides.allowFallback) : true,
    outputFormat: overrides.outputFormat || OUTPUT_FORMATS.ORIGINAL,
    concurrency: clampConcurrency(overrides.concurrency ?? DEFAULT_CONCURRENCY),

    scrollCycles: overrides.scrollCycles || 0,
    stagnantAttempts: overrides.stagnantAttempts || 0,
    startedAt: overrides.startedAt || null,
    updatedAt: Date.now(),

    itemsById: new Map(),
    itemOrder: [],
    selectedIds: new Set(),

    counts: {
      discovered: 0,
      duplicatesSkipped: 0,
      loaded: 0,
      unavailable: 0,
      pending: 0,
      byType: {
        videos: 0,
        shorts: 0,
        streams: 0
      }
    },

    metrics: overrides.metrics ? { ...createPerfMetrics(), ...overrides.metrics } : createPerfMetrics(),

    exportState: {
      active: false,
      phase: 'idle', // 'idle' | 'downloading' | 'zipping' | 'saving' | 'completed' | 'cancelled' | 'error'
      completed: 0,
      total: 0,
      succeeded: 0,
      fallbackUsed: 0,
      failed: 0,
      partCurrent: 1,
      partTotal: 1,
      downloadIds: [],
      completionDetail: '',
      errorCode: null,
      message: ''
    }
  };
}

export function normalizeContentType(type) {
  if (type === 'shorts' || type === 'streams' || type === 'videos') return type;
  return 'videos';
}

export function addDiscoveredItems(session, incomingItems, { autoSelect = true } = {}) {
  let addedCount = 0;
  let duplicateCount = 0;
  let limitReached = false;
  const newlyAdded = [];

  for (const raw of incomingItems || []) {
    if (!raw || !raw.id) continue;

    if (session.itemsById.has(raw.id)) {
      duplicateCount++;
      session.counts.duplicatesSkipped++;
      const existing = session.itemsById.get(raw.id);
      if (
        existing &&
        (!existing.title || existing.title === `Video ${existing.id}`) &&
        raw.title &&
        raw.title !== `Video ${raw.id}`
      ) {
        existing.title = raw.title;
      }
      continue;
    }

    if (session.maxItems !== null && session.counts.discovered >= session.maxItems) {
      limitReached = true;
      break;
    }

    const contentType = normalizeContentType(raw.contentType);
    const item = {
      id: raw.id,
      title: (raw.title || '').trim() || `Video ${raw.id}`,
      contentType,
      url: raw.url || (contentType === 'shorts'
        ? `https://www.youtube.com/shorts/${raw.id}`
        : `https://www.youtube.com/watch?v=${raw.id}`),
      previewUrl: raw.previewUrl || `https://i.ytimg.com/vi/${raw.id}/mqdefault.jpg`,
      fallbackPreviewUrl: `https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg`,
      discoveredIndex: session.itemOrder.length,
      thumbStatus: THUMB_STATUS.PENDING,
      variants: null,
      unavailableVariants: [],
      resolvedUrl: null,
      resolvedQuality: null,
      width: null,
      height: null
    };

    session.itemsById.set(item.id, item);
    session.itemOrder.push(item.id);
    session.counts.discovered++;
    session.counts.pending++;
    session.counts.byType[contentType]++;

    if (autoSelect) {
      session.selectedIds.add(item.id);
    }

    addedCount++;
    newlyAdded.push(item);
  }

  session.updatedAt = Date.now();
  return { addedCount, duplicateCount, limitReached, newlyAdded };
}

export function updateItemThumbStatus(session, videoId, newStatus, details = {}) {
  const item = session.itemsById.get(videoId);
  if (!item) return false;

  const prevStatus = item.thumbStatus;
  if (prevStatus !== newStatus) {
    if (prevStatus === THUMB_STATUS.PENDING) session.counts.pending = Math.max(0, session.counts.pending - 1);
    else if (prevStatus === THUMB_STATUS.LOADED) session.counts.loaded = Math.max(0, session.counts.loaded - 1);
    else if (prevStatus === THUMB_STATUS.UNAVAILABLE) session.counts.unavailable = Math.max(0, session.counts.unavailable - 1);

    if (newStatus === THUMB_STATUS.PENDING) session.counts.pending++;
    else if (newStatus === THUMB_STATUS.LOADED) session.counts.loaded++;
    else if (newStatus === THUMB_STATUS.UNAVAILABLE) session.counts.unavailable++;

    item.thumbStatus = newStatus;
  }

  if (details.previewUrl) item.previewUrl = details.previewUrl;
  if (details.variants) {
    item.variants = item.variants ? { ...item.variants, ...details.variants } : { ...details.variants };
  }
  if (Array.isArray(details.unavailableVariants)) item.unavailableVariants = details.unavailableVariants;
  if (details.resolvedUrl) item.resolvedUrl = details.resolvedUrl;
  if (details.resolvedQuality) item.resolvedQuality = details.resolvedQuality;
  if (details.width != null) item.width = details.width;
  if (details.height != null) item.height = details.height;

  session.updatedAt = Date.now();
  return true;
}

export function evaluateItemQuality(item, qualityPreset, allowFallback) {
  if (!item) return { pending: true, ok: false };

  if (item.thumbStatus === THUMB_STATUS.UNAVAILABLE) {
    return {
      pending: false,
      ok: false,
      usedFallback: false,
      reason: 'unavailable',
      badge: 'Unavailable',
      label: 'Unavailable'
    };
  }

  if (!item.variants) {
    if (item.width && item.height) {
      return {
        pending: true,
        ok: true,
        usedFallback: false,
        width: item.width,
        height: item.height,
        badge: formatCompactBadge(item.width, item.height),
        label: formatResolutionLabel(item.resolvedQuality, item.width, item.height)
      };
    }
    return { pending: true, ok: false, usedFallback: false, badge: null, label: 'Checking...' };
  }

  const sel = selectVariantFromProbed(item.variants, { qualityPreset, allowFallback });
  if (sel.pending) {
    return {
      pending: true,
      ok: false,
      usedFallback: false,
      reason: 'not_probed_yet',
      badge: null,
      label: 'Checking quality...'
    };
  }

  if (sel.ok && sel.selected) {
    const v = sel.selected;
    return {
      pending: false,
      ok: true,
      variant: v.variant,
      url: v.url,
      width: v.width,
      height: v.height,
      tier: v.tier,
      usedFallback: sel.usedFallback,
      fallbackReason: sel.fallbackReason,
      badge: formatCompactBadge(v.width, v.height),
      label: formatResolutionLabel(v.variant, v.width, v.height)
    };
  }

  return {
    pending: false,
    ok: false,
    usedFallback: false,
    reason: sel.reason || 'preferred_quality_unavailable',
    badge: sel.reason === 'preferred_quality_unavailable' ? 'No match' : 'Unavailable',
    label: sel.reason === 'preferred_quality_unavailable' ? 'Preferred quality unavailable (fallback off)' : 'Unavailable'
  };
}

export function computeQualityStats(session, {
  contentType = 'all',
  qualityPreset = session.qualityPreset,
  allowFallback = session.allowFallback
} = {}) {
  let totalSelected = 0;
  let probedCount = 0;
  let pendingCount = 0;
  let exactMatchCount = 0;
  let fallbackCount = 0;
  let unavailableCount = 0;
  let strictSkippedCount = 0;

  for (const id of session.itemOrder) {
    if (!session.selectedIds.has(id)) continue;
    const item = session.itemsById.get(id);
    if (!item) continue;
    if (contentType !== 'all' && item.contentType !== contentType) continue;

    totalSelected++;
    const ev = evaluateItemQuality(item, qualityPreset, allowFallback);
    if (ev.pending) {
      pendingCount++;
    } else {
      probedCount++;
      if (ev.ok) {
        if (ev.usedFallback) fallbackCount++;
        else exactMatchCount++;
      } else {
        if (ev.reason === 'preferred_quality_unavailable') strictSkippedCount++;
        else unavailableCount++;
      }
    }
  }

  return {
    totalSelected,
    probedCount,
    pendingCount,
    exactMatchCount,
    fallbackCount,
    strictSkippedCount,
    unavailableCount,
    downloadableCount: exactMatchCount + fallbackCount + pendingCount
  };
}

export function toggleItemSelection(session, videoId) {
  if (!session.itemsById.has(videoId)) return false;
  if (session.selectedIds.has(videoId)) {
    session.selectedIds.delete(videoId);
    return false;
  }
  session.selectedIds.add(videoId);
  return true;
}

export function setSelectionForIds(session, ids, selected) {
  for (const id of ids) {
    if (!session.itemsById.has(id)) continue;
    if (selected) session.selectedIds.add(id);
    else session.selectedIds.delete(id);
  }
  session.updatedAt = Date.now();
}

function collectFiltered(session, { contentType = 'all', query = '', thumbFilter = 'all' } = {}) {
  const q = (query || '').trim().toLowerCase();
  const filtered = [];

  for (const id of session.itemOrder) {
    const item = session.itemsById.get(id);
    if (!item) continue;
    if (contentType !== 'all' && item.contentType !== contentType) continue;

    const qualityEval = evaluateItemQuality(item, session.qualityPreset, session.allowFallback);
    if (thumbFilter === 'loaded' && item.thumbStatus !== THUMB_STATUS.LOADED) continue;
    if (thumbFilter === 'unavailable' && item.thumbStatus !== THUMB_STATUS.UNAVAILABLE) continue;
    if (thumbFilter === 'fallback' && !qualityEval.usedFallback) continue;

    if (q && !item.title.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) continue;
    filtered.push({ item, qualityEval });
  }
  return filtered;
}

/**
 * Returns an exact arbitrary slice [startIndex .. endIndex] for virtualized grid rendering,
 * avoiding shipping thousands of unrendered items over IPC on every scroll frame.
 */
export function getFilteredRange(session, {
  contentType = 'all',
  query = '',
  thumbFilter = 'all',
  startIndex = 0,
  endIndex = 47
} = {}) {
  const filtered = collectFiltered(session, { contentType, query, thumbFilter });
  const totalFiltered = filtered.length;
  const safeStart = Math.max(0, Math.min(startIndex, totalFiltered));
  const safeEnd = Math.max(safeStart - 1, Math.min(endIndex, totalFiltered - 1));

  const sliceItems = safeEnd >= safeStart
    ? filtered.slice(safeStart, safeEnd + 1).map(({ item, qualityEval }, offset) => ({
        ...item,
        filteredIndex: safeStart + offset,
        selected: session.selectedIds.has(item.id),
        qualityEval
      }))
    : [];

  let selectedInFilter = 0;
  for (const { item } of filtered) {
    if (session.selectedIds.has(item.id)) selectedInFilter++;
  }

  return {
    items: sliceItems,
    totalFiltered,
    selectedInFilter,
    startIndex: safeStart,
    endIndex: safeEnd,
    qualityStats: computeQualityStats(session, { contentType })
  };
}

/**
 * Backward-compatible paginated slice helper.
 */
export function getFilteredPage(session, {
  contentType = 'all',
  query = '',
  thumbFilter = 'all',
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE
} = {}) {
  const filtered = collectFiltered(session, { contentType, query, thumbFilter });
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  const pageItems = filtered.slice(start, start + pageSize).map(({ item, qualityEval }) => ({
    ...item,
    qualityEval
  }));

  let selectedInFilter = 0;
  for (const { item } of filtered) {
    if (session.selectedIds.has(item.id)) selectedInFilter++;
  }

  return {
    items: pageItems,
    filteredIds: filtered.map(({ item }) => item.id),
    totalFiltered,
    selectedInFilter,
    qualityStats: computeQualityStats(session, { contentType }),
    page: safePage,
    pageSize,
    totalPages
  };
}

/**
 * Compact JSON-serializable snapshot for chrome.storage.session MV3 service worker recovery.
 * Stores metadata only (zero binary blobs) so even 3,000+ videos stay well under chrome.storage.session limits.
 */
export function exportSessionSnapshot(session) {
  const items = session.itemOrder.map((id) => {
    const it = session.itemsById.get(id);
    return {
      id: it.id,
      title: it.title,
      contentType: it.contentType,
      url: it.url,
      previewUrl: it.previewUrl,
      thumbStatus: it.thumbStatus,
      variants: it.variants,
      unavailableVariants: it.unavailableVariants,
      width: it.width,
      height: it.height,
      resolvedQuality: it.resolvedQuality
    };
  });

  return {
    version: 1,
    sessionId: session.sessionId,
    tabId: session.tabId,
    windowId: session.windowId,
    channelKey: session.channelKey,
    channelBaseUrl: session.channelBaseUrl,
    channelName: session.channelName,
    channelHandle: session.channelHandle,
    availableTabs: session.availableTabs,
    scanMode: session.scanMode,
    tabQueue: session.tabQueue,
    completedTabs: session.completedTabs,
    activeTab: session.activeTab,
    status: session.status,
    statusMessage: session.statusMessage,
    endOfFeedReached: session.endOfFeedReached,
    exposedTotal: session.exposedTotal,
    maxItems: session.maxItems,
    qualityPreset: session.qualityPreset,
    allowFallback: session.allowFallback,
    outputFormat: session.outputFormat,
    concurrency: session.concurrency,
    scrollCycles: session.scrollCycles,
    stagnantAttempts: session.stagnantAttempts,
    startedAt: session.startedAt,
    duplicatesSkipped: session.counts.duplicatesSkipped,
    selectedIds: Array.from(session.selectedIds),
    metrics: serializePerfMetrics(session.metrics),
    items
  };
}

/**
 * Reconstructs a full live session from a chrome.storage.session snapshot after MV3 worker restart.
 */
export function restoreSessionSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || !Array.isArray(snapshot.items)) {
    return createScanSession();
  }

  const session = createScanSession({
    sessionId: snapshot.sessionId,
    tabId: snapshot.tabId,
    windowId: snapshot.windowId,
    channelKey: snapshot.channelKey,
    channelBaseUrl: snapshot.channelBaseUrl,
    channelName: snapshot.channelName,
    channelHandle: snapshot.channelHandle,
    availableTabs: snapshot.availableTabs,
    scanMode: snapshot.scanMode,
    tabQueue: snapshot.tabQueue,
    completedTabs: snapshot.completedTabs,
    activeTab: snapshot.activeTab,
    status: snapshot.status,
    statusMessage: snapshot.statusMessage,
    endOfFeedReached: snapshot.endOfFeedReached,
    exposedTotal: snapshot.exposedTotal,
    maxItems: snapshot.maxItems,
    qualityPreset: snapshot.qualityPreset,
    allowFallback: snapshot.allowFallback,
    outputFormat: snapshot.outputFormat,
    concurrency: snapshot.concurrency,
    scrollCycles: snapshot.scrollCycles,
    stagnantAttempts: snapshot.stagnantAttempts,
    startedAt: snapshot.startedAt,
    metrics: snapshot.metrics
  });

  const selectedSet = new Set(Array.isArray(snapshot.selectedIds) ? snapshot.selectedIds : []);

  for (const raw of snapshot.items) {
    if (!raw || !raw.id) continue;
    const contentType = normalizeContentType(raw.contentType);
    const thumbStatus = raw.thumbStatus || THUMB_STATUS.PENDING;

    const item = {
      id: raw.id,
      title: raw.title || `Video ${raw.id}`,
      contentType,
      url: raw.url || `https://www.youtube.com/watch?v=${raw.id}`,
      previewUrl: raw.previewUrl || `https://i.ytimg.com/vi/${raw.id}/mqdefault.jpg`,
      fallbackPreviewUrl: `https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg`,
      discoveredIndex: session.itemOrder.length,
      thumbStatus,
      variants: raw.variants || null,
      unavailableVariants: Array.isArray(raw.unavailableVariants) ? raw.unavailableVariants : [],
      resolvedUrl: null,
      resolvedQuality: raw.resolvedQuality || null,
      width: raw.width ?? null,
      height: raw.height ?? null
    };

    session.itemsById.set(item.id, item);
    session.itemOrder.push(item.id);
    session.counts.discovered++;
    session.counts.byType[contentType]++;
    if (thumbStatus === THUMB_STATUS.LOADED) session.counts.loaded++;
    else if (thumbStatus === THUMB_STATUS.UNAVAILABLE) session.counts.unavailable++;
    else session.counts.pending++;

    if (selectedSet.has(item.id)) {
      session.selectedIds.add(item.id);
    }
  }

  session.counts.duplicatesSkipped = snapshot.duplicatesSkipped || 0;
  return session;
}

export function serializeSessionSummary(session) {
  const selectedByType = { videos: 0, shorts: 0, streams: 0 };
  for (const id of session.selectedIds) {
    const item = session.itemsById.get(id);
    if (item && selectedByType[item.contentType] !== undefined) {
      selectedByType[item.contentType]++;
    }
  }

  return {
    sessionId: session.sessionId,
    tabId: session.tabId,
    windowId: session.windowId,
    channelKey: session.channelKey,
    channelBaseUrl: session.channelBaseUrl,
    channelName: session.channelName,
    channelHandle: session.channelHandle,
    availableTabs: [...session.availableTabs],
    scanMode: session.scanMode,
    tabQueue: [...session.tabQueue],
    completedTabs: [...session.completedTabs],
    activeTab: session.activeTab,
    status: session.status,
    statusMessage: session.statusMessage,
    endOfFeedReached: session.endOfFeedReached,
    exposedTotal: session.exposedTotal,
    maxItems: session.maxItems,
    qualityPreset: session.qualityPreset,
    allowFallback: session.allowFallback,
    outputFormat: session.outputFormat,
    concurrency: session.concurrency,
    scrollCycles: session.scrollCycles,
    stagnantAttempts: session.stagnantAttempts,
    startedAt: session.startedAt,
    updatedAt: session.updatedAt,
    counts: {
      discovered: session.counts.discovered,
      duplicatesSkipped: session.counts.duplicatesSkipped,
      loaded: session.counts.loaded,
      unavailable: session.counts.unavailable,
      pending: session.counts.pending,
      selected: session.selectedIds.size,
      selectedByType,
      byType: { ...session.counts.byType }
    },
    qualityStats: computeQualityStats(session, { contentType: 'all' }),
    metrics: serializePerfMetrics(session.metrics),
    exportState: { ...session.exportState }
  };
}
