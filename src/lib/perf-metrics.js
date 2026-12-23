// Lightweight performance telemetry tracker for scanning, network resolution, ZIP creation, and memory.

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function sampleHeapBytes() {
  if (typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize) {
    return performance.memory.usedJSHeapSize;
  }
  if (typeof process !== 'undefined' && typeof process.memoryUsage === 'function') {
    return process.memoryUsage().heapUsed;
  }
  return null;
}

export function createPerfMetrics() {
  return {
    scanStartedAtMs: null,
    timeToFirstThumbnailMs: null,
    timeTo50ThumbnailsMs: null,
    timeTo250ThumbnailsMs: null,
    timeTo500ThumbnailsMs: null,
    totalScanDurationMs: null,

    exportStartedAtMs: null,
    totalExportDurationMs: null,
    zipCreationMs: 0,
    avgThumbnailProcessMs: null,
    processedThumbnails: 0,
    totalThumbnailProcessMs: 0,

    networkRequests: 0,
    cacheHits: 0,
    dedupedInFlight: 0,
    retries: 0,
    throttled429s: 0,
    bytesDownloaded: 0,

    domCardsInspected: 0,
    domCardsSkipped: 0,

    peakHeapBytes: sampleHeapBytes()
  };
}

export function markScanStarted(metrics) {
  metrics.scanStartedAtMs = nowMs();
  metrics.timeToFirstThumbnailMs = null;
  metrics.timeTo50ThumbnailsMs = null;
  metrics.timeTo250ThumbnailsMs = null;
  metrics.timeTo500ThumbnailsMs = null;
  metrics.totalScanDurationMs = null;
  recordHeapSample(metrics);
}

export function recordDiscoveryMilestone(metrics, totalDiscovered) {
  if (metrics.scanStartedAtMs == null) return;
  const elapsed = Math.round(nowMs() - metrics.scanStartedAtMs);
  if (totalDiscovered >= 1 && metrics.timeToFirstThumbnailMs === null) {
    metrics.timeToFirstThumbnailMs = elapsed;
  }
  if (totalDiscovered >= 50 && metrics.timeTo50ThumbnailsMs === null) {
    metrics.timeTo50ThumbnailsMs = elapsed;
  }
  if (totalDiscovered >= 250 && metrics.timeTo250ThumbnailsMs === null) {
    metrics.timeTo250ThumbnailsMs = elapsed;
  }
  if (totalDiscovered >= 500 && metrics.timeTo500ThumbnailsMs === null) {
    metrics.timeTo500ThumbnailsMs = elapsed;
  }
  recordHeapSample(metrics);
}

export function markScanFinished(metrics) {
  if (metrics.scanStartedAtMs != null) {
    metrics.totalScanDurationMs = Math.round(nowMs() - metrics.scanStartedAtMs);
  }
  recordHeapSample(metrics);
}

export function recordDomStats(metrics, inspected = 0, skipped = 0) {
  metrics.domCardsInspected += inspected;
  metrics.domCardsSkipped += skipped;
}

export function recordNetworkStats(metrics, delta = {}) {
  if (delta.requests) metrics.networkRequests += delta.requests;
  if (delta.cacheHits) metrics.cacheHits += delta.cacheHits;
  if (delta.dedupedInFlight) metrics.dedupedInFlight += delta.dedupedInFlight;
  if (delta.retries) metrics.retries += delta.retries;
  if (delta.throttled429s) metrics.throttled429s += delta.throttled429s;
  if (delta.bytesDownloaded) metrics.bytesDownloaded += delta.bytesDownloaded;
  recordHeapSample(metrics);
}

export function recordExportMetrics(metrics, {
  totalExportDurationMs = null,
  zipCreationMs = null,
  processedThumbnails = null,
  avgThumbnailProcessMs = null,
  networkRequests = 0,
  cacheHits = 0,
  retries = 0,
  throttled429s = 0,
  bytesDownloaded = 0
} = {}) {
  if (totalExportDurationMs != null) metrics.totalExportDurationMs = Math.round(totalExportDurationMs);
  if (zipCreationMs != null) metrics.zipCreationMs = Math.round(zipCreationMs);
  if (processedThumbnails != null) metrics.processedThumbnails = processedThumbnails;
  if (avgThumbnailProcessMs != null) metrics.avgThumbnailProcessMs = Number(avgThumbnailProcessMs.toFixed(2));
  recordNetworkStats(metrics, { requests: networkRequests, cacheHits, retries, throttled429s, bytesDownloaded });
}

export function recordHeapSample(metrics) {
  const current = sampleHeapBytes();
  if (current !== null && (metrics.peakHeapBytes === null || current > metrics.peakHeapBytes)) {
    metrics.peakHeapBytes = current;
  }
}

export function serializePerfMetrics(metrics) {
  if (!metrics) return createPerfMetrics();
  return {
    timeToFirstThumbnailMs: metrics.timeToFirstThumbnailMs,
    timeTo50ThumbnailsMs: metrics.timeTo50ThumbnailsMs,
    timeTo250ThumbnailsMs: metrics.timeTo250ThumbnailsMs,
    timeTo500ThumbnailsMs: metrics.timeTo500ThumbnailsMs,
    totalScanDurationMs: metrics.totalScanDurationMs,
    totalExportDurationMs: metrics.totalExportDurationMs,
    zipCreationMs: metrics.zipCreationMs,
    avgThumbnailProcessMs: metrics.avgThumbnailProcessMs,
    processedThumbnails: metrics.processedThumbnails,
    networkRequests: metrics.networkRequests,
    cacheHits: metrics.cacheHits,
    dedupedInFlight: metrics.dedupedInFlight,
    retries: metrics.retries,
    throttled429s: metrics.throttled429s,
    bytesDownloaded: metrics.bytesDownloaded,
    domCardsInspected: metrics.domCardsInspected,
    domCardsSkipped: metrics.domCardsSkipped,
    peakHeapBytes: metrics.peakHeapBytes
  };
}
