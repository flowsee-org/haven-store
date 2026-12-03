# Haven Technical Architecture Specification

## 1. System Overview & Executive Summary

**Haven** is an enterprise-grade, high-performance, and extensible e-commerce platform custom-tailored for the Iranian market. Operating within the Iranian commercial and technical ecosystem requires solving unique architectural constraints:
- High volatility in national/international internet connectivity requiring strict **National Information Network (NIN / شبکه ملی اطلاعات)** resilience with zero external runtime CDN dependencies.
- Dual-currency operational reality: accounting, consumer pricing, and presentation strictly in **Iranian Toman (تومان)** with zero decimal places, while Central Bank (CBI) and Shaparak interbank gateways transact strictly in **Iranian Rial (ریال)** (`1 Toman = 10 Rials`).
- Passwordless **SMS One-Time Password (OTP)** authentication via specialized Iranian Service Lines (خطوط خدماتی) to reliably bypass telecom-level marketing blacklists (`*800#`).
- Strict relational consistency and pessimistic inventory locking (`FOR UPDATE`) to prevent overselling during high-concurrency national shopping events (Nowruz, Yalda, Black Friday).
- Full compatibility with domestic price comparison search engines (**Torob / ترب** and **Emalls / ایمالز**) through server-rendered HTML and automated feed delivery.

To balance high velocity, rapid market validation, operational simplicity, and strict relational integrity, Haven is architected as a **Modular Monolith** with **Clean / Hexagonal Domain Boundaries**.

---

## 2. Architectural Paradigm: The Modular Monolith

### 2.1 Paradigm Justification

A comparative evaluation of architectural paradigms demonstrates why a Modular Monolith is optimal for Haven:

```
+---------------------------------------------------------------------------------------+
|                               PARADIGM COMPARISON MATRIX                              |
+---------------------------------------------------------------------------------------+
| Dimension                 | Classic Monolith    | Microservices      | Modular Monolith |
|---------------------------+---------------------+--------------------+------------------|
| Transactional Integrity   | High (Single DB)    | Very Low (Sagas)   | Optimal (ACID)   |
| Inter-Module Latency      | < 0.1 ms            | 15 - 80 ms         | < 0.1 ms         |
| Operational Complexity    | Minimal             | Extremely High     | Low & Manageable |
| Inventory Race Protection | Pessimistic Locks   | Complex Redlock    | DB Row Locks     |
| Domain Boundary Rigor     | Poor (Spaghetti)    | High (Network)     | High (Enforced)  |
| Iranian Cloud Footprint   | Low (1-2 VPS)       | High (K8s Cluster) | Minimal (1 VPS)  |
+---------------------------------------------------------------------------------------+
```

#### Why Microservices are an Anti-Pattern for Early-to-Growth E-Commerce
In e-commerce, the checkout flow is inherently atomic:
$$\text{Checkout} = \text{Lock Stock} \land \text{Validate Cart} \land \text{Apply Coupon} \land \text{Create Order} \land \text{Initiate Payment}$$

In microservices architectures, distributing these steps across separate services (Inventory, Cart, Promotion, Order, Payment) requires the Saga pattern with compensating actions. During network partitions or high-concurrency flash sales, eventual consistency invariably leads to phantom inventory depletion, overselling, or inconsistent customer states.

In contrast, Haven's **Modular Monolith**:
1. Executes cross-domain operations in single ACID transactions within PostgreSQL 16.
2. Maintains strict physical and logical boundaries between domain modules.
3. Eliminates network serialization overhead between modules.
4. Allows individual modules to be cleanly extracted into standalone microservices in the future without modifying their internal domain logic.

---

### 2.2 Hexagonal / Clean Architecture Domain Structure

Each domain module within Haven follows a strict 3-tier Hexagonal structure:

```
                 +--------------------------------------------------+
                 |            Module Boundary (e.g. Catalog)        |
                 |                                                  |
                 |   +------------------------------------------+   |
                 |   | Inbound Adapters (Controllers, Webhooks) |   |
                 |   +--------------------+---------------------+   |
                 |                        |                         |
                 |   +--------------------v---------------------+   |
                 |   |        Application Services & Facades     |   |
                 |   +--------------------+---------------------+   |
                 |                        |                         |
                 |   +--------------------v---------------------+   |
                 |   |      Domain Core (Entities & Logic)      |   |
                 |   +--------------------+---------------------+   |
                 |                        |                         |
                 |   +--------------------v---------------------+   |
                 |   | Outbound Adapters (Prisma, Redis, APIs)  |   |
                 |   +------------------------------------------+   |
                 |                                                  |
                 +--------------------------------------------------+
```

#### The Cross-Module Communication Law:
1. **Zero Direct Table Access**: Module A (e.g., `Order`) must **never** query or mutate database tables owned by Module B (e.g., `Catalog` or `Inventory`).
2. **Synchronous Invocations via Public Facades**: Synchronous requests must pass exclusively through exported Domain Facades (e.g., `InventoryFacade.reserveStock(items)`).
3. **Asynchronous Side Effects via Domain Events**: When an action occurs that other modules need to react to (e.g., `OrderPaidEvent`), the initiating module publishes an event to the Event Bus. Subscribing modules react independently without creating direct coupling.

---

## 3. Technology Stack Selection & Evaluation

```
================================================================================
LAYER                   CHOICE                     PRIMARY RATIONALE
================================================================================
Frontend Framework      Next.js 15 (App Router)    React Server Components (RSC) for
                                                   Torob/Emalls crawlers & Persian SEO.
UI Design System        Tailwind CSS + Radix UI    Native CSS logical properties (RTL),
                                                   WCAG 2.1 AA accessibility.
Persian Typography      Vazirmatn Variable Font    Flawless optical weights, unclipped
                                                   aerab/diacritics, open-source (OFL).
Backend Runtime         Node.js 24 LTS + Next.js   Shared TypeScript types, maximum
                        App Router API Handlers    developer velocity in Iranian market.
ORM & Migrations        Prisma ORM 6+              Type-safe schema, declarative SQL
                                                   migrations, interactive transactions.
Primary Relational DB   PostgreSQL 16              ACID row-level pessimistic locks,
                                                   BigInt Toman, JSONB EAV attributes.
In-Memory Cache & Lock  Redis 7                    Sub-ms OTP store, cart session cache,
                                                   sliding rate limiter, idempotency.
Background Task Queue   BullMQ (Redis-backed)      Durable retryable queues for SMS,
                                                   invoicing, feed exports.
Hosting Infrastructure  ArvanCloud / Asiatech      NIN intranet resilience, domestic
                                                   anti-DDoS, low latency (<15ms).
================================================================================
```

---

## 4. Frontend Architecture & Persian User Experience

### 4.1 Next.js 15 App Router & React Server Components (RSC)

Haven's storefront is designed for maximum speed, accessibility, and domestic search engine indexing:
1. **Server-Rendered Catalog (PDP & PLP)**:
   - Product Listing Pages (PLP) and Product Detail Pages (PDP) are rendered as React Server Components (RSC).
   - The initial response payload contains complete semantic HTML, Open Graph tags, and structured JSON-LD schemas (`@type: "Product"`).
   - This guarantees that search crawlers from Google, **Torob (ترب)**, and **Emalls (ایمالز)** immediately index real prices and stock status without client-side JavaScript execution.
2. **Incremental Static Regeneration (ISR)**:
   - Frequently viewed category pages utilize ISR with `revalidate = 300` (5 minutes).
   - When a merchant updates stock or price in the admin console, an on-demand revalidation webhook purges the edge cache immediately (`revalidatePath('/products/[slug]')`).
3. **Client-Side Interactivity**:
   - Interactive islands (Variant Selectors, Image Lightbox, Shopping Cart Drawer, Address Modal) use client components (`'use client'`) loaded lazily to preserve low First Input Delay (FID) and Interaction to Next Paint (INP).

### 4.2 Persian Typography & RTL Layout Standards

1. **Vazirmatn Variable Font**:
   - Integrated as a self-hosted WOFF2 variable font (`/fonts/vazirmatn/Vazirmatn[wght].woff2`).
   - Supports continuous weights from `100` (Thin) to `900` (Black).
   - Prevents Flash of Invisible Text (FOIT) with `font-display: swap`.
2. **Persian Vertical Metrics & Line Height**:
   - Persian glyphs feature taller ascenders (الف, ک, ل) and deeper descenders (س, ی, ر, ق) than Latin fonts.
   - Body text enforces `leading-relaxed` (1.75 - 1.85) to prevent clipped diacritics (فتحه, ضمه, کسره) or adjacent line collision.
   - Single-line controls (buttons, input fields, badges) use expanded vertical padding (`py-2.5` to `py-3`) to maintain centered visual balance.
3. **Tailwind CSS RTL Logical Properties**:
   - Document root is strictly declared as `<html lang="fa" dir="rtl">`.
   - All spatial styles utilize CSS Logical Properties:
     - `ms-*` / `me-*` (Margin Start / Margin End) instead of `ml-*` / `mr-*`.
     - `ps-*` / `pe-*` (Padding Start / Padding End) instead of `pl-*` / `pr-*`.
     - `start-*` / `end-*` instead of `left-*` / `right-*`.
     - `rounded-s-*` / `rounded-e-*` instead of `rounded-l-*` / `rounded-r-*`.
4. **Directional Icon Flipping**:
   - Directional navigation elements (back arrows, breadcrumbs, pagination carousels) flip automatically with `rtl:rotate-180`.
   - Universal symbols (search lens, shopping bag, clock, checkmark, heart) remain unflipped.

---

## 5. Backend Architecture & Domain Boundaries

Haven's backend is organized into bounded contexts:

```
src/
├── app/api/v1/                   # Inbound HTTP REST Controllers
│   ├── auth/                     # OTP generation & JWT token refresh
│   ├── categories/               # Category taxonomy tree
│   ├── products/                 # Catalog search, filters & details
│   ├── cart/                     # Guest & authenticated cart mutations
│   ├── orders/                   # Order creation & stock reservation
│   ├── payments/                 # Gateway dispatch, callback & verify
│   └── feed/                     # Torob & Emalls price sync feeds
├── core/                         # Domain Logic & Application Services
│   ├── auth/                     # User session & OTP lifecycle
│   ├── catalog/                  # Product variant management & EAV
│   ├── cart/                     # Cart calculation & merge logic
│   ├── order/                    # Order state machine & financial math
│   ├── inventory/                # Pessimistic locking & 15-min reservations
│   ├── payment/                  # Payment gateway dispatcher & verify
│   ├── shipping/                 # Postal fee calculator & courier adapters
│   └── notification/             # SMS template pattern dispatcher
└── lib/                          # Cross-cutting Infrastructure Adapters
    ├── db/                       # Prisma client singleton & extensions
    ├── redis/                    # Redis connection & caching helpers
    ├── iranian/                  # National code, mobile, Toman, Shetab utils
    └── errors/                   # RFC 7807 localized Problem Details
```

### 5.1 Domain Boundaries & Responsibilities

1. **Authentication & Identity (`core/auth`)**:
   - Passwordless phone number authentication via 5-digit SMS OTP.
   - Session tokens with 120-second TTL.
   - JWT Access Token (15-minute expiration) + persistent Refresh Token (30-day expiration).
   - Iranian National Code (کد ملی) Mod-11 validation and deduplication.
2. **Product Catalog (`core/catalog`)**:
   - Hierarchical category tree with materialized paths (e.g. `/digital/laptops`).
   - Configurable products with multi-attribute variants (Color, Size, Warranty, RAM).
   - EAV dynamic specifications stored in PostgreSQL `JSONB` with GIN indexing.
3. **Cart & Guest Sessions (`core/cart`)**:
   - Guest carts identified by `X-Session-Id` header (UUID stored in cookie).
   - Seamless cart merging upon customer login, clamping to warehouse inventory limits.
4. **Inventory & Reservation (`core/inventory`)**:
   - Active stock vs. reserved stock tracking.
   - Pessimistic row locking (`SELECT ... FOR UPDATE`) during checkout.
   - 15-minute `StockReservation` with automated expiration and release.
5. **Orders & Checkout (`core/order`)**:
   - Human-readable order numbers (`HVN-YYYYMMDD-XXXX`).
   - Order financial pipeline: Base -> Discounts -> Taxable -> 10% VAT -> Coupon -> Shipping = Grand Total.
   - Snapshotting of variant title, SKU, price, and customer address at the exact moment of order placement.
6. **Payment Processing (`core/payment`)**:
   - Multi-gateway dispatcher (ZarinPal REST v4, BehPardakht Mellat, Saman SEP).
   - Double-spending protection via database row locks and Redis idempotency keys.
   - Automated transaction reversal if post-payment database operations fail.
7. **Integrations (`core/integration`)**:
   - High-speed product feeds for **Torob** and **Emalls** with real-time price and availability updates.

---

## 6. Database & In-Memory Data Architecture

### 6.1 PostgreSQL 16 (Primary ACID Store)

1. **Integer Toman Representation (`BIGINT`)**:
   - To eliminate IEEE 754 floating-point rounding errors, all monetary amounts are stored as 64-bit integers (`BIGINT`) in **Tomans** with zero decimals.
   - Gateways requiring Rials are converted explicitly at the boundary (`rial = toman * 10n`).
2. **Pessimistic Concurrency Control**:
   - Flash-sale checkout operations acquire exclusive row locks:
     ```sql
     SELECT id, "stockQuantity", "reservedStock"
     FROM "ProductVariant"
     WHERE id = $1
     FOR UPDATE;
     ```
   - This ensures concurrent purchase requests queue sequentially at the database engine level, guaranteeing zero overselling.
3. **Dynamic Attributes in JSONB**:
   - Technical specifications (e.g., `{"حافظه رم": "16 گیگابایت", "پردازنده": "Core i7"}`) are stored in `specifications JSONB` with PostgreSQL GIN indexes, providing schema flexibility without EAV table join overhead.

### 6.2 Redis 7 (Cache, Rate Limiting & Ephemeral State)

1. **SMS OTP Storage & Cooldown**:
   - Rate limit cooldown: `SET otp:cooldown:{phone} 1 EX 120 NX`
   - Hourly throttle: `INCR otp:rate:phone:{phone}` (TTL 3600s, max 5)
   - IP rate limiter: `INCR otp:rate:ip:{ip}` (TTL 3600s, max 20)
2. **Payment Idempotency Locks**:
   - Prevent duplicate webhook/callback verification:
     `SET payment:lock:{authority} 1 EX 300 NX`
3. **BullMQ Message Queue**:
   - Asynchronous background worker orchestration:
     - `reservation-timeout`: Cancels unpaid orders and releases reserved stock after 15 minutes.
     - `sms-dispatch`: Asynchronously sends transactional customer SMS via service lines.
     - `feed-generator`: Re-generates static Torob/Emalls JSON feeds upon catalog price updates.

---

## 7. Decoupled Event-Driven Communication

Domain side-effects are decoupled from HTTP request cycles using domain events:

```
                             +------------------------+
                             |   Order Application    |
                             | (Completes Order Flow) |
                             +-----------+------------+
                                         |
                                         | Publishes Event
                                         v
                             +------------------------+
                             |   Internal Event Bus   |
                             |   (BullMQ / In-Proc)   |
                             +-----------+------------+
                                         |
               +-------------------------+------------------------+
               |                         |                        |
               v                         v                        v
    +--------------------+     +--------------------+   +-------------------+
    | Inventory Listener |     | SMS Notifier       |   | Torob Feed Worker |
    | (Commits stock     |     | (Sends pattern SMS |   | (Invalidates      |
    |  reservation)      |     |  via Kavenegar)    |   |  cached feed)     |
    +--------------------+     +--------------------+   +-------------------+
```

---

## 8. Provider & Extensibility Plugin Architecture

All external integrations implement swappable provider interfaces with built-in failover capabilities:

### 8.1 SMS Gateway Provider (`ISmsProvider`)
```typescript
export interface SmsSendResult {
  success: boolean;
  messageId?: string;
  provider: string;
  error?: string;
}

export interface ISmsProvider {
  readonly providerName: string;
  sendOtp(phoneNumber: string, code: string, template: string): Promise<SmsSendResult>;
  sendTransactional(phoneNumber: string, message: string): Promise<SmsSendResult>;
}
```
- **Fallback Chain**: The `SmsService` attempts delivery via `KavenegarProvider` (primary). If an HTTP timeout (>2500ms) or gateway error occurs, it instantly falls back to `SmsIrProvider` or `FarazSmsProvider`, guaranteeing 99.9% OTP delivery rates.

### 8.2 Payment Gateway Provider (`IPaymentGatewayProvider`)
```typescript
export interface PaymentInitiateResult {
  paymentUrl: string;
  authority: string;
  gateway: string;
}

export interface PaymentVerifyResult {
  success: boolean;
  trackingNumber: string;
  cardPanMasked?: string;
  cardHash?: string;
  feeAmountToman?: number;
  rawPayload: Record<string, unknown>;
}

export interface IPaymentGatewayProvider {
  readonly gatewayName: string;
  initiatePayment(orderNumber: string, amountToman: bigint, callbackUrl: string, mobile: string): Promise<PaymentInitiateResult>;
  verifyPayment(authority: string, amountToman: bigint): Promise<PaymentVerifyResult>;
  reversePayment?(authority: string): Promise<boolean>;
}
```

---

## 9. Security, Deployment & Iranian National Cloud (NIN)

### 9.1 National Information Network (NIN / شبکه ملی اطلاعات) Compliance
- **Zero Foreign Runtime Dependencies**: All CSS, fonts (Vazirmatn), JavaScript bundles, and vendor packages are hosted locally on the application server. No runtime requests are made to Google Fonts, cdnjs, unpkg, or foreign CDNs.
- **Domestic Cloud Infrastructure**:
  - Primary nodes deployed in Iranian datacenters (**ArvanCloud / Asiatech / Parspack**).
  - Sub-15ms round-trip latency to all major Iranian ISPs (MCI, Irancell, Shatel, Mokhaberat).
  - Uninterrupted platform availability during national internet disruptions.

### 9.2 Security & Regulatory Compliance
1. **Enamad (اینماد) Integration**:
   - Ministry of Industry, Mine and Trade trust seal compliance.
   - Dynamic verification badge embedded in footer with domain verification.
2. **FATA Cyber Police (پلیس فتا) Audit Logging**:
   - Required 12-month retention of immutable audit logs:
     - Real Client IP (`X-Forwarded-For` / `CF-Connecting-IP`), Port, Timestamp.
     - User-Agent, Normalized Mobile Number, National Code.
     - Masked Card PAN (`6037-99**-****-1234`) and SHA-256 Card Hash.
   - **Absolute Ban**: CVV2, second password, and card expiration dates are never captured or logged.
3. **Shaparak Gateway Security**:
   - Strict TLS 1.3 encryption on all webhook endpoints.
   - Idempotency verification preventing replay attacks on callback return URLs.
