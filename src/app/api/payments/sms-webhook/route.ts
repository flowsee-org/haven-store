import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { sendSms, otpSmsMessage } from '@/lib/sms';
import { sendEmail, orderConfirmationEmail } from '@/lib/email';
import { buildOrderStatusNotification } from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';

/**
 * SMS Webhook for Auto-Verification of Card-to-Card Payments
 *
 * Receives SMS notifications from your SMS provider when a bank transfer
 * is detected. Parses the reference number and amount from the SMS body,
 * matches against pending orders, and auto-verifies the payment.
 *
 * Supported webhook formats (flexible):
 *   JSON body: { from, to, text, receivedAt, messageId }
 *
 * SMS parsing:
 *   - Extracts 6-16 digit reference numbers
 *   - Extracts amounts (Toman)
 *   - Matches against order paymentReference or receiptReference
 *
 * Configure your SMS provider webhook URL to:
 *   https://your-domain.com/api/payments/sms-webhook
 */

const smsWebhookSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  text: z.string().min(1, 'متن پیامک رو وارد کن.'),
  receivedAt: z.string().optional(),
  messageId: z.string().optional(),
});

/**
 * Extract reference number from SMS text.
 * Looks for patterns like: HVN-XXXX, ref: XXXX, پیگیری: XXXX, etc.
 */
function extractReference(text: string): string | null {
  // Try HVN- pattern first (our payment reference format)
  const hvnMatch = text.match(/HVN-[A-Z0-9-]+/);
  if (hvnMatch) return hvnMatch[0];

  // Try generic reference patterns
  const refPatterns = [
    /(?:مرجع|ref|reference|پیگیری|tracking)[:\s]*([A-Z0-9-]{6,})/i,
    /(?:کد|code)[:\s]*([A-Z0-9-]{6,})/i,
    /\b([A-Z]{3}-[0-9A-Z]{6,})\b/,
  ];

  for (const pattern of refPatterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }

  return null;
}

/**
 * Extract amount from SMS text (Toman).
 */
function extractAmount(text: string): number | null {
  // Patterns: "مبلغ 1500000 تومان", "amount: 1500000", "1,500,000 تومان"
  const amountPatterns = [
    /(?:مبلغ|amount|مبلغ قابل پرداخت)[:\s]*([0-9,]{3,})\s*تومان/i,
    /([0-9]{1,3}(?:,[0-9]{3})+)\s*تومان/i,
    /([0-9]{6,})\s*تومان/i,
  ];

  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      const raw = match[1].replace(/,/g, '');
      const parsed = Number(raw);
      if (parsed > 0) return parsed;
    }
  }

  return null;
}

/**
 * Auto-verify a payment by matching SMS data to a pending order.
 */
async function autoVerifyFromSms(
  text: string,
  fromPhone?: string
): Promise<{ verified: boolean; orderNumber?: string; matchedBy?: string }> {
  const reference = extractReference(text);
  const amount = extractAmount(text);

  // Try to match by payment reference
  if (reference) {
    const order = await prisma.order.findUnique({
      where: { orderNumber: reference },
    });
    if (order && order.paymentMethod === 'CARD_TO_CARD' && order.status === 'PENDING_PAYMENT') {
      // Verify amount matches if we extracted one
      if (amount && order.totalAmount !== amount) {
        // Amount mismatch — don't auto-verify
        return { verified: false, orderNumber: order.orderNumber, matchedBy: 'reference-amount-mismatch' };
      }

      await prisma.order.update({
        where: { orderNumber: reference },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentVerifiedBy: 'sms-auto',
          paymentVerifiedAt: new Date(),
          ...(fromPhone && { receiptReference: fromPhone }),
        },
      });
      const notification = buildOrderStatusNotification(order, 'PAID');
      if (notification) await prisma.notification.create({ data: notification });

      return { verified: true, orderNumber: reference, matchedBy: 'reference' };
    }
  }

  // Try to match by receipt reference (bank reference from SMS)
  if (fromPhone) {
    // Some banks send the reference as the sender phone or in text
    const order = await prisma.order.findFirst({
      where: {
        paymentMethod: 'CARD_TO_CARD',
        status: 'PENDING_PAYMENT',
        receiptReference: fromPhone,
      },
    });
    if (order) {
      if (amount && order.totalAmount !== amount) {
        return { verified: false, orderNumber: order.orderNumber, matchedBy: 'receipt-ref-amount-mismatch' };
      }

      await prisma.order.update({
        where: { orderNumber: order.orderNumber },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentVerifiedBy: 'sms-auto',
          paymentVerifiedAt: new Date(),
        },
      });
      const notification = buildOrderStatusNotification(order, 'PAID');
      if (notification) await prisma.notification.create({ data: notification });

      return { verified: true, orderNumber: order.orderNumber, matchedBy: 'receipt-reference' };
    }
  }

  // Try amount + phone matching (last resort)
  if (amount && fromPhone) {
    const order = await prisma.order.findFirst({
      where: {
        paymentMethod: 'CARD_TO_CARD',
        status: 'PENDING_PAYMENT',
        totalAmount: amount,
        customerPhone: fromPhone,
        paymentExpiredAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (order) {
      await prisma.order.update({
        where: { orderNumber: order.orderNumber },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentVerifiedBy: 'sms-auto',
          paymentVerifiedAt: new Date(),
        },
      });
      const notification = buildOrderStatusNotification(order, 'PAID');
      if (notification) await prisma.notification.create({ data: notification });

      return { verified: true, orderNumber: order.orderNumber, matchedBy: 'amount-phone' };
    }
  }

  return { verified: false };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'درخواستت کامل نبود. دوباره تلاش کن.' }, { status: 400 });
  }

  const parsed = smsWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'داده‌های وب‌هوک قابل خواندن نبود. دوباره تلاش کن.' },
      { status: 422 }
    );
  }

  const { text, from } = parsed.data;

  try {
    const result = await autoVerifyFromSms(text, from);

    if (result.verified && result.orderNumber) {
      // Fetch order for notification
      const order = await prisma.order.findUnique({
        where: { orderNumber: result.orderNumber },
      });

      // Send instant notification to customer (feature 4)
      if (order) {
        void sendPaymentNotification(order, 'approved').catch((err) => {
          console.error('Payment notification failed:', err);
        });
      }

      return NextResponse.json({
        ok: true,
        verified: true,
        orderNumber: result.orderNumber,
        matchedBy: result.matchedBy,
        message: 'پرداخت به‌صورت خودکار از طریق پیامک تایید شد.',
      });
    }

    return NextResponse.json({
      ok: true,
      verified: false,
      matchedBy: result.matchedBy,
      message: 'هیچ سفارش در انتظار پرداخت با این اطلاعات پیدا نشد. شماره سفارش رو چک کن.',
    });
  } catch (error) {
    console.error('SMS webhook auto-verification failed:', error);
    return NextResponse.json(
      { error: 'پردازش پیامک ناموفق بود. دوباره تلاش کن.' },
      { status: 500 }
    );
  }
}

/**
 * Send instant notification to customer when payment is approved/rejected (feature 4).
 */
async function sendPaymentNotification(
  order: { customerName: string; customerPhone: string; customerEmail: string | null; orderNumber: string; totalAmount: number; status: string },
  action: 'approved' | 'rejected'
) {
  const customerName = order.customerName ?? 'مشتری محترم';
  const orderNumber = order.orderNumber;
  const amountToman = order.totalAmount;

  if (action === 'approved') {
    // SMS notification
    if (order.customerPhone) {
      await sendSms({
        to: order.customerPhone,
        message: `سلام ${customerName} 👋\nسفارش ${orderNumber} تأیید شد و داریم آماده‌اش می‌کنیم.\nمبلغ: ${amountToman.toLocaleString('fa-IR')} تومان`,
      }).catch((err) => console.error('SMS notification failed:', err));
    }

    // Email notification
    if (order.customerEmail) {
      await sendEmail({
        ...orderConfirmationEmail({
          orderNumber,
          customerName,
          totalAmount: amountToman,
          items: [],
        }),
        to: order.customerEmail,
      }).catch((err) => console.error('Email notification failed:', err));
    }
  } else {
    // Rejection notification
    if (order.customerPhone) {
      await sendSms({
        to: order.customerPhone,
        message: `سلام ${customerName} 👋\nمتأسفانه پرداخت سفارش ${orderNumber} تأیید نشد. یک بار دیگه تلاش کن یا با ما تماس بگیر.`,
      }).catch((err) => console.error('SMS notification failed:', err));
    }
  }
}
