// High-performance Persistent Side Panel controller for ThumbBatch.
// Uses a true Virtualized 2-Column Windowed Grid with keyed DOM node reconciliation
// (constant ~16-28 mounted DOM cards even for 5,000+ videos, zero image flicker during live scans!),
// decoupled selection state, quality/format controls, and live performance telemetry.

import { SCAN_STATUS, THUMB_STATUS } from './lib/scan-state.js';
import { QUALITY_PRESETS, QUALITY_PRESET_CONFIG } from './lib/thumbnail-resolver.js';
import { OUTPUT_FORMATS, OUTPUT_FORMAT_META } from './lib/image-format.js';
import { computeVirtualWindow } from './lib/virtual-grid.js';
import { computeGridArrowTarget } from './lib/grid-keyboard.js';
import { buildSingleThumbnailFilename } from './lib/filename.js';

const ROW_HEIGHT = 132;
const GRID_GAP = 10;
const COLUMNS = 2;
const OVERSCAN_ROWS = 3;

const UI = {
  channelName: document.getElementById('channel-name'),
  channelContext: document.getElementById('channel-context'),
  btnRefreshTab: document.getElementById('btn-refresh-tab'),
  btnToggleSettings: document.getElementById('btn-toggle-settings'),
  settingsDrawer: document.getElementById('settings-drawer'),
  safetyLimitSelect: document.getElementById('safety-limit-select'),
  concurrencySelect: document.getElementById('concurrency-select'),
  perfSummaryLine: document.getElementById('perf-summary-line'),

  targetPills: Array.from(document.querySelectorAll('.target-pill')),
  btnScanChannel: document.getElementById('btn-scan-channel'),
  btnPause: document.getElementById('btn-pause'),
  btnResume: document.getElementById('btn-resume'),
  btnStop: document.getElementById('btn-stop'),
  secondaryActions: document.getElementById('secondary-actions'),
  btnScanAgain: document.getElementById('btn-scan-again'),
  btnClearResults: document.getElementById('btn-clear-results'),

  statusDot: document.getElementById('status-dot'),
  statusTitle: document.getElementById('status-title'),
  feedBadge: document.getElementById('feed-badge'),
  statusMessage: document.getElementById('status-message'),
  scanProgressTrack: document.getElementById('scan-progress-track'),
  scanProgressFill: document.getElementById('scan-progress-fill'),
  metricDiscovered: document.getElementById('metric-discovered'),
  metricLoaded: document.getElementById('metric-loaded'),
  metricUnavailable: document.getElementById('metric-unavailable'),
  metricSelected: document.getElementById('metric-selected'),
  exposedTotalNote: document.getElementById('exposed-total-note'),
  limitBanner: document.getElementById('limit-banner'),
  limitBannerText: document.getElementById('limit-banner-text'),
  btnContinueUnlimited: document.getElementById('btn-continue-unlimited'),

  filterBar: document.getElementById('filter-bar'),
  filterTabs: Array.from(document.querySelectorAll('.filter-tab')),
  countAll: document.getElementById('count-all'),
  countVideos: document.getElementById('count-videos'),
  countShorts: document.getElementById('count-shorts'),
  countStreams: document.getElementById('count-streams'),
  searchInput: document.getElementById('search-input'),
  thumbStatusFilter: document.getElementById('thumb-status-filter'),
  selectionSummary: document.getElementById('selection-summary'),
  btnSelectAll: document.getElementById('btn-select-all'),
  btnDeselectAll: document.getElementById('btn-deselect-all'),
  btnSelectPage: document.getElementById('btn-select-page'),

  resultsMain: document.getElementById('results-main'),
  emptyPlaceholder: document.getElementById('empty-placeholder'),
  emptyTitle: document.getElementById('empty-title'),
  emptySubtext: document.getElementById('empty-subtext'),
  virtualViewport: document.getElementById('virtual-viewport'),
  thumbGrid: document.getElementById('thumb-grid'),
  virtualStatusBar: document.getElementById('virtual-status-bar'),
  windowIndicator: document.getElementById('window-indicator'),
  btnScrollTop: document.getElementById('btn-scroll-top'),

  exportFooter: document.getElementById('export-footer'),
  exportQualitySelect: document.getElementById('export-quality-select'),
  exportFormatSelect: document.getElementById('export-format-select'),
  exportFallbackToggle: document.getElementById('export-fallback-toggle'),
  exportFallbackLabel: document.getElementById('export-fallback-label'),
  qualityBreakdownNote: document.getElementById('quality-breakdown-note'),
  exportProgressWrap: document.getElementById('export-progress-wrap'),
  exportProgressText: document.getElementById('export-progress-text'),
  exportProgressFill: document.getElementById('export-progress-fill'),
  btnCancelExport: document.getElementById('btn-cancel-export'),
  exportResultNote: document.getElementById('export-result-note'),
  btnDownloadZip: document.getElementById('btn-download-zip'),
  srAnnouncer: document.getElementById('sr-announcer')
};

const panelState = {
  port: null,
  summary: null,
  inspectedTab: null,
  selectedTarget: 'videos',
  filterType: 'all',
  thumbFilter: 'all',
  searchQuery: '',

  // Virtual window state (decoupled from DOM elements)
  totalFiltered: 0,
  windowStartIndex: -1,
  windowEndIndex: -1,
  visibleItems: [],
  mountedCards: new Map(), // videoId -> HTMLElement (keyed reuse prevents image flicker!)
  filteredQualityStats: null,
  lastClickedFilteredIndex: null,
  lastAnnouncedStatus: '',
  lastAnnouncedExportMsg: '',

  scrollRafPending: false,
  refreshThrottleTimer: null,
  windowRequestSeq: 0
};

function announce(message) {
  if (!UI.srAnnouncer || !message) return;
  UI.srAnnouncer.textContent = '';
  requestAnimationFrame(() => {
    UI.srAnnouncer.textContent = message;
  });
}

document.addEventListener('DOMContentLoaded', init);

async function init() {
  bindListeners();
  connectBackgroundPort();
  await hydrateFromBackground();
  await refreshActiveTabContext();
}

function connectBackgroundPort() {
  try {
    panelState.port = chrome.runtime.connect({ name: 'thumbbatch-sidepanel' });
    panelState.port.onMessage.addListener((msg) => {
      if (!msg) return;

      if (msg.type === 'SESSION_SUMMARY') {
        panelState.summary = msg.summary;
        syncQualityControlsFromSummary();
        renderSummary();
        scheduleVirtualRefresh();
      } else if (msg.type === 'ITEMS_ADDED') {
        panelState.summary = msg.summary;
        renderSummary();
        scheduleVirtualRefresh();
      } else if (msg.type === 'THUMB_STATUS_UPDATED') {
        if (panelState.summary) {
          panelState.summary.counts = msg.counts;
          if (msg.qualityStats) panelState.summary.qualityStats = msg.qualityStats;
          if (msg.metrics) panelState.summary.metrics = msg.metrics;
          renderCountersOnly();
          renderPerfTelemetry();
        }
        updateMountedCardInPlace(msg.videoId, msg.thumbStatus, msg.previewUrl, msg.qualityEval);
      } else if (msg.type === 'EXPORT_PROGRESS') {
        if (panelState.summary) {
          panelState.summary.exportState = msg.exportState;
          renderExportFooter();
        }
      }
    });

    panelState.port.onDisconnect.addListener(() => {
      panelState.port = null;
      setTimeout(connectBackgroundPort, 1000);
    });
  } catch {
    // Ignore
  }
}

async function hydrateFromBackground() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_STATE' }).catch(() => null);
  if (!res?.ok) return;

  panelState.summary = res.summary;
  if (res.settings) {
    UI.safetyLimitSelect.value = res.settings.maxItems ? String(res.settings.maxItems) : '';
    UI.concurrencySelect.value = String(res.settings.concurrency || 6);
  }
  syncQualityControlsFromSummary();

  if (res.summary?.scanMode && ['videos', 'shorts', 'streams', 'all'].includes(res.summary.scanMode)) {
    setSelectedTarget(res.summary.scanMode);
  }

  renderSummary();
  await syncVirtualWindow({ force: true });
}

function syncQualityControlsFromSummary() {
  const s = panelState.summary;
  if (!s) return;
  const preset = s.qualityPreset || QUALITY_PRESETS.BEST;
  const fmt = s.outputFormat || OUTPUT_FORMATS.ORIGINAL;
  const allowFallback = s.allowFallback !== undefined ? Boolean(s.allowFallback) : true;

  UI.exportQualitySelect.value = preset;
  UI.exportFormatSelect.value = fmt;
  UI.exportFallbackToggle.checked = allowFallback;
  if (s.concurrency) UI.concurrencySelect.value = String(s.concurrency);

  const isBest = preset === QUALITY_PRESETS.BEST;
  UI.exportFallbackToggle.disabled = isBest;
  UI.exportFallbackLabel.classList.toggle('is-muted', isBest);
}

async function refreshActiveTabContext() {
  const res = await chrome.runtime.sendMessage({ type: 'INSPECT_ACTIVE_TAB' }).catch(() => null);
  panelState.inspectedTab = res || null;

  const hasExistingResults = panelState.summary && panelState.summary.counts.discovered > 0;
  const isRunning = isScanActive(panelState.summary?.status);

  if (res?.ok && res.metadata) {
    const meta = res.metadata;

    if (!isRunning && !hasExistingResults) {
      UI.channelName.textContent = meta.channelName || 'ThumbBatch';
      UI.channelContext.textContent = meta.isChannel
        ? `${meta.channelHandle || 'Channel'} · Active tab: ${capitalize(meta.activeTab)}`
        : 'YouTube listing page (non-channel)';

      if (meta.isChannel && ['videos', 'shorts', 'streams'].includes(meta.activeTab)) {
        setSelectedTarget(meta.activeTab);
      }
    }

    updateTargetPillAvailability(meta);

    if (meta.exposedTotal && (!panelState.summary || !panelState.summary.exposedTotal)) {
      renderExposedTotalNote(meta.exposedTotal);
    }
  } else if (!isRunning && !hasExistingResults) {
    UI.channelName.textContent = 'ThumbBatch';
    UI.channelContext.textContent = 'Open a YouTube channel to scan';
  }
}

function updateTargetPillAvailability(meta) {
  if (!meta || !meta.isChannel || !Array.isArray(meta.availableTabs) || meta.availableTabs.length === 0) {
    UI.targetPills.forEach((p) => { p.disabled = false; });
    return;
  }

  const isRunning = isScanActive(panelState.summary?.status);
  UI.targetPills.forEach((pill) => {
    const target = pill.dataset.target;
    if (isRunning) {
      pill.disabled = true;
      return;
    }
    if (target === 'all') {
      pill.disabled = false;
      return;
    }
    const available = meta.availableTabs.includes(target);
    pill.disabled = !available;
    pill.title = available ? `Scan ${capitalize(target)} tab` : `This channel has no ${capitalize(target)} tab`;
  });
}

function bindListeners() {
  UI.btnRefreshTab.addEventListener('click', refreshActiveTabContext);

  UI.btnToggleSettings.addEventListener('click', () => {
    const open = UI.settingsDrawer.classList.toggle('hidden') === false;
    UI.btnToggleSettings.setAttribute('aria-expanded', String(open));
    if (open) renderPerfTelemetry();
  });

  UI.safetyLimitSelect.addEventListener('change', async () => {
    const val = UI.safetyLimitSelect.value ? Number.parseInt(UI.safetyLimitSelect.value, 10) : null;
    await chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', maxItems: val });
  });

  UI.concurrencySelect.addEventListener('change', async () => {
    const val = Number.parseInt(UI.concurrencySelect.value, 10) || 6;
    await chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', concurrency: val });
  });

  // Virtualized scroll handler throttled via requestAnimationFrame
  UI.resultsMain.addEventListener('scroll', () => {
    if (panelState.scrollRafPending) return;
    panelState.scrollRafPending = true;
    requestAnimationFrame(() => {
      panelState.scrollRafPending = false;
      syncVirtualWindow({ force: false });
    });
  }, { passive: true });

  window.addEventListener('resize', () => {
    syncVirtualWindow({ force: false });
  });

  UI.btnScrollTop.addEventListener('click', () => {
    UI.resultsMain.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Session-consistent Quality, Format & Fallback controls
  UI.exportQualitySelect.addEventListener('change', async () => {
    const res = await chrome.runtime.sendMessage({
      type: 'UPDATE_SETTINGS',
      qualityPreset: UI.exportQualitySelect.value
    }).catch(() => null);
    if (res?.summary) {
      panelState.summary = res.summary;
      syncQualityControlsFromSummary();
      await syncVirtualWindow({ force: true });
      renderExportFooter();
    }
  });

  UI.exportFormatSelect.addEventListener('change', async () => {
    const res = await chrome.runtime.sendMessage({
      type: 'UPDATE_SETTINGS',
      outputFormat: UI.exportFormatSelect.value
    }).catch(() => null);
    if (res?.summary) {
      panelState.summary = res.summary;
      syncQualityControlsFromSummary();
      renderExportFooter();
    }
  });

  UI.exportFallbackToggle.addEventListener('change', async () => {
    const res = await chrome.runtime.sendMessage({
      type: 'UPDATE_SETTINGS',
      allowFallback: UI.exportFallbackToggle.checked
    }).catch(() => null);
    if (res?.summary) {
      panelState.summary = res.summary;
      syncQualityControlsFromSummary();
      await syncVirtualWindow({ force: true });
      renderExportFooter();
    }
  });

  UI.targetPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (pill.disabled) return;
      setSelectedTarget(pill.dataset.target);
    });
  });

  UI.btnScanChannel.addEventListener('click', async () => {
    resetVirtualScroll();
    UI.exportResultNote.classList.add('hidden');
    const maxItems = UI.safetyLimitSelect.value ? Number.parseInt(UI.safetyLimitSelect.value, 10) : null;
    await chrome.runtime.sendMessage({
      type: 'START_CHANNEL_SCAN',
      scanMode: panelState.selectedTarget,
      maxItems
    });
  });

  UI.btnPause.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'PAUSE_SCAN' });
  });

  UI.btnResume.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'RESUME_SCAN', removeLimit: false });
  });

  UI.btnContinueUnlimited.addEventListener('click', async () => {
    UI.safetyLimitSelect.value = '';
    await chrome.runtime.sendMessage({ type: 'RESUME_SCAN', removeLimit: true });
  });

  UI.btnStop.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'STOP_SCAN' });
  });

  UI.btnScanAgain.addEventListener('click', async () => {
    resetVirtualScroll();
    UI.exportResultNote.classList.add('hidden');
    const maxItems = UI.safetyLimitSelect.value ? Number.parseInt(UI.safetyLimitSelect.value, 10) : null;
    await chrome.runtime.sendMessage({
      type: 'SCAN_AGAIN',
      scanMode: panelState.selectedTarget,
      maxItems
    });
  });

  UI.btnClearResults.addEventListener('click', async () => {
    resetVirtualScroll();
    panelState.filteredQualityStats = null;
    UI.searchInput.value = '';
    panelState.searchQuery = '';
    UI.exportResultNote.classList.add('hidden');
    await chrome.runtime.sendMessage({ type: 'CLEAR_RESULTS' });
    await refreshActiveTabContext();
  });

  UI.filterTabs.forEach((tab) => {
    tab.addEventListener('click', async () => {
      panelState.filterType = tab.dataset.filter;
      resetVirtualScroll();
      UI.filterTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      await syncVirtualWindow({ force: true });
      renderExportFooter();
    });
  });

  let searchTimer = null;
  UI.searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      panelState.searchQuery = UI.searchInput.value;
      resetVirtualScroll();
      syncVirtualWindow({ force: true });
    }, 150);
  });

  UI.thumbStatusFilter.addEventListener('change', () => {
    panelState.thumbFilter = UI.thumbStatusFilter.value;
    resetVirtualScroll();
    syncVirtualWindow({ force: true });
  });

  UI.btnSelectAll.addEventListener('click', async () => {
    const res = await chrome.runtime.sendMessage({
      type: 'SET_SELECTION_BATCH',
      scope: 'filtered',
      contentType: panelState.filterType,
      query: panelState.searchQuery,
      thumbFilter: panelState.thumbFilter,
      selected: true
    });
    await syncVirtualWindow({ force: true });
    if (res?.ok) announce(`Selected all matching thumbnails. ${res.selectedCount} total selected.`);
  });

  UI.btnDeselectAll.addEventListener('click', async () => {
    const res = await chrome.runtime.sendMessage({
      type: 'SET_SELECTION_BATCH',
      scope: 'filtered',
      contentType: panelState.filterType,
      query: panelState.searchQuery,
      thumbFilter: panelState.thumbFilter,
      selected: false
    });
    await syncVirtualWindow({ force: true });
    if (res?.ok) announce(`Deselected matching thumbnails. ${res.selectedCount} total selected.`);
  });

  UI.btnSelectPage.addEventListener('click', async () => {
    const ids = panelState.visibleItems.map((i) => i.id);
    if (ids.length === 0) return;
    const res = await chrome.runtime.sendMessage({
      type: 'SET_SELECTION_BATCH',
      ids,
      selected: true
    });
    await syncVirtualWindow({ force: true });
    if (res?.ok) announce(`Selected ${ids.length} visible thumbnails. ${res.selectedCount} total selected.`);
  });

  UI.btnDownloadZip.addEventListener('click', async () => {
    UI.exportResultNote.classList.add('hidden');
    await chrome.runtime.sendMessage({
      type: 'BULK_EXPORT_ZIP',
      contentType: panelState.filterType,
      qualityPreset: UI.exportQualitySelect.value,
      allowFallback: UI.exportFallbackToggle.checked,
      outputFormat: UI.exportFormatSelect.value,
      concurrency: Number.parseInt(UI.concurrencySelect.value, 10) || 6
    });
  });

  UI.btnCancelExport.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'CANCEL_EXPORT' });
  });
}

function resetVirtualScroll() {
  UI.resultsMain.scrollTop = 0;
  panelState.windowStartIndex = -1;
  panelState.windowEndIndex = -1;
  panelState.lastClickedFilteredIndex = null;
}

function setSelectedTarget(target) {
  panelState.selectedTarget = target;
  UI.targetPills.forEach((pill) => {
    const active = pill.dataset.target === target;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-checked', String(active));
  });
}

function isScanActive(status) {
  return (
    status === SCAN_STATUS.SCANNING ||
    status === SCAN_STATUS.STARTING ||
    status === SCAN_STATUS.SWITCHING_TAB
  );
}

function renderSummary() {
  const s = panelState.summary;
  if (!s) return;

  const hasResults = s.counts.discovered > 0;
  const active = isScanActive(s.status);
  const paused = s.status === SCAN_STATUS.PAUSED || s.status === SCAN_STATUS.LIMIT_REACHED || s.status === SCAN_STATUS.OFFLINE;

  if (hasResults || active || paused || s.status !== SCAN_STATUS.IDLE) {
    UI.channelName.textContent = s.channelName || 'ThumbBatch';
    const tabLabel = s.scanMode === 'all'
      ? `All Tabs (Current: ${capitalize(s.activeTab)})`
      : capitalize(s.activeTab);
    UI.channelContext.textContent = `${s.channelHandle ? `${s.channelHandle} · ` : ''}${tabLabel}`;
  }

  if (active) {
    UI.targetPills.forEach((p) => { p.disabled = true; });
  } else if (panelState.inspectedTab?.metadata) {
    updateTargetPillAvailability(panelState.inspectedTab.metadata);
  } else {
    UI.targetPills.forEach((p) => { p.disabled = false; });
  }

  UI.btnScanChannel.classList.toggle('hidden', active || paused);
  UI.btnPause.classList.toggle('hidden', !active);
  UI.btnResume.classList.toggle('hidden', !paused);
  UI.btnStop.classList.toggle('hidden', !active && !paused);
  UI.secondaryActions.classList.toggle('hidden', !hasResults && !s.endOfFeedReached);

  const statusMap = {
    [SCAN_STATUS.IDLE]: ['Ready', 'status-idle'],
    [SCAN_STATUS.STARTING]: ['Starting Scan...', 'status-scanning'],
    [SCAN_STATUS.SWITCHING_TAB]: ['Switching Tab...', 'status-scanning'],
    [SCAN_STATUS.SCANNING]: ['Scanning Channel...', 'status-scanning'],
    [SCAN_STATUS.PAUSED]: ['Scanning Paused', 'status-paused'],
    [SCAN_STATUS.LIMIT_REACHED]: ['Safety Limit Reached', 'status-paused'],
    [SCAN_STATUS.COMPLETED]: ['Scan Complete', 'status-done'],
    [SCAN_STATUS.COMPLETED_STALLED]: ['Feed Exhausted', 'status-done'],
    [SCAN_STATUS.STOPPED]: ['Scanning Stopped', 'status-idle'],
    [SCAN_STATUS.NAVIGATED_AWAY]: ['Navigated Away', 'status-paused'],
    [SCAN_STATUS.TAB_CLOSED]: ['Tab Closed', 'status-paused'],
    [SCAN_STATUS.RESTRICTED]: ['Restricted / Empty', 'status-error'],
    [SCAN_STATUS.OFFLINE]: ['Network Offline', 'status-error'],
    [SCAN_STATUS.ERROR]: ['Scan Error', 'status-error']
  };

  const [label, dotClass] = statusMap[s.status] || ['Ready', 'status-idle'];
  UI.statusTitle.textContent = label;
  UI.statusDot.className = `status-dot ${dotClass}`;
  UI.statusMessage.textContent = s.statusMessage || '';

  if (s.status !== panelState.lastAnnouncedStatus) {
    panelState.lastAnnouncedStatus = s.status;
    if (
      s.status === SCAN_STATUS.COMPLETED ||
      s.status === SCAN_STATUS.COMPLETED_STALLED ||
      s.status === SCAN_STATUS.PAUSED ||
      s.status === SCAN_STATUS.ERROR ||
      s.status === SCAN_STATUS.RESTRICTED
    ) {
      announce(`${label}. ${s.statusMessage || ''}`);
    }
  }

  UI.feedBadge.classList.toggle('hidden', !s.endOfFeedReached);
  UI.feedBadge.textContent = s.status === SCAN_STATUS.COMPLETED_STALLED ? 'End of loadable feed' : 'End of feed reached';

  const showProgressBar = active || s.endOfFeedReached;
  UI.scanProgressTrack.classList.toggle('hidden', !showProgressBar);
  if (s.endOfFeedReached) {
    UI.scanProgressFill.className = 'scan-progress-fill done';
    UI.scanProgressFill.style.width = '100%';
  } else if (active) {
    const canShowExactPct =
      s.exposedTotal &&
      !s.exposedTotal.isApproximate &&
      s.exposedTotal.count > 0 &&
      s.scanMode === 'all';
    if (canShowExactPct) {
      const pct = Math.min(98, Math.round((s.counts.discovered / s.exposedTotal.count) * 100));
      UI.scanProgressFill.className = 'scan-progress-fill';
      UI.scanProgressFill.style.width = `${pct}%`;
    } else {
      UI.scanProgressFill.className = 'scan-progress-fill indeterminate';
      UI.scanProgressFill.style.width = '';
    }
  }

  if (s.status === SCAN_STATUS.LIMIT_REACHED) {
    UI.limitBanner.classList.remove('hidden');
    UI.limitBannerText.textContent = `Paused at configured cap (${s.maxItems} videos).`;
  } else {
    UI.limitBanner.classList.add('hidden');
  }

  renderExposedTotalNote(s.exposedTotal);
  renderCountersOnly();
  renderPerfTelemetry();
  renderExportFooter();
}

function renderPerfTelemetry() {
  const m = panelState.summary?.metrics;
  if (!m) return;
  const parts = [];
  if (m.timeToFirstThumbnailMs != null) parts.push(`1st: ${m.timeToFirstThumbnailMs}ms`);
  if (m.timeTo50ThumbnailsMs != null) parts.push(`50: ${m.timeTo50ThumbnailsMs}ms`);
  if (m.timeTo250ThumbnailsMs != null) parts.push(`250: ${m.timeTo250ThumbnailsMs}ms`);
  if (m.timeTo500ThumbnailsMs != null) parts.push(`500: ${m.timeTo500ThumbnailsMs}ms`);
  if (m.networkRequests > 0 || m.cacheHits > 0) parts.push(`HTTP: ${m.networkRequests} (cache hits: ${m.cacheHits})`);
  if (m.zipCreationMs > 0) parts.push(`ZIP: ${m.zipCreationMs}ms`);
  if (m.domCardsSkipped > 0) parts.push(`DOM skipped: ${m.domCardsSkipped}`);
  parts.push(`Mounted DOM: ${panelState.mountedCards.size}`);
  UI.perfSummaryLine.textContent = parts.length > 0 ? parts.join(' · ') : 'Perf: waiting for scan...';
}

function renderExposedTotalNote(exposedTotal) {
  if (!exposedTotal || !exposedTotal.raw) {
    UI.exposedTotalNote.classList.add('hidden');
    return;
  }
  const approxPrefix = exposedTotal.isApproximate ? 'approx. ' : '';
  UI.exposedTotalNote.textContent = `YouTube channel header reports ${approxPrefix}${exposedTotal.raw} across all public uploads.`;
  UI.exposedTotalNote.classList.remove('hidden');
}

function renderCountersOnly() {
  const s = panelState.summary;
  if (!s) return;

  UI.metricDiscovered.textContent = s.counts.discovered.toLocaleString();
  UI.metricLoaded.textContent = s.counts.loaded.toLocaleString();
  UI.metricUnavailable.textContent = s.counts.unavailable.toLocaleString();
  UI.metricSelected.textContent = s.counts.selected.toLocaleString();

  UI.countAll.textContent = s.counts.discovered;
  UI.countVideos.textContent = s.counts.byType.videos;
  UI.countShorts.textContent = s.counts.byType.shorts;
  UI.countStreams.textContent = s.counts.byType.streams;

  const hasItems = s.counts.discovered > 0;
  UI.filterBar.classList.toggle('hidden', !hasItems);
  UI.exportFooter.classList.toggle('hidden', !hasItems);

  renderExportFooter();
}

function renderExportFooter() {
  const s = panelState.summary;
  if (!s) return;

  const ex = s.exportState;
  const preset = s.qualityPreset || QUALITY_PRESETS.BEST;
  const presetCfg = QUALITY_PRESET_CONFIG[preset] || QUALITY_PRESET_CONFIG.best;
  const fmt = s.outputFormat || OUTPUT_FORMATS.ORIGINAL;
  const fmtSuffix = fmt === OUTPUT_FORMATS.ORIGINAL ? '' : ` · ${OUTPUT_FORMAT_META[fmt].shortLabel}`;

  const qStats = panelState.filterType === 'all'
    ? s.qualityStats
    : (panelState.filteredQualityStats || s.qualityStats);

  if (qStats && qStats.probedCount > 0) {
    const parts = [];
    parts.push(`${qStats.exactMatchCount.toLocaleString()} native`);
    if (qStats.fallbackCount > 0) parts.push(`${qStats.fallbackCount.toLocaleString()} require fallback`);
    if (qStats.strictSkippedCount > 0) parts.push(`${qStats.strictSkippedCount.toLocaleString()} missing ${presetCfg.shortLabel}`);
    if (qStats.unavailableCount > 0) parts.push(`${qStats.unavailableCount.toLocaleString()} unavailable`);
    if (qStats.pendingCount > 0) parts.push(`${qStats.pendingCount.toLocaleString()} checking`);
    UI.qualityBreakdownNote.textContent = `${presetCfg.shortLabel}: ${parts.join(' · ')}`;
    UI.qualityBreakdownNote.classList.toggle('has-fallback', qStats.fallbackCount > 0 || qStats.strictSkippedCount > 0);
    UI.qualityBreakdownNote.classList.remove('hidden');
  } else {
    UI.qualityBreakdownNote.classList.add('hidden');
  }

  UI.exportProgressWrap.classList.toggle('hidden', !ex.active);

  if (ex.active) {
    const pct = ex.phase === 'zipping' || ex.phase === 'saving'
      ? (ex.phase === 'saving' ? 96 : 90)
      : (ex.total > 0 ? Math.floor((ex.completed / ex.total) * 88) : 0);
    UI.exportProgressFill.style.width = `${pct}%`;
    const activeMsg = ex.message || `Downloading ${ex.completed} of ${ex.total}`;
    UI.exportProgressText.textContent = activeMsg;
    UI.btnDownloadZip.disabled = true;
    UI.btnDownloadZip.textContent = ex.phase === 'saving'
      ? 'Saving ZIP...'
      : ex.phase === 'zipping'
        ? 'Preparing ZIP...'
        : `Downloading ${ex.completed} of ${ex.total} — ${presetCfg.shortLabel}`;
  } else {
    const selectedCount = panelState.filterType === 'all'
      ? s.counts.selected
      : (s.counts.selectedByType?.[panelState.filterType] ?? 0);

    const effectiveCount =
      qStats && !s.allowFallback && preset !== QUALITY_PRESETS.BEST
        ? qStats.downloadableCount
        : selectedCount;

    UI.btnDownloadZip.disabled = selectedCount === 0 || (qStats && qStats.pendingCount === 0 && effectiveCount === 0);

    const scopePrefix = panelState.filterType === 'all' ? '' : `${capitalize(panelState.filterType)} `;
    const noun = selectedCount === 1 ? 'thumbnail' : 'thumbnails';
    UI.btnDownloadZip.textContent = `Download ${selectedCount.toLocaleString()} ${scopePrefix}${noun} — ${presetCfg.shortLabel}${fmtSuffix}`;

    if (ex.message) {
      UI.exportResultNote.textContent = ex.message;
      const isErr = ex.phase === 'error' || ex.phase === 'cancelled' || /fail|none|error|cancel|no selected/i.test(ex.message);
      UI.exportResultNote.classList.toggle('is-error', isErr);
      UI.exportResultNote.classList.remove('hidden');
      if (ex.message !== panelState.lastAnnouncedExportMsg) {
        panelState.lastAnnouncedExportMsg = ex.message;
        announce(ex.message);
      }
    }
  }
}

// --- True Virtualized Grid + Keyed DOM Node Reconciliation ---

function scheduleVirtualRefresh() {
  if (panelState.refreshThrottleTimer) return;
  panelState.refreshThrottleTimer = setTimeout(() => {
    panelState.refreshThrottleTimer = null;
    syncVirtualWindow({ force: true });
  }, 180);
}

async function syncVirtualWindow({ force = false } = {}) {
  const estimatedTotal = Math.max(
    panelState.totalFiltered,
    panelState.summary?.counts?.discovered || 0
  );

  const viewportHeight = UI.resultsMain.clientHeight || 420;
  const scrollTop = UI.resultsMain.scrollTop || 0;

  const targetWin = computeVirtualWindow({
    totalItems: Math.max(estimatedTotal, 1),
    columns: COLUMNS,
    rowHeight: ROW_HEIGHT,
    gap: GRID_GAP,
    scrollTop,
    viewportHeight,
    overscanRows: OVERSCAN_ROWS
  });

  // Skip IPC if the visible row range hasn't changed and this wasn't a forced refresh
  if (
    !force &&
    targetWin.startIndex === panelState.windowStartIndex &&
    targetWin.endIndex === panelState.windowEndIndex
  ) {
    return;
  }

  const reqSeq = ++panelState.windowRequestSeq;
  const res = await chrome.runtime.sendMessage({
    type: 'GET_VIRTUAL_WINDOW',
    contentType: panelState.filterType,
    query: panelState.searchQuery,
    thumbFilter: panelState.thumbFilter,
    startIndex: targetWin.startIndex,
    endIndex: targetWin.endIndex
  }).catch(() => null);

  if (!res?.ok || reqSeq !== panelState.windowRequestSeq) return;

  panelState.totalFiltered = res.totalFiltered;
  panelState.filteredQualityStats = res.qualityStats || null;

  if (res.totalFiltered === 0) {
    UI.virtualViewport.classList.add('hidden');
    UI.virtualStatusBar.classList.add('hidden');
    UI.emptyPlaceholder.classList.remove('hidden');
    panelState.mountedCards.clear();
    UI.thumbGrid.replaceChildren();
    panelState.visibleItems = [];
    panelState.windowStartIndex = -1;
    panelState.windowEndIndex = -1;

    const totalDiscovered = panelState.summary?.counts?.discovered || 0;
    if (totalDiscovered > 0) {
      UI.emptyTitle.textContent = 'No thumbnails match this filter';
      UI.emptySubtext.textContent = 'Try clearing the search box or switching status/content-type filters.';
    } else {
      UI.emptyTitle.textContent = 'No thumbnails collected yet';
      UI.emptySubtext.textContent = 'Open any YouTube channel and press Scan Entire Channel to extract all available thumbnails.';
    }
    UI.selectionSummary.textContent = '0 matching';
    renderExportFooter();
    return;
  }

  // Recompute exact geometry against the authoritative totalFiltered count
  const exactWin = computeVirtualWindow({
    totalItems: res.totalFiltered,
    columns: COLUMNS,
    rowHeight: ROW_HEIGHT,
    gap: GRID_GAP,
    scrollTop,
    viewportHeight,
    overscanRows: OVERSCAN_ROWS
  });

  UI.emptyPlaceholder.classList.add('hidden');
  UI.virtualViewport.classList.remove('hidden');
  UI.virtualStatusBar.classList.remove('hidden');

  UI.virtualViewport.style.height = `${exactWin.totalHeight}px`;
  UI.thumbGrid.style.transform = `translateY(${exactWin.offsetY}px)`;

  panelState.windowStartIndex = res.startIndex;
  panelState.windowEndIndex = res.endIndex;
  panelState.visibleItems = res.items;

  reconcileMountedCards(res.items);

  UI.selectionSummary.textContent = `${res.selectedInFilter.toLocaleString()} of ${res.totalFiltered.toLocaleString()} selected`;
  const shownStart = res.items.length > 0 ? res.startIndex + 1 : 0;
  const shownEnd = res.items.length > 0 ? res.startIndex + res.items.length : 0;
  UI.windowIndicator.textContent = `Showing ${shownStart.toLocaleString()}–${shownEnd.toLocaleString()} of ${res.totalFiltered.toLocaleString()} (${panelState.mountedCards.size} in DOM)`;

  renderExportFooter();
  renderPerfTelemetry();
}

/**
 * Keyed DOM reconciliation: reuses existing card DOM nodes by videoId so live scan batches
 * NEVER destroy or flicker already-mounted <img> elements!
 */
function reconcileMountedCards(items) {
  const nextIds = new Set(items.map((i) => i.id));

  // Unmount cards that scrolled outside the overscan window
  for (const [id, el] of panelState.mountedCards.entries()) {
    if (!nextIds.has(id)) {
      el.remove();
      panelState.mountedCards.delete(id);
    }
  }

  // Mount or patch cards in exact visual order
  items.forEach((item, idx) => {
    let card = panelState.mountedCards.get(item.id);
    if (!card) {
      card = createCardElement(item);
      panelState.mountedCards.set(item.id, card);
    } else {
      patchCardElement(card, item);
    }
    card.dataset.filteredIndex = String(item.filteredIndex);

    const expectedSibling = UI.thumbGrid.children[idx];
    if (expectedSibling !== card) {
      UI.thumbGrid.insertBefore(card, expectedSibling || null);
    }
  });
}

function createCardElement(item) {
  const card = document.createElement('div');
  card.className = `thumb-card${item.selected ? ' selected' : ''}`;
  card.dataset.id = item.id;
  card.dataset.filteredIndex = String(item.filteredIndex);
  card.dataset.dragUrl = item.qualityEval?.url || item.resolvedUrl || item.previewUrl || `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`;
  card.setAttribute('role', 'checkbox');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-checked', String(Boolean(item.selected)));
  const qualityNote = item.qualityEval?.label ? ` · ${item.qualityEval.label}` : '';
  card.setAttribute('aria-label', `${item.title}${qualityNote}`);
  card.title = `${item.title} (${item.id})${qualityNote}`;

  const media = document.createElement('div');
  media.className = 'thumb-media';

  if (item.thumbStatus === THUMB_STATUS.UNAVAILABLE) {
    const badge = document.createElement('div');
    badge.className = 'thumb-unavailable-badge';
    badge.textContent = 'Unavailable';
    media.appendChild(badge);
  } else {
    const img = document.createElement('img');
    img.src = item.previewUrl;
    img.alt = item.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = true;

    img.addEventListener('dragstart', (e) => {
      if (!e.dataTransfer) return;
      const dragUrl = card.dataset.dragUrl || img.src;
      const fname = buildSingleThumbnailFilename(item.title, item.id, 'jpg', {
        width: item.qualityEval?.width || item.width,
        height: item.qualityEval?.height || item.height
      });
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('text/uri-list', dragUrl);
      e.dataTransfer.setData('text/plain', dragUrl);
      e.dataTransfer.setData('DownloadURL', `image/jpeg:${fname}:${dragUrl}`);
    });

    img.addEventListener('load', () => {
      if (img.naturalWidth <= 120) {
        handleImageFallback(img, media, item);
      } else if (item.thumbStatus === THUMB_STATUS.PENDING) {
        item.thumbStatus = THUMB_STATUS.LOADED;
        chrome.runtime.sendMessage({
          type: 'REPORT_THUMB_STATUS',
          videoId: item.id,
          thumbStatus: THUMB_STATUS.LOADED,
          previewUrl: img.src
        }).catch(() => {});
      }
    });

    img.addEventListener('error', () => {
      handleImageFallback(img, media, item);
    });

    media.appendChild(img);
  }

  const check = document.createElement('span');
  check.className = 'thumb-check';
  check.setAttribute('aria-hidden', 'true');
  check.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  media.appendChild(check);

  if (item.contentType === 'shorts' || item.contentType === 'streams') {
    const pill = document.createElement('span');
    pill.className = 'thumb-type-pill';
    pill.textContent = item.contentType === 'shorts' ? 'Short' : 'Live';
    media.appendChild(pill);
  }

  const qualityPill = document.createElement('span');
  qualityPill.className = 'thumb-quality-pill hidden';
  applyQualityBadgeToElement(qualityPill, item.qualityEval);
  media.appendChild(qualityPill);

  const caption = document.createElement('div');
  caption.className = 'thumb-caption';
  caption.textContent = item.title;

  card.appendChild(media);
  card.appendChild(caption);

  card.addEventListener('click', (e) => handleCardClick(e, item.id, card));
  card.addEventListener('keydown', (e) => handleCardKeydown(e, item.id, card));
  return card;
}

function patchCardElement(card, item) {
  const sel = Boolean(item.selected);
  card.classList.toggle('selected', sel);
  card.setAttribute('aria-checked', String(sel));
  if (item.qualityEval?.url || item.resolvedUrl) {
    card.dataset.dragUrl = item.qualityEval?.url || item.resolvedUrl;
  }
  const qualityNote = item.qualityEval?.label ? ` · ${item.qualityEval.label}` : '';
  card.setAttribute('aria-label', `${item.title}${qualityNote}`);
  card.title = `${item.title} (${item.id})${qualityNote}`;
  const qualityPill = card.querySelector('.thumb-quality-pill');
  applyQualityBadgeToElement(qualityPill, item.qualityEval);
  const caption = card.querySelector('.thumb-caption');
  if (caption && caption.textContent !== item.title) {
    caption.textContent = item.title;
  }
}

function applyQualityBadgeToElement(badgeEl, qualityEval) {
  if (!badgeEl) return;
  badgeEl.classList.remove('hidden', 'is-fallback', 'is-missing');

  if (!qualityEval || qualityEval.pending) {
    badgeEl.classList.add('hidden');
    return;
  }

  if (qualityEval.ok && qualityEval.badge) {
    badgeEl.textContent = qualityEval.usedFallback ? `↳ ${qualityEval.badge}` : qualityEval.badge;
    if (qualityEval.usedFallback) {
      badgeEl.classList.add('is-fallback');
      badgeEl.title = `${qualityEval.fallbackReason || 'Fallback'} — using ${qualityEval.label}`;
    } else {
      badgeEl.title = qualityEval.label;
    }
  } else {
    badgeEl.textContent = qualityEval.badge || 'Unavailable';
    badgeEl.classList.add('is-missing');
    badgeEl.title = qualityEval.label || 'Unavailable';
  }
}

function handleImageFallback(img, media, item) {
  if (!img.dataset.triedFallback && item.fallbackPreviewUrl && img.src !== item.fallbackPreviewUrl) {
    img.dataset.triedFallback = '1';
    img.src = item.fallbackPreviewUrl;
    return;
  }
  item.thumbStatus = THUMB_STATUS.UNAVAILABLE;
  img.remove();
  if (!media.querySelector('.thumb-unavailable-badge')) {
    const badge = document.createElement('div');
    badge.className = 'thumb-unavailable-badge';
    badge.textContent = 'Unavailable';
    media.appendChild(badge);
  }
  chrome.runtime.sendMessage({
    type: 'REPORT_THUMB_STATUS',
    videoId: item.id,
    thumbStatus: THUMB_STATUS.UNAVAILABLE
  }).catch(() => {});
}

function updateMountedCardInPlace(videoId, thumbStatus, previewUrl, qualityEval = null) {
  const card = panelState.mountedCards.get(videoId);
  if (!card) return;
  const media = card.querySelector('.thumb-media');
  if (!media) return;

  if (thumbStatus === THUMB_STATUS.UNAVAILABLE) {
    const img = media.querySelector('img');
    if (img) img.remove();
    if (!media.querySelector('.thumb-unavailable-badge')) {
      const badge = document.createElement('div');
      badge.className = 'thumb-unavailable-badge';
      badge.textContent = 'Unavailable';
      media.appendChild(badge);
    }
  } else if (thumbStatus === THUMB_STATUS.LOADED && previewUrl) {
    const img = media.querySelector('img');
    if (img && img.src !== previewUrl) {
      img.src = previewUrl;
    }
  }

  if (qualityEval) {
    if (qualityEval.url) card.dataset.dragUrl = qualityEval.url;
    const qualityPill = media.querySelector('.thumb-quality-pill');
    applyQualityBadgeToElement(qualityPill, qualityEval);
  }
}

async function focusVirtualCardByIndex(targetIndex) {
  const existing = UI.thumbGrid.querySelector(`.thumb-card[data-filtered-index="${targetIndex}"]`);
  if (existing) {
    existing.focus();
    existing.scrollIntoView({ block: 'nearest' });
    return;
  }
  const targetRow = Math.floor(targetIndex / COLUMNS);
  const targetTop = targetRow * (ROW_HEIGHT + GRID_GAP);
  UI.resultsMain.scrollTop = Math.max(0, targetTop - Math.floor((UI.resultsMain.clientHeight || 360) / 3));
  await syncVirtualWindow({ force: true });
  const mounted = UI.thumbGrid.querySelector(`.thumb-card[data-filtered-index="${targetIndex}"]`);
  if (mounted) mounted.focus();
}

async function handleCardKeydown(event, videoId, cardEl) {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    await handleCardClick(event, videoId, cardEl);
    return;
  }
  const currentIdx = Number.parseInt(cardEl.dataset.filteredIndex, 10);
  if (!Number.isFinite(currentIdx)) return;

  const targetIdx = computeGridArrowTarget(currentIdx, event.key, panelState.totalFiltered, COLUMNS);
  if (targetIdx !== null && targetIdx !== currentIdx) {
    event.preventDefault();
    await focusVirtualCardByIndex(targetIdx);
  }
}

async function handleCardClick(event, videoId, cardEl) {
  const filteredIdx = Number.parseInt(cardEl.dataset.filteredIndex, 10);

  // Shift+Click range selection works seamlessly across virtualized windows via background!
  if (
    event.shiftKey &&
    panelState.lastClickedFilteredIndex !== null &&
    Number.isFinite(filteredIdx) &&
    panelState.lastClickedFilteredIndex !== filteredIdx
  ) {
    const targetSelected = !cardEl.classList.contains('selected');
    const res = await chrome.runtime.sendMessage({
      type: 'SET_SELECTION_BATCH',
      scope: 'range',
      contentType: panelState.filterType,
      query: panelState.searchQuery,
      thumbFilter: panelState.thumbFilter,
      startIndex: panelState.lastClickedFilteredIndex,
      endIndex: filteredIdx,
      selected: targetSelected
    });
    panelState.lastClickedFilteredIndex = filteredIdx;
    await syncVirtualWindow({ force: true });
    if (res?.ok) announce(`Updated range selection. ${res.selectedCount} thumbnails selected.`);
    return;
  }

  panelState.lastClickedFilteredIndex = Number.isFinite(filteredIdx) ? filteredIdx : null;
  const res = await chrome.runtime.sendMessage({ type: 'TOGGLE_SELECTION', videoId }).catch(() => null);
  if (res?.ok) {
    cardEl.classList.toggle('selected', res.selected);
    cardEl.setAttribute('aria-checked', String(res.selected));
  }
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
