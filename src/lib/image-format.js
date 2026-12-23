// Pure binary image signature & dimension inspector plus genuine browser format converter.
// Never renames extensions without verifying or performing real pixel transcoding.

export const OUTPUT_FORMATS = {
  ORIGINAL: 'original',
  JPG: 'jpg',
  PNG: 'png',
  WEBP: 'webp'
};

export const OUTPUT_FORMAT_META = {
  original: {
    id: 'original',
    label: 'Original',
    shortLabel: 'Original',
    description: 'Native YouTube asset bytes (zero re-encoding, fastest)'
  },
  jpg: {
    id: 'jpg',
    label: 'JPG',
    shortLabel: 'JPG',
    mime: 'image/jpeg',
    ext: 'jpg',
    description: 'Universal compatibility, small file size, lossy compression'
  },
  png: {
    id: 'png',
    label: 'PNG',
    shortLabel: 'PNG',
    mime: 'image/png',
    ext: 'png',
    description: 'Lossless pixel fidelity for design tools (larger file size)'
  },
  webp: {
    id: 'webp',
    label: 'WebP',
    shortLabel: 'WebP',
    mime: 'image/webp',
    ext: 'webp',
    description: 'Modern web compression, smaller files at high visual quality'
  }
};

/**
 * Reads a 16-bit big-endian unsigned integer.
 */
function readUint16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

/**
 * Reads a 32-bit big-endian unsigned integer.
 */
function readUint32BE(bytes, offset) {
  return (
    ((bytes[offset] << 24) >>> 0) +
    ((bytes[offset + 1] << 16) >>> 0) +
    ((bytes[offset + 2] << 8) >>> 0) +
    bytes[offset + 3]
  );
}

/**
 * Reads a 16-bit little-endian unsigned integer.
 */
function readUint16LE(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

/**
 * Reads a 24-bit little-endian unsigned integer.
 */
function readUint24LE(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

/**
 * Parses JPEG SOF0/SOF1/SOF2/etc. frame headers to obtain exact pixel dimensions.
 */
function parseJpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;

  let offset = 2;
  while (offset + 3 < bytes.length) {
    // Advance to next 0xFF marker prefix
    if (bytes[offset] !== 0xFF) {
      offset++;
      continue;
    }
    while (offset < bytes.length && bytes[offset] === 0xFF) {
      offset++;
    }
    if (offset >= bytes.length) break;

    const marker = bytes[offset++];

    // Standalone markers without length field (SOI, EOI, RST0..7, TEM)
    if (marker === 0xD8 || marker === 0xD9 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
      continue;
    }
    // Start of Scan — frame header always precedes SOS
    if (marker === 0xDA) break;

    if (offset + 1 >= bytes.length) break;
    const segmentLength = readUint16BE(bytes, offset);
    if (segmentLength < 2) break;

    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xC0 && marker <= 0xC3) ||
      (marker >= 0xC5 && marker <= 0xC7) ||
      (marker >= 0xC9 && marker <= 0xCB) ||
      (marker >= 0xCD && marker <= 0xCF);

    if (isSof) {
      if (offset + 6 < bytes.length) {
        const height = readUint16BE(bytes, offset + 3);
        const width = readUint16BE(bytes, offset + 5);
        if (width > 0 && height > 0) {
          return { width, height };
        }
      }
      return null;
    }

    offset += segmentLength;
  }

  return null;
}

/**
 * Parses PNG IHDR chunk to obtain exact pixel dimensions.
 */
function parsePngDimensions(bytes) {
  if (bytes.length < 24) return null;
  const sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return null;
  }
  // Verify IHDR chunk type at bytes 12..15
  if (bytes[12] !== 0x49 || bytes[13] !== 0x48 || bytes[14] !== 0x44 || bytes[15] !== 0x52) {
    return null;
  }
  const width = readUint32BE(bytes, 16);
  const height = readUint32BE(bytes, 20);
  return width > 0 && height > 0 ? { width, height } : null;
}

/**
 * Parses WebP VP8, VP8L, or VP8X chunk headers to obtain exact pixel dimensions.
 */
function parseWebpDimensions(bytes) {
  if (bytes.length < 30) return null;
  // "RIFF" ... "WEBP"
  if (
    bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 ||
    bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50
  ) {
    return null;
  }

  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);

  if (chunk === 'VP8X' && bytes.length >= 30) {
    const width = readUint24LE(bytes, 24) + 1;
    const height = readUint24LE(bytes, 27) + 1;
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (chunk === 'VP8 ' && bytes.length >= 30) {
    // Keyframe start code 0x9D 0x01 0x2A at byte 23..25
    if (bytes[23] === 0x9D && bytes[24] === 0x01 && bytes[25] === 0x2A) {
      const width = readUint16LE(bytes, 26) & 0x3FFF;
      const height = readUint16LE(bytes, 28) & 0x3FFF;
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }

  if (chunk === 'VP8L' && bytes.length >= 25) {
    // Signature byte 0x2F at byte 20
    if (bytes[20] === 0x2F) {
      const b0 = bytes[21];
      const b1 = bytes[22];
      const b2 = bytes[23];
      const b3 = bytes[24];
      const width = (b0 | ((b1 & 0x3F) << 8)) + 1;
      const height = (((b1 & 0xC0) >> 6) | (b2 << 2) | ((b3 & 0x0F) << 10)) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }

  return null;
}

/**
 * Inspects raw image bytes to verify genuine file format (magic bytes) and parse pixel dimensions.
 * Returns { valid, format, mime, ext, width, height, byteLength } or { valid: false, reason }.
 */
export function inspectImageBytes(input) {
  if (!input) return { valid: false, reason: 'empty' };
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 12) return { valid: false, reason: 'too_small' };

  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    const dims = parseJpegDimensions(bytes);
    return {
      valid: true,
      format: 'jpg',
      mime: 'image/jpeg',
      ext: 'jpg',
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      byteLength: bytes.length
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47 &&
    bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A
  ) {
    const dims = parsePngDimensions(bytes);
    return {
      valid: true,
      format: 'png',
      mime: 'image/png',
      ext: 'png',
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      byteLength: bytes.length
    };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    const dims = parseWebpDimensions(bytes);
    return {
      valid: true,
      format: 'webp',
      mime: 'image/webp',
      ext: 'webp',
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      byteLength: bytes.length
    };
  }

  return { valid: false, reason: 'unrecognized_signature' };
}

/**
 * Default browser canvas transcoder (supports OffscreenCanvas and HTMLCanvasElement).
 */
export async function defaultCanvasTranscode(sourceBlob, targetMime, quality = 0.92) {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('Image transcoding is unavailable in this environment.');
  }

  const bitmap = await createImageBitmap(sourceBlob);
  try {
    const width = bitmap.width;
    const height = bitmap.height;

    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (targetMime === 'image/jpeg') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(bitmap, 0, 0);
      const opts = targetMime === 'image/png' ? { type: targetMime } : { type: targetMime, quality };
      return await canvas.convertToBlob(opts);
    }

    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (targetMime === 'image/jpeg') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(bitmap, 0, 0);
      return await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Canvas failed to encode ${targetMime}`))),
          targetMime,
          targetMime === 'image/png' ? undefined : quality
        );
      });
    }

    throw new Error('No Canvas implementation available for format conversion.');
  } finally {
    bitmap.close();
  }
}

/**
 * Converts a verified image payload (bytes + optional blob) to the requested output format
 * ('original' | 'jpg' | 'png' | 'webp'), verifying real output binary headers.
 * Never renames a file extension without genuine conversion!
 */
export async function convertImageToFormat(sourceBytes, targetFormat = OUTPUT_FORMATS.ORIGINAL, {
  sourceBlob = null,
  transcodeFn = defaultCanvasTranscode,
  jpgQuality = 0.92,
  webpQuality = 0.90
} = {}) {
  const bytes = sourceBytes instanceof Uint8Array ? sourceBytes : new Uint8Array(sourceBytes);
  const srcInfo = inspectImageBytes(bytes);
  if (!srcInfo.valid) {
    throw new Error(`Invalid source image bytes (${srcInfo.reason})`);
  }

  const normalizedTarget = (targetFormat || OUTPUT_FORMATS.ORIGINAL).toLowerCase();

  // Pass through untouched when Original is requested or source is already the exact target format
  if (normalizedTarget === OUTPUT_FORMATS.ORIGINAL || normalizedTarget === srcInfo.format) {
    const outBlob = sourceBlob || new Blob([bytes], { type: srcInfo.mime });
    return {
      bytes,
      blob: outBlob,
      format: srcInfo.format,
      mime: srcInfo.mime,
      ext: srcInfo.ext,
      width: srcInfo.width,
      height: srcInfo.height,
      converted: false
    };
  }

  const targetMeta = OUTPUT_FORMAT_META[normalizedTarget];
  if (!targetMeta || !targetMeta.mime) {
    throw new Error(`Unsupported output format: ${targetFormat}`);
  }

  const inputBlob = sourceBlob || new Blob([bytes], { type: srcInfo.mime });
  const quality = normalizedTarget === OUTPUT_FORMATS.WEBP ? webpQuality : jpgQuality;
  const encodedBlob = await transcodeFn(inputBlob, targetMeta.mime, quality);
  if (!encodedBlob || encodedBlob.size === 0) {
    throw new Error(`Conversion to ${targetMeta.label} produced empty output.`);
  }

  const outBytes = new Uint8Array(await encodedBlob.arrayBuffer());
  const outInfo = inspectImageBytes(outBytes);

  // Guard against silent browser canvas fallback (e.g., toBlob('image/webp') falling back to PNG)
  if (!outInfo.valid || outInfo.format !== normalizedTarget) {
    throw new Error(
      `Browser encoder produced ${outInfo.valid ? outInfo.format.toUpperCase() : 'invalid data'} instead of requested ${targetMeta.label}.`
    );
  }

  return {
    bytes: outBytes,
    blob: encodedBlob,
    format: outInfo.format,
    mime: outInfo.mime,
    ext: outInfo.ext,
    width: outInfo.width ?? srcInfo.width,
    height: outInfo.height ?? srcInfo.height,
    converted: true
  };
}
