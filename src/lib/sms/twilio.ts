/**
 * SMS service for Haven store.
 *
 * Supports Twilio via direct REST API calls (fetch) so it works on Cloudflare
 * Workers without the `twilio` npm package (which relies on Node.js APIs).
 *
 * If no SMS provider is configured, falls back to console logging
 * (development mode) so OTP codes are still visible for testing.
 *
 * Free options:
 * - Twilio: $15 trial credit, supports API but Iranian numbers may not be available
 * - For Iranian numbers (09XX), you'll need a paid Iranian gateway (Kavenegar, SMS IR, Faraz)
 */

export interface SmsOptions {
  to: string; // Iranian mobile: 09121234567
  message: string;
}

/**
 * Sends an SMS message via Twilio REST API (fetch).
 * Falls back to console.log in dev mode.
 */
export async function sendSms(options: SmsOptions): Promise<{
  success: boolean;
  error?: string;
  devCode?: string;
}> {
  const { to, message } = options;

  // Normalize Iranian phone to E.164 for Twilio
  const e164 = to.startsWith('+98') ? to : to.startsWith('09') ? `+98${to.slice(1)}` : to;

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  // Development-only fallback: never log or expose OTPs from production.
  if (!accountSid || !authToken || !from) {
    if (process.env.NODE_ENV === 'production') {
      return { success: false, error: 'SMS provider is not configured.' };
    }
    console.log(
      `[SMS DEV MODE] To: ${to} (${e164})\nMessage: ${message}\n---\n`
    );
    const codeMatch = message.match(/\b(\d{6})\b/);
    return { success: true, devCode: codeMatch ? codeMatch[1] : undefined };
  }

  try {
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          Body: message,
          From: from,
          To: e164,
        }).toString(),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data?.message || `Twilio API error: ${response.status}`,
      };
    }

    return { success: true, error: data.error_message ? String(data.error_message) : undefined };
  } catch (error) {
    console.error('Twilio SMS failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown SMS error',
    };
  }
}

/**
 * Formats an OTP SMS message in Persian.
 */
export function otpSmsMessage({ code }: { code: string; phone: string }): string {
  return `کد تأیید ورود به هاون: ${code}\nاین کد تا ۲ دقیقه معتبر است.`;
}
