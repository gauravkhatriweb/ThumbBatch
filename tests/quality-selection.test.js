import test from 'node:test';
import assert from 'node:assert/strict';

import {
  OUTPUT_FORMATS,
  inspectImageBytes,
  convertImageToFormat
} from '../src/lib/image-format.js';
import {
  QUALITY_PRESETS,
  ThumbnailProbeCache,
  classifyResolutionTier,
  formatResolutionLabel,
  formatCompactBadge,
  probeAllVariants,
  selectVariantFromProbed,
  resolveThumbnailForQuality,
  probeVideoVariantSummary
} from '../src/lib/thumbnail-resolver.js';
import {
  THUMB_STATUS,
  createScanSession,
  addDiscoveredItems,
  updateItemThumbStatus,
  evaluateItemQuality,
  computeQualityStats,
  getFilteredPage
} from '../src/lib/scan-state.js';

// --- Genuine Minimal Binary Image Generators (JPEG SOF0, PNG IHDR, WebP VP8X / VP8L) ---

export function makeValidJpegBytes(width, height, extraPadding = 64) {
  // SOI (FF D8) + APP0 JFIF (FF E0) + SOF0 (FF C0) with exact height/width + EOI (FF D9)
  const buf = new Uint8Array(2 + 18 + 13 + extraPadding + 2);
  let o = 0;
  // SOI
  buf[o++] = 0xFF; buf[o++] = 0xD8;
  // APP0 (length 16)
  buf[o++] = 0xFF; buf[o++] = 0xE0;
  buf[o++] = 0x00; buf[o++] = 0x10;
  buf[o++] = 0x4A; buf[o++] = 0x46; buf[o++] = 0x49; buf[o++] = 0x46; buf[o++] = 0x00; // JFIF\0
  buf[o++] = 0x01; buf[o++] = 0x01; buf[o++] = 0x00;
  buf[o++] = 0x00; buf[o++] = 0x01; buf[o++] = 0x00; buf[o++] = 0x01;
  buf[o++] = 0x00; buf[o++] = 0x00;
  // SOF0 (marker FF C0, length 11)
  buf[o++] = 0xFF; buf[o++] = 0xC0;
  buf[o++] = 0x00; buf[o++] = 0x0B;
  buf[o++] = 0x08; // precision
  buf[o++] = (height >> 8) & 0xFF; buf[o++] = height & 0xFF;
  buf[o++] = (width >> 8) & 0xFF; buf[o++] = width & 0xFF;
  buf[o++] = 0x01; buf[o++] = 0x01; buf[o++] = 0x11; buf[o++] = 0x00;
  // EOI at end
  buf[buf.length - 2] = 0xFF;
  buf[buf.length - 1] = 0xD9;
  return buf;
}

export function makeValidPngBytes(width, height) {
  const buf = new Uint8Array(33);
  const sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  buf.set(sig, 0);
  // IHDR length = 13
  buf[8] = 0; buf[9] = 0; buf[10] = 0; buf[11] = 13;
  // "IHDR"
  buf[12] = 0x49; buf[13] = 0x48; buf[14] = 0x44; buf[15] = 0x52;
  // width BE
  buf[16] = (width >>> 24) & 0xFF;
  buf[17] = (width >>> 16) & 0xFF;
  buf[18] = (width >>> 8) & 0xFF;
  buf[19] = width & 0xFF;
  // height BE
  buf[20] = (height >>> 24) & 0xFF;
  buf[21] = (height >>> 16) & 0xFF;
  buf[22] = (height >>> 8) & 0xFF;
  buf[23] = height & 0xFF;
  return buf;
}

export function makeValidWebpVp8xBytes(width, height) {
  const buf = new Uint8Array(30);
  // "RIFF"
  buf[0] = 0x52; buf[1] = 0x49; buf[2] = 0x46; buf[3] = 0x46;
  // file size LE
  buf[4] = 22;
  // "WEBP"
  buf[8] = 0x57; buf[9] = 0x45; buf[10] = 0x42; buf[11] = 0x50;
  // "VP8X"
  buf[12] = 0x56; buf[13] = 0x50; buf[14] = 0x38; buf[15] = 0x58;
  buf[16] = 10;
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xFF; buf[25] = (wMinus1 >> 8) & 0xFF; buf[26] = (wMinus1 >> 16) & 0xFF;
  buf[27] = hMinus1 & 0xFF; buf[28] = (hMinus1 >> 8) & 0xFF; buf[29] = (hMinus1 >> 16) & 0xFF;
  return buf;
}

function mockImageResponse(bytes, { status = 200, contentType = 'image/jpeg' } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Map([
      ['content-type', contentType],
      ['content-length', String(bytes.length)]
    ]),
    blob: async () => ({
      size: bytes.length,
      type: contentType,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    })
  };
}

// --- 1. Honest Dimension Labeling ---

test('Dimension tier classification never inflates labels beyond verified pixel dimensions', () => {
  assert.equal(classifyResolutionTier(3840, 2160), '4K UHD');
  assert.equal(classifyResolutionTier(1920, 1080), 'Full HD');
  assert.equal(classifyResolutionTier(1280, 720), 'HD');
  // Non-HD 1024x576 MUST NOT be labeled HD!
  assert.equal(classifyResolutionTier(1024, 576), 'SD');
  assert.equal(classifyResolutionTier(640, 480), 'SD');
  assert.equal(classifyResolutionTier(480, 360), 'Standard');
  assert.equal(classifyResolutionTier(320, 180), 'Standard');

  assert.equal(formatResolutionLabel('maxresdefault', 1280, 720), '1280×720 · HD');
  assert.equal(formatResolutionLabel('maxresdefault', null, null), 'maxresdefault (unverified)');
  assert.equal(formatCompactBadge(1280, 720), '1280×720 HD');
  assert.equal(formatCompactBadge(640, 480), '640×480 SD');
  assert.equal(formatCompactBadge(480, 360), '480×360 Std');
});

// --- 2. Binary Image Inspection & Genuine Format Conversion ---

test('inspectImageBytes accurately parses real JPEG, PNG, and WebP headers and rejects corrupt/HTML data', () => {
  const jpg = inspectImageBytes(makeValidJpegBytes(1280, 720));
  assert.equal(jpg.valid, true);
  assert.equal(jpg.format, 'jpg');
  assert.equal(jpg.width, 1280);
  assert.equal(jpg.height, 720);

  const png = inspectImageBytes(makeValidPngBytes(1920, 1080));
  assert.equal(png.valid, true);
  assert.equal(png.format, 'png');
  assert.equal(png.width, 1920);
  assert.equal(png.height, 1080);

  const webp = inspectImageBytes(makeValidWebpVp8xBytes(640, 480));
  assert.equal(webp.valid, true);
  assert.equal(webp.format, 'webp');
  assert.equal(webp.width, 640);
  assert.equal(webp.height, 480);

  // Reject HTML error payload masquerading as image
  const html = new TextEncoder().encode('<!DOCTYPE html><html><body>404 Not Found</body></html>');
  assert.equal(inspectImageBytes(html).valid, false);
  assert.equal(inspectImageBytes(new Uint8Array(0)).valid, false);
});

test('convertImageToFormat performs real conversion and refuses silent extension renaming', async () => {
  const srcJpg = makeValidJpegBytes(1280, 720);

  // Original passes through untouched
  const orig = await convertImageToFormat(srcJpg, OUTPUT_FORMATS.ORIGINAL);
  assert.equal(orig.format, 'jpg');
  assert.equal(orig.ext, 'jpg');
  assert.equal(orig.converted, false);
  assert.deepEqual(orig.bytes, srcJpg);

  // JPG -> PNG with genuine PNG transcode
  const pngOut = await convertImageToFormat(srcJpg, OUTPUT_FORMATS.PNG, {
    transcodeFn: async (_blob, mime) => {
      assert.equal(mime, 'image/png');
      const pngBytes = makeValidPngBytes(1280, 720);
      return { size: pngBytes.length, arrayBuffer: async () => pngBytes.buffer };
    }
  });
  assert.equal(pngOut.format, 'png');
  assert.equal(pngOut.ext, 'png');
  assert.equal(pngOut.converted, true);
  assert.equal(inspectImageBytes(pngOut.bytes).format, 'png');
  assert.equal(inspectImageBytes(pngOut.bytes).width, 1280);

  // JPG -> WebP with genuine WebP transcode
  const webpOut = await convertImageToFormat(srcJpg, OUTPUT_FORMATS.WEBP, {
    transcodeFn: async (_blob, mime) => {
      assert.equal(mime, 'image/webp');
      const webpBytes = makeValidWebpVp8xBytes(1280, 720);
      return { size: webpBytes.length, arrayBuffer: async () => webpBytes.buffer };
    }
  });
  assert.equal(webpOut.format, 'webp');
  assert.equal(webpOut.ext, 'webp');
  assert.equal(inspectImageBytes(webpOut.bytes).format, 'webp');

  // Guard: If browser canvas silently emits PNG when WebP was requested, convertImageToFormat MUST reject!
  await assert.rejects(
    () => convertImageToFormat(srcJpg, OUTPUT_FORMATS.WEBP, {
      transcodeFn: async () => {
        const wrongPng = makeValidPngBytes(1280, 720);
        return { size: wrongPng.length, arrayBuffer: async () => wrongPng.buffer };
      }
    }),
    /instead of requested WebP/i
  );
});

// --- 3. Quality Selection Scenarios (Requirement 6) ---

test('Scenario A: Video with Maximum Resolution (1280x720) supports all 5 quality options with zero redundant fetches via cache', async () => {
  let fetchCalls = 0;
  const fetchFn = async (url) => {
    fetchCalls++;
    if (url.includes('maxresdefault')) return mockImageResponse(makeValidJpegBytes(1280, 720));
    if (url.includes('sddefault')) return mockImageResponse(makeValidJpegBytes(640, 480));
    if (url.includes('hqdefault')) return mockImageResponse(makeValidJpegBytes(480, 360));
    if (url.includes('mqdefault')) return mockImageResponse(makeValidJpegBytes(320, 180));
    return { ok: false, status: 404, headers: new Map() };
  };

  const cache = new ThumbnailProbeCache();
  const inv = await probeAllVariants('hdVideo0001', { fetchFn, cache, keepBytes: true });
  assert.equal(fetchCalls, 4); // Exactly 1 fetch per variant
  assert.equal(inv.available.length, 4);
  assert.equal(inv.unavailable.length, 0);

  // Verify every preset reuses cache (0 additional HTTP fetches!)
  const best = await resolveThumbnailForQuality('hdVideo0001', { qualityPreset: QUALITY_PRESETS.BEST, fetchFn, cache });
  const max = await resolveThumbnailForQuality('hdVideo0001', { qualityPreset: QUALITY_PRESETS.MAX, allowFallback: false, fetchFn, cache });
  const hd = await resolveThumbnailForQuality('hdVideo0001', { qualityPreset: QUALITY_PRESETS.HD, allowFallback: false, fetchFn, cache });
  const sd = await resolveThumbnailForQuality('hdVideo0001', { qualityPreset: QUALITY_PRESETS.SD, allowFallback: false, fetchFn, cache });
  const std = await resolveThumbnailForQuality('hdVideo0001', { qualityPreset: QUALITY_PRESETS.STANDARD, allowFallback: false, fetchFn, cache });

  assert.equal(fetchCalls, 4); // ZERO extra network requests!
  assert.equal(best.width, 1280); assert.equal(best.usedFallback, false);
  assert.equal(max.width, 1280);  assert.equal(max.usedFallback, false);
  assert.equal(hd.width, 1280);   assert.equal(hd.tier, 'HD'); assert.equal(hd.usedFallback, false);
  assert.equal(sd.width, 640);    assert.equal(sd.tier, 'SD'); assert.equal(sd.usedFallback, false);
  assert.equal(std.width, 480);   assert.equal(std.tier, 'Standard'); assert.equal(std.usedFallback, false);
});

test('Scenario B: Video where Maximum Resolution is unavailable (404) falls back accurately when enabled and blocks when disabled', async () => {
  const fetchFn = async (url) => {
    if (url.includes('maxresdefault')) return { ok: false, status: 404, headers: new Map() };
    if (url.includes('sddefault')) return mockImageResponse(makeValidJpegBytes(640, 480));
    if (url.includes('hqdefault')) return mockImageResponse(makeValidJpegBytes(480, 360));
    if (url.includes('mqdefault')) return mockImageResponse(makeValidJpegBytes(320, 180));
    return { ok: false, status: 404, headers: new Map() };
  };

  // HD with fallback ON -> gracefully falls back to 640x480 SD and discloses usedFallback = true
  const hdFallback = await resolveThumbnailForQuality('noMax000001', {
    qualityPreset: QUALITY_PRESETS.HD,
    allowFallback: true,
    fetchFn
  });
  assert.equal(hdFallback.ok, true);
  assert.equal(hdFallback.variant, 'sddefault');
  assert.equal(hdFallback.width, 640);
  assert.equal(hdFallback.tier, 'SD'); // Honestly labeled SD, NOT HD!
  assert.equal(hdFallback.usedFallback, true);

  // HD with fallback OFF -> refuses to silently serve SD
  const hdStrict = await resolveThumbnailForQuality('noMax000001', {
    qualityPreset: QUALITY_PRESETS.HD,
    allowFallback: false,
    fetchFn
  });
  assert.equal(hdStrict.ok, false);
  assert.equal(hdStrict.reason, 'preferred_quality_unavailable');
});

test('Scenario C: Legacy video where ONLY Standard quality (480x360 hqdefault) exists', async () => {
  const fetchFn = async (url) => {
    if (url.includes('hqdefault')) return mockImageResponse(makeValidJpegBytes(480, 360));
    if (url.includes('mqdefault')) return mockImageResponse(makeValidJpegBytes(320, 180));
    return { ok: false, status: 404, headers: new Map() };
  };

  const best = await resolveThumbnailForQuality('zoo20050001', { qualityPreset: QUALITY_PRESETS.BEST, fetchFn });
  assert.equal(best.ok, true);
  assert.equal(best.variant, 'hqdefault');
  assert.equal(best.width, 480);
  assert.equal(best.height, 360);
  assert.equal(best.tier, 'Standard');

  const sdWithFallback = await resolveThumbnailForQuality('zoo20050001', {
    qualityPreset: QUALITY_PRESETS.SD,
    allowFallback: true,
    fetchFn
  });
  assert.equal(sdWithFallback.ok, true);
  assert.equal(sdWithFallback.variant, 'hqdefault');
  assert.equal(sdWithFallback.usedFallback, true);

  const sdStrict = await resolveThumbnailForQuality('zoo20050001', {
    qualityPreset: QUALITY_PRESETS.SD,
    allowFallback: false,
    fetchFn
  });
  assert.equal(sdStrict.ok, false);
});

test('Scenario D: YouTube 120x90 grey placeholder (HTTP 200 OK) is rejected and tracked as placeholder', async () => {
  const fetchFn = async (url) => {
    if (url.includes('maxresdefault')) {
      // HTTP 200 OK genuine JPEG header, but 120x90 placeholder dimensions!
      return mockImageResponse(makeValidJpegBytes(120, 90));
    }
    if (url.includes('sddefault')) {
      return mockImageResponse(makeValidJpegBytes(120, 90));
    }
    if (url.includes('hqdefault')) {
      return mockImageResponse(makeValidJpegBytes(480, 360));
    }
    return { ok: false, status: 404, headers: new Map() };
  };

  const inv = await probeAllVariants('placeholder1', { fetchFn });
  assert.equal(inv.variants.maxresdefault.ok, false);
  assert.equal(inv.variants.maxresdefault.status, 'placeholder');
  assert.equal(inv.variants.sddefault.status, 'placeholder');
  assert.equal(inv.best.variant, 'hqdefault');
  assert.equal(inv.best.width, 480);
});

test('Scenario E: Network failures, HTTP 500/429, empty bodies, and HTML error responses are cleanly rejected', async () => {
  const fetchFn = async (url) => {
    if (url.includes('maxresdefault')) throw new Error('ECONNRESET');
    if (url.includes('sddefault')) return { ok: false, status: 429, headers: new Map() };
    if (url.includes('hqdefault')) return mockImageResponse(new Uint8Array(0)); // Empty!
    if (url.includes('mqdefault')) {
      const html = new TextEncoder().encode('<html>Server Error</html>');
      return mockImageResponse(html, { status: 200, contentType: 'text/html' });
    }
    return { ok: false, status: 500, headers: new Map() };
  };

  const inv = await probeAllVariants('brokenVid01', { fetchFn });
  assert.equal(inv.best, null);
  assert.equal(inv.available.length, 0);
  assert.equal(inv.unavailable.length, 4);
  assert.equal(inv.variants.maxresdefault.status, 'network_error');
  assert.equal(inv.variants.sddefault.status, 'rate_limited');
  assert.equal(inv.variants.hqdefault.status, 'empty');
  assert.equal(inv.variants.mqdefault.status, 'invalid_content_type');
});

test('Scenario F: Mixed bulk channel accurately tracks native vs fallback vs unavailable per quality preset', async () => {
  const catalog = {
    vidHD000001: { maxresdefault: [1280, 720], sddefault: [640, 480], hqdefault: [480, 360], mqdefault: [320, 180] },
    vidSD000002: { sddefault: [640, 480], hqdefault: [480, 360], mqdefault: [320, 180] },
    vidST000003: { hqdefault: [480, 360], mqdefault: [320, 180] },
    vidNO000004: {}
  };

  const fetchFn = async (url) => {
    const id = Object.keys(catalog).find((k) => url.includes(k));
    const variant = ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'].find((v) => url.includes(v));
    const dims = id && variant ? catalog[id][variant] : null;
    if (!dims) return { ok: false, status: 404, headers: new Map() };
    return mockImageResponse(makeValidJpegBytes(dims[0], dims[1]));
  };

  const session = createScanSession({ qualityPreset: QUALITY_PRESETS.HD, allowFallback: true });
  addDiscoveredItems(session, Object.keys(catalog).map((id) => ({ id, title: id, contentType: 'videos' })));

  for (const id of Object.keys(catalog)) {
    const summary = await probeVideoVariantSummary(id, { fetchFn });
    updateItemThumbStatus(
      session,
      id,
      summary.ok ? THUMB_STATUS.LOADED : THUMB_STATUS.UNAVAILABLE,
      { variants: summary.variants, unavailableVariants: summary.unavailableVariants }
    );
  }

  // With HD + Fallback ON: 1 native HD, 2 using fallback (SD + Standard), 1 unavailable
  const hdFallbackStats = computeQualityStats(session, { qualityPreset: QUALITY_PRESETS.HD, allowFallback: true });
  assert.equal(hdFallbackStats.exactMatchCount, 1);
  assert.equal(hdFallbackStats.fallbackCount, 2);
  assert.equal(hdFallbackStats.unavailableCount, 1);

  // Verify individual card evaluations never pretend all cards are 1280x720
  const evHD = evaluateItemQuality(session.itemsById.get('vidHD000001'), QUALITY_PRESETS.HD, true);
  const evSD = evaluateItemQuality(session.itemsById.get('vidSD000002'), QUALITY_PRESETS.HD, true);
  const evST = evaluateItemQuality(session.itemsById.get('vidST000003'), QUALITY_PRESETS.HD, true);
  assert.equal(evHD.badge, '1280×720 HD'); assert.equal(evHD.usedFallback, false);
  assert.equal(evSD.badge, '640×480 SD');  assert.equal(evSD.usedFallback, true);
  assert.equal(evST.badge, '480×360 Std'); assert.equal(evST.usedFallback, true);

  // Filter by "fallback" returns ONLY the 2 cards requiring fallback!
  const fbPage = getFilteredPage(session, { thumbFilter: 'fallback' });
  assert.equal(fbPage.totalFiltered, 2);

  // With HD + Fallback OFF: 1 native HD, 0 fallback, 2 strict-skipped, 1 unavailable
  const hdStrictStats = computeQualityStats(session, { qualityPreset: QUALITY_PRESETS.HD, allowFallback: false });
  assert.equal(hdStrictStats.exactMatchCount, 1);
  assert.equal(hdStrictStats.fallbackCount, 0);
  assert.equal(hdStrictStats.strictSkippedCount, 2);
  assert.equal(hdStrictStats.unavailableCount, 1);
});
