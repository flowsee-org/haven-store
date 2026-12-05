import { timingSafeEqual } from 'node:crypto';

export interface HeaderGetter {
  get(name: string): string | null;
}

/**
 * Extracts admin token from either `Authorization: Bearer <token>` or `x-admin-token`.
 */
export function extractAdminToken(headers: HeaderGetter): string {
  const authorization = headers.get('authorization');
  if (authorization) {
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (match) {
      return match[1].trim();
    }
  }
  return (headers.get('x-admin-token') ?? '').trim();
}

/**
 * Constant-time token comparison using UTF-8 buffers.
 */
export function isAdminTokenValid(
  provided: string,
  expected: string | undefined
): boolean {
  if (!expected || !provided) {
    return false;
  }
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const providedBuffer = Buffer.from(provided, 'utf8');
  return (
    expectedBuffer.length === providedBuffer.length &&
    timingSafeEqual(expectedBuffer, providedBuffer)
  );
}
