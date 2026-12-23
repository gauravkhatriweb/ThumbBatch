import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { computeGridArrowTarget, contrastRatio } from '../src/lib/grid-keyboard.js';
import { inspectImageBytes } from '../src/lib/image-format.js';
import { buildBulkEntryFilename, buildExportCsvManifest, escapeHtml, sanitizeFilenameSegment } from '../src/lib/filename.js';
import { toFriendlyError, formatThumbnailCount, formatDownloadButtonLabel } from '../src/lib/friendly-messages.js';
import {
  createScanSession,
  addDiscoveredItems,
  getFilteredRange,
  setSelectionForIds,
  exportSessionSnapshot,
  restoreSessionSnapshot
} from '../src/lib/scan-state.js';
import { computeVirtualWindow } from '../src/lib/virtual-grid.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadFflate() {
  const code = fs.readFileSync(path.join(ROOT, 'src/fflate.min.js'), 'utf8');
  const ctx = { Uint8Array, ArrayBuffer, DataView, TextEncoder, TextDecoder, Math, Error, TypeError, RangeError };
  ctx.self = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx.fflate;
}

function makeValidJpeg(w, h, payloadBytes = 256) {
  const b = new Uint8Array(24 + payloadBytes);
  b[0] = 0xFF; b[1] = 0xD8; // SOI
  b[2] = 0xFF; b[3] = 0xC0; // SOF0
  b[4] = 0x00; b[5] = 0x0B; b[6] = 0x08;
  b[7] = (h >> 8) & 0xFF; b[8] = h & 0xFF;
  b[9] = (w >> 8) & 0xFF; b[10] = w & 0xFF;
  b[11] = 0x01; b[12] = 0x01; b[13] = 0x11; b[14] = 0x00;
  for (let i = 15; i < b.length - 2; i++) b[i] = (i * 37) & 0xFF;
  b[b.length - 2] = 0xFF; b[b.length - 1] = 0xD9; // EOI
  return b;
}

// --- 1. Keyboard Grid Navigation Tests ---

test('Keyboard grid navigation moves accurately across 2-column grid and clamps boundaries', () => {
  assert.equal(computeGridArrowTarget(0, 'ArrowRight', 10, 2), 1);
  assert.equal(computeGridArrowTarget(0, 'ArrowLeft', 10, 2), 0);
  assert.equal(computeGridArrowTarget(1, 'ArrowDown', 10, 2), 3);
  assert.equal(computeGridArrowTarget(3, 'ArrowUp', 10, 2), 1);
  assert.equal(computeGridArrowTarget(1, 'ArrowUp', 10, 2), 0);
  assert.equal(computeGridArrowTarget(8, 'ArrowDown', 10, 2), 9);
  assert.equal(computeGridArrowTarget(9, 'ArrowRight', 10, 2), 9);
  assert.equal(computeGridArrowTarget(4, 'Home', 10, 2), 0);
  assert.equal(computeGridArrowTarget(4, 'End', 10, 2), 9);
  assert.equal(computeGridArrowTarget(2, 'KeyA', 10, 2), null);
  assert.equal(computeGridArrowTarget(0, 'ArrowDown', 0, 2), null);
});

// --- 2. Download Truth, Failure Recovery & Popup-Disconnect Tests ---

function createStabilizationMockChrome() {
  const listeners = {
    onMessage: [],
    onConnect: [],
    onTabUpdated: [],
    onTabRemoved: [],
    onDownloadChanged: []
  };

  let failNextDownloadWith = null;
  let nextDownloadId = 500;
  const revokedBlobUrls = [];
  const startedDownloads = [];
  const storageData = {};
  const sessionStorageData = {};
  let offscreenCreated = false;

  const dispatchMessage = (msg) => new Promise((resolve) => {
    let handled = false;
    for (const fn of listeners.onMessage) {
      let responded = false;
      const asyncFlag = fn(msg, {}, (resp) => {
        responded = true;
        handled = true;
        resolve(resp);
      });
      if (responded) return;
      if (asyncFlag) {
        handled = true;
        return;
      }
    }
    if (!handled) resolve(undefined);
  });

  globalThis.chrome = {
    alarms: { create: () => {}, clear: () => {}, onAlarm: { addListener: () => {} } },
    storage: {
      local: {
        get: async (key) => ({ [key]: storageData[key] }),
        set: async (obj) => Object.assign(storageData, obj)
      },
      session: {
        get: async (keys) => {
          const out = {};
          const list = Array.isArray(keys) ? keys : [keys];
          for (const k of list) out[k] = sessionStorageData[k];
          return out;
        },
        set: async (obj) => Object.assign(sessionStorageData, obj)
      }
    },
    action: { setBadgeText: () => {}, setBadgeBackgroundColor: () => {} },
    scripting: { executeScript: async () => [{ result: true }] },
    tabs: {
      query: async () => [{ id: 10, windowId: 1, url: 'https://www.youtube.com/@demo/videos' }],
      get: async () => ({ id: 10, windowId: 1, url: 'https://www.youtube.com/@demo/videos' }),
      update: async (_id, opts) => ({ id: 10, windowId: 1, ...opts }),
      sendMessage: async () => ({ ok: true }),
      onUpdated: { addListener: (fn) => listeners.onTabUpdated.push(fn), removeListener: () => {} },
      onRemoved: { addListener: (fn) => listeners.onTabRemoved.push(fn) }
    },
    offscreen: {
      createDocument: async () => { offscreenCreated = true; }
    },
    downloads: {
      cancel: () => {},
      download: (opts, cb) => {
        if (failNextDownloadWith) {
          const err = failNextDownloadWith;
          failNextDownloadWith = null;
          globalThis.chrome.runtime.lastError = { message: err };
          cb(undefined);
          globalThis.chrome.runtime.lastError = null;
          return;
        }
        const id = nextDownloadId++;
        startedDownloads.push({ id, ...opts });
        cb(id);
      },
      onChanged: { addListener: (fn) => listeners.onDownloadChanged.push(fn) }
    },
    runtime: {
      lastError: null,
      getURL: (p) => `chrome-extension://stabtest/${p}`,
      getContexts: async () => (offscreenCreated ? [{ contextType: 'OFFSCREEN_DOCUMENT' }] : []),
      onConnect: { addListener: (fn) => listeners.onConnect.push(fn) },
      onMessage: { addListener: (fn) => listeners.onMessage.push(fn) },
      sendMessage: async (msg) => {
        if (msg.target === 'offscreen') {
          if (msg.type === 'OFFSCREEN_REVOKE_BLOB_URL') {
            revokedBlobUrls.push(msg.blobUrl);
            return { ok: true };
          }
          if (msg.type === 'OFFSCREEN_EXPORT_ZIP') {
            const blobUrl = `blob:chrome-extension://stabtest/zip-${nextDownloadId}`;
            const dlRes = await dispatchMessage({
              type: 'OFFSCREEN_TRIGGER_DOWNLOAD',
              sessionId: msg.sessionId,
              blobUrl,
              filename: 'Demo_Thumbnails.zip'
            });
            if (!dlRes?.ok) {
              return { ok: false, error: dlRes?.error || 'Download failed' };
            }
            return {
              ok: true,
              succeeded: msg.items.length,
              fallbackUsed: 0,
              skippedNoQuality: 0,
              failed: 0,
              completed: msg.items.length,
              partsCreated: 1,
              downloadIds: [dlRes.downloadId]
            };
          }
        }
        return { ok: true };
      }
    }
  };

  return {
    listeners,
    revokedBlobUrls,
    startedDownloads,
    dispatchMessage,
    setNextDownloadError: (err) => { failNextDownloadWith = err; },
    emitDownloadChanged: async (delta) => {
      await Promise.all(listeners.onDownloadChanged.map((fn) => fn(delta)));
    }
  };
}

test('Download truth guard: never reports "Download completed" before Chrome confirms state === complete, and handles failures/cancellations', async () => {
  const mock = createStabilizationMockChrome();
  await import('../src/background.js?stabilization=1');

  const sampleItems = [
    { id: 'dQw4w9WgXcQ', title: 'Sample 1', contentType: 'videos' },
    { id: 'j2OwxOGwadU', title: 'Sample 2', contentType: 'videos' }
  ];

  // Scenario A: Normal export stays in "saving" until chrome.downloads.onChanged confirms 'complete'
  const res1 = await mock.dispatchMessage({
    type: 'BULK_EXPORT_ZIP',
    customItems: sampleItems,
    channelName: 'Demo',
    scopeLabel: 'Thumbnails'
  });

  assert.equal(res1.ok, true);
  assert.equal(res1.downloadState, 'saving');
  assert.equal(res1.downloadIds.length, 1);

  let state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.exportState.active, true);
  assert.equal(state.summary.exportState.phase, 'saving');
  assert.equal(state.summary.exportState.message, 'Saving ZIP...');
  assert.doesNotMatch(state.summary.exportState.message, /completed/i);
  assert.equal(mock.revokedBlobUrls.length, 0, 'Blob URL must remain alive while Chrome writes ZIP');

  // Simulate UI/popup disconnecting while Chrome finishes saving — background must still complete & clean up!
  let disconnectCb = null;
  const mockPort = {
    name: 'thumbbatch-sidepanel',
    postMessage: () => {},
    onDisconnect: { addListener: (fn) => { disconnectCb = fn; } }
  };
  mock.listeners.onConnect.forEach((fn) => fn(mockPort));
  if (disconnectCb) disconnectCb();

  await mock.emitDownloadChanged({ id: res1.downloadIds[0], state: { current: 'complete' } });

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.exportState.active, false);
  assert.equal(state.summary.exportState.phase, 'completed');
  assert.match(state.summary.exportState.message, /^Download completed/);
  assert.equal(mock.revokedBlobUrls.length, 1, 'Blob URL must be revoked once download completes');

  // Scenario B: User cancels Chrome Save As dialog (interrupted / USER_CANCELED)
  const res2 = await mock.dispatchMessage({
    type: 'BULK_EXPORT_ZIP',
    customItems: sampleItems,
    channelName: 'Demo'
  });
  assert.equal(res2.downloadState, 'saving');

  await mock.emitDownloadChanged({
    id: res2.downloadIds[0],
    state: { current: 'interrupted' },
    error: { current: 'USER_CANCELED' }
  });

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.exportState.active, false);
  assert.equal(state.summary.exportState.phase, 'cancelled');
  assert.equal(state.summary.exportState.message, 'Download cancelled.');
  assert.equal(mock.revokedBlobUrls.length, 2, 'Blob URL must be revoked on user cancellation');

  // Scenario C: Disk error during write (interrupted / FILE_NO_SPACE)
  const res3 = await mock.dispatchMessage({
    type: 'BULK_EXPORT_ZIP',
    customItems: sampleItems,
    channelName: 'Demo'
  });
  await mock.emitDownloadChanged({
    id: res3.downloadIds[0],
    state: { current: 'interrupted' },
    error: { current: 'FILE_NO_SPACE' }
  });

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.exportState.phase, 'error');
  assert.equal(state.summary.exportState.errorCode, 'FILE_NO_SPACE');
  assert.match(state.summary.exportState.message, /storage space/i);
  assert.doesNotMatch(state.summary.exportState.message, /FILE_NO_SPACE/);
  assert.equal(mock.revokedBlobUrls.length, 3, 'Blob URL must be revoked on write failure');

  // Scenario D: chrome.downloads.download fails immediately with runtime.lastError
  mock.setNextDownloadError('DISK_FULL');
  const res4 = await mock.dispatchMessage({
    type: 'BULK_EXPORT_ZIP',
    customItems: sampleItems,
    channelName: 'Demo'
  });
  assert.equal(res4.ok, false);
  assert.equal(res4.error, 'DISK_FULL');
  assert.equal(mock.revokedBlobUrls.length, 4, 'Blob URL must be revoked immediately when chrome.downloads.download errors');
});

// --- 3. Full Streaming ZIP Assembly & Extraction Verification ---

test('Streaming ZipPassThrough + ZipDeflate archive unzips cleanly with verified pixel dimensions and CSV manifest', async () => {
  const fflate = loadFflate();
  const folder = sanitizeFilenameSegment('Test_Channel_best', 45, 'YouTube_Channel');
  const assets = [
    { id: 'vidHD000001', title: '4K / HD Video', w: 1280, h: 720, bytes: makeValidJpeg(1280, 720, 4096) },
    { id: 'vidSD000002', title: 'SD Fallback Video', w: 640, h: 480, bytes: makeValidJpeg(640, 480, 2048) },
    { id: 'vidHQ000003', title: 'Legacy 2005 Video', w: 480, h: 360, bytes: makeValidJpeg(480, 360, 1024) }
  ];

  const chunks = [];
  const zip = new fflate.Zip();
  const done = new Promise((resolve, reject) => {
    zip.ondata = (err, data, final) => {
      if (err) reject(err);
      else {
        chunks.push(data);
        if (final) resolve();
      }
    };
  });

  const manifestRows = [];
  assets.forEach((a, idx) => {
    const filename = buildBulkEntryFilename({
      folderName: folder,
      index: idx,
      title: a.title,
      videoId: a.id,
      ext: 'jpg',
      padWidth: 3
    });
    const stream = new fflate.ZipPassThrough(filename);
    zip.add(stream);
    stream.push(a.bytes, true);
    manifestRows.push({
      index: idx + 1,
      videoId: a.id,
      contentType: 'videos',
      title: a.title,
      requestedQuality: 'best',
      actualVariant: a.w === 1280 ? 'maxresdefault' : a.w === 640 ? 'sddefault' : 'hqdefault',
      resolution: `${a.w}x${a.h}`,
      tier: a.w >= 1280 ? 'HD' : a.w >= 640 ? 'SD' : 'Standard',
      usedFallback: idx > 0,
      outputFormat: 'jpg',
      byteSize: a.bytes.length,
      filename,
      videoUrl: `https://www.youtube.com/watch?v=${a.id}`
    });
  });

  const csvText = buildExportCsvManifest(manifestRows);
  const csvStream = new fflate.ZipDeflate(`${folder}/index.csv`, { level: 6 });
  zip.add(csvStream);
  csvStream.push(fflate.strToU8(csvText), true);
  zip.end();
  await done;

  // Merge chunks into single Uint8Array and verify full extraction
  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const zipBytes = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    zipBytes.set(c, offset);
    offset += c.length;
  }

  const extracted = fflate.unzipSync(zipBytes);
  const keys = Object.keys(extracted);
  assert.equal(keys.length, 4); // 3 images + 1 index.csv

  // Verify every single extracted JPEG matches exact bytes & pixel dimensions
  for (let i = 0; i < assets.length; i++) {
    const row = manifestRows[i];
    const extractedBytes = extracted[row.filename];
    assert.ok(extractedBytes, `Missing ${row.filename} in ZIP`);
    assert.equal(extractedBytes.length, assets[i].bytes.length);
    const inspected = inspectImageBytes(extractedBytes);
    assert.equal(inspected.valid, true);
    assert.equal(inspected.format, 'jpg');
    assert.equal(inspected.width, assets[i].w);
    assert.equal(inspected.height, assets[i].h);
  }

  const extractedCsv = new TextDecoder().decode(extracted[`${folder}/index.csv`]);
  assert.match(extractedCsv, /vidHD000001/);
  assert.match(extractedCsv, /1280x720/);
  assert.match(extractedCsv, /480x360/);
});

// --- 4. WCAG 2.1 AA Contrast & CSS Integrity Audit (Light + Dark Modes) ---

function extractCssVarThemes(cssText) {
  const lightVars = {};
  const darkVars = {};
  const darkSplit = cssText.split(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  const collectVars = (block, target) => {
    const rootMatch = block.match(/:root\s*\{([^}]+)\}/);
    if (!rootMatch) return;
    for (const m of rootMatch[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
      target[m[1]] = m[2].trim();
    }
  };
  collectVars(darkSplit[0] || '', lightVars);
  Object.assign(darkVars, lightVars);
  if (darkSplit[1]) collectVars(darkSplit[1], darkVars);
  return { lightVars, darkVars };
}

test('Both popup.css and sidepanel.css meet WCAG AA (>= 4.5:1) contrast in light and dark modes with zero undefined CSS variables', () => {
  const popupCss = fs.readFileSync(path.join(ROOT, 'src/popup.css'), 'utf8');
  const sidepanelCss = fs.readFileSync(path.join(ROOT, 'src/sidepanel.css'), 'utf8');

  // Guard BUG-01: never reintroduce mix-blend-mode
  assert.doesNotMatch(popupCss, /mix-blend-mode/i);
  assert.doesNotMatch(sidepanelCss, /mix-blend-mode/i);

  // Guard BUG-15: every var(--...) reference must be defined in :root
  for (const [name, css] of [['popup.css', popupCss], ['sidepanel.css', sidepanelCss]]) {
    const { lightVars } = extractCssVarThemes(css);
    for (const m of css.matchAll(/var\((--[a-z0-9-]+)\)/gi)) {
      assert.ok(lightVars[m[1]], `${name} references undefined CSS variable ${m[1]}`);
    }
  }

  // Assert WCAG AA contrast (>= 4.5:1) on popup.css light & dark
  const p = extractCssVarThemes(popupCss);
  for (const [mode, v] of [['light', p.lightVars], ['dark', p.darkVars]]) {
    assert.ok(contrastRatio(v['--text-primary'], v['--bg-color']) >= 7.0, `popup ${mode} primary text on bg`);
    assert.ok(contrastRatio(v['--text-secondary'], v['--bg-color']) >= 4.5, `popup ${mode} secondary text on bg`);
    assert.ok(contrastRatio(v['--text-secondary'], v['--surface-color']) >= 4.5, `popup ${mode} secondary text on surface`);
    assert.ok(contrastRatio(v['--primary-btn-text'], v['--primary-btn']) >= 7.0, `popup ${mode} primary btn contrast`);
    assert.ok(contrastRatio('#ffffff', v['--accent-solid']) >= 4.5, `popup ${mode} accent badge contrast`);
    assert.ok(contrastRatio('#ffffff', v['--success-solid']) >= 4.5, `popup ${mode} success btn contrast`);
    assert.ok(contrastRatio('#ffffff', v['--error-solid']) >= 4.5, `popup ${mode} error btn contrast`);
    assert.ok(contrastRatio(v['--error-color'], v['--bg-color']) >= 4.5, `popup ${mode} error text on bg`);
  }

  // Assert WCAG AA contrast (>= 4.5:1) on sidepanel.css light & dark
  const s = extractCssVarThemes(sidepanelCss);
  for (const [mode, v] of [['light', s.lightVars], ['dark', s.darkVars]]) {
    assert.ok(contrastRatio(v['--text'], v['--bg']) >= 7.0, `sidepanel ${mode} primary text on bg`);
    assert.ok(contrastRatio(v['--text-muted'], v['--bg']) >= 4.5, `sidepanel ${mode} muted text on bg`);
    assert.ok(contrastRatio(v['--text-muted'], v['--surface']) >= 4.5, `sidepanel ${mode} muted text on surface`);
    assert.ok(contrastRatio(v['--primary-text'], v['--primary']) >= 7.0, `sidepanel ${mode} export btn contrast`);
    assert.ok(contrastRatio('#ffffff', v['--accent-solid']) >= 4.5, `sidepanel ${mode} accent badge contrast`);
    assert.ok(contrastRatio(v['--success'], v['--bg']) >= 4.5, `sidepanel ${mode} success text on bg`);
    assert.ok(contrastRatio(v['--warning'], v['--bg']) >= 4.5, `sidepanel ${mode} warning text on bg`);
    assert.ok(contrastRatio(v['--error'], v['--bg']) >= 4.5, `sidepanel ${mode} error text on bg`);
  }
});

// --- 5. Security, Privacy, Provenance & Asset Integrity Guards ---

test('Security, privacy, provenance, branded icons, and regression invariants hold across repository', () => {
  // 1. LICENSE & .gitignore exist (BUG-08)
  const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
  assert.match(license, /MIT License/);
  assert.ok(fs.existsSync(path.join(ROOT, '.gitignore')));

  // 2. Third-party provenance SHA-256 matches vendored src/fflate.min.js
  const fflateBytes = fs.readFileSync(path.join(ROOT, 'src/fflate.min.js'));
  const actualSha256 = crypto.createHash('sha256').update(fflateBytes).digest('hex');
  const notices = fs.readFileSync(path.join(ROOT, 'src/THIRD_PARTY_LICENSES.md'), 'utf8');
  assert.ok(notices.includes(actualSha256), 'THIRD_PARTY_LICENSES.md SHA-256 must match src/fflate.min.js');
  const fflateSrc = fflateBytes.toString('utf8');
  assert.equal(fflateSrc.includes('eval('), false);
  assert.equal(fflateSrc.includes('new Function('), false);

  // 3. Branded icons exist with valid PNG headers and exact dimensions (BUG-13)
  for (const size of [16, 48, 128]) {
    const iconBytes = new Uint8Array(fs.readFileSync(path.join(ROOT, `src/icons/icon${size}.png`)));
    const info = inspectImageBytes(iconBytes);
    assert.equal(info.valid, true, `icon${size}.png must be valid PNG`);
    assert.equal(info.format, 'png');
    assert.equal(info.width, size);
    assert.equal(info.height, size);
    assert.ok(iconBytes.length > 1000, `icon${size}.png must be a real branded icon, not a tiny stub`);
  }

  // 4. Manifest V3 minimal permissions check
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(!manifest.permissions.includes('tabs'), 'Must not request broad tabs permission');
  assert.ok(!manifest.permissions.includes('history'));
  assert.ok(!manifest.permissions.includes('cookies'));
  assert.ok(!manifest.host_permissions.includes('<all_urls>'));
  assert.ok(manifest.host_permissions.every((h) => h.includes('youtube.com') || h.includes('ytimg.com')));

  // 5. No console.log, no slice(0, 50), no external tracking/analytics in src/
  const walkJs = (dir) => {
    const files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files.push(...walkJs(full));
      else if (entry.name.endsWith('.js') && entry.name !== 'fflate.min.js') files.push(full);
    }
    return files;
  };
  for (const jsFile of walkJs(path.join(ROOT, 'src'))) {
    const content = fs.readFileSync(jsFile, 'utf8');
    assert.doesNotMatch(content, /\bconsole\.log\s*\(/, `${path.basename(jsFile)} must not contain debug console.log`);
    assert.doesNotMatch(content, /\.slice\s*\(\s*0\s*,\s*50\s*\)/, `${path.basename(jsFile)} must not contain 50-item truncation`);
    assert.doesNotMatch(content, /google-analytics|mixpanel|posthog|segment\.io|sentry\.io/i);
  }

  // 6. Clipboard HTML escaping check (BUG-05)
  const malicious = `"><img src=x onerror=alert(1)> & 'quote'`;
  const escaped = escapeHtml(malicious);
  assert.ok(!escaped.includes('<img'));
  assert.ok(!escaped.includes('onerror=alert') || escaped.includes('&quot;&gt;&lt;img'));
  assert.ok(escaped.includes('&lt;img') && escaped.includes('&quot;') && escaped.includes('&#39;'));

  // 7. All target="_blank" links in web/src include rel="noopener noreferrer"
  const walkTsx = (dir) => {
    const files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files.push(...walkTsx(full));
      else if (entry.name.endsWith('.tsx')) files.push(full);
    }
    return files;
  };
  for (const tsxFile of walkTsx(path.join(ROOT, 'web/src'))) {
    const content = fs.readFileSync(tsxFile, 'utf8');
    const blankTags = content.match(/<Link[\s\S]*?target="_blank"[\s\S]*?>/g) || [];
    for (const tag of blankTags) {
      assert.match(tag, /rel="noopener noreferrer"/, `${path.basename(tsxFile)} has target="_blank" missing rel="noopener noreferrer"`);
    }
  }
});

// --- 6. Stage 5: 3,000-Thumbnail Large-Collection Scale & UX Responsiveness ---

test('3,000-thumbnail collection remains fast and mounts constant O(1) virtual cards across scroll, search, filter, selection, and MV3 recovery', () => {
  const session = createScanSession({ channelName: 'Large Creator Channel', scanMode: 'all' });

  const batch = Array.from({ length: 3000 }, (_, i) => ({
    id: `vid${String(i).padStart(8, '0')}`,
    title: i % 10 === 0 ? `Tutorial Episode ${i} — Design Systems` : `Channel Upload ${i}`,
    contentType: i < 2400 ? 'videos' : i < 2850 ? 'shorts' : 'streams'
  }));

  const tAdd0 = performance.now();
  const { addedCount } = addDiscoveredItems(session, batch, { autoSelect: true });
  const addMs = performance.now() - tAdd0;

  assert.equal(addedCount, 3000);
  assert.equal(session.counts.discovered, 3000);
  assert.equal(session.selectedIds.size, 3000);
  assert.equal(session.counts.byType.videos, 2400);
  assert.equal(session.counts.byType.shorts, 450);
  assert.equal(session.counts.byType.streams, 150);
  assert.ok(addMs < 250, `Expected <250ms to ingest 3,000 items, got ${addMs.toFixed(1)}ms`);

  // Verify constant O(1) virtual window across top, middle, and bottom of a 3,000-thumbnail channel
  for (const scrollTop of [0, 95000, 210000]) {
    const win = computeVirtualWindow({
      totalItems: 3000,
      columns: 2,
      rowHeight: 132,
      gap: 10,
      scrollTop,
      viewportHeight: 620,
      overscanRows: 3
    });
    const mountedCount = win.endIndex - win.startIndex + 1;
    assert.ok(mountedCount <= 28, `Expected <=28 mounted DOM cards at scrollTop=${scrollTop}, got ${mountedCount}`);
    const slice = getFilteredRange(session, { startIndex: win.startIndex, endIndex: win.endIndex });
    assert.equal(slice.items.length, mountedCount);
    assert.equal(slice.totalFiltered, 3000);
  }

  // Search across 3,000 items stays instantaneous
  const tSearch0 = performance.now();
  const searchRes = getFilteredRange(session, { query: 'Design Systems', startIndex: 0, endIndex: 25 });
  const searchMs = performance.now() - tSearch0;
  assert.equal(searchRes.totalFiltered, 300);
  assert.ok(searchMs < 100, `Expected <100ms search across 3,000 items, got ${searchMs.toFixed(1)}ms`);

  // Filter Shorts and deselect only Shorts while keeping Videos & Live selected
  const shortsRange = getFilteredRange(session, { contentType: 'shorts', startIndex: 0, endIndex: 449 });
  assert.equal(shortsRange.totalFiltered, 450);
  setSelectionForIds(session, shortsRange.items.map((x) => x.id), false);
  assert.equal(session.selectedIds.size, 2550);

  // MV3 session snapshot & recovery round-trip preserves all 3,000 items and exact selection state
  const snap = exportSessionSnapshot(session);
  const restored = restoreSessionSnapshot(snap);
  assert.equal(restored.counts.discovered, 3000);
  assert.equal(restored.selectedIds.size, 2550);
});

// --- 7. Friendly User-Facing Copy & Simplified Extension UX Guards ---

test('Friendly error translator and extension UI copy remain clear and free of raw technical jargon', () => {
  assert.equal(toFriendlyError('USER_CANCELED'), 'Download cancelled.');
  assert.match(toFriendlyError('FILE_NO_SPACE'), /storage space/i);
  assert.match(toFriendlyError('NETWORK_FAILED'), /connection/i);
  assert.match(toFriendlyError('FILE_ACCESS_DENIED'), /downloads folder/i);
  assert.doesNotMatch(toFriendlyError('TypeError: Cannot read properties of undefined'), /TypeError|undefined/);

  assert.equal(formatThumbnailCount(1), '1 thumbnail');
  assert.equal(formatThumbnailCount(3000), '3,000 thumbnails');
  assert.equal(formatDownloadButtonLabel(347, false, 0, 0, 'idle'), 'Download Selected (347)');
  assert.equal(formatDownloadButtonLabel(0, false, 0, 0, 'idle'), 'Select thumbnails to download');
  assert.equal(formatDownloadButtonLabel(347, true, 120, 347, 'downloading'), 'Preparing download (120 / 347)');

  const sidepanelHtml = fs.readFileSync(path.join(ROOT, 'src/sidepanel.html'), 'utf8');
  const sidepanelJs = fs.readFileSync(path.join(ROOT, 'src/sidepanel.js'), 'utf8');
  const popupHtml = fs.readFileSync(path.join(ROOT, 'src/popup.html'), 'utf8');

  assert.match(sidepanelHtml, /Ready to collect thumbnails\?/);
  assert.match(sidepanelHtml, /Scan Channel/);
  assert.match(sidepanelHtml, /Advanced Settings/);
  assert.match(sidepanelHtml, /Download Selected/);
  assert.match(sidepanelHtml, /clear-confirm-banner/);
  assert.doesNotMatch(sidepanelJs, /in DOM\)/);
  assert.doesNotMatch(popupHtml, /50-video/);
  assert.doesNotMatch(sidepanelHtml, /429 rate limits/);
});
