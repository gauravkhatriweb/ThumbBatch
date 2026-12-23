// Pure user-friendly copy & error message helpers for ThumbBatch UI.
// Keeps everyday messaging calm, clear, and jargon-free while preserving raw codes for developer logs.

/**
 * Translates raw Chrome download / network / runtime error codes into plain, helpful messages.
 */
export function toFriendlyError(rawError, fallback = 'Something went wrong. Please try again.') {
  const text = typeof rawError === 'string' ? rawError : rawError?.message || '';
  const upper = text.toUpperCase();

  if (!text) return fallback;
  if (upper.includes('USER_CANCELED') || upper.includes('CANCEL')) {
    return 'Download cancelled.';
  }
  if (upper.includes('NO_SPACE') || upper.includes('DISK_FULL') || upper.includes('QUOTA')) {
    return 'Not enough storage space to save your download.';
  }
  if (upper.includes('ACCESS_DENIED') || upper.includes('BLOCKED') || upper.includes('SECURITY')) {
    return 'Chrome could not save the file. Check your downloads folder settings and try again.';
  }
  if (
    upper.includes('NETWORK') ||
    upper.includes('OFFLINE') ||
    upper.includes('TIMEOUT') ||
    upper.includes('FAILED TO FETCH') ||
    upper.includes('DISCONNECTED')
  ) {
    return 'Connection interrupted. Check your internet and try again.';
  }
  if (upper.includes('TAB CLOSED') || upper.includes('NO TAB')) {
    return 'The YouTube tab was closed. Thumbnails already collected are still ready to download.';
  }
  if (upper.includes('NOT A YOUTUBE') || upper.includes('OPEN A YOUTUBE')) {
    return 'Open a YouTube channel or video page to collect thumbnails.';
  }
  if (upper.includes('QUALITY') && upper.includes('FALLBACK')) {
    return 'None of the selected videos have that image quality. Choose Best Available or allow automatic fallback in Advanced Settings.';
  }
  if (upper.includes('NO SELECTED')) {
    return 'Select at least one thumbnail to download.';
  }
  if (upper.includes('UNAVAILABLE')) {
    return 'Some thumbnails could not be loaded. Try again.';
  }

  return fallback;
}

/**
 * Formats pluralized thumbnail counts cleanly (e.g., "1 thumbnail", "3,000 thumbnails").
 */
export function formatThumbnailCount(count) {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return `${n.toLocaleString()} ${n === 1 ? 'thumbnail' : 'thumbnails'}`;
}

/**
 * Formats the primary Side Panel download button label cleanly.
 */
export function formatDownloadButtonLabel(selectedCount, isDownloading, completed, total, phase) {
  if (isDownloading) {
    if (phase === 'saving' || phase === 'zipping') {
      return 'Preparing your download...';
    }
    return `Preparing download (${completed.toLocaleString()} / ${total.toLocaleString()})`;
  }
  if (selectedCount <= 0) {
    return 'Select thumbnails to download';
  }
  return `Download Selected (${selectedCount.toLocaleString()})`;
}
