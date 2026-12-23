// Popup controller for ThumbBatch.
// Supports Single Video mode (multi-variant probing, live preview, quality & format selectors, byte caching),
// Channel Launcher handoff to the persistent Side Panel, and Quick Visible Bulk mode with quality/format controls.

import { isYouTubeUrl, extractVideoId, parseChannelUrl } from './lib/youtube.js';
import { buildSingleThumbnailFilename, escapeHtml } from './lib/filename.js';
import { computeGridArrowTarget } from './lib/grid-keyboard.js';
import {
  QUALITY_PRESETS,
  QUALITY_PRESET_CONFIG,
  ThumbnailProbeCache,
  probeAllVariants,
  probeVideoVariantSummary,
  selectVariantFromProbed,
  fetchAndVerifyVariant,
  formatResolutionLabel,
  formatCompactBadge
} from './lib/thumbnail-resolver.js';
import { runAdaptivePool } from './lib/concurrency.js';
import {
  OUTPUT_FORMATS,
  OUTPUT_FORMAT_META,
  convertImageToFormat
} from './lib/image-format.js';
import { SCAN_STATUS } from './lib/scan-state.js';

const COPY_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;

const UI = {
  logoWrap: document.querySelector('.logo-wrap'),
  loading: document.getElementById('loading-state'),
  error: document.getElementById('error-state'),
  single: document.getElementById('single-ui'),
  channel: document.getElementById('channel-ui'),
  bulk: document.getElementById('bulk-ui'),
  bulkFooter: document.getElementById('bulk-footer'),

  activeScanBanner: document.getElementById('active-scan-banner'),
  bannerTitle: document.getElementById('banner-title'),
  bannerSubtitle: document.getElementById('banner-subtitle'),
  btnOpenPanelBanner: document.getElementById('btn-open-panel-banner'),

  singleImg: document.getElementById('single-image'),
  resBadge: document.getElementById('resolution-badge'),
  singleFallbackBadge: document.getElementById('single-fallback-badge'),
  singleUnavailableOverlay: document.getElementById('single-unavailable-overlay'),
  singleUnavailableText: document.getElementById('single-unavailable-text'),
  singleQualitySelect: document.getElementById('single-quality-select'),
  singleFormatSelect: document.getElementById('single-format-select'),
  singleFallbackToggle: document.getElementById('single-fallback-toggle'),
  singleFallbackLabel: document.getElementById('single-fallback-label'),
  singleSizeHint: document.getElementById('single-size-hint'),
  singleAvailabilitySummary: document.getElementById('single-availability-summary'),
  btnDownload: document.getElementById('btn-download'),
  btnCopy: document.getElementById('btn-copy'),

  popupChannelName: document.getElementById('popup-channel-name'),
  popupChannelSub: document.getElementById('popup-channel-sub'),
  channelTargetBtns: Array.from(document.querySelectorAll('.ch-target')),
  btnScanEntireChannel: document.getElementById('btn-scan-entire-channel'),
  btnQuickVisible: document.getElementById('btn-quick-visible'),

  bulkGrid: document.getElementById('bulk-grid'),
  bulkQualitySelect: document.getElementById('bulk-quality-select'),
  bulkFormatSelect: document.getElementById('bulk-format-select'),
  bulkFallbackToggle: document.getElementById('bulk-fallback-toggle'),
  bulkFallbackCount: document.getElementById('bulk-fallback-count'),
  btnDownloadAll: document.getElementById('btn-download-all'),
  btnDownloadAllText: document.getElementById('btn-download-all-text'),
  bulkProgressWrap: document.getElementById('bulk-progress-wrap'),
  bulkProgressFill: document.getElementById('bulk-progress-fill'),
  bulkTitle: document.getElementById('bulk-title'),
  bulkHeaderControls: document.getElementById('bulk-header-controls'),
  btnSelectAll: document.getElementById('btn-select-all'),
  btnDeselectAll: document.getElementById('btn-deselect-all'),
  btnSwitchToPanel: document.getElementById('btn-switch-to-panel'),
  bulkEmpty: document.getElementById('bulk-empty'),
  srAnnouncer: document.getElementById('sr-announcer')
};

const singleProbeCache = new ThumbnailProbeCache({ maxBytes: 12 * 1024 * 1024 });

const currentState = {
  mode: 'loading',
  tabId: null,
  windowId: null,
  videoId: null,
  videoTitle: null,
  videoUrl: null,
  probedInventory: null, // { variants, available, unavailable, best }
  activeSelection: null, // { ok, selected, usedFallback, fallbackReason, reason }
  previewObjectUrl: null,

  // Session-consistent preferences (hydrated from background)
  qualityPreset: QUALITY_PRESETS.BEST,
  allowFallback: true,
  outputFormat: OUTPUT_FORMATS.ORIGINAL,

  isDownloading: false,
  isCopying: false,
  selectedChannelTarget: 'videos',
  bulkItems: [],
  bulkProbes: new Map(), // videoId -> variants map (for quick visible quality badges)
  selectedIds: new Set(),
  lastBulkClickedIndex: null,
  bulkTitle: ''
};

function announce(message) {
  if (!UI.srAnnouncer || !message) return;
  UI.srAnnouncer.textContent = '';
  requestAnimationFrame(() => {
    UI.srAnnouncer.textContent = message;
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupListeners();
  init();
});

window.addEventListener('unload', () => {
  if (currentState.previewObjectUrl) {
    URL.revokeObjectURL(currentState.previewObjectUrl);
    currentState.previewObjectUrl = null;
  }
});

async function init() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || tabs.length === 0) throw new Error('No active tab.');

    const currentTab = tabs[0];
    currentState.tabId = currentTab.id;
    currentState.windowId = currentTab.windowId;

    // Hydrate session quality/format preferences and background scan banner
    await hydrateSessionStateAndBanner();

    const url = currentTab.url || '';
    const videoId = extractVideoId(url);

    if (videoId) {
      currentState.mode = 'single';
      currentState.videoId = videoId;
      currentState.videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const cleanTitle = currentTab.title ? currentTab.title.replace(/ - YouTube$/, '').trim() : 'YouTube_Thumbnail';
      currentState.videoTitle = cleanTitle || 'YouTube_Thumbnail';
      await renderSingleVideo();
      return;
    }

    if (isYouTubeUrl(url)) {
      const channelInfo = parseChannelUrl(url);
      if (channelInfo.isChannel) {
        currentState.mode = 'channel';
        const cleanName = (currentTab.title || '').replace(/ - YouTube$/, '').trim() || channelInfo.handle || 'YouTube Channel';
        UI.popupChannelName.textContent = cleanName;
        if (channelInfo.tab === 'videos' || channelInfo.tab === 'shorts' || channelInfo.tab === 'streams') {
          setChannelTarget(channelInfo.tab);
        } else {
          setChannelTarget('videos');
        }
        setView('channel');
        return;
      }

      currentState.mode = 'bulk';
      await renderBulkVideos(currentTab.id);
      return;
    }

    showError('Not a YouTube page.', 'Navigate to a YouTube video, channel, search, or playlist.');
  } catch (err) {
    showError('Unable to read this tab.', err?.message || 'Unexpected error.');
  }
}

async function hydrateSessionStateAndBanner() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_STATE' }).catch(() => null);
  if (!res?.ok) return;

  if (res.settings) {
    currentState.qualityPreset = res.settings.qualityPreset || QUALITY_PRESETS.BEST;
    currentState.allowFallback = res.settings.allowFallback !== undefined ? Boolean(res.settings.allowFallback) : true;
    currentState.outputFormat = res.settings.outputFormat || OUTPUT_FORMATS.ORIGINAL;
    syncPreferenceControls();
  }

  const s = res.summary;
  if (!s) return;

  const isActive =
    s.status === SCAN_STATUS.SCANNING ||
    s.status === SCAN_STATUS.STARTING ||
    s.status === SCAN_STATUS.SWITCHING_TAB ||
    s.status === SCAN_STATUS.PAUSED ||
    s.status === SCAN_STATUS.LIMIT_REACHED;

  if (isActive || s.counts.discovered > 0) {
    UI.bannerTitle.textContent = isActive
      ? `Scanning ${s.channelName}...`
      : `${s.channelName}`;
    UI.bannerSubtitle.textContent = `${s.counts.discovered.toLocaleString()} discovered · ${s.counts.loaded.toLocaleString()} loaded`;
    UI.activeScanBanner.classList.remove('hidden');
  }
}

function syncPreferenceControls() {
  UI.singleQualitySelect.value = currentState.qualityPreset;
  UI.singleFormatSelect.value = currentState.outputFormat;
  UI.singleFallbackToggle.checked = currentState.allowFallback;

  UI.bulkQualitySelect.value = currentState.qualityPreset;
  UI.bulkFormatSelect.value = currentState.outputFormat;
  UI.bulkFallbackToggle.checked = currentState.allowFallback;

  const isBest = currentState.qualityPreset === QUALITY_PRESETS.BEST;
  UI.singleFallbackToggle.disabled = isBest;
  UI.singleFallbackLabel.classList.toggle('is-muted', isBest);
  UI.bulkFallbackToggle.disabled = isBest;
}

async function persistPreferences(patch) {
  Object.assign(currentState, patch);
  syncPreferenceControls();
  await chrome.runtime.sendMessage({
    type: 'UPDATE_SETTINGS',
    qualityPreset: currentState.qualityPreset,
    allowFallback: currentState.allowFallback,
    outputFormat: currentState.outputFormat
  }).catch(() => {});
}

function openSidePanelSynchronously(startScanPayload = null) {
  const winId = currentState.windowId;
  const openPromise =
    chrome.sidePanel?.open && winId != null
      ? chrome.sidePanel.open({ windowId: winId })
      : Promise.resolve();

  if (startScanPayload) {
    chrome.runtime.sendMessage(startScanPayload).catch(() => {});
  }

  openPromise
    .then(() => window.close())
    .catch(() => {
      showError('Could not open Side Panel.', 'Try opening the ThumbBatch Side Panel from Chrome’s side panel button.');
    });
}

function setChannelTarget(target) {
  currentState.selectedChannelTarget = target;
  UI.channelTargetBtns.forEach((btn) => {
    const active = btn.dataset.target === target;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function setupListeners() {
  UI.btnDownload.addEventListener('click', downloadSingle);
  UI.btnCopy.addEventListener('click', copySingle);
  UI.btnDownloadAll.addEventListener('click', downloadBulk);
  UI.btnSelectAll.addEventListener('click', () => setAllSelection(true));
  UI.btnDeselectAll.addEventListener('click', () => setAllSelection(false));

  // Single Video drag-and-drop support (drag directly to desktop, Figma, Canva, etc.)
  UI.singleImg.draggable = true;
  UI.singleImg.addEventListener('dragstart', (e) => {
    const chosen = currentState.activeSelection?.selected;
    if (!chosen?.url || !e.dataTransfer) return;
    const ext = chosen.format || 'jpg';
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const fname = buildSingleThumbnailFilename(currentState.videoTitle, currentState.videoId, ext, {
      width: chosen.width,
      height: chosen.height
    });
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/uri-list', chosen.url);
    e.dataTransfer.setData('text/plain', chosen.url);
    e.dataTransfer.setData('DownloadURL', `${mime}:${fname}:${chosen.url}`);
  });

  // Single Video quality & format controls
  UI.singleQualitySelect.addEventListener('change', async () => {
    await persistPreferences({ qualityPreset: UI.singleQualitySelect.value });
    applySingleQualitySelection();
  });

  UI.singleFormatSelect.addEventListener('change', async () => {
    await persistPreferences({ outputFormat: UI.singleFormatSelect.value });
    updateSingleDownloadLabel();
  });

  UI.singleFallbackToggle.addEventListener('change', async () => {
    await persistPreferences({ allowFallback: UI.singleFallbackToggle.checked });
    applySingleQualitySelection();
  });

  // Bulk Quick Mode quality & format controls
  UI.bulkQualitySelect.addEventListener('change', async () => {
    await persistPreferences({ qualityPreset: UI.bulkQualitySelect.value });
    refreshQuickBulkQualityBadges();
    updateBulkUI();
  });

  UI.bulkFormatSelect.addEventListener('change', async () => {
    await persistPreferences({ outputFormat: UI.bulkFormatSelect.value });
    updateBulkUI();
  });

  UI.bulkFallbackToggle.addEventListener('change', async () => {
    await persistPreferences({ allowFallback: UI.bulkFallbackToggle.checked });
    refreshQuickBulkQualityBadges();
    updateBulkUI();
  });

  UI.channelTargetBtns.forEach((btn) => {
    btn.addEventListener('click', () => setChannelTarget(btn.dataset.target));
  });

  UI.btnScanEntireChannel.addEventListener('click', () => {
    openSidePanelSynchronously({
      type: 'START_CHANNEL_SCAN',
      tabId: currentState.tabId,
      windowId: currentState.windowId,
      scanMode: currentState.selectedChannelTarget
    });
  });

  UI.btnOpenPanelBanner.addEventListener('click', () => {
    openSidePanelSynchronously(null);
  });

  UI.btnSwitchToPanel.addEventListener('click', () => {
    openSidePanelSynchronously({
      type: 'START_CHANNEL_SCAN',
      tabId: currentState.tabId,
      windowId: currentState.windowId,
      scanMode: 'page'
    });
  });

  UI.btnQuickVisible.addEventListener('click', async () => {
    if (currentState.tabId != null) {
      currentState.mode = 'bulk';
      await renderBulkVideos(currentState.tabId);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (currentState.mode !== 'single') return;

    if (e.key === 'Enter') {
      const tag = document.activeElement?.tagName;
      if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT') return;
      e.preventDefault();
      downloadSingle();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      copySingle();
    }
  });
}

function setView(viewName) {
  UI.loading.classList.add('hidden');
  UI.error.classList.add('hidden');
  UI.single.classList.add('hidden');
  UI.channel.classList.add('hidden');
  UI.bulk.classList.add('hidden');
  UI.bulkFooter.classList.add('hidden');
  UI.logoWrap.classList.remove('hidden');
  UI.bulkHeaderControls.classList.add('hidden');

  if (viewName === 'single') {
    UI.single.classList.remove('hidden');
  } else if (viewName === 'channel') {
    UI.channel.classList.remove('hidden');
  } else if (viewName === 'bulk') {
    UI.bulk.classList.remove('hidden');
    UI.bulkFooter.classList.remove('hidden');
    UI.logoWrap.classList.add('hidden');
    UI.bulkHeaderControls.classList.remove('hidden');
  } else if (viewName === 'loading') {
    UI.loading.classList.remove('hidden');
  } else if (viewName === 'error') {
    UI.error.classList.remove('hidden');
  }
}

function showError(title, subtext) {
  setView('error');
  document.getElementById('error-text').textContent = title;
  document.getElementById('error-subtext').textContent = subtext;
}

// --- SINGLE VIDEO LOGIC (Multi-Variant Probe + Live Preview + Format Conversion) ---

async function renderSingleVideo() {
  UI.btnDownload.disabled = true;
  UI.btnCopy.disabled = true;
  UI.singleQualitySelect.disabled = true;
  UI.singleFormatSelect.disabled = true;
  UI.resBadge.textContent = 'Checking qualities...';
  UI.singleAvailabilitySummary.textContent = 'Probing YouTube thumbnail variants...';
  setView('single');

  // Probe all 4 variants concurrently & cache full verified bytes for zero-fetch switching/download/copy
  const inventory = await probeAllVariants(currentState.videoId, {
    keepBytes: true,
    timeoutMs: 5000,
    cache: singleProbeCache
  });

  if (!inventory.best) {
    showError('Thumbnail unavailable.', 'This video might be deleted, private, or offline.');
    return;
  }

  currentState.probedInventory = inventory;
  UI.singleQualitySelect.disabled = false;
  UI.singleFormatSelect.disabled = false;

  annotateSingleQualityDropdown(inventory);
  renderAvailabilitySummary(inventory);
  applySingleQualitySelection();
  UI.btnDownload.focus();
}

function annotateSingleQualityDropdown(inventory) {
  const v = inventory.variants;
  const labelFor = (presetId) => {
    const cfg = QUALITY_PRESET_CONFIG[presetId];
    const strictCheck = selectVariantFromProbed(v, { qualityPreset: presetId, allowFallback: false });
    if (strictCheck.ok && strictCheck.selected) {
      return `${cfg.shortLabel} (${strictCheck.selected.width}×${strictCheck.selected.height})`;
    }
    return `${cfg.shortLabel} (Unavailable)`;
  };

  for (const opt of UI.singleQualitySelect.options) {
    if (opt.value === QUALITY_PRESETS.BEST) {
      opt.textContent = `Best Available (${inventory.best.width}×${inventory.best.height})`;
    } else {
      opt.textContent = labelFor(opt.value);
    }
  }

  // Update "Original" format option label with detected source format (e.g., Original (JPG))
  const origOpt = UI.singleFormatSelect.querySelector('option[value="original"]');
  if (origOpt && inventory.best?.format) {
    origOpt.textContent = `Original (${inventory.best.format.toUpperCase()})`;
  }
}

function renderAvailabilitySummary(inventory) {
  const availStr = inventory.available.map((a) => `${a.width}×${a.height}`).join(' · ');
  const unavailNames = inventory.unavailable.map((u) => u.variant.replace('default', ''));
  const unavailStr = unavailNames.length > 0 ? ` · Missing: ${unavailNames.join(', ')}` : '';
  UI.singleAvailabilitySummary.textContent = `Available: ${availStr}${unavailStr}`;
}

function applySingleQualitySelection() {
  if (!currentState.probedInventory) return;

  const selection = selectVariantFromProbed(currentState.probedInventory.variants, {
    qualityPreset: currentState.qualityPreset,
    allowFallback: currentState.allowFallback
  });
  currentState.activeSelection = selection;

  if (currentState.previewObjectUrl) {
    URL.revokeObjectURL(currentState.previewObjectUrl);
    currentState.previewObjectUrl = null;
  }

  if (!selection.ok || !selection.selected) {
    UI.singleUnavailableOverlay.classList.remove('hidden');
    const cfg = QUALITY_PRESET_CONFIG[currentState.qualityPreset] || QUALITY_PRESET_CONFIG.best;
    UI.singleUnavailableText.textContent = `${cfg.shortLabel} unavailable for this video. Enable fallback or choose another quality.`;
    UI.resBadge.textContent = 'Unavailable';
    UI.singleFallbackBadge.classList.add('hidden');
    UI.singleSizeHint.textContent = '';
    UI.btnDownload.disabled = true;
    UI.btnCopy.disabled = true;
    updateSingleDownloadLabel();
    return;
  }

  const chosen = selection.selected;
  UI.singleUnavailableOverlay.classList.add('hidden');

  if (chosen.blob) {
    const objUrl = URL.createObjectURL(chosen.blob);
    currentState.previewObjectUrl = objUrl;
    UI.singleImg.style.opacity = '0';
    UI.singleImg.onload = () => { UI.singleImg.style.opacity = '1'; };
    UI.singleImg.src = objUrl;
  } else {
    UI.singleImg.src = chosen.url;
  }

  UI.singleImg.alt = `${currentState.videoTitle} thumbnail (${chosen.width}×${chosen.height})`;
  UI.resBadge.textContent = formatResolutionLabel(chosen.variant, chosen.width, chosen.height);
  if (selection.usedFallback) {
    UI.singleFallbackBadge.textContent = `Fallback · ${chosen.variant.replace('default', '')}`;
    UI.singleFallbackBadge.classList.remove('hidden');
  } else {
    UI.singleFallbackBadge.classList.add('hidden');
  }

  UI.singleSizeHint.textContent = chosen.byteLength ? formatBytes(chosen.byteLength) : '';
  UI.btnDownload.disabled = false;
  UI.btnCopy.disabled = false;
  updateSingleDownloadLabel();
}

function updateSingleDownloadLabel() {
  const sel = currentState.activeSelection;
  if (!sel || !sel.ok || !sel.selected) {
    UI.btnDownload.textContent = 'Quality Unavailable';
    return;
  }
  const fmtMeta = OUTPUT_FORMAT_META[currentState.outputFormat] || OUTPUT_FORMAT_META.original;
  const fmtTag = currentState.outputFormat === OUTPUT_FORMATS.ORIGINAL
    ? (sel.selected.format || 'jpg').toUpperCase()
    : fmtMeta.shortLabel;
  UI.btnDownload.textContent = `Download ${sel.selected.width}×${sel.selected.height} ${fmtTag}`;
}

async function prepareSingleOutputAsset(chosen, outputFormat) {
  // Reuse cached bytes directly; only query native vi_webp if user specifically selected WebP
  if (outputFormat === OUTPUT_FORMATS.WEBP) {
    const nativeWebp = await fetchAndVerifyVariant(currentState.videoId, chosen.variant, {
      formatPath: 'vi_webp',
      timeoutMs: 4500,
      rangeProbeOnly: false,
      keepBytes: true
    });
    if (
      nativeWebp.ok &&
      nativeWebp.bytes &&
      nativeWebp.format === 'webp' &&
      nativeWebp.width >= chosen.width &&
      nativeWebp.height >= chosen.height
    ) {
      return {
        bytes: nativeWebp.bytes,
        blob: nativeWebp.blob,
        url: nativeWebp.url,
        format: 'webp',
        ext: 'webp',
        width: nativeWebp.width,
        height: nativeWebp.height,
        useDirectUrl: true
      };
    }
  }

  const converted = await convertImageToFormat(chosen.bytes, outputFormat, {
    sourceBlob: chosen.blob
  });

  return {
    ...converted,
    url: chosen.url,
    useDirectUrl: !converted.converted && (outputFormat === OUTPUT_FORMATS.ORIGINAL || outputFormat === chosen.format)
  };
}

function waitForChromeDownloadCompletion(downloadId, blobUrlToRevoke = null) {
  return new Promise((resolve) => {
    const onChanged = (delta) => {
      if (delta.id !== downloadId) return;
      const st = delta.state?.current;
      if (st === 'complete' || st === 'interrupted') {
        chrome.downloads.onChanged.removeListener(onChanged);
        if (blobUrlToRevoke) URL.revokeObjectURL(blobUrlToRevoke);
        resolve({ state: st, error: delta.error?.current || null });
      }
    };
    chrome.downloads.onChanged.addListener(onChanged);
  });
}

async function downloadSingle() {
  const sel = currentState.activeSelection;
  if (!sel?.ok || !sel.selected || currentState.isDownloading) return;

  currentState.isDownloading = true;
  UI.btnDownload.disabled = true;
  UI.btnDownload.classList.remove('success');
  UI.btnDownload.textContent = 'Preparing...';

  let blobUrl = null;
  try {
    const chosen = sel.selected;
    const output = await prepareSingleOutputAsset(chosen, currentState.outputFormat);
    const filename = buildSingleThumbnailFilename(
      currentState.videoTitle,
      currentState.videoId,
      output.ext,
      { width: output.width, height: output.height }
    );

    const targetUrl = output.useDirectUrl ? output.url : (blobUrl = URL.createObjectURL(output.blob));
    UI.btnDownload.textContent = 'Downloading...';

    const downloadId = await new Promise((resolve) => {
      chrome.downloads.download({ url: targetUrl, filename }, (id) => {
        if (chrome.runtime.lastError || id == null) {
          resolve({ error: chrome.runtime.lastError?.message || 'Download failed' });
        } else {
          resolve({ id });
        }
      });
    });

    if (!downloadId.id && downloadId.id !== 0) {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      currentState.isDownloading = false;
      UI.btnDownload.disabled = false;
      UI.btnDownload.textContent = 'Download failed';
      announce('Download failed.');
      setTimeout(() => updateSingleDownloadLabel(), 2000);
      return;
    }

    // Never report success before Chrome confirms state === 'complete'
    const outcome = await waitForChromeDownloadCompletion(downloadId.id, blobUrl);
    blobUrl = null;

    if (outcome.state === 'complete') {
      UI.btnDownload.textContent = 'Download completed';
      UI.btnDownload.classList.add('success');
      announce('Download completed.');
      setTimeout(() => window.close(), 950);
    } else {
      currentState.isDownloading = false;
      UI.btnDownload.disabled = false;
      const msg = outcome.error === 'USER_CANCELED' ? 'Download cancelled' : 'Download failed';
      UI.btnDownload.textContent = msg;
      announce(`${msg}.`);
      setTimeout(() => updateSingleDownloadLabel(), 2000);
    }
  } catch (err) {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    currentState.isDownloading = false;
    UI.btnDownload.disabled = false;
    const msg = err?.message ? 'Conversion failed' : 'Download failed';
    UI.btnDownload.textContent = msg;
    announce(`${msg}.`);
    setTimeout(() => updateSingleDownloadLabel(), 2000);
  }
}

async function copySingle() {
  const sel = currentState.activeSelection;
  if (!sel?.ok || !sel.selected?.bytes || currentState.isCopying) return;

  currentState.isCopying = true;
  UI.btnCopy.disabled = true;

  try {
    const pngAsset = await convertImageToFormat(sel.selected.bytes, OUTPUT_FORMATS.PNG, {
      sourceBlob: sel.selected.blob
    });
    const textBlob = new Blob([currentState.videoUrl], { type: 'text/plain' });
    const htmlStr = `<a href="${escapeHtml(currentState.videoUrl)}">${escapeHtml(currentState.videoTitle)}</a>`;
    const htmlBlob = new Blob([htmlStr], { type: 'text/html' });

    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': pngAsset.blob,
        'text/plain': textBlob,
        'text/html': htmlBlob
      })
    ]);

    UI.btnCopy.classList.add('copy-success');
    announce('Thumbnail copied to clipboard.');
    setTimeout(() => window.close(), 1100);
  } catch {
    UI.btnCopy.classList.add('copy-error');
    UI.btnCopy.textContent = 'Err';
    announce('Could not copy thumbnail to clipboard.');
    setTimeout(() => {
      UI.btnCopy.classList.remove('copy-error');
      UI.btnCopy.innerHTML = COPY_ICON_SVG;
      UI.btnCopy.disabled = false;
      currentState.isCopying = false;
    }, 1800);
  }
}

// --- QUICK BULK VIDEO LOGIC (NO 50-VIDEO LIMIT + QUALITY/FORMAT CONTROLS) ---

async function renderBulkVideos(tabId) {
  setView('loading');

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      files: ['extractor.js']
    });

    const data = results?.[0]?.result;
    if (!data || !Array.isArray(data.items) || data.items.length === 0) {
      setView('bulk');
      UI.bulkEmpty.classList.remove('hidden');
      UI.bulkGrid.classList.add('hidden');
      UI.bulkHeaderControls.classList.add('hidden');
      UI.bulkFooter.classList.add('hidden');
      return;
    }

    currentState.bulkItems = data.items;
    currentState.bulkProbes.clear();
    currentState.selectedIds = new Set(data.items.map((i) => i.id));
    currentState.lastBulkClickedIndex = null;
    currentState.bulkTitle = data.pageTitle || 'YouTube';

    UI.bulkEmpty.classList.add('hidden');
    UI.bulkGrid.classList.remove('hidden');

    const frag = document.createDocumentFragment();
    currentState.bulkItems.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'grid-item selected';
      card.dataset.id = item.id;
      card.dataset.index = String(index);
      card.setAttribute('role', 'checkbox');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-checked', 'true');
      card.setAttribute('aria-label', `${item.title} (${item.id})`);
      card.title = item.title;

      const img = document.createElement('img');
      img.src = `https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`;
      img.alt = item.title;
      img.loading = 'lazy';
      img.draggable = true;
      img.addEventListener('error', () => {
        if (!img.dataset.fallback) {
          img.dataset.fallback = '1';
          img.src = `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`;
        }
      });
      img.addEventListener('dragstart', (e) => {
        if (!e.dataTransfer) return;
        const variants = currentState.bulkProbes.get(item.id);
        const sel = variants
          ? selectVariantFromProbed(variants, {
              qualityPreset: currentState.qualityPreset,
              allowFallback: currentState.allowFallback
            })
          : null;
        const dragUrl = sel?.ok && sel.selected?.url ? sel.selected.url : `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`;
        const fname = buildSingleThumbnailFilename(item.title, item.id, 'jpg', {
          width: sel?.selected?.width,
          height: sel?.selected?.height
        });
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/uri-list', dragUrl);
        e.dataTransfer.setData('text/plain', dragUrl);
        e.dataTransfer.setData('DownloadURL', `image/jpeg:${fname}:${dragUrl}`);
      });

      const overlay = document.createElement('div');
      overlay.className = 'check-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

      const resBadge = document.createElement('span');
      resBadge.className = 'grid-res-badge hidden';
      resBadge.dataset.badgeFor = item.id;

      card.appendChild(img);
      card.appendChild(overlay);
      card.appendChild(resBadge);
      card.addEventListener('click', (e) => toggleSelection(item.id, card, index, e.shiftKey));
      card.addEventListener('keydown', (e) => handleBulkCardKeydown(e, item.id, card, index));
      frag.appendChild(card);
    });

    UI.bulkGrid.replaceChildren(frag);
    updateBulkUI();
    setView('bulk');
    announce(`${currentState.bulkItems.length} thumbnails discovered on page.`);

    // Progressively probe visible quick-bulk items with Range probes to display honest per-card dimensions
    probeQuickBulkItemsInBackground(currentState.bulkItems);
  } catch (err) {
    showError('Could not scan page.', err?.message || 'Unable to inspect YouTube DOM.');
  }
}

async function probeQuickBulkItemsInBackground(items) {
  await runAdaptivePool(
    items,
    async (item) => {
      if (currentState.mode !== 'bulk') return { ok: false };
      const summary = await probeVideoVariantSummary(item.id, {
        qualityPreset: currentState.qualityPreset,
        rangeProbeOnly: true,
        keepBytes: false,
        knownVariants: currentState.bulkProbes.get(item.id) || null,
        timeoutMs: 4000
      });
      currentState.bulkProbes.set(item.id, summary.variants);
      updateQuickBulkCardBadge(item.id);
      return { ok: summary.ok };
    },
    {
      concurrency: 5,
      onItemDone: ({ completed }) => {
        if (completed % 5 === 0 || completed === items.length) {
          updateBulkUI();
        }
      }
    }
  );
}

function updateQuickBulkCardBadge(videoId) {
  const badge = UI.bulkGrid.querySelector(`.grid-res-badge[data-badge-for="${videoId}"]`);
  const variants = currentState.bulkProbes.get(videoId);
  if (!badge || !variants) return;

  const sel = selectVariantFromProbed(variants, {
    qualityPreset: currentState.qualityPreset,
    allowFallback: currentState.allowFallback
  });

  badge.classList.remove('hidden', 'is-fallback');
  if (sel.ok && sel.selected) {
    const compact = formatCompactBadge(sel.selected.width, sel.selected.height);
    badge.textContent = sel.usedFallback ? `↳ ${compact}` : compact;
    if (sel.usedFallback) badge.classList.add('is-fallback');
  } else {
    badge.textContent = sel.reason === 'preferred_quality_unavailable' ? 'No match' : 'Unavailable';
    badge.classList.add('is-fallback');
  }
}

function refreshQuickBulkQualityBadges() {
  for (const id of currentState.bulkProbes.keys()) {
    updateQuickBulkCardBadge(id);
  }
}

function updateBulkUI() {
  const count = currentState.selectedIds.size;
  const presetCfg = QUALITY_PRESET_CONFIG[currentState.qualityPreset] || QUALITY_PRESET_CONFIG.best;
  const fmtTag = currentState.outputFormat === OUTPUT_FORMATS.ORIGINAL
    ? ''
    : ` · ${OUTPUT_FORMAT_META[currentState.outputFormat].shortLabel}`;

  let fallbackNeeded = 0;
  let strictMissing = 0;
  for (const id of currentState.selectedIds) {
    const variants = currentState.bulkProbes.get(id);
    if (!variants) continue;
    const sel = selectVariantFromProbed(variants, {
      qualityPreset: currentState.qualityPreset,
      allowFallback: currentState.allowFallback
    });
    if (sel.ok && sel.usedFallback) fallbackNeeded++;
    else if (!sel.ok && sel.reason === 'preferred_quality_unavailable') strictMissing++;
  }

  if (fallbackNeeded > 0) {
    UI.bulkFallbackCount.textContent = `${fallbackNeeded} via fallback`;
  } else if (strictMissing > 0) {
    UI.bulkFallbackCount.textContent = `${strictMissing} skipped`;
  } else {
    UI.bulkFallbackCount.textContent = '';
  }

  UI.bulkTitle.textContent = `Found ${currentState.bulkItems.length}`;
  UI.btnDownloadAllText.textContent = `Download ${count} thumbnails — ${presetCfg.shortLabel}${fmtTag}`;
  UI.btnDownloadAll.disabled = count === 0;
}

function handleBulkCardKeydown(event, id, card, index) {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    toggleSelection(id, card, index, event.shiftKey);
    return;
  }
  const nextIndex = computeGridArrowTarget(index, event.key, currentState.bulkItems.length, 2);
  if (nextIndex !== null) {
    event.preventDefault();
    const target = UI.bulkGrid.children[nextIndex];
    if (target && typeof target.focus === 'function') {
      target.focus();
    }
  }
}

function toggleSelection(id, element, index, shiftKey = false) {
  const targetSelected = !currentState.selectedIds.has(id);

  if (
    shiftKey &&
    currentState.lastBulkClickedIndex !== null &&
    Number.isInteger(index) &&
    currentState.lastBulkClickedIndex !== index
  ) {
    const start = Math.min(currentState.lastBulkClickedIndex, index);
    const end = Math.max(currentState.lastBulkClickedIndex, index);
    for (let i = start; i <= end; i++) {
      const item = currentState.bulkItems[i];
      if (!item) continue;
      if (targetSelected) currentState.selectedIds.add(item.id);
      else currentState.selectedIds.delete(item.id);
      const cardEl = UI.bulkGrid.children[i];
      if (cardEl) {
        cardEl.classList.toggle('selected', targetSelected);
        cardEl.setAttribute('aria-checked', String(targetSelected));
      }
    }
    currentState.lastBulkClickedIndex = index;
    updateBulkUI();
    announce(`${currentState.selectedIds.size} of ${currentState.bulkItems.length} thumbnails selected.`);
    return;
  }

  if (targetSelected) currentState.selectedIds.add(id);
  else currentState.selectedIds.delete(id);

  currentState.lastBulkClickedIndex = Number.isInteger(index) ? index : null;
  element.classList.toggle('selected', targetSelected);
  element.setAttribute('aria-checked', String(targetSelected));
  updateBulkUI();
}

function setAllSelection(select) {
  if (select) {
    currentState.selectedIds = new Set(currentState.bulkItems.map((i) => i.id));
  } else {
    currentState.selectedIds.clear();
  }
  UI.bulkGrid.querySelectorAll('.grid-item').forEach((el) => {
    el.classList.toggle('selected', select);
    el.setAttribute('aria-checked', String(select));
  });
  updateBulkUI();
  announce(select
    ? `Selected all ${currentState.bulkItems.length} thumbnails.`
    : 'Cleared all thumbnail selections.');
}

async function downloadBulk() {
  const selectedItems = currentState.bulkItems
    .filter((i) => currentState.selectedIds.has(i.id))
    .map((i) => ({ ...i, variants: currentState.bulkProbes.get(i.id) || null }));
  if (selectedItems.length === 0) return;

  UI.btnDownloadAll.disabled = true;
  UI.btnDownloadAll.classList.remove('success');
  UI.btnSelectAll.disabled = true;
  UI.btnDeselectAll.disabled = true;
  UI.bulkProgressWrap.classList.remove('hidden');
  UI.bulkProgressFill.style.width = '12%';
  UI.btnDownloadAllText.textContent = `Downloading 0 of ${selectedItems.length}...`;

  const res = await chrome.runtime.sendMessage({
    type: 'BULK_EXPORT_ZIP',
    customItems: selectedItems,
    channelName: currentState.bulkTitle,
    scopeLabel: 'Thumbnails',
    qualityPreset: currentState.qualityPreset,
    allowFallback: currentState.allowFallback,
    outputFormat: currentState.outputFormat
  }).catch((err) => ({ ok: false, error: err?.message || 'Download failed' }));

  const resetOnError = (msg) => {
    UI.btnDownloadAll.disabled = false;
    UI.btnSelectAll.disabled = false;
    UI.btnDeselectAll.disabled = false;
    UI.bulkProgressWrap.classList.add('hidden');
    UI.btnDownloadAllText.textContent = msg;
    announce(msg);
  };

  if (!res?.ok) {
    resetOnError(res?.error || 'Download failed — Retry');
    return;
  }

  // Wait for Chrome to confirm final write before announcing "Download completed"
  if (res.downloadState === 'saving' && Array.isArray(res.downloadIds) && res.downloadIds.length > 0) {
    UI.bulkProgressFill.style.width = '90%';
    UI.btnDownloadAllText.textContent = 'Saving ZIP...';
    const outcomes = await Promise.all(
      res.downloadIds.map((id) => waitForChromeDownloadCompletion(id, null))
    );
    const interrupted = outcomes.find((o) => o.state === 'interrupted');
    if (interrupted) {
      const msg = interrupted.error === 'USER_CANCELED' ? 'Download cancelled' : 'Download failed';
      resetOnError(msg);
      return;
    }
  } else if (res.downloadState === 'cancelled' || res.downloadState === 'error') {
    resetOnError(res.message || 'Download failed');
    return;
  }

  UI.bulkProgressFill.style.width = '100%';
  UI.btnDownloadAll.classList.add('success');
  const extras = [];
  if (res.fallbackUsed > 0) extras.push(`${res.fallbackUsed} fallback`);
  if (res.failed > 0) extras.push(`${res.failed} skipped`);
  const note = extras.length > 0 ? ` (${extras.join(', ')})` : '';
  UI.btnDownloadAllText.textContent = `Download completed (${res.succeeded})${note}`;
  announce(`Download completed. ${res.succeeded} thumbnails saved.`);
  setTimeout(() => window.close(), 1500);
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
