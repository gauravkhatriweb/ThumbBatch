// Injected content controller for continuous, infinite-scroll full-channel YouTube extraction.
// Designed for YouTube's live 2026 Polymer/ViewModel DOM with legacy fallbacks, virtualized DOM safety,
// dynamic scroll-container detection, content-type isolation, slow-network resilience, and instant pause/stop.

(function initThumbBatchChannelScanner() {
  if (globalThis.__THUMBBATCH_SCANNER_LOADED__) {
    return;
  }
  globalThis.__THUMBBATCH_SCANNER_LOADED__ = true;

  const VIDEO_ID_RE = /^[\w-]{11}$/;

  const RESTRICTED_PHRASES = [
    "this channel doesn't have any content",
    'this channel does not have any content',
    'this channel does not exist',
    'this account has been terminated',
    'this channel is not available',
    'this page isn\'t available',
    'sign in to confirm your age',
    'no videos found',
    'no shorts found'
  ];

  // Live scanner runtime state (single active loop per tab)
  const runtime = {
    active: false,
    paused: false,
    stopped: false,
    sessionId: null,
    targetContentType: 'videos', // 'videos' | 'shorts' | 'streams' | 'page'
    expectedChannelKey: null,
    seenIds: new Set(),
    scrollCycles: 0,
    stagnantAttempts: 0,
    noContinuationChecks: 0,
    maxItems: null,
    runToken: 0,
    activeObserver: null,
    wakeResolver: null,
    processedCards: new WeakSet(),
    domCardsInspected: 0,
    domCardsSkipped: 0
  };

  // --- URL & Metadata Helpers ---

  function parseChannelLocation(href) {
    try {
      const url = new URL(href);
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments.length === 0) {
        return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: 'other', handle: null };
      }
      let basePath = null;
      let tabSeg = 'featured';
      let handle = null;

      if (segments[0].startsWith('@') && segments[0].length > 1) {
        basePath = `/${segments[0]}`;
        handle = segments[0];
        tabSeg = (segments[1] || 'featured').toLowerCase();
      } else if (
        (segments[0] === 'channel' || segments[0] === 'c' || segments[0] === 'user') &&
        segments[1]
      ) {
        basePath = `/${segments[0]}/${segments[1]}`;
        tabSeg = (segments[2] || 'featured').toLowerCase();
      } else {
        return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: 'other', handle: null };
      }

      const tab =
        tabSeg === 'videos' ? 'videos' :
        tabSeg === 'shorts' ? 'shorts' :
        (tabSeg === 'streams' || tabSeg === 'live') ? 'streams' :
        (tabSeg === 'featured' || tabSeg === 'home') ? 'featured' :
        tabSeg === 'playlists' ? 'playlists' : 'other';

      return {
        isChannel: true,
        channelKey: basePath.toLowerCase(),
        channelBaseUrl: `${url.origin}${basePath}`,
        tab,
        handle
      };
    } catch {
      return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: 'other', handle: null };
    }
  }

  function extractIdFromHref(href) {
    if (!href) return null;
    try {
      const url = new URL(href, location.origin);
      const path = url.pathname;
      if (path === '/watch' || path === '/watch/') {
        const v = url.searchParams.get('v') || '';
        return VIDEO_ID_RE.test(v) ? { id: v, kind: 'watch' } : null;
      }
      const parts = path.split('/').filter(Boolean);
      if (parts.length >= 2) {
        const prefix = parts[0].toLowerCase();
        if (prefix === 'shorts' && VIDEO_ID_RE.test(parts[1])) {
          return { id: parts[1], kind: 'shorts' };
        }
        if (prefix === 'live' && VIDEO_ID_RE.test(parts[1])) {
          return { id: parts[1], kind: 'live' };
        }
      }
    } catch {
      // Fallback regex for relative hrefs
      const match = String(href).match(/(?:[?&]v=|\/shorts\/|\/live\/)([\w-]{11})(?![\w-])/i);
      if (match) {
        const kind = /\/shorts\//i.test(href) ? 'shorts' : /\/live\//i.test(href) ? 'live' : 'watch';
        return { id: match[1], kind };
      }
    }
    return null;
  }

  function parseExposedCountFromText(text) {
    if (!text) return null;
    const match = text.match(/(\d[\d,.]*)\s*([KMB])?\s+videos?\b/i);
    if (!match) return null;
    const numPart = match[1].replace(/,/g, '');
    const suffix = (match[2] || '').toUpperCase();
    const base = Number.parseFloat(numPart);
    if (!Number.isFinite(base) || base < 0) return null;
    const mult = { '': 1, K: 1_000, M: 1_000_000, B: 1_000_000_000 };
    const isApproximate = suffix !== '' || numPart.includes('.');
    const count = Math.round(base * mult[suffix]);
    return {
      count,
      isApproximate,
      raw: `${match[1]}${suffix} ${count === 1 ? 'video' : 'videos'}`,
      scope: 'channel'
    };
  }

  // --- Active DOM Scoping (ignores hidden SPA browse instances) ---

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.hidden || el.hasAttribute('hidden')) return false;
    try {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    } catch {
      // Fall back to offsetParent / rect check
    }
    const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (rect && rect.width === 0 && rect.height === 0 && el.offsetParent === null) {
      return false;
    }
    return true;
  }

  function getActiveBrowseRoot() {
    // Prefer visible channel browse container
    const channelBrowses = Array.from(document.querySelectorAll('ytd-browse[page-subtype="channels"]'));
    const visibleChannel = channelBrowses.find((el) => isElementVisible(el));
    if (visibleChannel) return visibleChannel;

    const allBrowses = Array.from(document.querySelectorAll('ytd-browse'));
    const visibleBrowse = allBrowses.find((el) => isElementVisible(el));
    if (visibleBrowse) return visibleBrowse;

    const search = document.querySelector('ytd-search');
    if (search && isElementVisible(search)) return search;

    return document.querySelector('#page-manager') || document.body || document.documentElement;
  }

  function getActiveFeedContainer(browseRoot) {
    const root = browseRoot || getActiveBrowseRoot();
    if (!root) return document.body;

    // Look for visible active rich-grid or playlist/section container inside the active browse page
    const candidates = [
      'ytd-two-column-browse-results-renderer ytd-rich-grid-renderer',
      'ytd-rich-grid-renderer',
      'ytd-playlist-video-list-renderer',
      'ytd-two-column-browse-results-renderer #primary #contents',
      'ytd-section-list-renderer #contents',
      '#primary #contents'
    ];

    for (const sel of candidates) {
      const nodes = Array.from(root.querySelectorAll(sel));
      const visible = nodes.find((n) => isElementVisible(n));
      if (visible) return visible;
    }

    return root;
  }

  function getChannelMetadata(browseRoot) {
    const root = browseRoot || getActiveBrowseRoot();
    const loc = parseChannelLocation(location.href);

    // 1. Channel name (verified 2026 selectors first, ignoring empty #channel-name)
    const nameSelectors = [
      'yt-page-header-view-model h1',
      'yt-page-header-view-model yt-dynamic-text-view-model',
      '#page-header h1',
      'ytd-c4-tabbed-header-renderer #channel-name #text',
      'ytd-channel-name #text'
    ];
    let channelName = '';
    for (const sel of nameSelectors) {
      const el = root ? root.querySelector(sel) : document.querySelector(sel);
      const txt = el?.textContent?.trim();
      if (txt) {
        channelName = txt;
        break;
      }
    }
    if (!channelName) {
      channelName = (document.title || '').replace(/ - YouTube$/, '').trim() || 'YouTube Channel';
    }

    // 2. Exposed channel video count (ONLY if YouTube explicitly renders it)
    let exposedTotal = null;
    if (root) {
      const headerMeta = root.querySelector('yt-page-header-view-model yt-content-metadata-view-model');
      if (headerMeta) {
        // Check aria-labels first (e.g., "8.85 million subscribers, 255 videos")
        const ariaNodes = headerMeta.querySelectorAll('[aria-label]');
        for (const node of ariaNodes) {
          const parsed = parseExposedCountFromText(node.getAttribute('aria-label'));
          if (parsed) {
            exposedTotal = parsed;
            break;
          }
        }
        if (!exposedTotal) {
          exposedTotal = parseExposedCountFromText(headerMeta.textContent || '');
        }
      }
      if (!exposedTotal) {
        const legacyCount = root.querySelector('#videos-count');
        if (legacyCount) {
          exposedTotal = parseExposedCountFromText(legacyCount.textContent || '');
        }
      }
    }

    // 3. Available tabs & active tab
    const availableTabs = [];
    let domActiveTab = null;
    if (root) {
      const tabEls = root.querySelectorAll('yt-tab-shape[role="tab"], tp-yt-paper-tab');
      for (const tabEl of tabEls) {
        if (!isElementVisible(tabEl)) continue;
        const rawTitle = (tabEl.getAttribute('tab-title') || tabEl.textContent || '').trim().toLowerCase();
        const mapped =
          rawTitle === 'videos' ? 'videos' :
          rawTitle === 'shorts' ? 'shorts' :
          (rawTitle === 'live' || rawTitle === 'streams') ? 'streams' :
          (rawTitle === 'home' || rawTitle === 'featured') ? 'featured' :
          rawTitle === 'playlists' ? 'playlists' : null;

        if (mapped && (mapped === 'videos' || mapped === 'shorts' || mapped === 'streams') && !availableTabs.includes(mapped)) {
          availableTabs.push(mapped);
        }
        if (tabEl.getAttribute('aria-selected') === 'true' && mapped) {
          domActiveTab = mapped;
        }
      }
    }

    const activeTab = loc.isChannel
      ? (loc.tab !== 'other' ? loc.tab : (domActiveTab || 'featured'))
      : 'page';

    // 4. Access restriction / empty feed check
    const accessRestriction = detectAccessRestriction(root);

    return {
      url: location.href,
      isChannel: loc.isChannel,
      channelKey: loc.channelKey,
      channelBaseUrl: loc.channelBaseUrl,
      channelHandle: loc.handle,
      channelName,
      activeTab,
      availableTabs,
      exposedTotal,
      accessRestriction
    };
  }

  function detectAccessRestriction(browseRoot) {
    // 1. Live-verified YouTube 404 / missing channel page: renders document.title === "404 Not Found"
    // and a same-origin <iframe src="/error?src=404..."> with no ytd-browse container.
    if (/^404\s+not\s+found$/i.test((document.title || '').trim())) {
      return "This channel page isn't available (404 Not Found).";
    }
    const errIframe = document.querySelector?.('iframe[src^="/error"]');
    if (errIframe) {
      try {
        const iframeText = errIframe.contentDocument?.querySelector?.('#error-page-content')?.textContent?.trim();
        if (iframeText) return iframeText;
      } catch {
        // Cross-origin guard
      }
      return "This page isn't available on YouTube.";
    }

    const root = browseRoot || getActiveBrowseRoot();
    if (!root) return null;

    // Look for explicit alert/empty/restriction containers
    const msgSelectors = [
      'yt-alert-with-button-renderer #text',
      'ytd-background-promo-renderer #promo-title',
      'ytd-background-promo-renderer #promo-body-text',
      'yt-formatted-string#message',
      '#message.ytd-message-renderer',
      'ytd-message-renderer'
    ];

    for (const sel of msgSelectors) {
      const nodes = root.querySelectorAll(sel);
      for (const node of nodes) {
        if (!isElementVisible(node)) continue;
        const txt = (node.textContent || '').trim();
        if (!txt) continue;
        const lower = txt.toLowerCase();
        if (RESTRICTED_PHRASES.some((phrase) => lower.includes(phrase))) {
          return txt;
        }
      }
    }

    return null;
  }

  // --- Card Extraction (2026 + Legacy Selectors) ---

  function extractTitleFromCard(card, videoId) {
    const titleSelectors = [
      // 2026 Videos / Live ViewModel
      'h3.ytLockupMetadataViewModelHeadingReset a.ytLockupMetadataViewModelTitle span.ytAttributedStringHost',
      'a.ytLockupMetadataViewModelTitle span.ytAttributedStringHost',
      'a.ytLockupMetadataViewModelTitle',
      // 2026 Shorts ViewModel
      'h3.shortsLockupViewModelHostMetadataTitle a span.ytAttributedStringHost',
      'a.shortsLockupViewModelHostOutsideMetadataEndpoint',
      // Legacy YouTube card selectors (playlists, search, older feeds)
      'a#video-title-link',
      'a#video-title',
      '#video-title',
      'span#video-title',
      'h3[title]'
    ];

    for (const sel of titleSelectors) {
      const el = card.querySelector(sel);
      if (!el) continue;
      const attrTitle = el.getAttribute?.('title')?.trim();
      const text = el.textContent?.trim();
      const candidate = text || attrTitle;
      if (candidate) return candidate;
    }

    // Fallback to aria-label on title link if present
    const labeledLink = card.querySelector('a[aria-label][href*="/watch?v="], a[aria-label][href*="/shorts/"], a[aria-label][href*="/live/"]');
    if (labeledLink) {
      const label = (labeledLink.getAttribute('aria-label') || '').trim();
      if (label) return label;
    }

    return `Video ${videoId}`;
  }

  function classifyCardContentType(card, linkKind, activeTab) {
    const isShortsCard =
      linkKind === 'shorts' ||
      Boolean(card.querySelector('ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model, ytd-reel-item-renderer')) ||
      card.tagName?.toLowerCase() === 'ytd-reel-item-renderer';

    if (isShortsCard) return 'shorts';

    if (activeTab === 'streams' || linkKind === 'live') {
      return 'streams';
    }

    if (activeTab === 'videos') {
      return 'videos';
    }

    // On mixed pages (Home/Search), detect live badges conservatively
    const liveBadge = card.querySelector(
      'yt-thumbnail-badge-view-model [aria-label*="LIVE" i], ' +
      'badge-shape.badge-shape-wiz--thumbnail-live, ' +
      '.badge-style-type-live-now-alternate, ' +
      '[overlay-style="LIVE"]'
    );
    if (liveBadge) return 'streams';

    return 'videos';
  }

  /**
   * Incremental O(delta) DOM extractor: uses a WeakSet (runtime.processedCards) so already-seen
   * card elements are skipped in O(1) without forcing getComputedStyle / getBoundingClientRect reflows!
   */
  function extractItemsFromActiveFeed(targetContentType = 'page', activeTab = 'videos', { incremental = true } = {}) {
    const browseRoot = getActiveBrowseRoot();
    const feedRoot = getActiveFeedContainer(browseRoot);
    if (!feedRoot) return { items: [], mountedCount: 0, inspected: 0, skipped: 0 };

    const cardSelector = [
      'ytd-rich-item-renderer',
      'ytd-grid-video-renderer',
      'ytd-reel-item-renderer',
      'ytd-playlist-video-renderer',
      'ytd-video-renderer'
    ].join(', ');

    const cards = Array.from(feedRoot.querySelectorAll(cardSelector));
    const items = [];
    const batchSeen = new Set();
    let inspected = 0;
    let skipped = 0;

    for (const card of cards) {
      // O(1) skip for cards already processed in previous scroll cycles (avoids O(N^2) layout thrashing)
      if (incremental && runtime.processedCards.has(card)) {
        skipped++;
        continue;
      }

      inspected++;
      if (!isElementVisible(card)) continue;

      // Avoid nested cards (e.g. a rich-item-renderer wrapping a reel-item-renderer)
      if (card.parentElement?.closest?.('ytd-rich-item-renderer')) {
        if (incremental) runtime.processedCards.add(card);
        continue;
      }

      const primaryLink =
        card.querySelector('a.ytLockupMetadataViewModelTitle[href]') ||
        card.querySelector('a.ytLockupViewModelContentImage[href]') ||
        card.querySelector('a.shortsLockupViewModelHostOutsideMetadataEndpoint[href]') ||
        card.querySelector('a.shortsLockupViewModelHostEndpoint[href]') ||
        card.querySelector('a#video-title-link[href]') ||
        card.querySelector('a#video-title[href]') ||
        card.querySelector('a#thumbnail[href]') ||
        card.querySelector('a[href*="/watch?v="], a[href*="/shorts/"], a[href*="/live/"]');

      if (!primaryLink) continue;

      const parsedLink = extractIdFromHref(primaryLink.getAttribute('href') || primaryLink.href);
      if (!parsedLink) continue;

      // Mark card as processed once its link has hydrated in the DOM
      if (incremental) runtime.processedCards.add(card);

      const { id, kind } = parsedLink;
      if (batchSeen.has(id)) continue;

      const contentType = classifyCardContentType(card, kind, activeTab);

      if (
        (targetContentType === 'videos' || targetContentType === 'shorts' || targetContentType === 'streams') &&
        contentType !== targetContentType
      ) {
        continue;
      }

      batchSeen.add(id);
      const title = extractTitleFromCard(card, id);
      items.push({
        id,
        title,
        contentType,
        url: contentType === 'shorts'
          ? `https://www.youtube.com/shorts/${id}`
          : `https://www.youtube.com/watch?v=${id}`
      });
    }

    runtime.domCardsInspected += inspected;
    runtime.domCardsSkipped += skipped;

    return { items, mountedCount: cards.length, inspected, skipped };
  }

  // --- Scrolling & Continuation Detection ---

  function findScrollContainers(feedRoot) {
    const containers = [];
    const docScroller = document.scrollingElement || document.documentElement;
    if (docScroller) containers.push(docScroller);

    let cursor = feedRoot;
    while (cursor && cursor !== document.body && cursor !== document.documentElement) {
      try {
        const style = window.getComputedStyle(cursor);
        const overflowY = style.overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          cursor.scrollHeight > cursor.clientHeight + 20
        ) {
          containers.push(cursor);
        }
      } catch {
        // Ignore non-stylable nodes
      }
      cursor = cursor.parentElement;
    }

    return containers;
  }

  function getContinuationState(feedRoot) {
    const root = feedRoot || getActiveFeedContainer(getActiveBrowseRoot());
    if (!root) return { el: null, present: false, spinnerActive: false };

    const continuations = Array.from(root.querySelectorAll('ytd-continuation-item-renderer'));
    const activeCont = continuations.find((el) => isElementVisible(el)) || null;
    if (!activeCont) {
      return { el: null, present: false, spinnerActive: false };
    }

    const spinner = activeCont.querySelector('tp-yt-paper-spinner, #spinner');
    const ghost = activeCont.querySelector('#ghost-cards');
    const spinnerActive = Boolean(
      (spinner && (spinner.hasAttribute('active') || spinner.getAttribute('aria-hidden') === 'false')) ||
      (ghost && isElementVisible(ghost) && ghost.children && ghost.children.length > 0)
    );

    return { el: activeCont, present: true, spinnerActive };
  }

  function measureMaxScrollHeight(containers) {
    let maxH = 0;
    for (const c of containers) {
      if (c && typeof c.scrollHeight === 'number' && c.scrollHeight > maxH) {
        maxH = c.scrollHeight;
      }
    }
    return maxH;
  }

  function scrollToFeedBottom(containers, continuationEl) {
    for (const c of containers) {
      if (!c) continue;
      if (c === document.documentElement || c === document.body || c === document.scrollingElement) {
        window.scrollTo({ top: c.scrollHeight, behavior: 'instant' });
      } else {
        c.scrollTop = c.scrollHeight;
      }
    }
    if (continuationEl && continuationEl.isConnected) {
      try {
        continuationEl.scrollIntoView({ behavior: 'instant', block: 'end' });
      } catch {
        // Ignore if detached mid-frame
      }
    }
  }

  async function nudgeScrollToRetriggerObserver(containers, continuationEl) {
    // Scroll slightly upward, pause briefly, then scroll back to the bottom + continuation
    // to reliably re-fire YouTube's IntersectionObserver when a lazy-load trigger stalls.
    for (const c of containers) {
      if (!c) continue;
      const offset = Math.min(480, Math.max(180, Math.floor((c.clientHeight || 800) * 0.4)));
      const target = Math.max(0, c.scrollHeight - (c.clientHeight || 800) - offset);
      if (c === document.documentElement || c === document.body || c === document.scrollingElement) {
        window.scrollTo({ top: target, behavior: 'instant' });
      } else {
        c.scrollTop = target;
      }
    }

    await sleep(260);
    if (runtime.stopped || runtime.paused) return;

    scrollToFeedBottom(containers, continuationEl);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function sendToBackground(message) {
    try {
      chrome.runtime.sendMessage(message).catch(() => {});
    } catch {
      // Extension context invalidated
    }
  }

  function teardownObserver() {
    if (runtime.activeObserver) {
      try {
        runtime.activeObserver.disconnect();
      } catch {
        // Ignore
      }
      runtime.activeObserver = null;
    }
  }

  function wakeWaiter() {
    if (runtime.wakeResolver) {
      const fn = runtime.wakeResolver;
      runtime.wakeResolver = null;
      fn();
    }
  }

  /**
   * Waits for either new DOM mutations inside feedRoot (debounced by settleMs)
   * OR timeoutMs, resolving early if paused/stopped.
   */
  function waitForFeedGrowth(feedRoot, timeoutMs, settleMs = 280) {
    return new Promise((resolve) => {
      if (runtime.stopped || runtime.paused) {
        resolve('interrupted');
        return;
      }

      let finished = false;
      let settleTimer = null;
      let maxTimer = null;
      let mutated = false;

      const done = (reason) => {
        if (finished) return;
        finished = true;
        if (settleTimer) clearTimeout(settleTimer);
        if (maxTimer) clearTimeout(maxTimer);
        teardownObserver();
        runtime.wakeResolver = null;
        resolve(reason);
      };

      runtime.wakeResolver = () => done('interrupted');

      if (feedRoot && typeof MutationObserver === 'function') {
        try {
          runtime.activeObserver = new MutationObserver((records) => {
            if (runtime.stopped || runtime.paused) {
              done('interrupted');
              return;
            }
            const hasAddedNodes = records.some((r) => r.addedNodes && r.addedNodes.length > 0);
            if (!hasAddedNodes) return;
            mutated = true;
            if (settleTimer) clearTimeout(settleTimer);
            settleTimer = setTimeout(() => done('mutated'), settleMs);
          });
          runtime.activeObserver.observe(feedRoot, { childList: true, subtree: true });
        } catch {
          // Proceed with pure timeout fallback
        }
      }

      maxTimer = setTimeout(() => done(mutated ? 'mutated' : 'timeout'), timeoutMs);
    });
  }

  // --- Channel Tab Switching (SPA-Native) ---

  async function switchChannelTab(targetTab) {
    const browseRoot = getActiveBrowseRoot();
    const meta = getChannelMetadata(browseRoot);
    if (!meta.isChannel) {
      return { ok: false, reason: 'not_channel' };
    }
    if (meta.activeTab === targetTab) {
      return { ok: true, alreadyActive: true, metadata: meta };
    }

    const wantedLabel =
      targetTab === 'videos' ? 'videos' :
      targetTab === 'shorts' ? 'shorts' :
      targetTab === 'streams' ? 'live' : null;

    if (!wantedLabel) {
      return { ok: false, reason: 'unsupported_tab' };
    }

    const tabEls = Array.from((browseRoot || document).querySelectorAll('yt-tab-shape[role="tab"], tp-yt-paper-tab'));
    const visibleTabs = tabEls.filter((el) => isElementVisible(el));
    if (visibleTabs.length === 0) {
      return { ok: false, reason: 'no_tab_bar', availableTabs: meta.availableTabs };
    }

    const matchEl = visibleTabs.find((el) => {
      const t = (el.getAttribute('tab-title') || el.textContent || '').trim().toLowerCase();
      return t === wantedLabel || (wantedLabel === 'live' && t === 'streams');
    });

    if (!matchEl) {
      return { ok: false, reason: 'tab_not_found', availableTabs: meta.availableTabs };
    }

    matchEl.click();

    // Wait up to 6s for SPA navigation & feed grid to settle on the new tab
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline) {
      await sleep(220);
      const updated = getChannelMetadata(getActiveBrowseRoot());
      if (updated.activeTab === targetTab) {
        // Give YouTube a brief moment to mount initial cards or empty notice
        await sleep(500);
        return { ok: true, metadata: getChannelMetadata(getActiveBrowseRoot()) };
      }
    }

    return { ok: false, reason: 'switch_timeout', metadata: getChannelMetadata(getActiveBrowseRoot()) };
  }

  // --- Continuous Full-Channel Scan Loop ---

  async function runContinuousScanLoop(myToken) {
    const MAX_IDLE_STAGNANT = 4;
    const MAX_SPINNER_STAGNANT = 8;
    const NO_CONTINUATION_CONFIRMATIONS = 2;

    while (runtime.active && !runtime.stopped && runtime.runToken === myToken) {
      if (runtime.paused) {
        await sleep(250);
        continue;
      }

      // Check offline state before falsely declaring end of feed
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        runtime.active = false;
        sendToBackground({
          type: 'SCANNER_EVENT',
          event: 'OFFLINE',
          sessionId: runtime.sessionId,
          message: 'Network offline — scan paused. Reconnect and click Resume Scanning.'
        });
        return;
      }

      // Detect user navigation away from the channel being scanned
      const currentLoc = parseChannelLocation(location.href);
      if (runtime.expectedChannelKey) {
        if (!currentLoc.isChannel || currentLoc.channelKey !== runtime.expectedChannelKey) {
          runtime.active = false;
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'NAVIGATED_AWAY',
            sessionId: runtime.sessionId,
            url: location.href,
            message: 'You navigated away from this channel. Already-discovered thumbnails were preserved.'
          });
          return;
        }
        // Detect if user manually switched away from the target content tab
        if (
          (runtime.targetContentType === 'videos' || runtime.targetContentType === 'shorts' || runtime.targetContentType === 'streams') &&
          currentLoc.tab !== runtime.targetContentType
        ) {
          runtime.active = false;
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'NAVIGATED_AWAY',
            sessionId: runtime.sessionId,
            url: location.href,
            message: `Channel tab changed to "${currentLoc.tab}". Already-discovered thumbnails were preserved.`
          });
          return;
        }
      }

      const browseRoot = getActiveBrowseRoot();
      const feedRoot = getActiveFeedContainer(browseRoot);
      const activeTab = currentLoc.isChannel ? currentLoc.tab : 'page';

      // Extract newly mounted cards incrementally (O(delta) via WeakSet skip!)
      const preScan = extractItemsFromActiveFeed(runtime.targetContentType, activeTab, { incremental: true });
      const newItems = [];
      let duplicatesInDom = 0;

      for (const item of preScan.items) {
        if (runtime.seenIds.has(item.id)) {
          duplicatesInDom++;
          continue;
        }
        if (runtime.maxItems !== null && runtime.seenIds.size >= runtime.maxItems) {
          break;
        }
        runtime.seenIds.add(item.id);
        newItems.push(item);
      }

      if (newItems.length > 0) {
        runtime.stagnantAttempts = 0;
        runtime.noContinuationChecks = 0;
        sendToBackground({
          type: 'SCANNER_EVENT',
          event: 'BATCH',
          sessionId: runtime.sessionId,
          contentType: runtime.targetContentType,
          items: newItems,
          scrollCycles: runtime.scrollCycles,
          duplicatesInDom,
          domStats: { inspected: preScan.inspected, skipped: preScan.skipped }
        });
      }

      // Check optional user-configured safety limit
      if (runtime.maxItems !== null && runtime.seenIds.size >= runtime.maxItems) {
        runtime.paused = true;
        sendToBackground({
          type: 'SCANNER_EVENT',
          event: 'LIMIT_REACHED',
          sessionId: runtime.sessionId,
          maxItems: runtime.maxItems,
          discovered: runtime.seenIds.size
        });
        return;
      }

      // Check channel restriction / empty feed when 0 items exist
      if (runtime.seenIds.size === 0 && runtime.scrollCycles >= 1) {
        const restriction = detectAccessRestriction(browseRoot);
        if (restriction) {
          runtime.active = false;
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'RESTRICTED',
            sessionId: runtime.sessionId,
            message: restriction
          });
          return;
        }
      }

      const containers = findScrollContainers(feedRoot);
      const beforeHeight = measureMaxScrollHeight(containers);
      const beforeMountedCount = preScan.mountedCount;
      const continuation = getContinuationState(feedRoot);

      // Scroll down to trigger YouTube's lazy loader
      runtime.scrollCycles++;
      scrollToFeedBottom(containers, continuation.el);

      const waitBudget = continuation.spinnerActive
        ? 3200
        : !continuation.present && runtime.noContinuationChecks > 0
          ? 600
          : 1400;
      await waitForFeedGrowth(feedRoot, waitBudget, 280);

      if (!runtime.active || runtime.stopped || runtime.runToken !== myToken) return;
      if (runtime.paused) continue;

      // Re-verify channel & tab after awaiting DOM growth so items from a newly navigated channel are never mixed in
      if (runtime.expectedChannelKey) {
        const postLoc = parseChannelLocation(location.href);
        const tabChanged =
          (runtime.targetContentType === 'videos' || runtime.targetContentType === 'shorts' || runtime.targetContentType === 'streams') &&
          postLoc.tab !== runtime.targetContentType;
        if (!postLoc.isChannel || postLoc.channelKey !== runtime.expectedChannelKey || tabChanged) {
          runtime.active = false;
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'NAVIGATED_AWAY',
            sessionId: runtime.sessionId,
            url: location.href,
            message: 'You navigated away from this channel. Already-discovered thumbnails were preserved.'
          });
          return;
        }
      }

      const afterHeight = measureMaxScrollHeight(containers);
      const postScan = extractItemsFromActiveFeed(runtime.targetContentType, activeTab, { incremental: true });
      const afterContinuation = getContinuationState(feedRoot);

      // Collect any items mounted right after this scroll
      const postScrollNew = [];
      for (const item of postScan.items) {
        if (runtime.seenIds.has(item.id)) continue;
        if (runtime.maxItems !== null && runtime.seenIds.size >= runtime.maxItems) break;
        runtime.seenIds.add(item.id);
        postScrollNew.push(item);
      }

      if (postScrollNew.length > 0) {
        runtime.stagnantAttempts = 0;
        runtime.noContinuationChecks = 0;
        sendToBackground({
          type: 'SCANNER_EVENT',
          event: 'BATCH',
          sessionId: runtime.sessionId,
          contentType: runtime.targetContentType,
          items: postScrollNew,
          scrollCycles: runtime.scrollCycles,
          domStats: { inspected: postScan.inspected, skipped: postScan.skipped }
        });
        continue;
      }

      const heightGrew = afterHeight > beforeHeight + 24;
      const domGrew = postScan.mountedCount > beforeMountedCount;

      if (heightGrew || domGrew) {
        runtime.stagnantAttempts = 0;
        runtime.noContinuationChecks = 0;
        sendToBackground({
          type: 'SCANNER_EVENT',
          event: 'HEARTBEAT',
          sessionId: runtime.sessionId,
          scrollCycles: runtime.scrollCycles,
          stagnantAttempts: 0,
          spinnerActive: afterContinuation.spinnerActive
        });
        continue;
      }

      // No new items & no height growth in this cycle
      if (!afterContinuation.present) {
        // Continuation element is gone — confirm with a nudge before declaring End of Feed
        runtime.noContinuationChecks++;
        if (runtime.noContinuationChecks < NO_CONTINUATION_CONFIRMATIONS) {
          await nudgeScrollToRetriggerObserver(containers, null);
          await sleep(600);
          continue;
        }

        const restriction = runtime.seenIds.size === 0 ? detectAccessRestriction(browseRoot) : null;
        runtime.active = false;
        if (restriction) {
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'RESTRICTED',
            sessionId: runtime.sessionId,
            message: restriction
          });
        } else {
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'END_OF_FEED',
            sessionId: runtime.sessionId,
            contentType: runtime.targetContentType,
            scrollCycles: runtime.scrollCycles,
            discoveredOnTab: runtime.seenIds.size
          });
        }
        return;
      }

      // Continuation element is still in DOM (slow network, background-tab throttle, or YouTube stall)
      runtime.stagnantAttempts++;
      sendToBackground({
        type: 'SCANNER_EVENT',
        event: 'HEARTBEAT',
        sessionId: runtime.sessionId,
        scrollCycles: runtime.scrollCycles,
        stagnantAttempts: runtime.stagnantAttempts,
        spinnerActive: afterContinuation.spinnerActive
      });

      const limit = afterContinuation.spinnerActive ? MAX_SPINNER_STAGNANT : MAX_IDLE_STAGNANT;
      if (runtime.stagnantAttempts >= limit) {
        runtime.active = false;
        sendToBackground({
          type: 'SCANNER_EVENT',
          event: 'STALLED',
          sessionId: runtime.sessionId,
          contentType: runtime.targetContentType,
          scrollCycles: runtime.scrollCycles,
          stagnantAttempts: runtime.stagnantAttempts,
          message: afterContinuation.spinnerActive
            ? 'YouTube stopped returning additional items after waiting for slow loading. All discovered thumbnails were kept.'
            : 'Reached end of loadable feed (no new videos appeared after multiple scroll attempts).'
        });
        return;
      }

      // Nudge scroll up and back down to re-trigger IntersectionObserver
      await nudgeScrollToRetriggerObserver(containers, afterContinuation.el);
      await sleep(afterContinuation.spinnerActive ? 900 : 500);
    }
  }

  // --- Message Handler (from background.js coordinator) ---

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('SCANNER_')) {
        return false;
      }

      if (msg.type === 'SCANNER_PING') {
        sendResponse({
          ok: true,
          active: runtime.active,
          paused: runtime.paused,
          sessionId: runtime.sessionId,
          domCardsInspected: runtime.domCardsInspected,
          domCardsSkipped: runtime.domCardsSkipped
        });
        return false;
      }

      if (msg.type === 'SCANNER_INSPECT_PAGE') {
        const meta = getChannelMetadata(getActiveBrowseRoot());
        sendResponse({ ok: true, metadata: meta });
        return false;
      }

      if (msg.type === 'SCANNER_SWITCH_TAB') {
        switchChannelTab(msg.targetTab)
          .then((result) => sendResponse(result))
          .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
        return true;
      }

      if (msg.type === 'SCANNER_START') {
        teardownObserver();
        wakeWaiter();

        runtime.runToken++;
        runtime.active = true;
        runtime.paused = false;
        runtime.stopped = false;
        runtime.sessionId = msg.sessionId;
        runtime.targetContentType = msg.targetContentType || 'videos';
        runtime.expectedChannelKey = msg.expectedChannelKey || null;
        runtime.maxItems = msg.maxItems ?? null;
        runtime.scrollCycles = 0;
        runtime.stagnantAttempts = 0;
        runtime.noContinuationChecks = 0;
        runtime.processedCards = new WeakSet();
        runtime.domCardsInspected = 0;
        runtime.domCardsSkipped = 0;
        runtime.seenIds = new Set(Array.isArray(msg.alreadySeenIds) ? msg.alreadySeenIds : []);

        const myToken = runtime.runToken;
        // Start async continuous loop without blocking sendResponse
        runContinuousScanLoop(myToken).catch((err) => {
          runtime.active = false;
          sendToBackground({
            type: 'SCANNER_EVENT',
            event: 'ERROR',
            sessionId: runtime.sessionId,
            message: err?.message || 'Unexpected scanner error'
          });
        });

        sendResponse({ ok: true, metadata: getChannelMetadata(getActiveBrowseRoot()) });
        return false;
      }

      if (msg.type === 'SCANNER_PAUSE') {
        runtime.paused = true;
        wakeWaiter();
        sendResponse({ ok: true });
        return false;
      }

      if (msg.type === 'SCANNER_RESUME') {
        runtime.maxItems = msg.maxItems ?? runtime.maxItems;
        if (runtime.active && !runtime.stopped) {
          runtime.paused = false;
          runtime.stagnantAttempts = 0;
          runtime.noContinuationChecks = 0;
          // If loop had exited due to limit_reached, restart it preserving seenIds
          const myToken = ++runtime.runToken;
          runContinuousScanLoop(myToken).catch((err) => {
            runtime.active = false;
            sendToBackground({
              type: 'SCANNER_EVENT',
              event: 'ERROR',
              sessionId: runtime.sessionId,
              message: err?.message || 'Unexpected scanner error'
            });
          });
        }
        sendResponse({ ok: true });
        return false;
      }

      if (msg.type === 'SCANNER_STOP') {
        runtime.stopped = true;
        runtime.paused = false;
        runtime.active = false;
        runtime.runToken++;
        teardownObserver();
        wakeWaiter();
        sendResponse({ ok: true });
        return false;
      }

      return false;
    });
  }

  // Expose internal helpers strictly for automated unit/DOM testing harnesses
  if (globalThis.__THUMBBATCH_TEST_HOOK__) {
    globalThis.__THUMBBATCH_TEST_HOOK__.scanner = {
      parseChannelLocation,
      extractIdFromHref,
      parseExposedCountFromText,
      getChannelMetadata,
      extractItemsFromActiveFeed,
      getContinuationState,
      detectAccessRestriction,
      findScrollContainers,
      runContinuousScanLoop,
      runtime
    };
  }
})();
