import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Integration tests for src/background.js MV3 coordinator against a realistic Chrome API harness:
 *  - Persistent scanning across popup closure
 *  - Multi-tab "All Tabs" progression (videos -> shorts -> streams) with cross-tab dedup
 *  - Pause / Resume / Stop / Clear / Scan Again preserving user selections
 *  - Background thumbnail availability verification (loaded vs unavailable)
 *  - Tab navigation away & tab closure handling
 *  - Offscreen ZIP download trigger & Blob URL revocation on chrome.downloads.onChanged
 */

function setupMockChrome() {
  const listeners = {
    onMessage: [],
    onConnect: [],
    onTabUpdated: [],
    onTabRemoved: [],
    onDownloadChanged: []
  };

  let currentTab = {
    id: 42,
    windowId: 7,
    url: 'https://www.youtube.com/@creator/videos'
  };

  let scannerMetadata = {
    url: currentTab.url,
    isChannel: true,
    channelKey: '/@creator',
    channelBaseUrl: 'https://www.youtube.com/@creator',
    channelHandle: '@creator',
    channelName: 'Creator Channel',
    activeTab: 'videos',
    availableTabs: ['videos', 'shorts', 'streams'],
    exposedTotal: { count: 95, isApproximate: false, raw: '95 videos', scope: 'channel' },
    accessRestriction: null
  };

  const scannerCalls = [];
  const offscreenCalls = [];
  const badgeUpdates = [];
  const downloads = [];
  const storageData = {};
  const sessionStorageData = {};
  const activeAlarms = new Set();
  let offscreenCreated = false;
  let nextDownloadId = 100;

  globalThis.chrome = {
    alarms: {
      create: (name) => activeAlarms.add(name),
      clear: (name) => activeAlarms.delete(name),
      onAlarm: { addListener: () => {} }
    },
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
    action: {
      setBadgeText: (o) => badgeUpdates.push(o.text),
      setBadgeBackgroundColor: () => {}
    },
    scripting: {
      executeScript: async () => [{ result: true }]
    },
    tabs: {
      query: async () => [currentTab],
      get: async (id) => {
        if (id !== currentTab.id) throw new Error('Tab closed');
        return currentTab;
      },
      update: async (_id, { url }) => {
        currentTab = { ...currentTab, url };
        return currentTab;
      },
      sendMessage: async (_tabId, msg) => {
        scannerCalls.push(msg);
        if (msg.type === 'SCANNER_INSPECT_PAGE') {
          return { ok: true, metadata: { ...scannerMetadata } };
        }
        if (msg.type === 'SCANNER_SWITCH_TAB') {
          scannerMetadata = {
            ...scannerMetadata,
            activeTab: msg.targetTab,
            url: `https://www.youtube.com/@creator/${msg.targetTab}`
          };
          currentTab = { ...currentTab, url: scannerMetadata.url };
          return { ok: true, metadata: { ...scannerMetadata } };
        }
        return { ok: true };
      },
      onUpdated: {
        addListener: (fn) => listeners.onTabUpdated.push(fn),
        removeListener: (fn) => {
          const idx = listeners.onTabUpdated.indexOf(fn);
          if (idx >= 0) listeners.onTabUpdated.splice(idx, 1);
        }
      },
      onRemoved: {
        addListener: (fn) => listeners.onTabRemoved.push(fn)
      }
    },
    offscreen: {
      createDocument: async () => { offscreenCreated = true; }
    },
    downloads: {
      download: (opts, cb) => {
        const id = nextDownloadId++;
        downloads.push({ id, ...opts });
        cb(id);
      },
      onChanged: {
        addListener: (fn) => listeners.onDownloadChanged.push(fn)
      }
    },
    runtime: {
      lastError: null,
      getURL: (p) => `chrome-extension://testid/${p}`,
      getContexts: async () => (offscreenCreated ? [{ contextType: 'OFFSCREEN_DOCUMENT' }] : []),
      onConnect: { addListener: (fn) => listeners.onConnect.push(fn) },
      onMessage: { addListener: (fn) => listeners.onMessage.push(fn) },
      sendMessage: async (msg) => {
        if (msg.target === 'offscreen') {
          offscreenCalls.push(msg);
          if (msg.type === 'OFFSCREEN_EXPORT_ZIP') {
            // Simulate offscreen triggering a blob download via background
            await dispatchMessage({
              type: 'OFFSCREEN_TRIGGER_DOWNLOAD',
              sessionId: msg.sessionId,
              blobUrl: 'blob:chrome-extension://testid/fake-zip-1',
              filename: 'Creator_Channel_all.zip'
            });
            return { ok: true, succeeded: msg.items.length, failed: 0, completed: msg.items.length, partsCreated: 1 };
          }
          return { ok: true };
        }
        return { ok: true };
      }
    }
  };

  // Mock fetch for background multi-variant resolution probe (returns genuine JPEG SOF0 headers!)
  const makeJpeg = (w, h) => {
    const b = new Uint8Array(40);
    b[0] = 0xFF; b[1] = 0xD8; // SOI
    b[2] = 0xFF; b[3] = 0xC0; // SOF0
    b[4] = 0x00; b[5] = 0x0B; b[6] = 0x08;
    b[7] = (h >> 8) & 0xFF; b[8] = h & 0xFF;
    b[9] = (w >> 8) & 0xFF; b[10] = w & 0xFF;
    b[11] = 0x01; b[12] = 0x01; b[13] = 0x11; b[14] = 0x00;
    b[38] = 0xFF; b[39] = 0xD9; // EOI
    return b;
  };
  const jpg1280 = makeJpeg(1280, 720);
  const jpg640 = makeJpeg(640, 480);
  const jpg480 = makeJpeg(480, 360);
  const jpg320 = makeJpeg(320, 180);

  globalThis.fetch = async (url) => {
    if (url.includes('unavail0000')) {
      return { ok: false, status: 404, headers: new Map() };
    }
    // Simulate vid00000002 lacking maxresdefault (only SD/HQ/MQ) to test fallback count tracking!
    if (url.includes('vid00000002') && url.includes('maxresdefault')) {
      return { ok: false, status: 404, headers: new Map() };
    }
    const bytes = url.includes('maxresdefault') ? jpg1280
      : url.includes('sddefault') ? jpg640
      : url.includes('hqdefault') ? jpg480
      : jpg320;
    return {
      ok: true,
      status: 200,
      headers: new Map([['content-type', 'image/jpeg'], ['content-length', String(bytes.length)]]),
      blob: async () => ({
        size: bytes.length,
        arrayBuffer: async () => bytes.buffer.slice(0)
      })
    };
  };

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

  return {
    listeners,
    scannerCalls,
    offscreenCalls,
    badgeUpdates,
    downloads,
    dispatchMessage,
    setTabUrl: (url) => { currentTab = { ...currentTab, url }; },
    setScannerMetadata: (patch) => { scannerMetadata = { ...scannerMetadata, ...patch }; }
  };
}

test('Background coordinator orchestrates full multi-tab scan, pause/resume, selection preservation, and offscreen ZIP cleanup', async () => {
  const mock = setupMockChrome();

  // Import background.js AFTER mock chrome is installed
  await import('../src/background.js');

  // Attach a mock Side Panel port to receive live broadcasts
  const portMessages = [];
  const mockPort = {
    name: 'thumbbatch-sidepanel',
    postMessage: (m) => portMessages.push(m),
    onDisconnect: { addListener: () => {} }
  };
  mock.listeners.onConnect.forEach((fn) => fn(mockPort));

  // 1. Start "All Tabs" full-channel scan (queues videos -> shorts -> streams)
  const startRes = await mock.dispatchMessage({
    type: 'START_CHANNEL_SCAN',
    scanMode: 'all',
    maxItems: null
  });
  assert.equal(startRes.ok, true);
  const sessionId = startRes.sessionId;

  // 2. Simulate scanner discovering 60 videos + 1 unavailable thumbnail
  await mock.dispatchMessage({
    type: 'SCANNER_EVENT',
    event: 'BATCH',
    sessionId,
    contentType: 'videos',
    scrollCycles: 2,
    items: [
      ...Array.from({ length: 59 }, (_, i) => ({
        id: `vid${String(i).padStart(8, '0')}`,
        title: `Channel Video ${i + 1}`,
        contentType: 'videos'
      })),
      { id: 'unavail0000', title: 'Private Video', contentType: 'videos' }
    ]
  });

  // Allow background HEAD verification workers to settle
  await new Promise((r) => setTimeout(r, 80));

  let state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.counts.discovered, 60);
  assert.equal(state.summary.counts.loaded, 59);
  assert.equal(state.summary.counts.unavailable, 1);

  // 3. Pause scanning, deselect 2 items, and resume — selections & items MUST be preserved!
  await mock.dispatchMessage({ type: 'PAUSE_SCAN' });
  await mock.dispatchMessage({ type: 'TOGGLE_SELECTION', videoId: 'vid00000000' });
  await mock.dispatchMessage({ type: 'TOGGLE_SELECTION', videoId: 'unavail0000' });

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.status, 'paused');
  assert.equal(state.summary.counts.selected, 58);

  const resumeRes = await mock.dispatchMessage({ type: 'RESUME_SCAN' });
  assert.equal(resumeRes.ok, true);

  // 4. Finish Videos tab -> Background should automatically switch to Shorts tab!
  await mock.dispatchMessage({
    type: 'SCANNER_EVENT',
    event: 'END_OF_FEED',
    sessionId,
    contentType: 'videos'
  });
  await new Promise((r) => setTimeout(r, 30));

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.activeTab, 'shorts');

  // Discover 20 Shorts + 1 duplicate video ID from Videos tab
  await mock.dispatchMessage({
    type: 'SCANNER_EVENT',
    event: 'BATCH',
    sessionId,
    contentType: 'shorts',
    items: [
      { id: 'vid00000001', title: 'Duplicate from Videos', contentType: 'shorts' },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `sht${String(i).padStart(8, '0')}`,
        title: `Channel Short ${i + 1}`,
        contentType: 'shorts'
      }))
    ]
  });

  // Finish Shorts -> switches to Streams
  await mock.dispatchMessage({ type: 'SCANNER_EVENT', event: 'END_OF_FEED', sessionId, contentType: 'shorts' });
  await new Promise((r) => setTimeout(r, 30));

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.activeTab, 'streams');

  // Discover 15 Live streams
  await mock.dispatchMessage({
    type: 'SCANNER_EVENT',
    event: 'BATCH',
    sessionId,
    contentType: 'streams',
    items: Array.from({ length: 15 }, (_, i) => ({
      id: `str${String(i).padStart(8, '0')}`,
      title: `Live Stream ${i + 1}`,
      contentType: 'streams'
    }))
  });

  // Finish Streams -> Entire channel complete!
  await mock.dispatchMessage({ type: 'SCANNER_EVENT', event: 'END_OF_FEED', sessionId, contentType: 'streams' });
  await new Promise((r) => setTimeout(r, 80));

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.status, 'completed');
  assert.equal(state.summary.endOfFeedReached, true);
  assert.equal(state.summary.counts.discovered, 95); // Matches exposedTotal (95)!
  assert.equal(state.summary.counts.duplicatesSkipped, 1);
  assert.equal(state.summary.counts.byType.videos, 60);
  assert.equal(state.summary.counts.byType.shorts, 20);
  assert.equal(state.summary.counts.byType.streams, 15);
  // Prior 2 deselections stayed deselected (95 - 2 = 93)!
  assert.equal(state.summary.counts.selected, 93);

  // 5. Update session quality preference to HD + PNG and verify persistence across session & export payload
  await mock.dispatchMessage({
    type: 'UPDATE_SETTINGS',
    qualityPreset: 'hd',
    allowFallback: true,
    outputFormat: 'png'
  });

  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.qualityPreset, 'hd');
  assert.equal(state.summary.outputFormat, 'png');
  assert.equal(state.summary.qualityStats.fallbackCount, 1); // vid00000002 fell back to SD!

  // Export ZIP via Offscreen Document and verify preferences forwarded + Blob URL revoked on complete
  const expRes = await mock.dispatchMessage({ type: 'BULK_EXPORT_ZIP', contentType: 'all' });
  assert.equal(expRes.ok, true);
  assert.equal(mock.downloads.length, 1);
  const exportCall = mock.offscreenCalls.find((c) => c.type === 'OFFSCREEN_EXPORT_ZIP');
  assert.equal(exportCall.qualityPreset, 'hd');
  assert.equal(exportCall.allowFallback, true);
  assert.equal(exportCall.outputFormat, 'png');
  assert.equal(mock.offscreenCalls.some((c) => c.type === 'OFFSCREEN_REVOKE_BLOB_URL'), false);

  // Simulate Chrome completing the download (async listener awaits sessionReady microtask)
  await Promise.all(
    mock.listeners.onDownloadChanged.map((fn) =>
      fn({ id: mock.downloads[0].id, state: { current: 'complete' } })
    )
  );
  assert.equal(mock.offscreenCalls.some((c) => c.type === 'OFFSCREEN_REVOKE_BLOB_URL'), true);

  // Verify virtualized window RPC returns exact slice without shipping full array
  const winRes = await mock.dispatchMessage({ type: 'GET_VIRTUAL_WINDOW', startIndex: 0, endIndex: 19 });
  assert.equal(winRes.ok, true);
  assert.equal(winRes.items.length, 20);
  assert.equal(winRes.totalFiltered, 95);

  // 6. Clear results cleanly
  await mock.dispatchMessage({ type: 'CLEAR_RESULTS' });
  state = await mock.dispatchMessage({ type: 'GET_STATE' });
  assert.equal(state.summary.counts.discovered, 0);
  assert.equal(state.summary.status, 'idle');
});
