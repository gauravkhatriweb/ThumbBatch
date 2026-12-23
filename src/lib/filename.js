// Unicode-safe filename, folder, CSV, and HTML sanitization utilities.

const FORBIDDEN_FS_CHARS = /[<>:"/\\|?*\x00-\x1F]/g;
const COLLAPSE_SPACES_RE = /[\s_]+/g;

/**
 * Sanitizes a string for cross-platform filenames while preserving Unicode characters
 * (e.g., Hindi, Japanese, Arabic, accented Latin) and trimming safely.
 */
export function sanitizeFilenameSegment(input, maxLength = 60, fallback = 'YouTube') {
  if (!input || typeof input !== 'string') return fallback;

  const cleaned = input
    .replace(FORBIDDEN_FS_CHARS, ' ')
    .replace(/\.+$/g, '')
    .trim()
    .replace(COLLAPSE_SPACES_RE, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLength)
    .replace(/^_+|_+$/g, '');

  return cleaned || fallback;
}

/**
 * Generates a unique, human-readable filename for a single video thumbnail.
 * Optionally appends verified pixel dimensions (e.g., "1280x720") when provided.
 */
export function buildSingleThumbnailFilename(title, videoId, ext = 'jpg', dimensions = null) {
  const safeTitle = sanitizeFilenameSegment(title, 55, 'YouTube_Thumbnail');
  const dimSuffix = dimensions && dimensions.width && dimensions.height
    ? `_${dimensions.width}x${dimensions.height}`
    : '';
  return `${safeTitle}${dimSuffix}_${videoId}.${ext}`;
}

/**
 * Generates a unique, ordered ZIP entry path for a channel item.
 * Example: "3Blue1Brown_videos/001_But_what_is_a_neural_network_aircAruvnKk.jpg"
 */
export function buildBulkEntryFilename({ folderName, index, title, videoId, ext = 'jpg', padWidth = 3 }) {
  const safeFolder = sanitizeFilenameSegment(folderName, 45, 'YouTube_Channel');
  const prefix = String(index + 1).padStart(padWidth, '0');
  const safeTitle = sanitizeFilenameSegment(title, 55, 'thumb');
  return `${safeFolder}/${prefix}_${safeTitle}_${videoId}.${ext}`;
}

/**
 * Generates a safe ZIP archive filename.
 */
export function buildZipArchiveFilename(channelName, scopeLabel = 'Thumbnails', partNumber = null, totalParts = 1) {
  const safeChannel = sanitizeFilenameSegment(channelName, 45, 'YouTube_Channel');
  const safeScope = sanitizeFilenameSegment(scopeLabel, 24, 'Thumbnails');
  const partSuffix = totalParts > 1 && partNumber != null ? `_part${partNumber}of${totalParts}` : '';
  return `${safeChannel}_${safeScope}${partSuffix}.zip`;
}

/**
 * Escapes HTML special characters to prevent HTML injection / clipboard XSS.
 */
export function escapeHtml(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escapes a single RFC 4180 CSV field.
 */
export function escapeCsvField(value) {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a UTF-8 CSV manifest for exported bulk ZIP archives including verified dimensions,
 * requested vs actual quality, fallback status, and output format.
 */
export function buildExportCsvManifest(rows) {
  const header = [
    'index',
    'video_id',
    'content_type',
    'title',
    'requested_quality',
    'actual_variant',
    'resolution',
    'tier',
    'used_fallback',
    'output_format',
    'byte_size',
    'filename',
    'video_url'
  ];
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push([
      escapeCsvField(row.index),
      escapeCsvField(row.videoId),
      escapeCsvField(row.contentType),
      escapeCsvField(row.title),
      escapeCsvField(row.requestedQuality || row.quality || ''),
      escapeCsvField(row.actualVariant || row.quality || ''),
      escapeCsvField(row.resolution || ''),
      escapeCsvField(row.tier || ''),
      escapeCsvField(row.usedFallback ? 'yes' : 'no'),
      escapeCsvField(row.outputFormat || ''),
      escapeCsvField(row.byteSize ?? ''),
      escapeCsvField(row.filename || ''),
      escapeCsvField(row.videoUrl || '')
    ].join(','));
  }
  return lines.join('\r\n');
}
