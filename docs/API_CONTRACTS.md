# Haven API & Integration Contracts Specification

## 1. Overview & General Conventions

All Haven application and public services adhere to RESTful conventions, versioned under `/api/v1`.

### 1.1 HTTP Headers & Encoding
- `Content-Type: application/json; charset=utf-8`
- `Accept: application/json`
- `Accept-Language: fa-IR, fa;q=0.9, en;q=0.1`
- `Authorization: Bearer <jwt_access_token>` (for authenticated endpoints)
- `X-Session-Id: <uuid>` (for guest cart identification across sessions)
- `X-Forwarded-For`: Real client IPv4/IPv6 address for FATA cyber-police audit logging.

### 1.2 Monetary & Digit Representation
- **API Payloads**: All monetary values are expressed as **64-bit integer numbers in Tomans** (`"priceToman": 28500000`). Never serialize decimals or Persian glyphs in the API data layer.
- **Numbers & Phone Numbers**: Transmitted strictly as standard ASCII strings (`"09121234567"`).

---

## 2. RFC 7807 Localized Problem Details Error Model

All API errors produce an RFC 7807 compliant error object with Persian localized descriptions:

### 2.1 Problem Details Schema
```typescript
export interface ValidationErrorParam {
  name: string;
  reason: string;
}

export interface ProblemDetails {
  type: string;           // URI identifying the error type (e.g. "https://haven.ir/errors/insufficient-stock")
  title: string;          // Short, human-readable summary in English
  status: number;         // HTTP status code (e.g. 400, 401, 403, 404, 409, 422, 429, 500)
  detail: string;         // Localized Persian explanation intended for the end-user
  code: string;           // Machine-readable uppercase error token (e.g. "INSUFFICIENT_STOCK")
  instance: string;       // Request path that caused the error
  invalidParams?: ValidationErrorParam[]; // Optional array of field-level validation errors
  timestamp: string;      // ISO 8601 UTC timestamp
}
```

### 2.2 Standard Application Error Codes
| Code | Status | Persian Description (`detail`) |
| :--- | :--- | :--- |
| `INVALID_PHONE_NUMBER` | 422 | شماره موبایل وارد شده نامعتبر است. فرمت صحیح: ۰۹۱۲۳۴۵۶۷۸۹ |
| `RATE_LIMIT_EXCEEDED` | 429 | تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً ۲ دقیقه دیگر تلاش فرمایید. |
| `INVALID_OTP_CODE` | 400 | کد تأیید وارد شده اشتباه است. |
| `OTP_EXPIRED` | 410 | کد تأیید منقضی شده است. لطفاً مجدداً درخواست دهید. |
| `MAX_ATTEMPTS_EXCEEDED` | 429 | تعداد دفعات ورود اشتباه بیش از حد مجاز بود. حساب شما موقتاً مسدود شد. |
| `INVALID_NATIONAL_CODE`| 422 | کد ملی وارد شده نامعتبر است. |
| `UNAUTHORIZED` | 401 | لطفاً ابتدا وارد حساب کاربری خود شوید. |
| `TOKEN_EXPIRED` | 401 | نشست کاربری شما به پایان رسیده است. |
| `FORBIDDEN` | 403 | شما دسترسی لازم برای انجام این عملیات را ندارید. |
| `PRODUCT_NOT_FOUND` | 404 | کالای مورد نظر یافت نشد. |
| `INSUFFICIENT_STOCK` | 409 | موجودی کالای انتخابی کمتر از تعداد درخواستی است. |
| `RESERVATION_EXPIRED` | 410 | مهلت ۱۵ دقیقه‌ای پرداخت سفارش به پایان رسیده و رزرو لغو گردید. |
| `COUPON_INVALID` | 422 | کد تخفیف وارد شده معتبر نمی‌باشد یا منقضی شده است. |
| `PAYMENT_FAILED` | 400 | تراکنش بانکی توسط کاربر لغو شد یا با خطا مواجه گردید. |
| `DUPLICATE_PAYMENT` | 409 | این تراکنش قبلاً تأیید و تسویه شده است. |

---

## 3. Authentication & User API

### 3.1 Request SMS OTP (`POST /api/v1/auth/otp/send`)
Generates and dispatches a 5-digit verification code via Iranian service SMS lines.
- **Request Body**:
  ```json
  {
    "phoneNumber": "09121234567"
  }
  ```
- **Validation**:
  - `phoneNumber`: String matching Iranian mobile regex `^(?:\+98|0098|0)?9\d{9}$`.
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "sessionToken": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "expiresInSeconds": 120,
      "resendAvailableInSeconds": 120
    }
  }
  ```

### 3.2 Verify SMS OTP (`POST /api/v1/auth/otp/verify`)
Verifies the 5-digit code, issues JWT tokens, and creates the user account if new.
- **Request Body**:
  ```json
  {
    "sessionToken": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "code": "48192"
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "phoneNumber": "09121234567",
        "firstName": "سارا",
        "lastName": "راد",
        "nationalCode": "0012345678",
        "role": "CUSTOMER",
        "isProfileComplete": true
      },
      "tokens": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "refreshToken": "7c8e9b01-52a8-4c07-b6f1-a18d19842f1a",
        "accessExpiresIn": 900,
        "refreshExpiresIn": 2592000
      }
    }
  }
  ```

### 3.3 Refresh Access Token (`POST /api/v1/auth/refresh`)
- **Request Body**:
  ```json
  {
    "refreshToken": "7c8e9b01-52a8-4c07-b6f1-a18d19842f1a"
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsIn...",
      "expiresIn": 900
    }
  }
  ```

---

## 4. Product Catalog & Categories API

### 4.1 Category Taxonomy (`GET /api/v1/categories`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "c7a10294-8149-411f-82bb-781b0a80e491",
        "nameFa": "کالای دیجیتال",
        "slug": "digital",
        "displayOrder": 1,
        "children": [
          {
            "id": "e2f84091-9218-4a92-91ab-b198c92a9121",
            "nameFa": "لپ‌تاپ و اولترابوک",
            "slug": "laptops",
            "displayOrder": 1,
            "children": []
          }
        ]
      }
    ]
  }
  ```

### 4.2 Product Search & Filter (`GET /api/v1/products`)
- **Query Parameters**:
  - `categorySlug`: string
  - `brandSlug`: string
  - `minPrice`: integer (Toman)
  - `maxPrice`: integer (Toman)
  - `inStockOnly`: boolean (default `false`)
  - `sort`: `newest` | `cheapest` | `most_expensive` | `bestselling`
  - `page`: integer (default `1`)
  - `limit`: integer (default `20`, max `100`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "a90192e8-9128-4bc2-8172-892182091281",
        "titleFa": "لپ تاپ ۱۵ اینچی ایسوس مدل Vivobook 15 X1504",
        "titleEn": "ASUS Vivobook 15 X1504",
        "slug": "asus-vivobook-15-x1504",
        "ratingAvg": 4.7,
        "ratingCount": 42,
        "coverImage": "https://cdn.haven.ir/products/asus-vivobook-1.webp",
        "minPriceToman": 28500000,
        "compareAtPriceToman": 31000000,
        "hasDiscount": true,
        "discountPercent": 8,
        "inStock": true
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 58,
      "totalPages": 3
    }
  }
  ```

### 4.3 Product Details (`GET /api/v1/products/:slug`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "id": "a90192e8-9128-4bc2-8172-892182091281",
      "titleFa": "لپ تاپ ۱۵ اینچی ایسوس مدل Vivobook 15 X1504",
      "slug": "asus-vivobook-15-x1504",
      "descriptionFa": "<p>لپ‌تاپ سبک و قدرتمند ایده‌آل کارهای دانشجویی و روزمره...</p>",
      "warrantyFa": "گارانتی ۲۴ ماهه یکپارچه ایسوس (سازگار، حامی، آواژنگ)",
      "specifications": {
        "پردازنده": "Intel Core i5 1335U",
        "حافظه رم": "16 گیگابایت DDR4",
        "حافظه داخلی": "512 گیگابایت SSD NVMe",
        "اندازه صفحه": "15.6 اینچ Full HD"
      },
      "images": [
        { "url": "https://cdn.haven.ir/products/asus-1.webp", "isCover": true },
        { "url": "https://cdn.haven.ir/products/asus-2.webp", "isCover": false }
      ],
      "variants": [
        {
          "id": "var-001",
          "sku": "ASUS-X1504-GREY-16G",
          "titleFa": "رنگ خاکستری - حافظه ۱۶ گیگابایت",
          "priceToman": 28500000,
          "compareAtPriceToman": 31000000,
          "stockQuantity": 8,
          "attributes": { "color": "خاکستری", "colorHex": "#3A3A3A" }
        }
      ]
    }
  }
  ```

---

## 5. Shopping Cart API

### 5.1 Get Active Cart (`GET /api/v1/cart`)
- **Headers**: `Authorization: Bearer ...` OR `X-Session-Id: <uuid>`
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "id": "cart-9901",
      "items": [
        {
          "id": "item-001",
          "productVariantId": "var-001",
          "productTitleFa": "لپ تاپ ۱۵ اینچی ایسوس مدل Vivobook 15 X1504",
          "variantTitleFa": "رنگ خاکستری - حافظه ۱۶ گیگابایت",
          "coverImage": "https://cdn.haven.ir/products/asus-1.webp",
          "unitPriceToman": 28500000,
          "quantity": 1,
          "subtotalToman": 28500000,
          "availableStock": 8
        }
      ],
      "summary": {
        "totalItems": 1,
        "itemsPriceToman": 28500000,
        "discountToman": 2500000,
        "payableToman": 28500000
      }
    }
  }
  ```

### 5.2 Add Cart Item (`POST /api/v1/cart/items`)
- **Request Body**:
  ```json
  {
    "productVariantId": "var-001",
    "quantity": 1
  }
  ```

### 5.3 Merge Guest Cart (`POST /api/v1/cart/merge`)
Merges guest session cart items into authenticated user cart upon OTP login.
- **Request Body**:
  ```json
  {
    "guestSessionId": "c4826b12-92bb-41a4-945e-85a2fa102431"
  }
  ```

---

## 6. Orders & Checkout API

### 6.1 Create Order (`POST /api/v1/orders`)
Atomically checks out active cart, acquires database pessimistic locks, snapshots address and prices, and reserves stock for 15 minutes.
- **Request Body**:
  ```json
  {
    "shippingAddressId": "addr-771",
    "couponCode": "YALDA1404",
    "customerNotes": "لطفاً زنگ واحد ۳ را بزنید."
  }
  ```
- **Response (201 Created)**:
  ```json
  {
    "success": true,
    "data": {
      "orderNumber": "HVN-14050826-9214",
      "status": "PENDING_PAYMENT",
      "subtotalToman": 28500000,
      "discountToman": 1000000,
      "vatAmountToman": 2750000,
      "shippingFeeToman": 45000,
      "finalPayableToman": 30295000,
      "reservationExpiresAt": "2026-11-17T08:15:00Z",
      "expiresInSeconds": 900
    }
  }
  ```

### 6.2 Get Order Details (`GET /api/v1/orders/:orderNumber`)
- **Response (200 OK)**: Returns full invoice breakdown, payment transaction records, and shipping tracking status.

---

## 7. Payments API

### 7.1 Initiate Payment (`POST /api/v1/payments/initiate`)
Requests payment token from selected Iranian PSP (ZarinPal, BehPardakht Mellat) and returns redirect URL.
- **Request Body**:
  ```json
  {
    "orderNumber": "HVN-14050826-9214",
    "gateway": "ZARINPAL"
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "paymentUrl": "https://payment.zarinpal.com/pg/StartPay/A00000000000000000000000000123456789",
      "authority": "A00000000000000000000000000123456789",
      "gateway": "ZARINPAL",
      "expiresAt": "2026-11-17T08:15:00Z"
    }
  }
  ```

### 7.2 Bank Callback Handler (`GET /api/v1/payments/callback`)
Handles redirect return from bank.
- **Query Parameters**:
  - `Authority`: string
  - `Status`: `OK` | `NOK`
- **Execution**:
  - Locks transaction row (`FOR UPDATE`).
  - Verifies payment with PSP server-to-server.
  - Commits inventory reduction and marks order `PROCESSING`.
  - Redirects user to `/checkout/result?status=success&order=HVN-14050826-9214&refId=12345678`.

---

## 8. Price Comparison Feed Integrations (Torob & Emalls)

### 8.1 Torob Product Feed (`GET /api/v1/feed/torob.json`)
High-performance JSON catalog feed for **Torob (ترب)** automated crawler.
- **Response (200 OK)**:
  ```json
  {
    "count": 1,
    "products": [
      {
        "product_id": "ASUS-X1504-GREY-16G",
        "page_unique_key": "asus-vivobook-15-x1504",
        "title": "لپ تاپ ۱۵ اینچی ایسوس Vivobook 15 X1504 خاکستری",
        "price": 285000000,
        "old_price": 310000000,
        "availability": "instock",
        "category_name": "لپ‌تاپ",
        "page_url": "https://haven.ir/products/asus-vivobook-15-x1504",
        "image_link": "https://cdn.haven.ir/products/asus-1.webp",
        "guarantee": "گارانتی ۲۴ ماهه یکپارچه ایسوس"
      }
    ]
  }
  ```
  *(Note: Torob standard prices are formatted in Rials by multiplying Toman by 10).*
