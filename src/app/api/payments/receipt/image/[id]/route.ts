import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { isReceiptImageId } from '@/lib/receipts/image';

export const dynamic = 'force-dynamic';

/**
 * GET /api/payments/receipt/image/[id]
 *
 * Serves a receipt photo stored with an order. The id is random and can only
 * be learned from the order's payment details, so the admin panel and the
 * customer can open the photo directly.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!id || !isReceiptImageId(id)) {
    return NextResponse.json({ error: 'فیش پرداخت پیدا نشد.' }, { status: 404 });
  }

  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'فیش پرداخت پیدا نشد.' }, { status: 404 });
    }

    const image = await prisma.receiptImage.findUnique({
      where: { id },
      select: { mimeType: true, data: true },
    });

    if (!image) {
      return NextResponse.json({ error: 'فیش پرداخت پیدا نشد.' }, { status: 404 });
    }

    const bytes = Uint8Array.from(image.data);

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': image.mimeType,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Receipt image fetch failed:', error);
    return NextResponse.json({ error: 'دریافت عکس فیش انجام نشد.' }, { status: 500 });
  }
}
