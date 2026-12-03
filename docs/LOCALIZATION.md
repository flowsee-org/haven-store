# Iranian Market Localization, Payment Gateways & Banking Protocol Specification

## 1. Overview & Regulatory Context

Operating an e-commerce platform in the Islamic Republic of Iran requires strict adherence to legal, regulatory, banking, and cultural standards established by:
- **Central Bank of the Islamic Republic of Iran (CBI / بانک مرکزی جمهوری اسلامی ایران)**
- **Shaparak Electronic Payment Network (شبکه الکترونیکی پرداخت کارت - شاپرک)**
- **Ministry of Industry, Mine and Trade — E-Commerce Development Center (اینماد - مرکز توسعه تجارت الکترونیکی)**
- **Communications Regulatory Authority (CRA / سازمان تنظیم مقررات و ارتباطات رادیویی)**
- **Iranian National Tax Administration (INTA / سازمان امور مالیاتی کشور - قانون بودجه ۱۴۰۳)**
- **Iranian Cyber Police (پلیس فتا - فرماندهی انتظامی جمهوری اسلامی ایران)**

This document provides complete implementation specifications for typography, RTL layouts, currency computation, banking gateways, SMS OTP delivery, and national regulatory compliance.

---

## 2. Persian Typography, RTL & UI Engineering

### 2.1 Vazirmatn Variable Font Architecture
Haven standardizes on the open-source **Vazirmatn** variable font family (created by Saber Rastikerdar, OFL license):
- **Weights Supported**: 9 weights from `Thin` (100) to `Black` (900).
- **Format**: Variable font (`Vazirmatn[wght].woff2`), self-hosted to eliminate foreign CDN dependencies.
- **Font Display**: `font-display: swap` to prevent Flash of Invisible Text (FOIT).

```css
@font-face {
  font-family: 'Vazirmatn';
  src: url('/fonts/vazirmatn/Vazirmatn[wght].woff2') format('woff2-variations');
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

:root {
  --font-vazirmatn: 'Vazirmatn', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}

body {
  font-family: var(--font-vazirmatn);
  direction: rtl;
  text-align: right;
}
```

### 2.2 Persian Line-Height & Ascender/Descender Spacing
Persian glyphs possess taller ascenders (الف, ک, ل, گ) and deeper descenders (ر, ز, ی, ج, س, ق) than Latin fonts, as well as diacritical marks (اعراب: فتحه, ضمه, کسره, تنوین).
- **Mandatory Rule**: Never use default Latin `leading-tight` (1.25) or `leading-normal` (1.5) on body text; it clips tall letters and diacritics.
- **Standard Tokens**:
  - Body Copy: `leading-[1.8]` or Tailwind `leading-relaxed` (1.75 - 1.85).
  - Headings (H1 - H3): `leading-[1.4]` to `leading-[1.5]`.
  - Buttons & Badges: Expanded vertical padding (`py-2.5` to `py-3`) to offset Persian baseline alignment.

### 2.3 Zero-Width Non-Joiner (ZWNJ / نیم‌فاصله)
In Persian orthography, compound words and grammatical prefixes/suffixes require the Unicode Zero-Width Non-Joiner (`\u200C`):
- Prefixes: `می‌شود` (Correct with ZWNJ) vs `میشود` (Incorrect) or `می شود` (Incorrect space).
- Plurals: `کتاب‌ها` (Correct) vs `کتابها` (Ugly) or `کتاب ها` (Split word).
- Compound nouns: `دست‌بند` (Correct) vs `دستبند` or `دست بند`.
The frontend rendering layer and search indexing normalizer must preserve `\u200C` to ensure correct typographic rendering and prevent awkward word breaks across lines.

### 2.4 Digits Formatting & Separation of Concerns
1. **Database & API Layer**: Numbers are stored and transmitted strictly as standard ASCII `0-9` (or raw integers/floats). Never store Persian or Arabic numerals in PostgreSQL or JSON responses.
2. **Presentation Layer**: Numbers displayed in the Persian user interface are localized using standard formatters:

```typescript
/**
 * Converts English/ASCII digits to Persian Unicode digits (۰-۹)
 */
export function toPersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  const str = input.toString();
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.replace(/\d/g, (char) => persianDigits[parseInt(char, 10)]);
}

/**
 * Normalizes Persian (۰-۹) and Arabic (٠-٩) digits to ASCII (0-9)
 * Used in form input sanitizers before validation
 */
export function toAsciiDigits(input: string): string {
  if (!input) return '';
  return input
    .replace(/[۰-۹]/g, (d) => (d.charCodeAt(0) - 1776).toString())
    .replace(/[٠-٩]/g, (d) => (d.charCodeAt(0) - 1632).toString());
}
```

### 2.5 Tailwind CSS RTL Logical Properties
The entire UI design system enforces CSS Logical Properties with `<html lang="fa" dir="rtl">`:

| Forbidden Hardcoded Class | Mandatory Logical Property | Semantic Meaning |
| :--- | :--- | :--- |
| `mr-*` / `ml-*` | `me-*` / `ms-*` | Margin End / Margin Start |
| `pr-*` / `pl-*` | `pe-*` / `ps-*` | Padding End / Padding Start |
| `left-*` / `right-*` | `start-*` / `end-*` | Absolute / Relative positioning |
| `text-left` / `text-right` | `text-start` / `text-end` | Text alignment relative to reading direction |
| `rounded-l-*` / `rounded-r-*` | `rounded-s-*` / `rounded-e-*` | Rounded corners on start / end |
| `border-l-*` / `border-r-*` | `border-s-*` / `border-e-*` | Border start / end |

#### Icon Directional Mirroring Rules:
- **Mirror in RTL (`rtl:rotate-180`)**: ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Navigation Back/Forward, Breadcrumb separators, Multi-step wizard arrows.
- **Do NOT Mirror**: Search magnifying glass, Clock/Watch, Calendar, Checkmark, Close (X), Eye, Heart, Play/Pause/Mute, Star ratings, Shopping bag/cart.

---

## 3. Currency, Pricing & Financial Pipeline

### 3.1 Iranian Toman (IRT) vs. Rial (IRR) Architecture
- **Conversion Equation**: $1 \text{ Toman} = 10 \text{ Rials}$ ($10 \text{ Rials} = 1 \text{ Toman}$).
- **Storage Strategy**:
  - All product prices, cart items, discounts, shipping fees, and order totals are stored as **64-bit integers (`BIGINT`) in Tomans** with zero decimal places.
  - Rationale: Iranian consumer commerce and accounting operate 100% in Tomans. Storing in Tomans prevents rounding drift from continuous divide-by-10 operations.
  - Gateway Bridge: When generating payment payloads for Shaparak PSPs (Behpardakht, Saman) that require Rials, multiply the integer amount by `10` (`amountInRials = amountInTomans * 10n`).

```typescript
export function formatToman(amount: bigint | number, includeUnit: boolean = true): string {
  const num = typeof amount === 'bigint' ? Number(amount) : Math.round(amount);
  const separated = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const persian = toPersianDigits(separated);
  return includeUnit ? `${persian} تومان` : persian;
}
// formatToman(1250000n) => "۱,۲۵۰,۰۰۰ تومان"
```

### 3.2 10% Iranian Value Added Tax (VAT / مالیات بر ارزش افزوده)
Per the 1403 State Budget Law, standard VAT in Iran is **10%** (9% base + 1% pension fund allocation).
- **Taxable Amount Calculation**:
  $$\text{LineTaxable} = (\text{UnitPrice} - \text{UnitDiscount}) \times \text{Quantity}$$
  $$\text{LineVAT} = \text{Round}(\text{LineTaxable} \times 0.10)$$
  $$\text{LineTotal} = \text{LineTaxable} + \text{LineVAT}$$

- **Order Financial Breakdown Pipeline**:
```typescript
export interface FinancialBreakdown {
  subtotalToman: bigint;
  itemDiscountsToman: bigint;
  taxableSubtotalToman: bigint;
  vatAmountToman: bigint;
  couponDiscountToman: bigint;
  shippingFeeToman: bigint;
  finalPayableToman: bigint;
}

export function calculateOrderFinancials(
  items: Array<{ unitPriceToman: bigint; unitDiscountToman: bigint; quantity: number; isTaxExempt?: boolean }>,
  couponDiscountToman: bigint = 0n,
  shippingFeeToman: bigint = 0n
): FinancialBreakdown {
  let subtotal = 0n;
  let itemDiscounts = 0n;
  let totalVat = 0n;

  for (const item of items) {
    const qty = BigInt(item.quantity);
    const lineGross = item.unitPriceToman * qty;
    const lineDiscount = item.unitDiscountToman * qty;
    const lineTaxable = lineGross - lineDiscount;
    const lineVat = item.isTaxExempt ? 0n : (lineTaxable * 10n) / 100n;

    subtotal += lineGross;
    itemDiscounts += lineDiscount;
    totalVat += lineVat;
  }

  const taxableSubtotal = subtotal - itemDiscounts;
  const preShipping = taxableSubtotal + totalVat - couponDiscountToman;
  const finalPayable = (preShipping < 0n ? 0n : preShipping) + shippingFeeToman;

  return {
    subtotalToman: subtotal,
    itemDiscountsToman: itemDiscounts,
    taxableSubtotalToman: taxableSubtotal,
    vatAmountToman: totalVat,
    couponDiscountToman,
    shippingFeeToman,
    finalPayableToman: finalPayable,
  };
}
```

---

## 4. Iranian Payment Gateway Protocols (Shaparak & ZarinPal)

### 4.1 ZarinPal REST API v4 Protocol
- **Production Base URL**: `https://payment.zarinpal.com/pg/v4/payment/`
- **Sandbox Base URL**: `https://sandbox.zarinpal.com/pg/v4/payment/`

#### Step 1: Payment Request (`request.json`)
- **Endpoint**: `POST /pg/v4/payment/request.json`
- **Payload**:
  ```json
  {
    "merchant_id": "36-char-merchant-uuid",
    "amount": 100000,
    "currency": "IRT",
    "callback_url": "https://haven.ir/api/v1/payments/callback",
    "description": "پرداخت سفارش شماره HVN-14050826-9214",
    "metadata": {
      "mobile": "09121234567",
      "order_id": "HVN-14050826-9214"
    }
  }
  ```
- **Success Response (`200 OK`)**:
  ```json
  {
    "data": {
      "code": 100,
      "message": "Operation was successful",
      "authority": "A00000000000000000000000000123456789",
      "fee_type": "Merchant",
      "fee": 1000
    },
    "errors": []
  }
  ```
- **Client Redirect URL**:
  - Production: `https://payment.zarinpal.com/pg/StartPay/{authority}`
  - Sandbox: `https://sandbox.zarinpal.com/pg/StartPay/{authority}`

#### Step 2: Callback & Verification (`verify.json`)
- **Callback URL**: Bank redirects user back to:
  `https://haven.ir/api/v1/payments/callback?Authority=A000...&Status=OK`
- **Validation**:
  - If `Status !== 'OK'`: Transaction was cancelled or failed at bank. Mark as `CANCELLED_BY_USER`.
  - If `Status === 'OK'`: Invoke server-to-server POST verification:
- **Verification Endpoint**: `POST /pg/v4/payment/verify.json`
- **Payload**:
  ```json
  {
    "merchant_id": "36-char-merchant-uuid",
    "amount": 100000,
    "authority": "A00000000000000000000000000123456789"
  }
  ```
- **ZarinPal Verification Return Codes**:
  - `100`: Success. Transaction verified for the first time. Finalize order and fulfill.
  - `101`: Already verified. Idempotent safe replay (user refreshed or webhook duplicated). Do NOT credit order twice.
  - Negative values (e.g. `-9`, `-11`, `-50`): Verification failed.

---

### 4.2 Direct Shaparak PSP: BehPardakht Mellat
- **Protocol**: SOAP/WSDL or REST wrappers over `https://bpm.shaparak.ir/pgwchannel/services/pgw?wsdl`.
- **Amount Unit**: **Rials strictly** (`amountInTomans * 10`).

1. **Payment Initiation (`bpPayRequest`)**:
   - Parameters: `terminalId`, `userName`, `userPassword`, `orderId` (Long), `amount` (Long in Rials), `localDate` (YYYYMMDD), `localTime` (HHMMSS), `callBackUrl`, `payerId`.
   - Response: String formatted as `ResCode,RefId` (e.g., `"0,A2948F73B82901"`). ResCode `0` indicates success.
   - Redirect: Client browser submits hidden POST form to `https://bpm.shaparak.ir/pgwchannel/startpay.mellat` with `<input name="RefId" value="{RefId}" />`.
2. **Callback Handling**:
   - Bank POSTs back to `callBackUrl`: `RefId`, `ResCode` (0 = success), `SaleOrderId`, `SaleReferenceId`, `CardHolderPan`.
3. **Verification (`bpVerifyRequest`)**:
   - Parameters: `terminalId`, `userName`, `userPassword`, `orderId`, `saleOrderId`, `saleReferenceId`.
   - Returns `"0"` upon successful verification.
4. **Settlement (`bpSettleRequest`)**:
   - Must be invoked after verify. Returns `"0"` for settled. If not settled within 15 minutes, funds are automatically reversed to the cardholder.
5. **Reversal on Error (`bpReversalRequest`)**:
   - If stock allocation or database write fails after verification, immediately call `bpReversalRequest` to release customer funds.

---

### 4.3 Direct Shaparak PSP: Saman Electronic Payment (SEP)
- **Amount Unit**: **Rials strictly**.
1. **Request Token**:
   - `POST https://sep.shaparak.ir/OnlinePG/OnlinePG`
   - Parameters: `action: "token"`, `TerminalId`, `Amount`, `ResNum` (Order number), `RedirectUrl`, `CellNumber`.
   - Returns JSON: `{ "status": 1, "token": "...", "errorCode": 0 }`.
2. **Client Redirect**:
   - POST redirect to `https://sep.shaparak.ir/OnlinePG/OnlinePG` with hidden `Token`.
3. **Callback & Verification (`VerifyTransaction`)**:
   - Bank POSTs: `State`, `Status`, `RefNum`, `ResNum`, `TerminalId`, `TraceNo`, `SecurePan`.
   - Verify call: `POST https://sep.shaparak.ir/verifyTxnRandomSessionkey/ipg/VerifyTransaction` with `RefNum`, `TerminalNumber`.
   - Response: Returns positive integer matching original Amount if verified.

---

### 4.4 Shetab Bank Card Identification (BIN) & Luhn Check
All 16-digit Iranian Shetab debit cards are validated client-side and server-side:

```typescript
export function isValidShetabCard(cardNumber: string): boolean {
  const clean = cardNumber.replace(/[\s-]/g, '');
  if (!/^\d{16}$/.test(clean)) return false;

  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let digit = parseInt(clean.charAt(i), 10);
    if (i % 2 === 0) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}
```

#### Major Shetab Bank BIN Mappings:
| BIN Prefix | Bank Name (English) | Bank Name (Persian) | Primary Color |
| :--- | :--- | :--- | :--- |
| `603799` | Bank Melli Iran | بانک ملی ایران | `#ffcc00` |
| `589210` | Bank Sepah | بانک سپه | `#ffd700` |
| `627412` | EN Bank | بانک اقتصاد نوین | `#660066` |
| `622106` | Parsian Bank | بانک پارسیان | `#990000` |
| `502229` | Pasargad Bank | بانک پاسارگاد | `#ffcc00` |
| `621986` | Saman Bank | بانک سامان | `#00aae4` |
| `610433` | Bank Mellat | بانک ملت | `#cc0000` |
| `585983` | Bank Tejarat | بانک تجارت | `#003399` |
| `603769` | Bank Saderat | بانک صادرات ایران | `#000066` |
| `823637` | BluBank | بلوبانک (سامان) | `#0066ff` |

---

### 4.5 Payment State Machine & Double-Spending Prevention

```
                     +-------------+
                     |   PENDING   |
                     +------+------+
                            |
                            | User selects gateway & clicks Pay
                            v
                     +-------------+
                     |  INITIATED  |
                     +------+------+
                            |
                            | Bank redirects back to callback
                            v
                  +--------------------+
                  | CALLBACK_RECEIVED  |
                  +---------+----------+
                            |
            +---------------+---------------+
            |                               |
    Status !== 'OK'                  Status === 'OK'
            |                               |
            v                               v
      +------------+                 +--------------+
      |   FAILED   |                 |  VERIFYING   | (Pessimistic DB lock)
      +------------+                 +-------+------+
                                             |
                             +---------------+---------------+
                             |                               |
                     Verification = 100              Verification Error
                             |                               |
                             v                               v
                      +--------------+                +--------------+
                      |   SUCCESS    |                |   REVERSED   |
                      +--------------+                +--------------+
```

#### Concurrency & Idempotency Rules:
1. **Pessimistic Row Locking**:
   Callback processing acquires an exclusive database row lock:
   `SELECT * FROM "PaymentTransaction" WHERE authority = $1 FOR UPDATE;`
2. **Idempotency Guard**:
   If the transaction status is already `SUCCESS`, return the completed order receipt immediately without calling the PSP verify endpoint again or touching inventory.
3. **ZarinPal Code 101**:
   Treat return code `101` as a valid confirmation of a previously settled payment.

---

## 5. SMS OTP Authentication & Infrastructure

### 5.1 Iranian Mobile Number Normalization & Regex
Iranian mobile numbers can be entered in various formats:
`+989121234567`, `00989121234567`, `09121234567`, `9121234567`, `۰۹۱۲۳۴۵۶۷۸۹`.

```typescript
export function canonicalizeIranianMobile(raw: string): { national: string; e164: string } {
  if (!raw) throw new Error('شماره موبایل الزامی است.');
  
  // Convert Persian/Arabic digits to ASCII
  const ascii = toAsciiDigits(raw);
  const cleaned = ascii.replace(/[^\d+]/g, '');

  const match = cleaned.match(/^(?:\+98|0098|98|0)?(9\d{9})$/);
  if (!match) {
    throw new Error('فرمت شماره موبایل نامعتبر است.');
  }

  const core = match[1];
  return {
    national: `0${core}`,
    e164: `+98${core}`,
  };
}
```

### 5.2 Telecom Blacklist (*800# DND) & Service Lines
Over 70% of Iranian mobile subscribers dial `*800#` to block advertising/promotional SMS. Standard promotional lines (`1000`, `2000`, `3000`, `5000`) are blocked by telecommunications providers and fail to deliver to these handsets.
- **Mandatory Requirement**: Haven must exclusively use **Service Lines (خطوط خدماتی)** using **Pre-Approved Templates/Patterns**.
- **Delivery Guarantee**: Service line pattern delivery bypasses telecom DND blacklists and delivers within 2 to 5 seconds.

#### Supported Iranian Providers:
1. **Kavenegar Lookup API**:
   - `POST https://api.kavenegar.com/v1/{API_KEY}/verify/lookup.json`
   - Form fields: `receptor=09121234567&token=12345&template=haven-otp&type=sms`
2. **SMS.ir v2 Verification API**:
   - `POST https://api.sms.ir/v1/send/verify`
   - Body: `{ "mobile": "09121234567", "templateId": 100045, "parameters": [{ "name": "Code", "value": "12345" }] }`
3. **FarazSMS / IPPanel Pattern API**:
   - `POST https://edge.ippanel.com/v1/messages/patterns/send`
   - Body: `{ "pattern_code": "haven-login", "originator": "+983000505", "recipient": "+989121234567", "values": { "code": "12345" } }`

### 5.3 Redis Sliding Window Rate Limiting
To prevent SMS pumping financial attacks and spam:
- **120-Second Cooldown**: `SET otp:cooldown:{mobile} 1 EX 120 NX`
- **Hourly Phone Limit**: Maximum 5 OTPs per phone per hour (`INCR otp:rate:phone:{mobile}`).
- **Hourly IP Limit**: Maximum 20 OTPs per IP per hour (`INCR otp:rate:ip:{ip}`).
- **3-Attempt Lockout**: Max 3 incorrect OTP entries. After 3 failures, delete the OTP and lock the phone number for 15 minutes (`SET otp:lockout:{mobile} 1 EX 900`).

---

## 6. Regulatory & Identity Verification Compliance

### 6.1 Iranian National Code (کد ملی) Mod-11 Validation
Iranian National Codes consist of 10 continuous digits:

```typescript
export function isValidIranianNationalCode(code: string): boolean {
  if (!code || typeof code !== 'string') return false;
  const normalized = toAsciiDigits(code).trim();

  if (!/^\d{10}$/.test(normalized)) return false;
  // Reject identical repeating digits (0000000000, 1111111111, ..., 9999999999)
  if (/^(\d)\1{9}$/.test(normalized)) return false;

  const checkDigit = parseInt(normalized.charAt(9), 10);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(normalized.charAt(i), 10) * (10 - i);
  }
  const remainder = sum % 11;

  return (remainder < 2 && checkDigit === remainder) || (remainder >= 2 && checkDigit === 11 - remainder);
}
```

### 6.2 Shahkar Service (سامانه شاهکار)
- Provided by CRA via authorized aggregators (Finnotec / Jibit).
- Matches customer National Code against the SIM card owner registered with national telecom providers before processing high-value orders (> 50,000,000 Tomans).

### 6.3 Enamad (اینماد) & Electronic Commerce Act
- Mandatory footer badge widget with dynamic license verification popup.
- Customer 7-day unconditional right of withdrawal (ماده ۳۷ قانون تجارت الکترونیکی).
- Transparent publication of merchant postal code, landline telephone, and dispute procedure.

### 6.4 FATA Cyber Police Mandatory Audit Log
Backend services must retain immutable logs for judicial inquiries (minimum 12-month retention):
- Client Real IP (`X-Forwarded-For`), Port, Timestamp.
- HTTP Method, Request Path, User-Agent.
- Normalized Mobile Number and National Code.
- Payment RefID, Masked Card PAN (`6037-99**-****-1234`), and SHA-256 Card Hash.
- **Strict Prohibition**: Never store or log CVV2, second passwords, or card expiration dates.
