# Haven Phased Execution Roadmap

## 1. Roadmap Architecture & Milestone Overview

The execution roadmap for Haven is organized into three progressive phases spanning 16 two-week sprints. The strategy ensures zero dead-ends: Phase 1 establishes an end-to-end transacting direct storefront (1P MVP); Phase 2 enriches payment resilience, logistics, and traffic acquisition; Phase 3 scales the infrastructure and unlocks a multi-vendor marketplace.

```
+---------------------------------------------------------------------------------------------------+
|                                      HAVEN EXECUTION TIMELINE                                     |
+---------------------------------------------------------------------------------------------------+
| S1  S2  S3  S4  S5  S6  |  S7  S8  S9  S10  S11  S12  |  S13  S14  S15  S16                       |
|-------------------------+-----------------------------+-------------------------------------------|
| PHASE 1: MVP (1P Store) | PHASE 2: CORE POLISH & SYNC | PHASE 3: SCALE & MULTI-VENDOR MARKETPLACE |
| - Scaffolding & DB      | - Direct PSPs (Mellat/SEP)  | - Multi-Vendor Marketplace & Settlements  |
| - SMS OTP Auth & KYC    | - MeiliSearch Persian Engine| - BullMQ Durable Distributed Workers      |
| - Catalog & RTL UI      | - Coupon & Promotion Rules  | - Read/Write Split & PgBouncer Pooling    |
| - 15-min Stock Reserve  | - Iran Post & Tipax Logistics| - National Cloud (NIN) CDN & Anti-Fraud  |
| - Iran Address & Postal | - Torob & Emalls Live Feeds | - High-Availability Cluster Auto-Scaling  |
| - ZarinPal REST v4 IPG  | - Admin Operations Console  |                                           |
+---------------------------------------------------------------------------------------------------+
```

---

## 2. Phase 1: MVP — Direct First-Party Storefront & Checkout (Sprints 1–6)

**Phase Objective**: Launch a production-ready, first-party e-commerce storefront accepting genuine Iranian payments within 12 weeks.

### Sprint 1: Scaffolding, Infrastructure & Database Foundation
- **Deliverables**:
  1. Monorepo directory setup with Next.js 15 App Router, TypeScript, and Tailwind CSS.
  2. Multi-container development environment via `docker-compose.yml` (PostgreSQL 16, Redis 7) with automated healthchecks.
  3. Production-grade Prisma schema (`prisma/schema.prisma`) with BigInt Toman fields and comprehensive relational indexing.
  4. Seed scripts populating Iranian provinces, major cities, and sample category hierarchies.
- **Acceptance Criteria**:
  - `docker compose up -d` boots healthy PostgreSQL and Redis containers.
  - `npx prisma db push` successfully provisions database schema with zero errors.

### Sprint 2: SMS OTP Authentication & Iranian Identity
- **Deliverables**:
  1. Iranian mobile normalization and validation utility supporting `09...`, `+989...`, and Persian numerals.
  2. Passwordless SMS OTP engine with 120-second TTL, Redis cooldown timer, and hourly rate limiters.
  3. Iranian National Code (کد ملی) Mod-11 checksum validator with duplicate digit rejection.
  4. User registration, profile completion, and JWT session issuance (Access Token + Refresh Token).
- **Acceptance Criteria**:
  - Valid Iranian mobile numbers receive an OTP token and authenticate successfully.
  - 3 incorrect OTP entries lock the phone number for 15 minutes.
  - Repeating National Codes (e.g. `1111111111`) are rejected.

### Sprint 3: Persian Typography, Catalog & Variant Matrix
- **Deliverables**:
  1. Self-hosted Vazirmatn variable font integration with unclipped Persian line-heights (`leading-relaxed`).
  2. Tailwind CSS logical properties configuration with `<html lang="fa" dir="rtl">`.
  3. Product detail page (PDP) and catalog grid (PLP) rendered as React Server Components (RSC).
  4. Variant selector component dynamically switching price, stock status, and specifications.
- **Acceptance Criteria**:
  - Pages render flawlessly in RTL with zero horizontal overflows.
  - Numbers render in Persian digits (`fa-IR`) with 3-digit comma grouping and "تومان" currency label.

### Sprint 4: Unified Shopping Cart & 15-Minute Stock Reservation
- **Deliverables**:
  1. Unified shopping cart service supporting anonymous guest sessions (`X-Session-Id`) and authenticated users.
  2. Seamless guest cart merging upon customer login with inventory clamping.
  3. 15-minute `StockReservation` engine using PostgreSQL row-level pessimistic locks (`SELECT ... FOR UPDATE`).
- **Acceptance Criteria**:
  - Two concurrent requests attempting to purchase the last unit of an item result in exactly one order, preventing overselling.
  - Unpaid reservations automatically expire after 900 seconds.

### Sprint 5: Checkout, Iran Postal Directory & Financial Engine
- **Deliverables**:
  1. Iran recipient address form with province, city, 10-digit postal code validation, and map coordinate picker.
  2. Order creation service with immutable address and product snapshots.
  3. Deterministic financial pipeline: Items Gross -> Discounts -> Taxable Subtotal -> 10% Iranian VAT -> Final Payable.
  4. Human-readable order numbers formatted as `HVN-YYYYMMDD-XXXX`.
- **Acceptance Criteria**:
  - 10% VAT calculates with exact integer rounding per 1403 Tax Law.
  - Orders persist with `PENDING_PAYMENT` status and active 15-minute stock hold.

### Sprint 6: ZarinPal Payment Gateway & Order Settlement
- **Deliverables**:
  1. ZarinPal REST API v4 integration (`request.json` and `verify.json`).
  2. Secure callback route handler with row-level pessimistic locking and double-spending protection.
  3. Successful payment transitions order to `PROCESSING`, commits reserved inventory, and triggers SMS confirmation.
  4. Post-payment invoice and receipt page displaying tracking reference and masked card PAN.
- **Acceptance Criteria**:
  - Test transactions via ZarinPal sandbox complete successfully with RefID issued.
  - Browser page refresh on bank callback does not re-verify or double-deduct inventory (idempotency code 101 handled).

---

## 3. Phase 2: Core Polish, Automation & Ecosystem Integrations (Sprints 7–12)

**Phase Objective**: Deepen payment resilience with direct bank PSPs, implement full-text search, integrate shipping carriers, and automate price comparison feeds.

### Sprint 7: Direct Shaparak PSPs & Intelligent Gateway Routing
- **Deliverables**:
  1. BehPardakht Mellat integration (`bpPayRequest`, `bpVerifyRequest`, `bpSettleRequest`, `bpReversalRequest`).
  2. Saman Electronic Payment (SEP) token and verification integration.
  3. Multi-gateway circuit breaker: primary gateway dynamically fails over to secondary PSP upon 3 consecutive timeouts.
- **Acceptance Criteria**:
  - Direct PSP payments settle with automated reversal (`bpReversalRequest`) if database commits fail.

### Sprint 8: Full-Text Persian Search Engine
- **Deliverables**:
  1. Dedicated MeiliSearch instance with custom Persian character normalizer (`ی`/`ي`, `ک`/`ك`, half-space `\u200c`).
  2. Real-time catalog indexing for typos, prefixes, and Persian product specifications.
  3. Search autocomplete and instant facet filters.
- **Acceptance Criteria**:
  - Searching with or without half-space (e.g. `می‌شود` vs `میشود`) yields identical matching results.

### Sprint 9: Coupon & Promotional Engine
- **Deliverables**:
  1. Dynamic coupon system supporting percentage discounts with maximum ceilings and fixed Toman amounts.
  2. Usage restriction rules: first-order only, minimum cart total, expiration dates, and per-user limits.
  3. Holiday campaign presets (Nowruz, Yalda, Black Friday / Haraj Jomeh).
- **Acceptance Criteria**:
  - Invalid, expired, or over-limit vouchers are rejected with clear Persian error messages.

### Sprint 10: Iran Logistics & Shipping Carriers
- **Deliverables**:
  1. Iran National Post (پست پیشتاز) API integration with automated weight-based fee calculation.
  2. Tipax express courier integration for inter-city parcel dispatch.
  3. Intra-city on-demand delivery (AloPeyk / Miare) integration for Tehran express orders.
  4. Automated postal barcode generation and label printing for warehouse packing.
- **Acceptance Criteria**:
  - Shipping fees dynamically calculate based on parcel weight and destination province.

### Sprint 11: Torob & Emalls Automated Feeds
- **Deliverables**:
  1. High-speed cached JSON catalog feed endpoint (`/api/v1/feed/torob.json`) formatted for Torob crawlers.
  2. XML product feed endpoint (`/api/v1/feed/emalls.xml`) formatted for Emalls crawlers.
  3. On-demand cache invalidation triggered whenever a product price or inventory changes.
- **Acceptance Criteria**:
  - Feeds generate in < 200ms with prices correctly formatted in Rials (`toman * 10`).

### Sprint 12: Admin Operations & Merchant Console
- **Deliverables**:
  1. Merchant administrative portal with role-based access control (`ADMIN`, `SUPPORT`).
  2. Catalog management: category tree editor, product creator with drag-and-drop image uploads, variant matrix builder.
  3. Order fulfillment console: order search, status transitions (`PROCESSING` -> `SHIPPED`), postal tracking code entry.
- **Acceptance Criteria**:
  - Admin can update stock counts and change order status with automatic customer SMS notifications.

---

## 4. Phase 3: Scaling, Multi-Vendor Marketplace & High Availability (Sprints 13–16)

**Phase Objective**: Transform Haven into a scalable multi-vendor marketplace capable of handling 50,000+ daily orders with resilient cloud infrastructure.

### Sprint 13: Multi-Vendor Marketplace Engine
- **Deliverables**:
  1. Vendor onboarding portal with Iranian business license and identity verification.
  2. Vendor inventory management and multi-seller Buy Box algorithm on PDP.
  3. Automated commission calculation and Iranian Sheba (Paya / Satna) payout report generator.
- **Acceptance Criteria**:
  - Multiple vendors can list variants under the same product with distinct prices and warranties.

### Sprint 14: BullMQ Distributed Queue Architecture
- **Deliverables**:
  1. BullMQ worker cluster backed by Redis for offloading non-blocking asynchronous workloads.
  2. Dedicated queues for: transactional SMS dispatch, invoice PDF generation, image WebP conversion, and feed exports.
  3. Dead-letter queue (DLQ) with automated alerting and retry strategies.
- **Acceptance Criteria**:
  - Spike traffic of 5,000 checkout completions processes without blocking HTTP request threads.

### Sprint 15: Read/Write Split & High-Availability Database
- **Deliverables**:
  1. PgBouncer connection pooling container deployed beside PostgreSQL.
  2. PostgreSQL primary (writes) with read replicas for catalog search and feeds.
  3. Prisma multi-datasource configuration routing read queries to replicas.
- **Acceptance Criteria**:
  - System sustains 3,000 read queries per second without degrading checkout transaction performance.

### Sprint 16: National Information Network (NIN) Edge Routing & Security
- **Deliverables**:
  1. ArvanCloud Anycast CDN configuration with domestic WAF and DDoS mitigation.
  2. S3-compatible media storage on domestic cloud (ArvanCloud Object Storage).
  3. Automated FATA Cyber Police audit log archiver (12-month encrypted retention).
  4. Shahkar identity-card verification integration for high-value purchases.
- **Acceptance Criteria**:
  - Storefront operates with sub-15ms domestic latency during international internet outages.
  - Complete compliance with Enamad and FATA regulatory audit inspections.
