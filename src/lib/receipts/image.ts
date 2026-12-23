/** Shared rules for receipt photos uploaded from the payment page. */

export const MAX_RECEIPT_IMAGE_BYTES = 3 * 1024 * 1024;

export const RECEIPT_IMAGE_URL_PREFIX = '/api/payments/receipt/image/';

export type ReceiptImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Detects the image type from its first bytes, so a file's declared type is
 * never trusted and only real JPG, PNG or WebP images are stored.
 */
export function sniffReceiptImage(bytes: Uint8Array): ReceiptImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 && // "RIFF"
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50 // "WEBP"
  ) {
    return 'image/webp';
  }
  return null;
}

export function isReceiptImageId(id: string): boolean {
  return /^[a-z0-9]{6,40}$/i.test(id);
}

/** The stored image id when the URL points at a receipt photo we keep, else null. */
export function receiptImageIdFromUrl(url: string): string | null {
  if (!url.startsWith(RECEIPT_IMAGE_URL_PREFIX)) return null;
  const id = url.slice(RECEIPT_IMAGE_URL_PREFIX.length);
  return isReceiptImageId(id) ? id : null;
}
