import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import {
  isYouTubeUrl,
  extractVideoId,
  parseChannelUrl,
  parseExposedVideoCount,
  buildChannelTabUrl,
  isSameChannel
} from '../src/lib/youtube.js';
import {
  sanitizeFilenameSegment,
  buildSingleThumbnailFilename,
  buildBulkEntryFilename,
  buildZipArchiveFilename,
  escapeHtml,
  buildExportCsvManifest
} from '../src/lib/filename.js';
import {
  SCAN_STATUS,
  THUMB_STATUS,
  createScanSession,
  addDiscoveredItems,
  updateItemThumbStatus,
  toggleItemSelection,
  setSelectionForIds,
  getFilteredPage,
  serializeSessionSummary
} from '../src/lib/scan-state.js';
import {
  resolveHighestQualityThumbnail,
  verifyThumbnailAvailability,
  formatResolutionLabel
} from '../src/lib/thumbnail-resolver.js';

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

// --- 1. YouTube URL, Host Validation & Metadata Parsing ---

test('YouTube URL validation blocks domain spoofing and non-YouTube URLs', () => {
  assert.equal(isYouTubeUrl('https://www.youtube.com/@3blue1brown/videos'), true);
  assert.equal(isYouTubeUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), true);
  assert.equal(isYouTubeUrl('https://youtu.be/dQw4w9WgXcQ'), true);

  // Domain spoofing / false positives that broke the legacy regex
  assert.equal(isYouTubeUrl('https://evil.com/?q=youtube.com'), false);
  assert.equal(isYouTubeUrl('https://notyoutube.com/watch?v=dQw4w9WgXcQ'), false);
  assert.equal(isYouTubeUrl('https://example.com/?v=abcdefghijk'), false);
  assert.equal(extractVideoId('https://example.com/?v=abcdefghijk'), null);
  assert.equal(extractVideoId('https://www.youtube.com/watch?v=tooShort'), null);
  assert.equal(extractVideoId('https://www.youtube.com/watch?v=wayTooLong12345'), null);
});

test('extractVideoId supports watch, shorts, live, embed, and youtu.be URLs strictly', () => {
  assert.equal(extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s'), 'dQw4w9WgXcQ');
  assert.equal(extractVideoId('https://www.youtube.com/shorts/abcDEF123_-'), 'abcDEF123_-');
  assert.equal(extractVideoId('https://www.youtube.com/live/1234567890a?si=xyz'), '1234567890a');
  assert.equal(extractVideoId('https://www.youtube.com/embed/abcdefghijk'), 'abcdefghijk');
  assert.equal(extractVideoId('https://youtu.be/abcdefghijk?si=test'), 'abcdefghijk');
});

test('parseChannelUrl handles @handle, /channel/UC..., /c/, /user/, and tab paths', () => {
  const h = parseChannelUrl('https://www.youtube.com/@3blue1brown/videos');
  assert.equal(h.isChannel, true);
  assert.equal(h.channelKey, '/@3blue1brown');
  assert.equal(h.channelBaseUrl, 'https://www.youtube.com/@3blue1brown');
  assert.equal(h.tab, 'videos');
  assert.equal(h.handle, '@3blue1brown');

  const home = parseChannelUrl('https://www.youtube.com/@3blue1brown');
  assert.equal(home.tab, 'featured');

  const uc = parseChannelUrl('https://www.youtube.com/channel/UCYO_jab_esuFRV4b17AJtAw/streams');
  assert.equal(uc.isChannel, true);
  assert.equal(uc.tab, 'streams');
  assert.equal(buildChannelTabUrl(uc.channelBaseUrl, 'shorts'), 'https://www.youtube.com/channel/UCYO_jab_esuFRV4b17AJtAw/shorts');

  assert.equal(isSameChannel('https://www.youtube.com/@3blue1brown/videos', 'https://www.youtube.com/@3blue1brown/shorts'), true);
  assert.equal(isSameChannel('https://www.youtube.com/@3blue1brown/videos', 'https://www.youtube.com/@mkbhd/videos'), false);
});

test('parseExposedVideoCount parses exact and abbreviated counts without inventing totals', () => {
  assert.deepEqual(parseExposedVideoCount('8.85 million subscribers, 255 videos'), {
    count: 255,
    isApproximate: false,
    raw: '255 videos',
    scope: 'channel'
  });

  assert.deepEqual(parseExposedVideoCount('1,420 videos'), {
    count: 1420,
    isApproximate: false,
    raw: '1,420 videos',
    scope: 'channel'
  });

  assert.deepEqual(parseExposedVideoCount('6.1K videos'), {
    count: 6100,
    isApproximate: true,
    raw: '6.1K videos',
    scope: 'channel'
  });

  // Never invents a count when not exposed
  assert.equal(parseExposedVideoCount('8.85 million subscribers'), null);
  assert.equal(parseExposedVideoCount(''), null);
});

// --- 2. Filename, Unicode, CSV & HTML Security ---

test('Filename sanitization preserves Unicode, strips OS-forbidden chars, and prevents XSS', () => {
  assert.equal(sanitizeFilenameSegment('हिंदी वीडियो: Test/File?*'), 'हिंदी_वीडियो_Test_File');
  assert.equal(sanitizeFilenameSegment('日本語タイトル', 40), '日本語タイトル');
  assert.equal(sanitizeFilenameSegment('///:::***', 40, 'Fallback'), 'Fallback');

  assert.equal(buildSingleThumbnailFilename('My Video', 'dQw4w9WgXcQ'), 'My_Video_dQw4w9WgXcQ.jpg');
  assert.equal(
    buildBulkEntryFilename({ folderName: '3Blue1Brown_videos', index: 4, title: 'Neural Networks', videoId: 'aircAruvnKk' }),
    '3Blue1Brown_videos/005_Neural_Networks_aircAruvnKk.jpg'
  );
  assert.equal(buildZipArchiveFilename('3Blue1Brown', 'videos', 2, 3), '3Blue1Brown_videos_part2of3.zip');

  // Clipboard XSS prevention
  assert.equal(
    escapeHtml('</a><img src=x onerror="alert(1)"> & \'test\''),
    '&lt;/a&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;test&#39;'
  );

  const csv = buildExportCsvManifest([
    { index: 1, videoId: 'abc12345678', contentType: 'videos', title: 'Hello, "World"', quality: 'maxresdefault', resolution: '1280×720 HD', filename: 'ch/001.jpg', videoUrl: 'https://www.youtube.com/watch?v=abc12345678' }
  ]);
  assert.match(csv, /"Hello, ""World"""/);
});

// --- 3. Scan State, Deduplication, Pagination & No 50-Video Cap ---

test('Scan state stores 450+ videos without any 50-item truncation, deduplicates, and paginates accurately', () => {
  const session = createScanSession({ channelName: 'Large Channel', maxItems: null });

  const batch1 = Array.from({ length: 200 }, (_, i) => ({
    id: `vid_${String(i).padStart(7, '0')}`,
    title: `Video Number ${i + 1}`,
    contentType: 'videos'
  }));
  const batch2 = [
    // 25 duplicates from batch1 + 200 new videos + 50 shorts
    ...batch1.slice(0, 25),
    ...Array.from({ length: 200 }, (_, i) => ({
      id: `vid_${String(i + 200).padStart(7, '0')}`,
      title: `Video Number ${i + 201}`,
      contentType: 'videos'
    })),
    ...Array.from({ length: 50 }, (_, i) => ({
      id: `sht_${String(i).padStart(7, '0')}`,
      title: `Short Clip ${i + 1}`,
      contentType: 'shorts'
    }))
  ];

  const r1 = addDiscoveredItems(session, batch1);
  assert.equal(r1.addedCount, 200);
  assert.equal(r1.limitReached, false);

  // User manually deselects 2 videos before resuming / loading batch 2
  toggleItemSelection(session, 'vid_0000000');
  toggleItemSelection(session, 'vid_0000001');
  assert.equal(session.selectedIds.size, 198);

  const r2 = addDiscoveredItems(session, batch2);
  assert.equal(r2.addedCount, 250);
  assert.equal(r2.duplicateCount, 25);
  assert.equal(session.counts.discovered, 450);
  assert.equal(session.counts.duplicatesSkipped, 25);
  assert.equal(session.counts.byType.videos, 400);
  assert.equal(session.counts.byType.shorts, 50);

  // User's earlier deselections MUST remain preserved!
  assert.equal(session.selectedIds.has('vid_0000000'), false);
  assert.equal(session.selectedIds.has('vid_0000001'), false);
  assert.equal(session.selectedIds.size, 448);

  // Pagination: 450 items / 48 per page = 10 pages
  const page1 = getFilteredPage(session, { page: 1, pageSize: 48 });
  assert.equal(page1.totalFiltered, 450);
  assert.equal(page1.totalPages, 10);
  assert.equal(page1.items.length, 48);

  const shortsOnly = getFilteredPage(session, { contentType: 'shorts', page: 1, pageSize: 48 });
  assert.equal(shortsOnly.totalFiltered, 50);
  assert.equal(shortsOnly.totalPages, 2);

  // Deselect only shorts — videos selection stays intact!
  setSelectionForIds(session, shortsOnly.filteredIds, false);
  const summary = serializeSessionSummary(session);
  assert.equal(summary.counts.selectedByType.shorts, 0);
  assert.equal(summary.counts.selectedByType.videos, 398);
});

test('Thumbnail status transitions maintain exact loaded/unavailable/pending counters', () => {
  const session = createScanSession();
  addDiscoveredItems(session, [
    { id: 'aaaaaaaaaaa', title: 'A', contentType: 'videos' },
    { id: 'bbbbbbbbbbb', title: 'B', contentType: 'videos' },
    { id: 'ccccccccccc', title: 'C', contentType: 'videos' }
  ]);
  assert.equal(session.counts.pending, 3);

  updateItemThumbStatus(session, 'aaaaaaaaaaa', THUMB_STATUS.LOADED);
  updateItemThumbStatus(session, 'bbbbbbbbbbb', THUMB_STATUS.UNAVAILABLE);
  // Idempotent duplicate update should not double-count
  updateItemThumbStatus(session, 'aaaaaaaaaaa', THUMB_STATUS.LOADED);

  assert.equal(session.counts.loaded, 1);
  assert.equal(session.counts.unavailable, 1);
  assert.equal(session.counts.pending, 1);
});

test('Optional user-configured safety limit discloses limitReached without silently dropping items', () => {
  const session = createScanSession({ maxItems: 75 });
  const incoming = Array.from({ length: 100 }, (_, i) => ({
    id: `cap_${String(i).padStart(7, '0')}`,
    title: `Cap Video ${i}`,
    contentType: 'videos'
  }));
  const res = addDiscoveredItems(session, incoming);
  assert.equal(res.addedCount, 75);
  assert.equal(res.limitReached, true);
  assert.equal(session.counts.discovered, 75);

  // Removing limit allows continuing seamlessly
  session.maxItems = null;
  const res2 = addDiscoveredItems(session, incoming);
  assert.equal(res2.addedCount, 25);
  assert.equal(res2.duplicateCount, 75);
  assert.equal(session.counts.discovered, 100);
});

// --- 4. Unified Single-Fetch Thumbnail Resolver ---

test('resolveHighestQualityThumbnail rejects 404, non-image HTML, and 120x90 grey placeholders', async () => {
  const makeJpeg = (w, h) => {
    const b = new Uint8Array(40);
    b[0] = 0xFF; b[1] = 0xD8;
    b[2] = 0xFF; b[3] = 0xC0;
    b[4] = 0x00; b[5] = 0x0B; b[6] = 0x08;
    b[7] = (h >> 8) & 0xFF; b[8] = h & 0xFF;
    b[9] = (w >> 8) & 0xFF; b[10] = w & 0xFF;
    b[11] = 0x01; b[12] = 0x01; b[13] = 0x11; b[14] = 0x00;
    b[38] = 0xFF; b[39] = 0xD9;
    return b;
  };
  const placeholderBytes = makeJpeg(120, 90);
  const hqBytes = makeJpeg(480, 360);

  const mockFetch = async (url) => {
    if (url.includes('maxresdefault')) {
      return {
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'image/jpeg']]),
        blob: async () => ({ size: placeholderBytes.length, arrayBuffer: async () => placeholderBytes.buffer.slice(0) })
      };
    }
    if (url.includes('sddefault')) {
      return {
        ok: false,
        status: 404,
        headers: new Map([['content-type', 'text/html']]),
        blob: async () => ({ size: 0, arrayBuffer: async () => new ArrayBuffer(0) })
      };
    }
    if (url.includes('hqdefault')) {
      return {
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'image/jpeg']]),
        blob: async () => ({ size: hqBytes.length, arrayBuffer: async () => hqBytes.buffer.slice(0) })
      };
    }
    return { ok: false, status: 404 };
  };

  const res = await resolveHighestQualityThumbnail('oldVideo123', {
    fetchFn: mockFetch,
    includeBytes: true
  });

  assert.equal(res.ok, true);
  assert.equal(res.quality, 'hqdefault');
  assert.equal(res.width, 480);
  assert.equal(res.height, 360);
  assert.equal(formatResolutionLabel(res.quality, res.width, res.height), '480×360 · Standard');
  assert.equal(res.bytes.length, hqBytes.length);

  // Completely unavailable video must return ok: false (never corrupt HTML!)
  const missing = await resolveHighestQualityThumbnail('deleted1234', {
    fetchFn: async () => ({ ok: false, status: 404, headers: new Map([['content-type', 'text/html']]) })
  });
  assert.equal(missing.ok, false);
});

test('verifyThumbnailAvailability falls back from mqdefault placeholder to hqdefault', async () => {
  const res = await verifyThumbnailAvailability('abc12345678', {
    fetchFn: async (url, opts) => {
      assert.equal(opts.method, 'HEAD');
      if (url.includes('mqdefault')) {
        return { ok: true, headers: new Map([['content-type', 'image/jpeg'], ['content-length', '1097']]) };
      }
      return { ok: true, headers: new Map([['content-type', 'image/jpeg'], ['content-length', '18420']]) };
    }
  });
  assert.equal(res.ok, true);
  assert.equal(res.quality, 'hqdefault');
});

// --- 5. fflate ZipPassThrough Archive Roundtrip ---

test('fflate ZipPassThrough creates valid uncompressed ZIP containing 300 entries + index.csv', async () => {
  const zip = new fflate.Zip();
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    zip.ondata = (err, data, final) => {
      if (err) reject(err);
      chunks.push(data);
      if (final) {
        const total = chunks.reduce((acc, c) => acc + c.length, 0);
        const merged = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.length;
        }
        resolve(merged);
      }
    };
  });

  const sampleJpg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x01, 0x02, 0xFF, 0xD9]);
  for (let i = 0; i < 300; i++) {
    const p = new fflate.ZipPassThrough(`Channel/${String(i + 1).padStart(3, '0')}_thumb_${i}.jpg`);
    zip.add(p);
    p.push(sampleJpg, true);
  }
  const csvPass = new fflate.ZipPassThrough('Channel/index.csv');
  zip.add(csvPass);
  csvPass.push(fflate.strToU8('index,video_id\r\n1,abc12345678'), true);
  zip.end();

  const zipBytes = await done;
  const unzipped = fflate.unzipSync(zipBytes);
  assert.equal(Object.keys(unzipped).length, 301);
  assert.deepEqual(unzipped['Channel/001_thumb_0.jpg'], sampleJpg);
  assert.equal(fflate.strFromU8(unzipped['Channel/index.csv']), 'index,video_id\r\n1,abc12345678');
});
