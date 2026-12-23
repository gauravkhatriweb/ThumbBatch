import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const SCANNER_SRC = fs.readFileSync(path.resolve('src/channel-scanner.js'), 'utf8');

/**
 * Minimal, faithful in-memory DOM + MutationObserver + YouTube channel feed simulator.
 * Allows running the EXACT unmodified src/channel-scanner.js against:
 *  - small channels
 *  - >50 video channels
 *  - several hundred video virtualized channels
 *  - Shorts & Live streams separation
 *  - duplicate DOM links
 *  - slow-loading feeds with active spinner & permanent stalls
 *  - restricted / empty channels
 *  - navigation-away & offline interruptions
 */
function createMockElement(tagName, attrs = {}, text = '') {
  const el = {
    tagName: tagName.toUpperCase(),
    attrs: { ...attrs },
    children: [],
    parentElement: null,
    isConnected: true,
    hidden: Boolean(attrs.hidden),
    textContent: text,
    scrollHeight: 800,
    clientHeight: 800,
    scrollTop: 0,
    offsetParent: {},
    style: { display: '', visibility: '', overflowY: '' },
    get href() {
      return this.attrs.href || '';
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name);
    },
    setAttribute(name, val) {
      this.attrs[name] = String(val);
      if (name === 'hidden') this.hidden = true;
    },
    removeAttribute(name) {
      delete this.attrs[name];
      if (name === 'hidden') this.hidden = false;
    },
    appendChild(child) {
      child.parentElement = this;
      child.isConnected = true;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentElement = null;
        child.isConnected = false;
      }
    },
    getBoundingClientRect() {
      return { width: 320, height: 180, top: 0, left: 0 };
    },
    scrollIntoView() {
      if (this._onScrollIntoView) this._onScrollIntoView();
    },
    click() {
      if (this._onClick) this._onClick();
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (matchesSimpleSelector(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelectorAll(selectorList) {
      const selectors = selectorList.split(',').map((s) => s.trim()).filter(Boolean);
      const out = [];
      const visit = (node) => {
        for (const child of node.children) {
          if (selectors.some((sel) => matchesCompoundSelector(child, sel))) {
            out.push(child);
          }
          visit(child);
        }
      };
      visit(this);
      return out;
    },
    querySelector(selectorList) {
      return this.querySelectorAll(selectorList)[0] || null;
    }
  };
  return el;
}

function matchesSimpleSelector(el, token) {
  if (!el || !token) return false;
  let rest = token.trim();

  // :not([hidden])
  if (rest.includes(':not([hidden])')) {
    if (el.hidden || el.hasAttribute('hidden')) return false;
    rest = rest.replace(':not([hidden])', '');
  }

  // Attribute selectors [...]
  const attrMatches = [...rest.matchAll(/\[([^\]=~*^$]+)(?:([*^$]?=)"([^"]*)")?(?:\s+i)?\]/g)];
  for (const m of attrMatches) {
    const [, attrName, op, expected] = m;
    const actual = el.getAttribute(attrName);
    if (!op) {
      if (actual === null) return false;
    } else if (op === '=') {
      if (actual !== expected) return false;
    } else if (op === '^=') {
      if (!actual || !actual.startsWith(expected)) return false;
    } else if (op === '*=') {
      if (!actual || !actual.toLowerCase().includes(expected.toLowerCase())) return false;
    }
    rest = rest.replace(m[0], '');
  }

  // Split tag, #id, .class
  const idMatch = rest.match(/#([\w-]+)/);
  if (idMatch) {
    if (el.getAttribute('id') !== idMatch[1]) return false;
    rest = rest.replace(idMatch[0], '');
  }

  const classes = [...rest.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  if (classes.length > 0) {
    const elClasses = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
    for (const cls of classes) {
      if (!elClasses.includes(cls)) return false;
    }
    rest = rest.replace(/\.[\w-]+/g, '');
  }

  const tag = rest.trim();
  if (tag && tag !== '*' && el.tagName !== tag.toUpperCase()) return false;
  return true;
}

function matchesCompoundSelector(el, selector) {
  // Handle simple descendant and child combinators ("A B" or "A > B")
  const tokens = selector.replace(/\s*>\s*/g, ' > ').split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let idx = tokens.length - 1;
  if (!matchesSimpleSelector(el, tokens[idx])) return false;
  idx--;

  let cur = el;
  while (idx >= 0) {
    if (tokens[idx] === '>') {
      idx--;
      cur = cur.parentElement;
      if (!cur || !matchesSimpleSelector(cur, tokens[idx])) return false;
      idx--;
    } else {
      let ancestor = cur.parentElement;
      let found = null;
      while (ancestor) {
        if (matchesSimpleSelector(ancestor, tokens[idx])) {
          found = ancestor;
          break;
        }
        ancestor = ancestor.parentElement;
      }
      if (!found) return false;
      cur = found;
      idx--;
    }
  }
  return true;
}

function buildVideoCard({ id, title, type = 'videos' }) {
  const item = createMockElement('ytd-rich-item-renderer');
  if (type === 'shorts') {
    const v2 = createMockElement('ytm-shorts-lockup-view-model-v2', { class: 'shortsLockupViewModelHost' });
    const inner = createMockElement('ytm-shorts-lockup-view-model', { class: 'shortsLockupViewModelHost' });
    const thumbA = createMockElement('a', {
      class: 'shortsLockupViewModelHostEndpoint reel-item-endpoint',
      href: `/shorts/${id}`
    });
    const h3 = createMockElement('h3', { class: 'shortsLockupViewModelHostMetadataTitle' });
    const titleA = createMockElement('a', {
      class: 'shortsLockupViewModelHostEndpoint shortsLockupViewModelHostOutsideMetadataEndpoint',
      href: `/shorts/${id}`,
      title
    });
    const span = createMockElement('span', { class: 'ytAttributedStringHost' }, title);
    titleA.appendChild(span);
    h3.appendChild(titleA);
    inner.appendChild(thumbA);
    inner.appendChild(h3);
    v2.appendChild(inner);
    item.appendChild(v2);
  } else {
    const lockup = createMockElement('yt-lockup-view-model', { class: 'ytdRichItemRendererLockup ytLockupViewModelWrapper' });
    const thumbA = createMockElement('a', {
      class: 'ytLockupViewModelContentImage',
      href: `/watch?v=${id}`
    });
    const h3 = createMockElement('h3', { class: 'ytLockupMetadataViewModelHeadingReset', title });
    const titleA = createMockElement('a', {
      class: 'ytLockupMetadataViewModelTitle',
      href: `/watch?v=${id}`
    });
    const span = createMockElement('span', { class: 'ytAttributedStringHost' }, title);
    titleA.appendChild(span);
    h3.appendChild(titleA);
    lockup.appendChild(thumbA);
    lockup.appendChild(h3);
    item.appendChild(lockup);
  }
  return item;
}

/**
 * Creates a full sandboxed channel environment and executes src/channel-scanner.js inside it.
 */
function createChannelHarness({
  url = 'https://www.youtube.com/@testchannel/videos',
  channelName = 'Test Channel',
  exposedHeaderText = null,
  availableTabs = ['Home', 'Videos', 'Shorts', 'Live'],
  activeTabLabel = 'Videos',
  batches = [], // array of arrays of { id, title, type }
  batchDelayMs = 20,
  virtualizeKeepLast = null, // if set (e.g. 90), detach older cards like a virtualized feed
  stallAfterBatch = false,   // keep continuation spinner stuck forever after batches run out
  restrictionMessage = null,
  online = true
}) {
  const rootDoc = createMockElement('html');
  const body = createMockElement('body');
  rootDoc.appendChild(body);

  const browse = createMockElement('ytd-browse', { 'page-subtype': 'channels' });
  body.appendChild(browse);

  // Header
  const header = createMockElement('yt-page-header-view-model');
  header.appendChild(createMockElement('h1', {}, channelName));
  if (exposedHeaderText) {
    const meta = createMockElement('yt-content-metadata-view-model');
    meta.appendChild(createMockElement('span', { class: 'ytAttributedStringHost', 'aria-label': exposedHeaderText }, exposedHeaderText));
    header.appendChild(meta);
  }
  browse.appendChild(header);

  // Tabs
  const tabGroup = createMockElement('yt-tab-group-shape');
  for (const label of availableTabs) {
    const tab = createMockElement('yt-tab-shape', {
      role: 'tab',
      'tab-title': label,
      'aria-selected': label === activeTabLabel ? 'true' : 'false'
    }, label);
    tabGroup.appendChild(tab);
  }
  browse.appendChild(tabGroup);

  // Restriction message if any
  if (restrictionMessage) {
    const msgEl = createMockElement('yt-formatted-string', { id: 'message' }, restrictionMessage);
    browse.appendChild(msgEl);
  }

  // Rich grid feed container
  const results = createMockElement('ytd-two-column-browse-results-renderer');
  const grid = createMockElement('ytd-rich-grid-renderer');
  const contents = createMockElement('div', { id: 'contents' });
  grid.appendChild(contents);
  results.appendChild(grid);
  browse.appendChild(results);

  // Continuation item
  let continuationEl = null;
  let spinnerEl = null;
  const mountContinuation = (spinnerActive = false) => {
    if (!continuationEl) {
      continuationEl = createMockElement('ytd-continuation-item-renderer');
      spinnerEl = createMockElement('tp-yt-paper-spinner', spinnerActive ? { active: '' } : {});
      continuationEl.appendChild(spinnerEl);
      grid.appendChild(continuationEl);
    } else if (spinnerActive) {
      spinnerEl.setAttribute('active', '');
    }
  };
  const removeContinuation = () => {
    if (continuationEl && continuationEl.parentElement) {
      continuationEl.parentElement.removeChild(continuationEl);
      continuationEl = null;
      spinnerEl = null;
    }
  };

  // MutationObserver mock
  const observers = [];
  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.active = false;
    }
    observe() {
      this.active = true;
      observers.push(this);
    }
    disconnect() {
      this.active = false;
    }
  }
  const notifyMutated = (addedNodes) => {
    for (const obs of observers) {
      if (obs.active) obs.cb([{ addedNodes }]);
    }
  };

  // Mount initial batch (index 0)
  let nextBatchIdx = 0;
  let loadingBatch = false;

  const appendBatch = (batch) => {
    const added = [];
    for (const spec of batch) {
      const card = buildVideoCard(spec);
      contents.appendChild(card);
      added.push(card);
    }
    // Simulate virtualized DOM detaching older cards once feed grows large
    if (virtualizeKeepLast && contents.children.length > virtualizeKeepLast) {
      const excess = contents.children.length - virtualizeKeepLast;
      for (let k = 0; k < excess; k++) {
        contents.removeChild(contents.children[0]);
      }
    }
    rootDoc.scrollHeight += batch.length * 160;
    notifyMutated(added);
  };

  if (batches.length > 0) {
    appendBatch(batches[0]);
    nextBatchIdx = 1;
  }

  if (nextBatchIdx < batches.length || stallAfterBatch) {
    mountContinuation(stallAfterBatch && nextBatchIdx >= batches.length);
  }

  const triggerNextBatchLoad = () => {
    if (loadingBatch) return;
    if (nextBatchIdx >= batches.length) {
      if (!stallAfterBatch) removeContinuation();
      return;
    }
    loadingBatch = true;
    if (spinnerEl) spinnerEl.setAttribute('active', '');
    setTimeout(() => {
      loadingBatch = false;
      const batch = batches[nextBatchIdx++];
      appendBatch(batch);
      if (nextBatchIdx >= batches.length) {
        if (stallAfterBatch) {
          if (spinnerEl) spinnerEl.setAttribute('active', '');
        } else {
          removeContinuation();
        }
      } else if (spinnerEl) {
        spinnerEl.removeAttribute('active');
      }
    }, batchDelayMs);
  };

  // Captured background events & message listener
  const events = [];
  let messageListener = null;

  const mockLocation = {
    href: url,
    origin: 'https://www.youtube.com',
    pathname: new URL(url).pathname
  };

  const sandbox = {
    URL,
    Set,
    Map,
    Array,
    Promise,
    Date,
    Math,
    Number,
    String,
    Boolean,
    setTimeout,
    clearTimeout,
    console,
    MutationObserver: MockMutationObserver,
    navigator: { onLine: online },
    location: mockLocation,
    document: {
      title: `${channelName} - YouTube`,
      documentElement: rootDoc,
      scrollingElement: rootDoc,
      body,
      querySelectorAll: (sel) => rootDoc.querySelectorAll(sel),
      querySelector: (sel) => rootDoc.querySelector(sel)
    },
    window: {
      getComputedStyle: (el) => el.style || { display: 'block', visibility: 'visible', overflowY: 'visible' },
      scrollTo: ({ top }) => {
        rootDoc.scrollTop = top;
        if (top >= rootDoc.scrollHeight - rootDoc.clientHeight - 50) {
          triggerNextBatchLoad();
        }
      }
    },
    chrome: {
      runtime: {
        onMessage: {
          addListener: (fn) => { messageListener = fn; }
        },
        sendMessage: async (msg) => {
          events.push(msg);
          return { ok: true };
        }
      }
    },
    __THUMBBATCH_TEST_HOOK__: {}
  };
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(SCANNER_SRC, sandbox);

  const sendMessage = (msg) => new Promise((resolve) => {
    const isAsync = messageListener(msg, {}, (resp) => resolve(resp));
    if (!isAsync) {
      // synchronous response already invoked resolve
    }
  });

  const waitForEvent = (eventNames, timeoutMs = 15000) => new Promise((resolve, reject) => {
    const names = Array.isArray(eventNames) ? eventNames : [eventNames];
    const start = Date.now();
    const poll = () => {
      const found = events.find((e) => e.type === 'SCANNER_EVENT' && names.includes(e.event));
      if (found) return resolve(found);
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Timed out waiting for ${names.join('/')}; saw: ${events.map((e) => e.event).join(', ')}`));
      }
      setTimeout(poll, 30);
    };
    poll();
  });

  const getDiscoveredItems = () => {
    const map = new Map();
    for (const e of events) {
      if (e.type === 'SCANNER_EVENT' && e.event === 'BATCH') {
        for (const item of e.items) map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  };

  return { sandbox, events, sendMessage, waitForEvent, getDiscoveredItems, mockLocation, grid, contents };
}

function makeBatch(prefix, startIdx, count, type = 'videos') {
  return Array.from({ length: count }, (_, i) => {
    const n = startIdx + i;
    const id = `${prefix}${String(n).padStart(11 - prefix.length, '0')}`;
    return { id, title: `${type.toUpperCase()} Title #${n + 1}`, type };
  });
}

// --- SCENARIO 1: Small channel with authoritative count ---

test('Scenario 1: Small channel (12 videos) matches authoritative header count and reaches END_OF_FEED', async () => {
  const harness = createChannelHarness({
    channelName: 'Small Creator',
    exposedHeaderText: '1.2K subscribers, 12 videos',
    batches: [makeBatch('sm_', 0, 12, 'videos')]
  });

  const inspect = await harness.sendMessage({ type: 'SCANNER_INSPECT_PAGE' });
  assert.equal(inspect.ok, true);
  assert.equal(inspect.metadata.channelName, 'Small Creator');
  assert.equal(inspect.metadata.exposedTotal.count, 12);
  assert.equal(inspect.metadata.exposedTotal.isApproximate, false);

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's1',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel',
    maxItems: null
  });

  const end = await harness.waitForEvent('END_OF_FEED');
  const discovered = harness.getDiscoveredItems();

  assert.equal(end.event, 'END_OF_FEED');
  assert.equal(discovered.length, 12);
  assert.equal(discovered.length, inspect.metadata.exposedTotal.count);
});

// --- SCENARIO 2: Channel with >50 videos (proves 50-item cap is gone!) ---

test('Scenario 2: Channel with 120 videos scrolls continuously past 50 and extracts all 120', async () => {
  const batches = [
    makeBatch('md_', 0, 30),
    makeBatch('md_', 30, 30),
    makeBatch('md_', 60, 30),
    makeBatch('md_', 90, 30)
  ];

  const harness = createChannelHarness({
    channelName: 'Medium Channel',
    exposedHeaderText: '200K subscribers, 120 videos',
    batches,
    batchDelayMs: 25
  });

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's2',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel',
    maxItems: null
  });

  await harness.waitForEvent('END_OF_FEED');
  const discovered = harness.getDiscoveredItems();
  assert.equal(discovered.length, 120);
  assert.equal(discovered[0].title, 'VIDEOS Title #1');
  assert.equal(discovered[119].title, 'VIDEOS Title #120');
});

// --- SCENARIO 3: Several hundred videos (450 videos) with virtualized DOM node recycling ---

test('Scenario 3: Large 450-video virtualized channel preserves all 450 items even when early DOM nodes recycle', async () => {
  const batches = Array.from({ length: 15 }, (_, b) => makeBatch('lg_', b * 30, 30));

  const harness = createChannelHarness({
    channelName: 'Mega Educational Channel',
    exposedHeaderText: '5M subscribers, 450 videos',
    batches,
    batchDelayMs: 15,
    virtualizeKeepLast: 90 // Simulates virtualized DOM detaching older cards
  });

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's3',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel',
    maxItems: null
  });

  await harness.waitForEvent('END_OF_FEED', 20000);
  const discovered = harness.getDiscoveredItems();

  // Only 90 nodes remain mounted in the DOM, yet ALL 450 videos were captured!
  assert.equal(harness.contents.children.length, 90);
  assert.equal(discovered.length, 450);
});

// --- SCENARIO 4: Shorts & Live content-type isolation ---

test('Scenario 4: Shorts tab extracts only Shorts and Videos tab never mixes Shorts cards', async () => {
  // Mixed DOM on Videos tab containing a stray Shorts shelf
  const mixedBatch = [
    ...makeBatch('vd_', 0, 10, 'videos'),
    ...makeBatch('sh_', 0, 8, 'shorts')
  ];

  const videoHarness = createChannelHarness({
    url: 'https://www.youtube.com/@mixed/videos',
    activeTabLabel: 'Videos',
    batches: [mixedBatch]
  });

  await videoHarness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's4v',
    targetContentType: 'videos',
    expectedChannelKey: '/@mixed'
  });
  await videoHarness.waitForEvent('END_OF_FEED');
  const videoItems = videoHarness.getDiscoveredItems();
  assert.equal(videoItems.length, 10);
  assert.ok(videoItems.every((i) => i.contentType === 'videos'));

  // Shorts tab
  const shortsHarness = createChannelHarness({
    url: 'https://www.youtube.com/@mixed/shorts',
    activeTabLabel: 'Shorts',
    batches: [makeBatch('sh_', 0, 48, 'shorts'), makeBatch('sh_', 48, 22, 'shorts')],
    batchDelayMs: 15
  });

  await shortsHarness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's4s',
    targetContentType: 'shorts',
    expectedChannelKey: '/@mixed'
  });
  await shortsHarness.waitForEvent('END_OF_FEED');
  const shortsItems = shortsHarness.getDiscoveredItems();
  assert.equal(shortsItems.length, 70);
  assert.ok(shortsItems.every((i) => i.contentType === 'shorts'));

  // Live (/streams) tab (uses /watch?v= hrefs just like live 2026 YouTube!)
  const liveHarness = createChannelHarness({
    url: 'https://www.youtube.com/@mixed/streams',
    activeTabLabel: 'Live',
    batches: [makeBatch('lv_', 0, 35, 'videos')], // cards use /watch?v=
    batchDelayMs: 15
  });
  await liveHarness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's4l',
    targetContentType: 'streams',
    expectedChannelKey: '/@mixed'
  });
  await liveHarness.waitForEvent('END_OF_FEED');
  const liveItems = liveHarness.getDiscoveredItems();
  assert.equal(liveItems.length, 35);
  assert.ok(liveItems.every((i) => i.contentType === 'streams'));
});

// --- SCENARIO 5: Channel with duplicate video links across DOM & batches ---

test('Scenario 5: Duplicate video links within and across scroll batches are cleanly deduplicated', async () => {
  const shared = makeBatch('dp_', 0, 15);
  const batch1 = [...shared, ...shared.slice(0, 5)]; // 5 immediate DOM dupes
  const batch2 = [...shared.slice(10, 15), ...makeBatch('dp_', 15, 20)]; // 5 cross-batch dupes + 20 new

  const harness = createChannelHarness({
    batches: [batch1, batch2],
    batchDelayMs: 20
  });

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's5',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel'
  });
  await harness.waitForEvent('END_OF_FEED');

  const discovered = harness.getDiscoveredItems();
  assert.equal(discovered.length, 35);
  assert.equal(new Set(discovered.map((i) => i.id)).size, 35);
});

// --- SCENARIO 6: Slow-loading feed recovery & graceful stall handling ---

test('Scenario 6: Slow-loading feed waits patiently for delayed batches without premature termination', async () => {
  const harness = createChannelHarness({
    batches: [makeBatch('sl_', 0, 30), makeBatch('sl_', 30, 30)],
    batchDelayMs: 900 // Slow network (~0.9s per page)
  });

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's6',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel'
  });

  await harness.waitForEvent('END_OF_FEED', 15000);
  assert.equal(harness.getDiscoveredItems().length, 60);
});

test('Scenario 6b: Permanently stalled continuation stops gracefully with STALLED and preserves discovered videos', async () => {
  const harness = createChannelHarness({
    batches: [makeBatch('st_', 0, 25)],
    stallAfterBatch: true
  });
  // Make continuation present with idle spinner so stagnation triggers in 4 cycles (~8s)
  const cont = harness.grid.querySelector('ytd-continuation-item-renderer');
  const sp = cont?.querySelector('tp-yt-paper-spinner');
  if (sp) sp.removeAttribute('active');

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's6b',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel'
  });

  const stalledEv = await harness.waitForEvent('STALLED', 20000);
  assert.equal(stalledEv.event, 'STALLED');
  assert.equal(harness.getDiscoveredItems().length, 25);
});

// --- SCENARIO 7: Restricted / Empty channel & Navigation Away / Offline ---

test('Scenario 7: Restricted or empty channel reports RESTRICTED cleanly without hanging', async () => {
  const harness = createChannelHarness({
    channelName: 'Empty Channel',
    batches: [],
    restrictionMessage: "This channel doesn't have any content"
  });

  const inspect = await harness.sendMessage({ type: 'SCANNER_INSPECT_PAGE' });
  assert.match(inspect.metadata.accessRestriction, /doesn't have any content/i);

  await harness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's7',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel'
  });

  const ev = await harness.waitForEvent('RESTRICTED');
  assert.equal(ev.event, 'RESTRICTED');
  assert.equal(harness.getDiscoveredItems().length, 0);
});

test('Scenario 7b: Live-verified 404 non-existent channel (404 Not Found / /error iframe) reports RESTRICTED', async () => {
  const harness = createChannelHarness({
    url: 'https://www.youtube.com/@nonexistentchannel987654321',
    channelName: '404',
    batches: []
  });
  harness.sandbox.document.title = '404 Not Found';

  const inspect = await harness.sendMessage({ type: 'SCANNER_INSPECT_PAGE' });
  assert.match(inspect.metadata.accessRestriction, /404 Not Found/i);
});

test('Offline network and navigation away pause cleanly while preserving discovered items', async () => {
  // Offline test
  const offlineHarness = createChannelHarness({
    batches: [makeBatch('of_', 0, 20)],
    online: false
  });
  await offlineHarness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's_off',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel'
  });
  const offEv = await offlineHarness.waitForEvent('OFFLINE');
  assert.equal(offEv.event, 'OFFLINE');

  // Navigation away mid-scan
  const navHarness = createChannelHarness({
    batches: [makeBatch('nv_', 0, 30), makeBatch('nv_', 30, 30)],
    batchDelayMs: 300
  });
  await navHarness.sendMessage({
    type: 'SCANNER_START',
    sessionId: 's_nav',
    targetContentType: 'videos',
    expectedChannelKey: '/@testchannel'
  });
  // Simulate user navigating to another channel mid-scan
  setTimeout(() => {
    navHarness.mockLocation.href = 'https://www.youtube.com/@otherchannel/videos';
    navHarness.mockLocation.pathname = '/@otherchannel/videos';
  }, 150);

  const navEv = await navHarness.waitForEvent('NAVIGATED_AWAY');
  assert.equal(navEv.event, 'NAVIGATED_AWAY');
  // Already-discovered initial 30 items were preserved!
  assert.equal(navHarness.getDiscoveredItems().length, 30);
});
