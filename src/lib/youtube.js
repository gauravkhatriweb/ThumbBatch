// Pure YouTube URL, channel, tab, and metadata parsing utilities.

export const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com'
]);

export const CHANNEL_CONTENT_TABS = ['videos', 'shorts', 'streams'];

const VIDEO_ID_RE = /^[\w-]{11}$/;

/**
 * Safely parses a URL string and returns null on invalid input.
 */
export function safeParseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
}

/**
 * Strictly checks whether a URL belongs to an official YouTube host.
 */
export function isYouTubeUrl(rawUrl) {
  const parsed = safeParseUrl(rawUrl);
  if (!parsed) return false;
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  return ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase());
}

/**
 * Extracts a strict 11-character YouTube video ID from a verified YouTube URL.
 * Returns null for non-YouTube domains or malformed IDs.
 */
export function extractVideoId(rawUrl) {
  if (!isYouTubeUrl(rawUrl)) return null;
  const parsed = safeParseUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  const pathSegments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    const candidate = pathSegments[0] || '';
    return VIDEO_ID_RE.test(candidate) ? candidate : null;
  }

  if (parsed.pathname === '/watch' || parsed.pathname === '/watch/') {
    const v = parsed.searchParams.get('v') || '';
    return VIDEO_ID_RE.test(v) ? v : null;
  }

  if (pathSegments.length >= 2) {
    const prefix = pathSegments[0].toLowerCase();
    if (prefix === 'shorts' || prefix === 'live' || prefix === 'embed' || prefix === 'v') {
      const candidate = pathSegments[1];
      return VIDEO_ID_RE.test(candidate) ? candidate : null;
    }
  }

  return null;
}

/**
 * Classifies a YouTube channel URL and extracts its canonical channel base path and active tab.
 * Supports /@handle, /channel/UC..., /c/name, and /user/name.
 */
export function parseChannelUrl(rawUrl) {
  if (!isYouTubeUrl(rawUrl)) {
    return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: null, handle: null };
  }

  const parsed = safeParseUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be') {
    return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: null, handle: null };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: null, handle: null };
  }

  let basePath = null;
  let tabSegment = null;
  let handle = null;

  if (segments[0].startsWith('@') && segments[0].length > 1) {
    basePath = `/${segments[0]}`;
    handle = segments[0];
    tabSegment = segments[1] ? segments[1].toLowerCase() : 'featured';
  } else if (
    (segments[0] === 'channel' || segments[0] === 'c' || segments[0] === 'user') &&
    segments[1]
  ) {
    basePath = `/${segments[0]}/${segments[1]}`;
    tabSegment = segments[2] ? segments[2].toLowerCase() : 'featured';
  } else {
    return { isChannel: false, channelKey: null, channelBaseUrl: null, tab: null, handle: null };
  }

  const normalizedTab = normalizeChannelTab(tabSegment);
  const origin = `${parsed.protocol}//${parsed.host}`;

  return {
    isChannel: true,
    channelKey: basePath.toLowerCase(),
    channelBaseUrl: `${origin}${basePath}`,
    tab: normalizedTab,
    handle
  };
}

/**
 * Normalizes a YouTube channel sub-path into a known tab identifier.
 */
export function normalizeChannelTab(segment) {
  const s = (segment || '').toLowerCase().trim();
  if (!s || s === 'featured' || s === 'home') return 'featured';
  if (s === 'videos') return 'videos';
  if (s === 'shorts') return 'shorts';
  if (s === 'streams' || s === 'live') return 'streams';
  if (s === 'playlists') return 'playlists';
  if (s === 'releases' || s === 'podcasts' || s === 'courses' || s === 'community' || s === 'posts' || s === 'store' || s === 'search' || s === 'about') {
    return s;
  }
  return 'other';
}

/**
 * Maps a UI tab label (from yt-tab-shape[tab-title] or textContent) to a canonical content tab.
 */
export function tabTitleToType(label) {
  const normalized = (label || '').trim().toLowerCase();
  if (normalized === 'videos') return 'videos';
  if (normalized === 'shorts') return 'shorts';
  if (normalized === 'live' || normalized === 'streams') return 'streams';
  if (normalized === 'home' || normalized === 'featured') return 'featured';
  if (normalized === 'playlists') return 'playlists';
  return 'other';
}

/**
 * Builds the canonical URL for a specific content tab on a channel.
 */
export function buildChannelTabUrl(channelBaseUrl, contentType) {
  if (!channelBaseUrl) return null;
  const cleanBase = channelBaseUrl.replace(/\/+$/, '');
  if (contentType === 'videos' || contentType === 'shorts' || contentType === 'streams') {
    return `${cleanBase}/${contentType}`;
  }
  return cleanBase;
}

/**
 * Parses an exposed video count string from YouTube's channel header metadata.
 * Examples:
 *  - "8.85 million subscribers, 255 videos" -> { count: 255, isApproximate: false, raw: "255 videos" }
 *  - "1,234 videos"                         -> { count: 1234, isApproximate: false, raw: "1,234 videos" }
 *  - "6.1K videos"                          -> { count: 6100, isApproximate: true, raw: "6.1K videos" }
 *  - "1 video"                              -> { count: 1, isApproximate: false, raw: "1 video" }
 *  - "No videos" / unrecognized             -> null (never invents a count)
 */
export function parseExposedVideoCount(text) {
  if (!text || typeof text !== 'string') return null;

  const match = text.match(/(\d[\d,.]*)\s*([KMB])?\s+videos?\b/i);
  if (!match) return null;

  const numPart = match[1].replace(/,/g, '');
  const suffix = (match[2] || '').toUpperCase();
  const baseValue = Number.parseFloat(numPart);

  if (!Number.isFinite(baseValue) || baseValue < 0) return null;

  const multipliers = { '': 1, K: 1_000, M: 1_000_000, B: 1_000_000_000 };
  const isApproximate = suffix !== '' || numPart.includes('.');
  const count = Math.round(baseValue * multipliers[suffix]);

  return {
    count,
    isApproximate,
    raw: `${match[1]}${suffix} ${count === 1 ? 'video' : 'videos'}`,
    scope: 'channel'
  };
}

/**
 * Determines whether two URLs point to the same YouTube channel (regardless of tab).
 */
export function isSameChannel(urlA, urlB) {
  const a = parseChannelUrl(urlA);
  const b = parseChannelUrl(urlB);
  return a.isChannel && b.isChannel && a.channelKey === b.channelKey;
}
