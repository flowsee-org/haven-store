/**
 * Email service for Haven store.
 *
 * Uses Resend via direct REST API calls (fetch) so it works on Cloudflare
 * Workers without the `resend` npm package (which relies on Node.js APIs).
 *
 * Free tier: 100 emails/day.
 *
 * If RESEND_API_KEY is not set, emails are logged to console (dev mode).
 */

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Sends a transactional email via Resend REST API (fetch).
 * Falls back to console.log in dev mode when RESEND_API_KEY is not configured.
 */
export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  const { to, subject, html, text } = options;

  const apiKey = process.env.RESEND_API_KEY;

  // Dev mode: log email instead of sending
  if (!apiKey) {
    console.log(
      `[EMAIL DEV MODE] To: ${to}\nSubject: ${subject}\nHTML:\n${html}\n---\n`
    );
    return { success: true };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
        to,
        subject,
        html,
        text,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data?.message || `Resend API error: ${response.status}`,
      };
    }

    return { success: true, error: undefined };
  } catch (error) {
    console.error('Resend email failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown email error',
    };
  }
}

/**
 * Order confirmation email HTML template (RTL/Persian).
 */
export function orderConfirmationEmail({
  orderNumber,
  customerName,
  totalAmount,
  items,
}: {
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  items: Array<{ title: string; quantity: number; unitPrice: number }>;
}): EmailOptions {
  const itemsHtml = items
    .map(
      (item) => `
      <tr style="text-align:right; border-bottom:1px solid #eee; padding:8px 0;">
        <td>${item.title}</td>
        <td style="text-align:center;">${item.quantity}</td>
        <td style="text-align:left;">${new Intl.NumberFormat('fa-IR').format(item.unitPrice)} تومان</td>
      </tr>
    `
    )
    .join('');

  return {
    to: '', // filled by caller
    subject: `تأیید سفارش ${orderNumber} - هاون`,
    html: `
      <!DOCTYPE html>
      <html lang="fa" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'IRANSansXVF', 'Segoe UI', Tahoma, sans-serif; background:#f7f5f2; color:#1f2430; line-height:1.6; }
          .container { max-width:600px; margin:0 auto; background:#ffffff; border-radius:16px; padding:32px; border:1px solid #e5e7eb; }
          .header { text-align:center; margin-bottom:24px; }
          .brand { font-family:'RokhVFGX', cursive; font-size:28px; color:#bc264b; font-weight:bold; }
          .title { font-size:20px; margin:16px 0; color:#1f2430; }
          .subtitle { color:#777b85; font-size:14px; }
          table { width:100%; border-collapse:collapse; margin:16px 0; }
          th { text-align:right; padding:12px 8px; color:#bc264b; font-size:14px; border-bottom:2px solid #bc264b; }
          td { padding:10px 8px; font-size:14px; }
          .total { font-size:18px; font-weight:bold; color:#bc264b; text-align:left; margin-top:24px; }
          .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e5e7eb; color:#777b85; font-size:13px; text-align:center; }
          .button { display:inline-block; background:#bc264b; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:bold; margin-top:16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="brand">هاون</div>
            <div class="subtitle">لباس‌های روزمره، به سبک خودت</div>
          </div>

          <h1 class="title">سلام ${customerName} 👋</h1>
          <p>سفارشت با شماره <strong>${orderNumber}</strong> ثبت شد و در حال آماده‌سازی است.</p>

          <table>
            <thead>
              <tr>
                <th>محصول</th>
                <th>تعداد</th>
                <th>قیمت واحد</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>

          <div class="total">مبلغ کل سفارش: ${new Intl.NumberFormat('fa-IR').format(totalAmount)} تومان</div>

          <p>می‌توانی وضعیت سفارشت را در <a href="https://havenwear.ir/account" style="color:#bc264b;">حساب کاربری‌ات</a> پیگیری کنی.</p>

          <div class="footer">
            <p>ممنون که از هاون خرید کردی، تیم هاون</p>
            <p>اگر سؤالی داری، به ما ایمیل بزن: <a href="mailto:info@havenwear.ir" style="color:#bc264b;">info@havenwear.ir</a></p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

/**
 * Welcome email HTML template.
 */
export function welcomeEmail({ customerName }: { customerName: string }): EmailOptions {
  return {
    to: '',
    subject: 'خوش آمدی به هاون',
    html: `
      <!DOCTYPE html>
      <html lang="fa" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'IRANSansXVF', 'Segoe UI', Tahoma, sans-serif; background:#f7f5f2; color:#1f2430; line-height:1.6; }
          .container { max-width:600px; margin:0 auto; background:#ffffff; border-radius:16px; padding:32px; border:1px solid #e5e7eb; }
          .header { text-align:center; margin-bottom:24px; }
          .brand { font-family:'RokhVFGX', cursive; font-size:28px; color:#bc264b; font-weight:bold; }
          .title { font-size:20px; margin:16px 0; color:#1f2430; }
          .subtitle { color:#777b85; font-size:14px; }
          .button { display:inline-block; background:#bc264b; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:bold; margin-top:16px; }
          .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e5e7eb; color:#777b85; font-size:13px; text-align:center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="brand">هاون</div>
            <div class="subtitle">لباس‌های روزمره، به سبک خودت</div>
          </div>

          <h1 class="title">سلام ${customerName} 👋</h1>
          <p>خوش آمدی به هاون! حسابت ساخته شد.</p>
          <p>از این به بعد می‌توانی سفارش‌ها، علاقه‌مندی‌ها و آدرس‌هایت را یک‌جا مدیریت کنی.</p>

          <a href="https://havenwear.ir/products" class="button">دیدن فروشگاه</a>

          <div class="footer">
            <p>ممنون که همراه هاونی، تیم هاون</p>
            <p><a href="mailto:info@havenwear.ir" style="color:#bc264b;">info@havenwear.ir</a></p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}
