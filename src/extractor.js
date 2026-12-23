// One-shot visible YouTube thumbnail extractor (for quick non-channel page scans such as Search, Home, or Playlists).
// Updated for YouTube's 2026 Polymer/ViewModel DOM (yt-lockup-view-model, ytm-shorts-lockup-view-model-v2) with legacy fallbacks.
// No arbitrary 50-video limit.

(function() {
  const VIDEO_ID_RE = /^[\w-]{11}$/;

  function extractIdFromHref(href) {
    if (!href) return null;
    try {
      const url = new URL(href, location.origin);
      if (url.pathname === '/watch' || url.pathname === '/watch/') {
        const v = url.searchParams.get('v') || '';
        return VIDEO_ID_RE.test(v) ? { id: v, kind: 'watch' } : null;
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2) {
        const prefix = parts[0].toLowerCase();
        if (prefix === 'shorts' && VIDEO_ID_RE.test(parts[1])) return { id: parts[1], kind: 'shorts' };
        if (prefix === 'live' && VIDEO_ID_RE.test(parts[1])) return { id: parts[1], kind: 'live' };
      }
    } catch {
      const m = String(href).match(/(?:[?&]v=|\/shorts\/|\/live\/)([\w-]{11})(?![\w-])/i);
      if (m) {
        const kind = /\/shorts\//i.test(href) ? 'shorts' : /\/live\//i.test(href) ? 'live' : 'watch';
        return { id: m[1], kind };
      }
    }
    return null;
  }

  function isVisible(el) {
    if (!el || !el.isConnected || el.hidden || el.hasAttribute('hidden')) return false;
    try {
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
    } catch {
      // ignore
    }
    return true;
  }

  function extractTitle(card, id) {
    const selectors = [
      'h3.ytLockupMetadataViewModelHeadingReset a.ytLockupMetadataViewModelTitle span.ytAttributedStringHost',
      'a.ytLockupMetadataViewModelTitle',
      'h3.shortsLockupViewModelHostMetadataTitle a span.ytAttributedStringHost',
      'a.shortsLockupViewModelHostOutsideMetadataEndpoint',
      'a#video-title-link',
      'a#video-title',
      '#video-title',
      'h3[title]'
    ];
    for (const sel of selectors) {
      const el = card.querySelector(sel);
      if (!el) continue;
      const text = (el.textContent || el.getAttribute?.('title') || '').trim();
      if (text) return text;
    }
    return `Video ${id}`;
  }

  function extractVisibleThumbnails() {
    const activeBrowse =
      Array.from(document.querySelectorAll('ytd-browse')).find(isVisible) ||
      Array.from(document.querySelectorAll('ytd-search')).find(isVisible) ||
      document.querySelector('#page-manager') ||
      document.body;

    const cardSelector = [
      'ytd-rich-item-renderer',
      'ytd-grid-video-renderer',
      'ytd-reel-item-renderer',
      'ytd-playlist-video-renderer',
      'ytd-video-renderer'
    ].join(', ');

    const cards = Array.from((activeBrowse || document).querySelectorAll(cardSelector));
    const seen = new Set();
    const items = [];

    for (const card of cards) {
      if (!isVisible(card)) continue;
      if (card.parentElement?.closest?.('ytd-rich-item-renderer')) continue;

      const link =
        card.querySelector('a.ytLockupMetadataViewModelTitle[href]') ||
        card.querySelector('a.ytLockupViewModelContentImage[href]') ||
        card.querySelector('a.shortsLockupViewModelHostOutsideMetadataEndpoint[href]') ||
        card.querySelector('a.shortsLockupViewModelHostEndpoint[href]') ||
        card.querySelector('a#video-title-link[href]') ||
        card.querySelector('a#video-title[href]') ||
        card.querySelector('a#thumbnail[href]') ||
        card.querySelector('a[href*="/watch?v="], a[href*="/shorts/"], a[href*="/live/"]');

      if (!link) continue;
      const parsed = extractIdFromHref(link.getAttribute('href') || link.href);
      if (!parsed || seen.has(parsed.id)) continue;

      seen.add(parsed.id);
      const isShort =
        parsed.kind === 'shorts' ||
        Boolean(card.querySelector('ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model, ytd-reel-item-renderer'));
      const contentType = isShort ? 'shorts' : parsed.kind === 'live' ? 'streams' : 'videos';

      items.push({
        id: parsed.id,
        title: extractTitle(card, parsed.id),
        contentType,
        url: contentType === 'shorts'
          ? `https://www.youtube.com/shorts/${parsed.id}`
          : `https://www.youtube.com/watch?v=${parsed.id}`
      });
    }

    const pageTitle = (document.title || '').replace(/ - YouTube$/, '').trim() || 'YouTube';

    return {
      ids: items.map((i) => i.id),
      items,
      pageTitle
    };
  }

  return extractVisibleThumbnails();
})();
