'use client';

/**
 * Neon Auth browser client.
 *
 * Calls the same-origin `/api/auth/*` proxy, which forwards to the branch's
 * Managed Auth host. Do not pass a URL or plugins while Auth is managed.
 */
import { createAuthClient } from '@neon/auth/next';

export const authClient = createAuthClient();
