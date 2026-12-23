// High-performance multi-variant YouTube thumbnail resolver with:
// - Single-fetch verification + byte reuse (eliminates duplicate downloads)
// - Smart priority-ordered probing (1 request on hit instead of 4x fan-out!)
// - In-flight request deduplication (concurrent callers share 1 HTTP request)
// - Bounded LRU byte cache with retained lightweight variant metadata
// - Exponential backoff retries & HTTP 429 throttling callbacks
// - Strict, honest dimension-based tier classification

import { inspectImageBytes } from './image-format.js';
import { executeWithRetry, isRetryableHttpStatus } from './concurrency.js';

export const YOUTUBE_VARIANTS = ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'];
export const FULL_QUALITY_CHAIN = YOUTUBE_VARIANTS;
export const PREVIEW_QUALITY_CHAIN = ['mqdefault', 'hqdefault'];

// YouTube's missing-thumbnail grey placeholder is 120x90 (~1,097 bytes).
export const PLACEHOLDER_MAX_WIDTH = 120;
export const PLACEHOLDER_MAX_BYTES = 1500;

export const QUALITY_PRESETS = {
  BEST: 'best',
  MAX: 'max',
  HD: 'hd',
  SD: 'sd',
  STANDARD: 'standard'
};

export const QUALITY_PRESET_CONFIG = {
  best: {
    id: 'best',
    label: 'Best Available',
    shortLabel: 'Best Available',
    description: 'Automatically chooses the highest verified resolution',
    preferredVariants: ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'],
    fallbackVariants: [],
    minWidth: null,
    minHeight: null,
    alwaysAllowsFallback: true
  },
  max: {
    id: 'max',
    label: 'Maximum Quality',
    shortLabel: 'Maximum Quality',
    description: 'Prefers maxresdefault (highest upload thumbnail)',
    preferredVariants: ['maxresdefault'],
    fallbackVariants: ['sddefault', 'hqdefault', 'mqdefault'],
    minWidth: null,
    minHeight: null,
    alwaysAllowsFallback: false
  },
  hd: {
    id: 'hd',
    label: 'HD (1280×720+)',
    shortLabel: 'HD',
    description: 'Prefers verified 1280×720 or higher HD asset',
    preferredVariants: ['maxresdefault'],
    fallbackVariants: ['sddefault', 'hqdefault', 'mqdefault'],
    minWidth: 1280,
    minHeight: 720,
    alwaysAllowsFallback: false
  },
  sd: {
    id: 'sd',
    label: 'SD (640×480)',
    shortLabel: 'SD',
    description: 'Prefers standard-definition 640×480 asset',
    preferredVariants: ['sddefault'],
    fallbackVariants: ['hqdefault', 'mqdefault'],
    minWidth: null,
    minHeight: null,
    alwaysAllowsFallback: false
  },
  standard: {
    id: 'standard',
    label: 'Standard (480×360)',
    shortLabel: 'Standard',
    description: 'Uses lower-resolution thumbnail for faster, smaller downloads',
    preferredVariants: ['hqdefault'],
    fallbackVariants: ['mqdefault'],
    minWidth: null,
    minHeight: null,
    alwaysAllowsFallback: false
  }
};

export function getQualityPresetConfig(presetId) {
  return QUALITY_PRESET_CONFIG[presetId] || QUALITY_PRESET_CONFIG.best;
}

export function classifyResolutionTier(width, height) {
  if (!width || !height || width <= 0 || height <= 0) return null;
  if (width >= 3840 && height >= 2160) return '4K UHD';
  if (width >= 1920 && height >= 1080) return 'Full HD';
  if (width >= 1280 && height >= 720) return 'HD';
  if (width >= 640 && height >= 480) return 'SD';
  if (width >= 320 && height >= 180) return 'Standard';
  return 'Low';
}

export function formatResolutionLabel(quality, width = null, height = null) {
  if (width && height && width > 0 && height > 0) {
    const tier = classifyResolutionTier(width, height);
    return tier ? `${width}×${height} · ${tier}` : `${width}×${height}`;
  }
  return quality ? `${quality} (unverified)` : 'Unknown';
}

export function formatCompactBadge(width = null, height = null) {
  if (!width || !height || width <= 0 || height <= 0) return null;
  const tier = classifyResolutionTier(width, height);
  const shortTier =
    tier === '4K UHD' ? '4K' :
    tier === 'Full HD' ? 'FHD' :
    tier === 'HD' ? 'HD' :
    tier === 'SD' ? 'SD' :
    tier === 'Standard' ? 'Std' : '';
  return shortTier ? `${width}×${height} ${shortTier}` : `${width}×${height}`;
}

export async function defaultDecodeBlobDimensions(blob, rawBytes = null) {
  if (rawBytes) {
    const parsed = inspectImageBytes(rawBytes);
    if (parsed.valid && parsed.width && parsed.height) {
      return { width: parsed.width, height: parsed.height, format: parsed.format };
    }
  }
  if (blob && typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    const dims = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dims;
  }
  return null;
}

async function fetchWithTimeout(fetchFn, url, options = {}, timeoutMs = 5000, externalSignal = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  try {
    return await fetchFn(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener?.('abort', onExternalAbort);
  }
}

/**
 * Single-fetch verifier with retry/backoff, HTTP 206 full-payload recognition,
 * binary magic-byte inspection, and placeholder width rejection (> 120px).
 */
export async function fetchAndVerifyVariant(videoId, variant, {
  formatPath = 'vi',
  fetchFn = globalThis.fetch,
  decodeDimensionsFn = defaultDecodeBlobDimensions,
  timeoutMs = 5000,
  rangeProbeOnly = false,
  keepBytes = true,
  maxRetries = 2,
  signal = null,
  onStats = null,
  onThrottle = null
} = {}) {
  const ext = formatPath === 'vi_webp' ? 'webp' : 'jpg';
  const url = `https://i.ytimg.com/${formatPath}/${videoId}/${variant}.${ext}`;

  const attemptFetch = async (useRange) => {
    const opts = { method: 'GET', cache: 'default' };
    if (useRange) {
      opts.headers = { Range: 'bytes=0-32767' };
    }
    if (onStats) onStats({ requests: 1 });
    return await fetchWithTimeout(fetchFn, url, opts, timeoutMs, signal);
  };

  try {
    return await executeWithRetry(
      async () => {
        let res = await attemptFetch(rangeProbeOnly);

        // Retry without Range if server rejects Range header
        if (rangeProbeOnly && res && (res.status === 416 || res.status === 400)) {
          res = await attemptFetch(false);
        }

        if (!res) {
          return { ok: false, status: 'network_error', variant, url, retryable: true };
        }

        if (!res.ok && res.status !== 206) {
          const retryAfterRaw = res.headers?.get?.('retry-after');
          const retryAfterSeconds = retryAfterRaw ? Number.parseFloat(retryAfterRaw) : null;
          if (isRetryableHttpStatus(res.status)) {
            return {
              ok: false,
              status: res.status === 429 ? 'rate_limited' : 'http_error',
              variant,
              url,
              httpStatus: res.status,
              retryable: true,
              retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : null
            };
          }
          return { ok: false, status: 'unavailable', variant, url, httpStatus: res.status, retryable: false };
        }

        const contentType = res.headers?.get?.('content-type') || '';
        if (contentType && !contentType.toLowerCase().startsWith('image/')) {
          return { ok: false, status: 'invalid_content_type', variant, url, httpStatus: res.status };
        }

        const blob = await res.blob();
        if (!blob || blob.size === 0) {
          return { ok: false, status: 'empty', variant, url, httpStatus: res.status };
        }

        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (onStats) onStats({ bytesDownloaded: bytes.length });

        const binInfo = inspectImageBytes(bytes);
        if (!binInfo.valid) {
          return { ok: false, status: 'invalid_image', variant, url, httpStatus: res.status };
        }

        // Determine whether a 206 partial response actually transferred the entire file!
        let fullByteLength = bytes.length;
        let isTruncatedPartial = false;
        if (res.status === 206) {
          const cr = res.headers?.get?.('content-range') || '';
          const crMatch = cr.match(/\/(\d+)$/);
          if (crMatch) {
            fullByteLength = Number.parseInt(crMatch[1], 10);
            isTruncatedPartial = bytes.length < fullByteLength;
          } else {
            isTruncatedPartial = true;
          }
        }

        let width = binInfo.width;
        let height = binInfo.height;

        if ((!width || !height) && !isTruncatedPartial) {
          try {
            const dims = await decodeDimensionsFn(blob, bytes);
            width = dims?.width ?? null;
            height = dims?.height ?? null;
          } catch {
            return { ok: false, status: 'corrupt_image', variant, url, httpStatus: res.status };
          }
        }

        // If 32 KB Range lacked SOF markers, fall back to full GET once
        if ((!width || !height) && isTruncatedPartial) {
          return await fetchAndVerifyVariant(videoId, variant, {
            formatPath,
            fetchFn,
            decodeDimensionsFn,
            timeoutMs,
            rangeProbeOnly: false,
            keepBytes,
            maxRetries: 0,
            signal,
            onStats,
            onThrottle
          });
        }

        if (!width || !height || width <= PLACEHOLDER_MAX_WIDTH) {
          return {
            ok: false,
            status: 'placeholder',
            variant,
            url,
            width,
            height,
            httpStatus: res.status
          };
        }

        const isFullPayload = !isTruncatedPartial;
        const verified = {
          ok: true,
          status: 'available',
          videoId,
          variant,
          quality: variant,
          url,
          format: binInfo.format,
          mime: binInfo.mime,
          width,
          height,
          tier: classifyResolutionTier(width, height),
          label: formatResolutionLabel(variant, width, height),
          byteLength: fullByteLength,
          isFullPayload
        };

        // Reuse bytes whenever we received a complete file (even from a Range request for <=32KB images!)
        if (keepBytes && isFullPayload) {
          verified.bytes = bytes;
          verified.blob = blob;
        }

        return verified;
      },
      {
        maxRetries,
        baseDelayMs: 250,
        maxDelayMs: 4000,
        signal,
        onRetry: () => { if (onStats) onStats({ retries: 1 }); },
        onThrottle: (retryAfterSeconds) => {
          if (onStats) onStats({ throttled429s: 1 });
          if (onThrottle) onThrottle(retryAfterSeconds);
        }
      }
    );
  } catch (err) {
    if (err?.name === 'AbortError' && signal?.aborted) {
      throw err;
    }
    const reason = err?.name === 'AbortError' ? 'timeout' : 'network_error';
    return { ok: false, status: reason, variant, url };
  }
}

/**
 * Bounded LRU cache storing:
 *  1. Lightweight verified metadata (width, height, 404/placeholder status) for thousands of videos.
 *  2. Full verified image byte buffers up to maxBytes (default 48 MB), automatically evicting oldest
 *     buffers while retaining metadata so exported thumbnails reuse cached bytes with ZERO re-fetches!
 *  3. In-flight Promise map so concurrent requests for the same (videoId, variant) deduplicate into 1 fetch.
 */
export class ThumbnailProbeCache {
  constructor({ maxBytes = 48 * 1024 * 1024 } = {}) {
    this.entries = new Map();
    this.inFlight = new Map(); // key -> Promise
    this.payloadOrder = [];    // FIFO/LRU queue of { videoId, key, size }
    this.totalCachedBytes = 0;
    this.maxBytes = maxBytes;
    this.stats = { hits: 0, misses: 0, deduped: 0, evictions: 0 };
  }

  _key(videoId, variant, formatPath = 'vi') {
    return `${formatPath}:${videoId}:${variant}`;
  }

  getVariant(videoId, variant, formatPath = 'vi') {
    const k = formatPath === 'vi' ? variant : `${formatPath}:${variant}`;
    return this.entries.get(videoId)?.variants?.[k] || null;
  }

  getAllVariants(videoId) {
    return this.entries.get(videoId)?.variants || {};
  }

  /**
   * Seeds lightweight metadata discovered earlier (e.g., from background scan) so offscreen export
   * never wastes HTTP requests re-probing known 404/placeholder variants!
   */
  seedMetadata(videoId, variantsMap) {
    if (!videoId || !variantsMap) return;
    let record = this.entries.get(videoId);
    if (!record) {
      record = { variants: {}, updatedAt: Date.now() };
      this.entries.set(videoId, record);
    }
    for (const [variant, meta] of Object.entries(variantsMap)) {
      if (!meta) continue;
      const existing = record.variants[variant];
      // Never overwrite a full-payload cached entry with metadata-only
      if (existing?.isFullPayload && existing?.bytes) continue;
      record.variants[variant] = { ...meta, isFullPayload: Boolean(meta.isFullPayload && meta.bytes) };
    }
  }

  setVariant(videoId, variant, result, formatPath = 'vi') {
    const k = formatPath === 'vi' ? variant : `${formatPath}:${variant}`;
    let record = this.entries.get(videoId);
    if (!record) {
      record = { variants: {}, updatedAt: Date.now() };
      this.entries.set(videoId, record);
    }

    const prev = record.variants[k];
    if (prev?.bytes) {
      this.totalCachedBytes = Math.max(0, this.totalCachedBytes - prev.bytes.length);
    }

    record.variants[k] = result;
    record.updatedAt = Date.now();

    if (result?.ok && result.bytes && result.isFullPayload) {
      this.totalCachedBytes += result.bytes.length;
      this.payloadOrder.push({ videoId, key: k, size: result.bytes.length });
      this.evictIfNeeded();
    }
  }

  /**
   * Coalesces concurrent fetches for the same (videoId, variant, formatPath) into a single network call.
   */
  async getOrFetch(videoId, variant, fetcherFn, { requireFullBytes = false, formatPath = 'vi', onStats = null } = {}) {
    const cached = this.getVariant(videoId, variant, formatPath);
    if (cached && (!requireFullBytes || !cached.ok || (cached.isFullPayload && cached.bytes))) {
      this.stats.hits++;
      if (onStats) onStats({ cacheHits: 1 });
      return cached;
    }

    const inflightKey = `${this._key(videoId, variant, formatPath)}:${requireFullBytes ? 'full' : 'meta'}`;
    if (this.inFlight.has(inflightKey)) {
      this.stats.deduped++;
      if (onStats) onStats({ dedupedInFlight: 1 });
      return await this.inFlight.get(inflightKey);
    }

    this.stats.misses++;
    const promise = Promise.resolve()
      .then(() => fetcherFn())
      .then((res) => {
        // Don't permanently cache transient network/rate-limit failures
        const isTransient = res && !res.ok && (res.status === 'network_error' || res.status === 'timeout' || res.status === 'rate_limited');
        if (!isTransient) {
          this.setVariant(videoId, variant, res, formatPath);
        }
        return res;
      })
      .finally(() => {
        this.inFlight.delete(inflightKey);
      });

    this.inFlight.set(inflightKey, promise);
    return await promise;
  }

  evictIfNeeded() {
    while (this.totalCachedBytes > this.maxBytes && this.payloadOrder.length > 0) {
      const oldest = this.payloadOrder.shift();
      const entry = this.entries.get(oldest.videoId)?.variants?.[oldest.key];
      if (entry && entry.bytes) {
        this.totalCachedBytes = Math.max(0, this.totalCachedBytes - entry.bytes.length);
        delete entry.bytes;
        delete entry.blob;
        entry.isFullPayload = false;
        this.stats.evictions++;
      }
    }
  }

  clear() {
    this.entries.clear();
    this.inFlight.clear();
    this.payloadOrder = [];
    this.totalCachedBytes = 0;
  }
}

/**
 * Probes all 4 YouTube variants in parallel (used in Single Video Mode where probing 4 URLs for
 * 1 video is instant and enables zero-latency dropdown switching).
 */
export async function probeAllVariants(videoId, {
  variants = YOUTUBE_VARIANTS,
  fetchFn = globalThis.fetch,
  decodeDimensionsFn = defaultDecodeBlobDimensions,
  timeoutMs = 5000,
  rangeProbeOnly = false,
  keepBytes = !rangeProbeOnly,
  cache = null,
  signal = null,
  onStats = null
} = {}) {
  const results = {};

  await Promise.all(
    variants.map(async (variant) => {
      const doFetch = () => fetchAndVerifyVariant(videoId, variant, {
        fetchFn,
        decodeDimensionsFn,
        timeoutMs,
        rangeProbeOnly,
        keepBytes,
        signal,
        onStats
      });

      if (cache) {
        results[variant] = await cache.getOrFetch(videoId, variant, doFetch, {
          requireFullBytes: keepBytes,
          onStats
        });
      } else {
        results[variant] = await doFetch();
      }
    })
  );

  const available = [];
  const unavailable = [];
  for (const variant of variants) {
    const r = results[variant];
    if (r?.ok) available.push(r);
    else unavailable.push({ variant, reason: r?.status || 'unavailable' });
  }

  return {
    videoId,
    variants: results,
    available,
    unavailable,
    best: available[0] || null
  };
}

/**
 * Evaluates a probed variant map against qualityPreset & allowFallback with ZERO network calls.
 * Distinguishes between "confirmed unavailable" vs "not yet probed (pending)" when smart
 * priority probing stopped early on a higher hit!
 */
export function selectVariantFromProbed(variantsMap, {
  qualityPreset = QUALITY_PRESETS.BEST,
  allowFallback = true
} = {}) {
  const cfg = getQualityPresetConfig(qualityPreset);

  const meetsMinimum = (candidate) => {
    if (!candidate || !candidate.ok) return false;
    if (cfg.minWidth && (!candidate.width || candidate.width < cfg.minWidth)) return false;
    if (cfg.minHeight && (!candidate.height || candidate.height < cfg.minHeight)) return false;
    return true;
  };

  let preferredUnprobed = false;
  for (const v of cfg.preferredVariants) {
    const candidate = variantsMap?.[v];
    if (candidate === undefined) {
      preferredUnprobed = true;
      continue;
    }
    if (meetsMinimum(candidate)) {
      return {
        ok: true,
        selected: candidate,
        requestedPreset: cfg.id,
        usedFallback: false,
        fallbackReason: null
      };
    }
  }

  // If smart scan probed maxresdefault (and stopped early) while user switched to SD/Standard,
  // signal needsProbe instead of falsely claiming SD/Standard is unavailable!
  if (preferredUnprobed) {
    return {
      ok: false,
      pending: true,
      selected: null,
      requestedPreset: cfg.id,
      usedFallback: false,
      reason: 'not_probed_yet'
    };
  }

  const canFallback = cfg.alwaysAllowsFallback || allowFallback;
  if (canFallback) {
    const fallbackChain = [
      ...cfg.preferredVariants.filter((v) => variantsMap?.[v]?.ok && !meetsMinimum(variantsMap[v])),
      ...cfg.fallbackVariants
    ];
    const visited = new Set();
    for (const v of fallbackChain) {
      if (visited.has(v)) continue;
      visited.add(v);
      const candidate = variantsMap?.[v];
      if (candidate?.ok) {
        return {
          ok: true,
          selected: candidate,
          requestedPreset: cfg.id,
          usedFallback: true,
          fallbackReason: `${cfg.shortLabel} unavailable`
        };
      }
    }
  }

  return {
    ok: false,
    pending: false,
    selected: null,
    requestedPreset: cfg.id,
    usedFallback: false,
    reason: canFallback ? 'all_unavailable' : 'preferred_quality_unavailable'
  };
}

/**
 * Resolves a thumbnail according to qualityPreset + allowFallback.
 * Fetches ONLY the minimum variants needed, stops on first valid hit, reuses cache,
 * and avoids re-fetching known 404 variants seeded from earlier channel scanning.
 */
export async function resolveThumbnailForQuality(videoId, {
  qualityPreset = QUALITY_PRESETS.BEST,
  allowFallback = true,
  fetchFn = globalThis.fetch,
  decodeDimensionsFn = defaultDecodeBlobDimensions,
  timeoutMs = 5000,
  includeBytes = true,
  rangeProbeOnly = false,
  cache = null,
  knownVariants = null,
  signal = null,
  onStats = null,
  onThrottle = null
} = {}) {
  if (cache && knownVariants) {
    cache.seedMetadata(videoId, knownVariants);
  }

  const cfg = getQualityPresetConfig(qualityPreset);
  const canFallback = cfg.alwaysAllowsFallback || allowFallback;
  const tried = {};
  const unavailableQualities = [];

  const probeOne = async (variant) => {
    // Check seeded metadata when no cache object was supplied
    if (!cache && knownVariants?.[variant] && !knownVariants[variant].ok) {
      tried[variant] = knownVariants[variant];
      unavailableQualities.push({ variant, reason: knownVariants[variant].status || 'unavailable' });
      if (onStats) onStats({ cacheHits: 1 });
      return knownVariants[variant];
    }

    const doFetch = () => fetchAndVerifyVariant(videoId, variant, {
      fetchFn,
      decodeDimensionsFn,
      timeoutMs,
      rangeProbeOnly: !includeBytes && rangeProbeOnly,
      keepBytes: includeBytes,
      signal,
      onStats,
      onThrottle
    });

    const res = cache
      ? await cache.getOrFetch(videoId, variant, doFetch, { requireFullBytes: includeBytes, onStats })
      : await doFetch();

    tried[variant] = res;
    if (!res.ok) unavailableQualities.push({ variant, reason: res.status });
    return res;
  };

  const meetsMinimum = (candidate) => {
    if (!candidate || !candidate.ok) return false;
    if (cfg.minWidth && (!candidate.width || candidate.width < cfg.minWidth)) return false;
    if (cfg.minHeight && (!candidate.height || candidate.height < cfg.minHeight)) return false;
    return true;
  };

  let subMinPreferred = null;
  for (const variant of cfg.preferredVariants) {
    const res = await probeOne(variant);
    if (meetsMinimum(res)) {
      return {
        ...res,
        requestedPreset: cfg.id,
        usedFallback: false,
        unavailableQualities,
        probedMap: tried
      };
    }
    if (res.ok && !subMinPreferred) subMinPreferred = res;
  }

  if (canFallback) {
    if (subMinPreferred) {
      return {
        ...subMinPreferred,
        requestedPreset: cfg.id,
        usedFallback: true,
        fallbackReason: `${cfg.shortLabel} dimensions not met (${subMinPreferred.width}×${subMinPreferred.height})`,
        unavailableQualities,
        probedMap: tried
      };
    }

    for (const variant of cfg.fallbackVariants) {
      if (tried[variant]) continue;
      const res = await probeOne(variant);
      if (res.ok) {
        return {
          ...res,
          requestedPreset: cfg.id,
          usedFallback: true,
          fallbackReason: `${cfg.shortLabel} unavailable`,
          unavailableQualities,
          probedMap: tried
        };
      }
    }
  }

  return {
    ok: false,
    videoId,
    requestedPreset: cfg.id,
    usedFallback: false,
    reason: canFallback ? 'unavailable' : 'preferred_quality_unavailable',
    unavailableQualities,
    probedMap: tried
  };
}

export async function resolveHighestQualityThumbnail(videoId, options = {}) {
  return await resolveThumbnailForQuality(videoId, {
    ...options,
    qualityPreset: QUALITY_PRESETS.BEST,
    allowFallback: true
  });
}

/**
 * High-efficiency channel-scan probe:
 * Probes sequentially in priority order for the active qualityPreset and STOPS IMMEDIATELY
 * on the first verified hit (1 request instead of 4x fan-out!).
 * When cache is provided & keepBytes is true, stores verified full bytes in the bounded LRU cache
 * so clicking Download ZIP later reuses the exact bytes with ZERO duplicate HTTP requests!
 */
export async function probeVideoVariantSummary(videoId, {
  qualityPreset = QUALITY_PRESETS.BEST,
  allowFallback = true,
  fetchFn = globalThis.fetch,
  decodeDimensionsFn = defaultDecodeBlobDimensions,
  timeoutMs = 4500,
  rangeProbeOnly = false,
  keepBytes = false,
  cache = null,
  knownVariants = null,
  signal = null,
  onStats = null,
  onThrottle = null
} = {}) {
  const resolved = await resolveThumbnailForQuality(videoId, {
    qualityPreset,
    allowFallback: true, // Always discover at least the best available fallback so card displays real dimensions
    fetchFn,
    decodeDimensionsFn,
    timeoutMs,
    includeBytes: keepBytes && !rangeProbeOnly,
    rangeProbeOnly,
    cache,
    knownVariants,
    signal,
    onStats,
    onThrottle
  });

  // Merge any previously known variants with newly probed variants (compact metadata only)
  const compactVariants = { ...(knownVariants || {}) };
  const probedSource = resolved.probedMap || {};
  for (const [v, r] of Object.entries(probedSource)) {
    if (r?.ok) {
      compactVariants[v] = {
        ok: true,
        variant: v,
        url: r.url,
        width: r.width,
        height: r.height,
        tier: r.tier,
        format: r.format,
        byteLength: r.byteLength
      };
    } else if (r) {
      compactVariants[v] = {
        ok: false,
        variant: v,
        status: r.status || 'unavailable'
      };
    }
  }

  const best = resolved.ok ? compactVariants[resolved.variant] : null;
  const unavailableVariants = Object.entries(compactVariants)
    .filter(([, meta]) => !meta?.ok)
    .map(([v]) => v);

  return {
    ok: Boolean(best),
    videoId,
    variants: compactVariants,
    best,
    unavailableVariants
  };
}

export async function verifyThumbnailAvailability(videoId, {
  qualities = PREVIEW_QUALITY_CHAIN,
  fetchFn = globalThis.fetch,
  timeoutMs = 4000
} = {}) {
  const baseUrl = `https://i.ytimg.com/vi/${videoId}`;
  for (const quality of qualities) {
    const url = `${baseUrl}/${quality}.jpg`;
    try {
      const res = await fetchWithTimeout(fetchFn, url, { method: 'HEAD', cache: 'default' }, timeoutMs);
      if (!res || !res.ok) continue;
      const contentType = res.headers?.get?.('content-type') || '';
      if (contentType && !contentType.toLowerCase().startsWith('image/')) continue;
      const lenHeader = res.headers?.get?.('content-length');
      if (lenHeader !== null && lenHeader !== undefined) {
        const len = Number.parseInt(lenHeader, 10);
        if (Number.isFinite(len) && len <= PLACEHOLDER_MAX_BYTES) continue;
      }
      return { ok: true, videoId, previewUrl: url, quality };
    } catch {
      // Try next variant
    }
  }
  return { ok: false, videoId };
}
