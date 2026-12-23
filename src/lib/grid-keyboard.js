// Pure keyboard grid navigation and WCAG 2.1 color contrast helpers.
// Used by popup.js, sidepanel.js, and automated accessibility tests.

/**
 * Computes the next item index in a 2D keyboard-navigable thumbnail grid.
 * Returns null if the key is not a grid navigation key or the grid is empty.
 */
export function computeGridArrowTarget(currentIndex, key, totalItems, columns = 2) {
  if (!Number.isInteger(totalItems) || totalItems <= 0) return null;
  if (!Number.isInteger(currentIndex) || currentIndex < 0) return 0;

  const cols = Math.max(1, Number.isInteger(columns) ? columns : 2);
  const last = totalItems - 1;
  const clamped = Math.min(last, Math.max(0, currentIndex));

  switch (key) {
    case 'ArrowRight':
      return Math.min(last, clamped + 1);
    case 'ArrowLeft':
      return Math.max(0, clamped - 1);
    case 'ArrowDown':
      return Math.min(last, clamped + cols);
    case 'ArrowUp':
      return Math.max(0, clamped - cols);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

/**
 * Parses a #RGB or #RRGGBB hex color into [r, g, b] (0..255).
 */
export function parseHexColor(hex) {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      Number.parseInt(clean[0] + clean[0], 16),
      Number.parseInt(clean[1] + clean[1], 16),
      Number.parseInt(clean[2] + clean[2], 16)
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      Number.parseInt(clean.slice(0, 2), 16),
      Number.parseInt(clean.slice(2, 4), 16),
      Number.parseInt(clean.slice(4, 6), 16)
    ];
  }
  return null;
}

/**
 * Computes WCAG 2.1 relative luminance for a hex color string.
 */
export function relativeLuminance(hex) {
  const rgb = parseHexColor(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.1 contrast ratio (>= 1, up to 21) between two hex colors.
 */
export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  if (l1 == null || l2 == null) return null;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
