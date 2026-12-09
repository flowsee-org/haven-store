# Haven UX Copy Guide — Checkout & Payment

This guide records the voice decisions applied to the checkout and payment flows. Use it when adding customer-facing copy elsewhere so the storefront keeps one consistent voice.

## 1. Voice and tone

- **Informal second person.** Address the customer as `تو`, with conversational verbs (`چک کن`, `دوباره تلاش کن`) and possessives (`سفارشت`, `کارتت`). Avoid `شما`, `کنید`, `بگیرید`, and `نمایید` in customer-facing copy.
- **Warm but direct.** Say what happened and what to do next. Do not blame the customer or use bureaucratic language.
- **Short sentences.** One idea per sentence; keep error copy under two short sentences when possible.
- **Persian first.** Use a familiar Persian term before an English technical term. For example, write `شتاب`, not `Shetab`.
- **Team name.** Say `تیم هاون`, never `ادمین`, in customer-facing copy.
- **Bank name.** Prefer the dynamic `merchantBankName` returned by the API. Use `بانک تجارت` only as the fallback.

## 2. Error pattern

Use this order:

> **[what failed] + [what to do next] (+ [fallback] for persistent errors)**

| Situation | Canonical copy |
| --- | --- |
| Network unreachable | `نتوانستیم به سرور وصل شویم. دوباره تلاش کن.` |
| Order submission failed | `نتوانستیم سفارشت رو ثبت کنیم. دوباره تلاش کن؛ اگر ادامه پیدا کرد با ما تماس بگیر.` |
| Card payment failed | `پرداختت تکمیل نشد. شماره کارتت رو چک کن و دوباره تلاش کن.` |
| Receipt upload failed | `فیش پرداختت آپلود نشد. دوباره تلاش کن.` |
| Order not found | `سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.` |
| Invalid email | `پست الکترونیکی رو چک کن (مثل: sara@example.com).` |
| Invalid mobile | `شماره موبایلت رو چک کن (مثل: 09121234567).` |
| Invalid card number | `شماره کارتت رو چک کن (۱۶ رقم).` |

Guidelines:

1. Start with the outcome, not with `خطا` or an error code.
2. Always include a concrete next step.
3. Add `اگر ادامه پیدا کرد با ما تماس بگیر.` only when retrying may not be enough.
4. Do not expose internal validation, database, or payment-provider details.
5. Log technical details with `console.error`; show the customer a human explanation.

## 3. Success and status copy

- Success messages should confirm the result and, when relevant, what happens next.
  - `سفارشت با موفقیت پرداخت شد و در حال پردازشه.`
  - `فیشت دریافت شد و بعد از بررسی تیم هاون، سفارشت تایید می‌شه.`
- Status text must make sense without color or emoji.
  - `پرداخت‌شده و در حال آماده‌سازی`
  - `در انتظار تایید پرداخت`
  - `مهلت پرداخت به پایان رسیده`
- Emoji are decorative. Wrap them in `<span aria-hidden="true">` or remove them when an icon already carries the meaning.

## 4. Terminology

| Use | Avoid |
| --- | --- |
| `سفارش` | `اوردر` |
| `پرداخت` | `تراکنش` in customer copy |
| `فیش پرداخت` | `رسید` when referring to the uploaded receipt |
| `شماره پیگیری` | `کد رهگیری` unless the bank uses that term |
| `کارت به کارت` | `کارت‌به‌کارت` |
| `تیم هاون` | `ادمین` |
| `شتاب` | `Shetab` in Persian UI |

## 5. Typography and numbers

- Follow `docs/LOCALIZATION.md` §2.3 for ZWNJ. Compounds such as `به‌صورت`, `می‌شود`, and `می‌شه` take a half-space.
- Display Persian digits in the UI; keep ASCII digits in JSON, API payloads, and database values.
- Write `تومان` after the amount, with a space: `۲۵۰٬۰۰۰ تومان`.

## 6. Accessibility

- Error containers: `role="alert"`.
- Async success/status containers: `role="status"` (implicit polite live region).
- Field-level errors: place the message next to the field, set `aria-invalid` on the input, and connect the message with `aria-describedby`.
- Never rely on color alone. Pair color with text or an icon.
- Decorative icons and emoji: `aria-hidden="true"`.
- Buttons must keep a clear action label; loading text should describe the action (`در حال پرداخت...`, `در حال آپلود...`).

## 7. Review checklist

- [ ] Uses `تو`, not `شما`/`کنید`.
- [ ] Names what failed and what to do next.
- [ ] Uses the canonical term from the table above.
- [ ] Uses ZWNJ in compound words.
- [ ] Error is announced with `role="alert"`.
- [ ] Field error is next to the field and linked with `aria-describedby`.
- [ ] Status is understandable without color or emoji.
- [ ] No internal error details or stack traces are exposed.
