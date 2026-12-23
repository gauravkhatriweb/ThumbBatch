import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';

import { runAdaptivePool, executeWithRetry, clampConcurrency } from '../src/lib/concurrency.js';
import { computeVirtualWindow } from '../src/lib/virtual-grid.js';
import {
  createPerfMetrics,
  markScanStarted,
  recordDiscoveryMilestone,
  markScanFinished,
  serializePerfMetrics
} from '../src/lib/perf-metrics.js';
import {
  QUALITY_PRESETS,
  ThumbnailProbeCache,
  probeVideoVariantSummary,
  resolveThumbnailForQuality
} from '../src/lib/thumbnail-resolver.js';
import {
  SCAN_STATUS,
  THUMB_STATUS,
  createScanSession,
  addDiscoveredItems,
  updateItemThumbStatus,
  toggleItemSelection,
  getFilteredRange,
  exportSessionSnapshot,
  restoreSessionSnapshot
} from '../src/lib/scan-state.js';
import { buildExportCsvManifest } from '../src/lib/filename.js';

function loadBrowserFflate() {
  const code = fs.readFileSync(path.resolve('src/fflate.min.js'), 'utf8');
  const ctx = { Uint8Array, Uint16Array, Int32Array, ArrayBuffer, DataView, Error, Object, Array, String, Number, Math, Date, setTimeout, queueMicrotask };
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx.fflate;
}

const fflate = loadBrowserFflate();

function makeRealisticJpeg(w, h, sizeBytes = 95 * 1024) {
  const buf = new Uint8Array(sizeBytes);
  buf[0] = 0xFF; buf[1] = 0xD8;
  buf[2] = 0xFF; buf[3] = 0xC0; buf[4] = 0x00; buf[5] = 0x0B; buf[6] = 0x08;
  buf[7] = (h >> 8) & 0xFF; buf[8] = h & 0xFF;
  buf[9] = (w >> 8) & 0xFF; buf[10] = w & 0xFF;
  buf[11] = 0x01; buf[12] = 0x01; buf[13] = 0x11; buf[14] = 0x00;
  let seed = (w * 31 + h) >>> 0;
  for (let i = 15; i < buf.length - 2; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    buf[i] = (seed >>> 24) & 0xFF;
  }
  buf[buf.length - 2] = 0xFF;
  buf[buf.length - 1] = 0xD9;
  return buf;
}

// --- 1. Bounded Adaptive Concurrency, Retry, 429 Throttling, & Cancellation ---

test('runAdaptivePool enforces bounded concurrency, throttles on 429, retries transient errors, and recovers per-item failures', async () => {
  let active = 0;
  let peakActive = 0;
  let attemptsForItem2 = 0;
  const items = Array.from({ length: 24 }, (_, i) => i);

  const { results, stats } = await runAdaptivePool(
    items,
    async (item, _idx, { reportThrottle }) => {
      active++;
      if (active > peakActive) peakActive = active;
      await new Promise((r) => setTimeout(r, 8));
      try {
        if (item === 2) {
          return await executeWithRetry(
            async () => {
              attemptsForItem2++;
              if (attemptsForItem2 === 1) {
                return { ok: false, retryable: true, httpStatus: 429, status: 'rate_limited', retryAfterSeconds: 0.05 };
              }
              return { ok: true, value: item };
            },
            { maxRetries: 2, baseDelayMs: 20, onThrottle: reportThrottle }
          );
        }
        if (item === 7) {
          throw new Error('Permanent single-item failure');
        }
        return { ok: true, value: item };
      } finally {
        active--;
      }
    },
    { concurrency: 6, minConcurrency: 2 }
  );

  assert.ok(peakActive <= 6, `Expected peak concurrency <= 6, got ${peakActive}`);
  assert.equal(attemptsForItem2, 2);
  assert.equal(stats.throttledEvents, 1);
  assert.ok(stats.minConcurrencyUsed <= 3, 'Should halve concurrency upon HTTP 429');
  assert.equal(stats.succeeded, 23);
  assert.equal(stats.failed, 1);
  assert.equal(results[7].ok, false);
  assert.equal(clampConcurrency(999), 12);
  assert.equal(clampConcurrency(0), 1);
});

test('runAdaptivePool supports immediate AbortController cancellation', async () => {
  const controller = new AbortController();
  const items = Array.from({ length: 50 }, (_, i) => i);
  let executed = 0;

  const { cancelled } = await runAdaptivePool(
    items,
    async () => {
      executed++;
      await new Promise((r) => setTimeout(r, 15));
      if (executed >= 6) controller.abort();
      return { ok: true };
    },
    { concurrency: 4, signal: controller.signal }
  );

  assert.equal(cancelled, true);
  assert.ok(executed < 20, `Expected cancellation before processing all 50 items; executed ${executed}`);
});

// --- 2. Unified Single-Fetch Cache & In-Flight Deduplication (Zero Duplicate Downloads!) ---

test('Unified ThumbnailProbeCache eliminates duplicate HTTP downloads between scan and export and coalesces concurrent callers', async () => {
  const jpgHD = makeRealisticJpeg(1280, 720, 60 * 1024);
  const jpgSD = makeRealisticJpeg(640, 480, 28 * 1024);
  const jpgHQ = makeRealisticJpeg(480, 360, 12 * 1024);

  let httpCalls = 0;
  let bytesTransferred = 0;
  const mockFetch = async (url) => {
    httpCalls++;
    await new Promise((r) => setTimeout(r, 1));
    const m = url.match(/\/vi\/vid_(\d+)\//);
    const idx = m ? Number(m[1]) : 0;
    const send = (buf) => {
      bytesTransferred += buf.length;
      return {
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'image/jpeg'], ['content-length', String(buf.length)]]),
        blob: async () => ({ size: buf.length, arrayBuffer: async () => buf.buffer.slice(0) })
      };
    };
    if (idx >= 490) return { ok: false, status: 404, headers: new Map() };
    if (url.includes('maxresdefault')) return idx < 400 ? send(jpgHD) : { ok: false, status: 404, headers: new Map() };
    if (url.includes('sddefault')) return idx < 460 ? send(jpgSD) : { ok: false, status: 404, headers: new Map() };
    if (url.includes('hqdefault')) return send(jpgHQ);
    return { ok: false, status: 404, headers: new Map() };
  };

  // Test in-flight deduplication: 5 simultaneous callers for the same video share 1 HTTP request
  const dedupeCache = new ThumbnailProbeCache({ maxBytes: 64 * 1024 * 1024 });
  const before = httpCalls;
  await Promise.all(
    Array.from({ length: 5 }, () =>
      resolveThumbnailForQuality('vid_0000000', { qualityPreset: QUALITY_PRESETS.BEST, fetchFn: mockFetch, cache: dedupeCache })
    )
  );
  assert.equal(httpCalls - before, 1, '5 simultaneous callers must coalesce into 1 HTTP call');
  assert.equal(dedupeCache.stats.deduped, 4);

  // Full 500-video channel scan + export with unified 64 MB cache
  httpCalls = 0;
  bytesTransferred = 0;
  const unifiedCache = new ThumbnailProbeCache({ maxBytes: 64 * 1024 * 1024 });
  const ids = Array.from({ length: 500 }, (_, i) => `vid_${String(i).padStart(7, '0')}`);

  // Phase A: Smart priority-ordered scan probing (1 request per HD video instead of 4!)
  const probedMap = new Map();
  await runAdaptivePool(
    ids,
    async (id) => {
      const res = await probeVideoVariantSummary(id, {
        qualityPreset: QUALITY_PRESETS.BEST,
        keepBytes: true,
        rangeProbeOnly: false,
        cache: unifiedCache,
        fetchFn: mockFetch
      });
      probedMap.set(id, res.variants);
      return { ok: res.ok };
    },
    { concurrency: 6 }
  );

  const callsAfterScan = httpCalls;
  // 400 HD * 1 + 60 SD * 2 + 30 HQ * 3 + 10 Unavail * 4 = 650 calls (vs 2,000 before!)
  assert.equal(callsAfterScan, 650);

  // Phase B: Export all 500 thumbnails reusing unified cache -> ZERO duplicate HTTP requests!
  let exportCacheHits = 0;
  const exportRes = await runAdaptivePool(
    ids,
    async (id) => {
      const r = await resolveThumbnailForQuality(id, {
        qualityPreset: QUALITY_PRESETS.BEST,
        includeBytes: true,
        cache: unifiedCache,
        knownVariants: probedMap.get(id),
        fetchFn: mockFetch,
        onStats: (d) => { if (d.cacheHits) exportCacheHits += d.cacheHits; }
      });
      return { ok: r.ok };
    },
    { concurrency: 6 }
  );

  assert.equal(exportRes.stats.succeeded, 490);
  assert.equal(exportRes.stats.failed, 10);
  // Zero duplicate network calls on export (every single thumbnail + known 404 served from unified cache)!
  assert.equal(httpCalls, callsAfterScan, `Expected 0 extra HTTP calls during export, got ${httpCalls - callsAfterScan}`);
  assert.ok(exportCacheHits >= 500);
});

// --- 3. Virtualized Grid Windowing (Constant O(1) DOM Card Count!) ---

test('computeVirtualWindow mounts O(1) cards even for 5,000 thumbnails', () => {
  const topWin = computeVirtualWindow({
    totalItems: 5000,
    columns: 2,
    rowHeight: 132,
    gap: 10,
    scrollTop: 0,
    viewportHeight: 520,
    overscanRows: 3
  });
  assert.equal(topWin.startIndex, 0);
  assert.ok(topWin.visibleCount <= 20, `Expected <=20 mounted DOM cards, got ${topWin.visibleCount}`);
  assert.equal(topWin.totalRows, 2500);

  const midWin = computeVirtualWindow({
    totalItems: 5000,
    columns: 2,
    rowHeight: 132,
    gap: 10,
    scrollTop: 150000,
    viewportHeight: 520,
    overscanRows: 3
  });
  assert.ok(midWin.startIndex > 2000);
  assert.ok(midWin.visibleCount <= 24, `Expected constant O(1) window size at middle scroll, got ${midWin.visibleCount}`);
});

// --- 4. MV3 Session Snapshot Recovery (Service Worker Restart Safety) ---

test('exportSessionSnapshot and restoreSessionSnapshot losslessly recover 500 items, selections, preferences, and metrics', () => {
  const session = createScanSession({
    channelName: 'Large Channel',
    qualityPreset: QUALITY_PRESETS.HD,
    allowFallback: false,
    outputFormat: 'webp',
    concurrency: 8,
    status: SCAN_STATUS.PAUSED
  });

  markScanStarted(session.metrics);
  const items = Array.from({ length: 500 }, (_, i) => ({
    id: `rec_${String(i).padStart(7, '0')}`,
    title: `Recorded Video ${i + 1}`,
    contentType: i % 5 === 0 ? 'shorts' : 'videos'
  }));
  addDiscoveredItems(session, items);
  recordDiscoveryMilestone(session.metrics, 500);
  markScanFinished(session.metrics);

  // Deselect 3 items and attach probed variant metadata
  toggleItemSelection(session, 'rec_0000000');
  toggleItemSelection(session, 'rec_0000001');
  toggleItemSelection(session, 'rec_0000002');
  updateItemThumbStatus(session, 'rec_0000005', THUMB_STATUS.LOADED, {
    variants: { maxresdefault: { ok: true, variant: 'maxresdefault', width: 1280, height: 720, tier: 'HD' } },
    width: 1280,
    height: 720
  });

  // Round-trip through JSON (simulating chrome.storage.session)
  const serialized = JSON.stringify(exportSessionSnapshot(session));
  assert.ok(serialized.length < 250 * 1024, `Expected compact snapshot <250KB for 500 items, got ${serialized.length}B`);

  const restored = restoreSessionSnapshot(JSON.parse(serialized));
  assert.equal(restored.counts.discovered, 500);
  assert.equal(restored.selectedIds.size, 497);
  assert.equal(restored.selectedIds.has('rec_0000000'), false);
  assert.equal(restored.qualityPreset, QUALITY_PRESETS.HD);
  assert.equal(restored.allowFallback, false);
  assert.equal(restored.outputFormat, 'webp');
  assert.equal(restored.concurrency, 8);
  assert.equal(restored.itemsById.get('rec_0000005').width, 1280);

  const range = getFilteredRange(restored, { startIndex: 20, endIndex: 35 });
  assert.equal(range.items.length, 16);
  assert.equal(range.totalFiltered, 500);
  assert.equal(serializePerfMetrics(restored.metrics).timeTo500ThumbnailsMs !== null, true);
});

// --- 5. Streaming Hybrid ZIP (ZipPassThrough for Media + ZipDeflate for Text CSV) ---

test('Hybrid streaming ZIP beats ZipDeflate on 250 realistic JPEGs while compressing index.csv >70%', () => {
  const jpgSample = makeRealisticJpeg(1280, 720, 95 * 1024);

  const rows = Array.from({ length: 250 }, (_, i) => ({
    index: i + 1,
    videoId: `zip_${String(i).padStart(7, '0')}`,
    contentType: 'videos',
    title: `Performance Engineering Benchmark Thumbnail Number ${i + 1}`,
    requestedQuality: 'best',
    actualVariant: 'maxresdefault',
    resolution: '1280x720',
    tier: 'HD',
    usedFallback: false,
    outputFormat: 'jpg',
    byteSize: jpgSample.length,
    filename: `Bench/${String(i + 1).padStart(3, '0')}_thumb.jpg`,
    videoUrl: `https://www.youtube.com/watch?v=zip_${String(i).padStart(7, '0')}`
  }));
  const csvBytes = fflate.strToU8(buildExportCsvManifest(rows));

  // Verify CSV text compresses >70% with ZipDeflate
  const deflatedCsv = fflate.deflateSync(csvBytes, { level: 6 });
  assert.ok(deflatedCsv.length < csvBytes.length * 0.35, `Expected CSV deflate <35% of raw size (${deflatedCsv.length}/${csvBytes.length})`);

  // Time ZipDeflate vs Streaming ZipPassThrough across 250 realistic 95 KB JPEGs
  const tDeflate0 = performance.now();
  const zDef = new fflate.Zip();
  zDef.ondata = () => {};
  for (let i = 0; i < 250; i++) {
    const s = new fflate.ZipDeflate(`Bench/${i}.jpg`);
    zDef.add(s);
    s.push(jpgSample, true);
  }
  zDef.end();
  const deflateMs = performance.now() - tDeflate0;

  const tStream0 = performance.now();
  const zPass = new fflate.Zip();
  const chunks = [];
  zPass.ondata = (_err, data) => chunks.push(data);
  for (let i = 0; i < 250; i++) {
    const s = new fflate.ZipPassThrough(`Bench/${i}.jpg`);
    zPass.add(s);
    s.push(jpgSample, true);
  }
  const csvStream = new fflate.ZipDeflate('Bench/index.csv', { level: 6 });
  zPass.add(csvStream);
  csvStream.push(csvBytes, true);
  zPass.end();
  const passThroughMs = performance.now() - tStream0;

  assert.ok(passThroughMs < deflateMs * 0.35, `Expected ZipPassThrough (${passThroughMs.toFixed(1)}ms) to be >=3x faster than ZipDeflate (${deflateMs.toFixed(1)}ms)`);
});
