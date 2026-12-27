import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';
import { normalizeNotificationType } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

async function signedInPhone(req: NextRequest): Promise<string | null> {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  return claims?.phone ?? null;
}

function toNotificationDto(row: {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: row.id,
    type: normalizeNotificationType(row.type),
    title: row.title,
    body: row.body,
    href: row.href,
    read: Boolean(row.readAt),
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * GET /api/account/notifications
 *
 * Notifications for the signed-in customer, newest first. In preview mode
 * (no database) the browser builds them from local orders and stock alerts, so
 * the response is flagged with `preview: true`.
 */
export async function GET(req: NextRequest) {
  const phone = await signedInPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای دیدن اعلان‌ها وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { notifications: [], unreadCount: 0, preview: true },
      { headers: NO_STORE }
    );
  }

  try {
    const [rows, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { accountPhone: phone },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.notification.count({
        where: { accountPhone: phone, readAt: null },
      }),
    ]);

    return NextResponse.json(
      { notifications: rows.map(toNotificationDto), unreadCount },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Account notifications GET failed:', error);
    return NextResponse.json(
      { error: 'دریافت اعلان‌ها انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/**
 * PATCH /api/account/notifications
 *
 * Body: `{ all: true }` marks every unread notification read, or `{ id }`
 * marks one notification belonging to the signed-in account as read.
 */
export async function PATCH(req: NextRequest) {
  const phone = await signedInPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای مدیریت اعلان‌ها وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'درخواست معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const payload = body as { all?: unknown; id?: unknown } | null;
  const all = payload?.all === true;
  const id = typeof payload?.id === 'string' ? payload.id.trim() : '';

  if (!all && !id) {
    return NextResponse.json(
      { error: 'اعلان مشخص نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: true, preview: true, unreadCount: 0 },
      { headers: NO_STORE }
    );
  }

  try {
    const now = new Date();
    if (all) {
      await prisma.notification.updateMany({
        where: { accountPhone: phone, readAt: null },
        data: { readAt: now },
      });
    } else {
      await prisma.notification.updateMany({
        where: { id, accountPhone: phone, readAt: null },
        data: { readAt: now },
      });
    }

    const unreadCount = await prisma.notification.count({
      where: { accountPhone: phone, readAt: null },
    });
    return NextResponse.json({ ok: true, unreadCount }, { headers: NO_STORE });
  } catch (error) {
    console.error('Account notifications PATCH failed:', error);
    return NextResponse.json(
      { error: 'تغییر وضعیت اعلان انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
