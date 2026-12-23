// High-performance MV3 Offscreen Document for unified single-fetch caching,
// bounded adaptive concurrency, streaming ZIP assembly (ZipPassThrough for pre-compressed images,
// ZipDeflate only for text index.csv), immediate buffer release, byte-capped multi-part splitting,
// and safe Blob URL lifecycle management.

import {
  QUALITY_PRESETS,
  ThumbnailProbeCache,
  resolveThumbnailForQuality,
  probeVideoVariantSummary,
  fetchAndVerifyVariant,
  formatResolutionLabel
} from './lib/thumbnail-resolver.js';
import {
  OUTPUT_FORMATS,
  convertImageToFormat
} from './lib/image-format.js';
import {
  DEFAULT_CONCURRENCY,
  clampConcurrency,
  runAdaptivePool
} from './lib/concurrency.js';
import {
  buildBulkEntryFilename,
  buildZipArchiveFilename,
  buildExportCsvManifest,
  sanitizeFilenameSegment
} from './lib/filename.js';

// Dual part ceiling protects RAM on both large JPG channels AND heavy lossless PNG exports
const MAX_FILES_PER_ZIP_PART = 250;
const MAX_BYTES_PER_ZIP_PART = 128 * 1024 * 1024; // 128 MB

const activeBlobUrls = new Map();
// Unified session-scoped bounded LRU cache (64 MB) shared between scan probing & ZIP export
// so scanned thumbnails are NEVER downloaded twice!
const sessionProbeCache = new ThumbnailProbeCache({ maxBytes: 64 * 1024 * 1024 });

let activeExportAbortController = null;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen') return false;

  if (msg.type === 'OFFSCREEN_CANCEL_EXPORT') {
    if (activeExportAbortController) {
      activeExportAbortController.abort();
      activeExportAbortController = null;
    }
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'OFFSCREEN_CLEAR_CACHE') {
    sessionProbeCache.clear();
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'OFFSCREEN_REVOKE_BLOB_URL') {
    if (msg.blobUrl && activeBlobUrls.has(msg.blobUrl)) {
      URL.revokeObjectURL(msg.blobUrl);
      activeBlobUrls.delete(msg.blobUrl);
    }
    sendResponse({ ok: true });
    return false;
  }

  // Unified single-fetch probe used during scanning: populates sessionProbeCache with verified bytes
  // so subsequent Download ZIP reuses the exact bytes with ZERO duplicate HTTP requests!
  if (msg.type === 'OFFSCREEN_PROBE_VIDEO') {
    const stats = { requests: 0, cacheHits: 0, dedupedInFlight: 0, retries: 0, throttled429s: 0, bytesDownloaded: 0 };
    const collectStats = (delta) => {
      for (const [k, v] of Object.entries(delta)) {
        if (k in stats) stats[k] += v;
      }
    };

    probeVideoVariantSummary(msg.videoId, {
      qualityPreset: msg.qualityPreset || QUALITY_PRESETS.BEST,
      allowFallback: msg.allowFallback !== undefined ? Boolean(msg.allowFallback) : true,
      rangeProbeOnly: Boolean(msg.rangeProbeOnly),
      keepBytes: !msg.rangeProbeOnly,
      cache: sessionProbeCache,
      knownVariants: msg.knownVariants || null,
      timeoutMs: 4500,
      onStats: collectStats
    })
      .then((res) => sendResponse({ ...res, netStats: stats }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err), netStats: stats }));
    return true;
  }

  if (msg.type === 'OFFSCREEN_EXPORT_ZIP') {
    if (activeExportAbortController) {
      activeExportAbortController.abort();
    }
    activeExportAbortController = new AbortController();
    runStreamingBulkZipExport(msg, activeExportAbortController.signal)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }))
      .finally(() => {
        activeExportAbortController = null;
      });
    return true;
  }

  return false;
});

function reportProgress(sessionId, payload) {
  chrome.runtime.sendMessage({
    type: 'OFFSCREEN_EXPORT_PROGRESS',
    sessionId,
    ...payload
  }).catch(() => {});
}

/**
 * Creates a streaming fflate.Zip builder where each media file is pushed immediately via
 * ZipPassThrough (STORE, zero wasted DEFLATE CPU on JPEG/WebP/PNG), while text index.csv
 * uses ZipDeflate (level 6, ~75-85% smaller!).
 */
function createStreamingZipSession(folderBase) {
  const fflate = globalThis.fflate;
  if (!fflate || !fflate.Zip || !fflate.ZipPassThrough) {
    throw new Error('fflate ZIP engine unavailable');
  }

  const zip = new fflate.Zip();
  const chunks = [];
  let zipError = null;
  let finalizeResolve = null;
  let finalizeReject = null;
  let fileCount = 0;
  let bytesAccumulated = 0;
  let zipCpuMs = 0;

  const donePromise = new Promise((resolve, reject) => {
    finalizeResolve = resolve;
    finalizeReject = reject;
  });

  zip.ondata = (err, data, final) => {
    if (err) {
      zipError = err;
      finalizeReject(err);
      return;
    }
    chunks.push(data);
    if (final) {
      const blob = new Blob(chunks, { type: 'application/zip' });
      // Release intermediate chunk references immediately after Blob construction
      chunks.length = 0;
      finalizeResolve(blob);
    }
  };

  return {
    get fileCount() { return fileCount; },
    get bytesAccumulated() { return bytesAccumulated; },
    get zipCpuMs() { return zipCpuMs; },

    addMediaFile(filename, bytes) {
      if (zipError) throw zipError;
      const t0 = performance.now();
      // JPEG, WebP, and PNG are all already compressed — ZipPassThrough avoids wasted CPU
      const stream = new fflate.ZipPassThrough(filename);
      zip.add(stream);
      stream.push(bytes, true);
      zipCpuMs += performance.now() - t0;
      fileCount++;
      bytesAccumulated += bytes.length;
    },

    async finalize(csvText) {
      if (zipError) throw zipError;
      const t0 = performance.now();
      if (csvText) {
        const safeFolder = sanitizeFilenameSegment(folderBase, 45, 'YouTube_Channel');
        const csvBytes = fflate.strToU8(csvText);
        // Text CSV benefits enormously from DEFLATE (~75-85% reduction) in <2ms
        const csvStream = fflate.ZipDeflate
          ? new fflate.ZipDeflate(`${safeFolder}/index.csv`, { level: 6 })
          : new fflate.ZipPassThrough(`${safeFolder}/index.csv`);
        zip.add(csvStream);
        csvStream.push(csvBytes, true);
      }
      zip.end();
      const blob = await donePromise;
      zipCpuMs += performance.now() - t0;
      return blob;
    }
  };
}

async function resolveAndFormatThumbnail(item, {
  qualityPreset,
  allowFallback,
  outputFormat,
  signal,
  onStats,
  onThrottle
}) {
  const resolved = await resolveThumbnailForQuality(item.id, {
    qualityPreset,
    allowFallback,
    includeBytes: true,
    timeoutMs: 6000,
    cache: sessionProbeCache,
    knownVariants: item.variants || null,
    signal,
    onStats,
    onThrottle
  });

  if (!resolved.ok || !resolved.bytes || resolved.bytes.length === 0) {
    return {
      ok: false,
      reason: resolved.reason || 'unavailable',
      usedFallback: false
    };
  }

  let finalAsset = null;

  if (outputFormat === OUTPUT_FORMATS.WEBP) {
    const nativeWebp = await sessionProbeCache.getOrFetch(
      item.id,
      resolved.variant,
      () => fetchAndVerifyVariant(item.id, resolved.variant, {
        formatPath: 'vi_webp',
        timeoutMs: 4500,
        rangeProbeOnly: false,
        keepBytes: true,
        signal,
        onStats,
        onThrottle
      }),
      { requireFullBytes: true, formatPath: 'vi_webp', onStats }
    );

    if (
      nativeWebp?.ok &&
      nativeWebp.bytes &&
      nativeWebp.format === 'webp' &&
      nativeWebp.width >= resolved.width &&
      nativeWebp.height >= resolved.height
    ) {
      finalAsset = {
        bytes: nativeWebp.bytes,
        format: 'webp',
        ext: 'webp',
        width: nativeWebp.width,
        height: nativeWebp.height,
        converted: false
      };
    }
  }

  if (!finalAsset) {
    finalAsset = await convertImageToFormat(resolved.bytes, outputFormat, {
      sourceBlob: resolved.blob
    });
  }

  return {
    ok: true,
    variant: resolved.variant,
    requestedPreset: resolved.requestedPreset,
    usedFallback: Boolean(resolved.usedFallback),
    tier: resolved.tier,
    width: finalAsset.width ?? resolved.width,
    height: finalAsset.height ?? resolved.height,
    format: finalAsset.format,
    ext: finalAsset.ext,
    bytes: finalAsset.bytes
  };
}

async function runStreamingBulkZipExport({
  sessionId,
  items,
  channelName,
  scopeLabel,
  qualityPreset = QUALITY_PRESETS.BEST,
  allowFallback = true,
  outputFormat = OUTPUT_FORMATS.ORIGINAL,
  concurrency = DEFAULT_CONCURRENCY
}, signal) {
  const total = items.length;
  if (total === 0) {
    return { ok: false, error: 'No thumbnails selected.' };
  }

  const exportStartMs = performance.now();
  const padWidth = Math.max(3, String(total).length);
  const folderBase = `${channelName || 'YouTube_Channel'}_${scopeLabel || 'Thumbnails'}_${qualityPreset}`;
  const estimatedParts = Math.max(1, Math.ceil(total / MAX_FILES_PER_ZIP_PART));

  let completed = 0;
  let succeeded = 0;
  let fallbackUsed = 0;
  let skippedNoQuality = 0;
  let failed = 0;
  let partNumber = 0;
  let totalZipCpuMs = 0;
  let totalItemProcessMs = 0;
  let lastProgressAt = 0;

  const netStats = { requests: 0, cacheHits: 0, dedupedInFlight: 0, retries: 0, throttled429s: 0, bytesDownloaded: 0 };
  const recordNet = (delta) => {
    for (const [k, v] of Object.entries(delta)) {
      if (k in netStats) netStats[k] += v;
    }
  };

  let currentZip = createStreamingZipSession(folderBase);
  let currentManifestRows = [];
  const downloadIds = [];

  const flushCurrentZipPart = async (isFinalPart) => {
    if (currentZip.fileCount === 0) return;
    partNumber++;
    reportProgress(sessionId, {
      phase: 'zipping',
      completed,
      total,
      succeeded,
      fallbackUsed,
      skippedNoQuality,
      failed,
      partCurrent: partNumber,
      partTotal: Math.max(estimatedParts, partNumber)
    });

    currentManifestRows.sort((a, b) => a.index - b.index);
    const csvText = buildExportCsvManifest(currentManifestRows);
    const blob = await currentZip.finalize(csvText);
    totalZipCpuMs += currentZip.zipCpuMs;

    const blobUrl = URL.createObjectURL(blob);
    activeBlobUrls.set(blobUrl, Date.now());

    const totalPartsLabel = isFinalPart && partNumber === 1 ? 1 : Math.max(estimatedParts, partNumber);
    const archiveFilename = buildZipArchiveFilename(
      channelName || 'YouTube_Channel',
      `${scopeLabel || 'Thumbnails'}_${qualityPreset}`,
      partNumber,
      totalPartsLabel
    );

    const dlRes = await chrome.runtime.sendMessage({
      type: 'OFFSCREEN_TRIGGER_DOWNLOAD',
      sessionId,
      blobUrl,
      filename: archiveFilename
    });

    if (!dlRes?.ok || dlRes.downloadId == null) {
      if (activeBlobUrls.has(blobUrl)) {
        URL.revokeObjectURL(blobUrl);
        activeBlobUrls.delete(blobUrl);
      }
      throw new Error(dlRes?.error || 'Chrome failed to start the ZIP download.');
    }

    downloadIds.push(dlRes.downloadId);

    currentManifestRows = [];
    if (!isFinalPart) {
      currentZip = createStreamingZipSession(folderBase);
    }
  };

  // Process in adaptive bounded concurrency pool, streaming each finished file straight into ZIP
  // and immediately releasing buffer references!
  const poolResult = await runAdaptivePool(
    items,
    async (item, globalIndex, { reportThrottle }) => {
      const tItem0 = performance.now();
      const result = await resolveAndFormatThumbnail(item, {
        qualityPreset,
        allowFallback,
        outputFormat,
        signal,
        onStats: recordNet,
        onThrottle: reportThrottle
      });
      totalItemProcessMs += performance.now() - tItem0;

      if (signal?.aborted) {
        return { ok: false, cancelled: true };
      }

      if (result.ok && result.bytes && result.bytes.length > 0) {
        // Flush part before exceeding count OR 128 MB byte ceiling
        if (
          currentZip.fileCount >= MAX_FILES_PER_ZIP_PART ||
          (currentZip.fileCount > 0 && currentZip.bytesAccumulated + result.bytes.length > MAX_BYTES_PER_ZIP_PART)
        ) {
          await flushCurrentZipPart(false);
        }

        const filename = buildBulkEntryFilename({
          folderName: folderBase,
          index: globalIndex,
          title: item.title,
          videoId: item.id,
          ext: result.ext,
          padWidth
        });

        // Push directly into streaming ZIP and drop reference immediately!
        currentZip.addMediaFile(filename, result.bytes);

        currentManifestRows.push({
          index: globalIndex + 1,
          videoId: item.id,
          contentType: item.contentType || 'videos',
          title: item.title || '',
          requestedQuality: qualityPreset,
          actualVariant: result.variant,
          resolution: `${result.width}x${result.height}`,
          tier: result.tier || formatResolutionLabel(result.variant, result.width, result.height),
          usedFallback: result.usedFallback,
          outputFormat: result.format,
          byteSize: result.bytes.length,
          filename,
          videoUrl: item.url || `https://www.youtube.com/watch?v=${item.id}`
        });

        succeeded++;
        if (result.usedFallback) fallbackUsed++;
        return { ok: true };
      }

      if (result.reason === 'preferred_quality_unavailable') {
        skippedNoQuality++;
      }
      failed++;
      return { ok: false, reason: result.reason };
    },
    {
      concurrency: clampConcurrency(concurrency),
      minConcurrency: 2,
      signal,
      yieldEvery: 6,
      onItemDone: ({ completed: doneCount }) => {
        completed = doneCount;
        const now = Date.now();
        // Throttle IPC progress updates (~10/sec) to avoid flooding message channel on huge exports
        if (doneCount === total || now - lastProgressAt >= 100) {
          lastProgressAt = now;
          reportProgress(sessionId, {
            phase: 'downloading',
            completed: doneCount,
            total,
            succeeded,
            fallbackUsed,
            skippedNoQuality,
            failed,
            partCurrent: partNumber + 1,
            partTotal: Math.max(estimatedParts, partNumber + 1)
          });
        }
      }
    }
  );

  if (poolResult.cancelled || signal?.aborted) {
    return { ok: false, cancelled: true, succeeded, fallbackUsed, skippedNoQuality, failed, completed };
  }

  // Finalize remaining entries
  await flushCurrentZipPart(true);

  const totalExportDurationMs = performance.now() - exportStartMs;
  const avgThumbnailProcessMs = total > 0 ? totalItemProcessMs / total : 0;

  if (succeeded === 0) {
    const errMsg = skippedNoQuality > 0 && !allowFallback
      ? `No selected thumbnails matched the "${qualityPreset}" quality setting with fallback disabled.`
      : 'None of the selected thumbnails could be downloaded (videos may be unavailable or offline).';
    return {
      ok: false,
      error: errMsg,
      succeeded,
      fallbackUsed,
      skippedNoQuality,
      failed,
      completed
    };
  }

  return {
    ok: true,
    succeeded,
    fallbackUsed,
    skippedNoQuality,
    failed,
    completed,
    outputFormat,
    qualityPreset,
    partsCreated: partNumber,
    downloadIds,
    perf: {
      totalExportDurationMs,
      zipCreationMs: totalZipCpuMs,
      processedThumbnails: total,
      avgThumbnailProcessMs,
      ...netStats
    }
  };
}
