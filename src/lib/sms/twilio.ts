/**
 * SMS service for Haven store.
 *
 * Supports Twilio (free trial available) for sending OTP codes.
 * If no SMS provider is configured, falls back to console logging
 * (development mode) so OTP codes are still visible for testing.
 *
 * Free options:
 * - Twilio: $15 trial credit, supports API but Iranian numbers may not be available
 * - For Iranian numbers (09XX), you'll need a paid Iranian gateway (Kavenegar, SMS IR, Faraz)
 */

import twilio from 'twilio';

export interface SmsOptions {
  to: string; // Iranian mobile: 09121234567
  message: string;
}

type TwilioClient = ReturnType<typeof twilio>;

let twilioClient: TwilioClient | null = null;

function getTwilioClient() {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) return null;
  if (!twilioClient) {
    twilioClient = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
  return twilioClient;
}

/**
 * Sends an SMS message. Falls back to console.log in dev mode.
 */
export async function sendSms(options: SmsOptions): Promise<{
  success: boolean;
  error?: string;
  devCode?: string;
}> {
  const { to, message } = options;

  // Normalize Iranian phone to E.164 for Twilio
  const e164 = to.startsWith('+98') ? to : to.startsWith('09') ? `+98${to.slice(1)}` : to;

  // Dev mode: log SMS instead of sending
  const client = getTwilioClient();
  if (!client) {
    console.log(
      `[SMS DEV MODE] To: ${to} (${e164})\nMessage: ${message}\n---\n`
    );
    // Extract 6-digit code from message for dev preview
    const codeMatch = message.match(/\b(\d{6})\b/);
    return { success: true, devCode: codeMatch ? codeMatch[1] : undefined };
  }

  try {
    const from = process.env.TWILIO_PHONE_NUMBER || '+1234567890';
    const result = await client.messages.create({
      body: message,
      from,
      to: e164,
    });
    return { success: true, error: result.errorMessage ? String(result.errorMessage) : undefined };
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
export function otpSmsMessage({ code, phone }: { code: string; phone: string }): string {
  return `کد تایید ورود به هاون: ${code}\nاین کد تا ۲ دقیقه معتبر است.\nشماره موبایل: ${phone}`;
}
