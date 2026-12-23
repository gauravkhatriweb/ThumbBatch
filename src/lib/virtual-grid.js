// Pure virtualized 2-column grid window calculation.
// Ensures constant O(1) DOM card count (~16-30 nodes) even for channels with 1,000-5,000+ thumbnails.

export function computeVirtualWindow({
  totalItems,
  columns = 2,
  rowHeight = 132,
  gap = 10,
  scrollTop = 0,
  viewportHeight = 520,
  overscanRows = 3
}) {
  if (totalItems <= 0) {
    return {
      totalRows: 0,
      totalHeight: 0,
      startRow: 0,
      endRow: -1,
      startIndex: 0,
      endIndex: -1,
      offsetY: 0,
      visibleCount: 0
    };
  }

  const safeCols = Math.max(1, columns);
  const stride = rowHeight + gap;
  const totalRows = Math.ceil(totalItems / safeCols);
  const totalHeight = Math.max(0, totalRows * stride - gap);

  const clampedScroll = Math.max(0, scrollTop);
  const firstVisibleRow = Math.floor(clampedScroll / stride);
  const visibleRowSpan = Math.max(1, Math.ceil(Math.max(1, viewportHeight) / stride));

  const startRow = Math.max(0, firstVisibleRow - overscanRows);
  const endRow = Math.min(totalRows - 1, firstVisibleRow + visibleRowSpan + overscanRows);

  const startIndex = startRow * safeCols;
  const endIndex = Math.min(totalItems - 1, (endRow + 1) * safeCols - 1);
  const offsetY = startRow * stride;

  return {
    totalRows,
    totalHeight,
    startRow,
    endRow,
    startIndex,
    endIndex,
    offsetY,
    visibleCount: Math.max(0, endIndex - startIndex + 1)
  };
}
