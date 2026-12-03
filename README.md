# Haven E-Commerce Platform (پلتفرم فروشگاهی هاون)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15.0-black?logo=next.js)](https://nextjs.org/)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-blue?logo=postgresql)](https://www.postgresql.org/)
[![Redis 7](https://img.shields.io/badge/Redis-7-red?logo=redis)](https://redis.io/)
[![Tailwind CSS RTL](https://img.shields.io/badge/Tailwind_CSS-3.4_RTL-38bdf8?logo=tailwind-css)](https://tailwindcss.com/)
[![Iranian Localization](https://img.shields.io/badge/Localization-IR%20Toman%20%7C%20Shetab-emerald)](#)

> **هاون (Haven)** — An enterprise-grade, extensible, and high-performance e-commerce platform custom-tailored for the Iranian market. Operating seamlessly within the National Information Network (NIN / شبکه ملی اطلاعات), Haven guarantees zero external runtime CDN dependencies, exact Toman integer accounting, 15-minute concurrency-safe inventory holds, and native integration with Iranian payment gateways and telecom service lines.

---

## 1. Architectural Highlights

- **Modular Monolith with Hexagonal Boundaries**: Co-locates bounded contexts (Auth, Catalog, Cart, Inventory, Orders, Payments, Logistics, Integrations) within a unified codebase, ensuring strict ACID consistency without microservice distributed transaction overhead.
- **Next.js 15 App Router & React Server Components (RSC)**: Delivers pre-rendered semantic HTML and structured JSON-LD schemas, ensuring instant indexing for Iranian price comparison engines (**Torob / ترب** and **Emalls / ایمالز**).
- **Relational Integrity with PostgreSQL 16 & BigInt Toman**: Eliminates IEEE 754 floating-point drift by storing all monetary amounts as 64-bit integers (`BIGINT`) in **Tomans** with zero decimal places.
- **Pessimistic Concurrency & 15-Minute Stock Reservation**: Employs row-level database locking (`SELECT ... FOR UPDATE`) during checkout, preventing overselling during high-concurrency national campaigns (Nowruz, Yalda, Black Friday).
- **Redis 7 & BullMQ**: Sub-millisecond SMS OTP storage, sliding-window rate limiters, guest cart caching, and durable background job queues for transactional SMS and price feed generation.
- **National Information Network (NIN) Resilience**: Self-hosted Vazirmatn variable typography and zero external runtime dependencies guarantee uninterrupted operation during international internet disruptions.

---

## 2. Iranian Market Localization & Regulatory Compliance

| Feature | Standard / Specification | Implementation Details |
| :--- | :--- | :--- |
| **Typography & RTL** | Vazirmatn Variable Font (100–900) | Self-hosted, optical vertical metrics (`leading-relaxed`), Tailwind CSS logical properties (`ms-*`, `me-*`, `<html dir="rtl">`). |
| **Currency & Accounting** | Iranian Toman (IRT) & Rial (IRR) | Integer storage in Tomans (`1 Toman = 10 Rials`), 3-digit comma grouping, and Persian digits (`۱,۲۵۰,۰۰۰ تومان`). |
| **Taxation** | 1403 State Budget Law VAT (10%) | Automated 10% Value-Added Tax calculation on taxable item subtotals with tax-exempt line support. |
| **Payment Gateways** | ZarinPal REST v4 & Shaparak PSPs | Multi-gateway dispatcher (ZarinPal, BehPardakht Mellat, Saman SEP) with double-spending protection and automated reversal. |
| **Card Verification** | Shetab 16-Digit Card Protocol | Client/server Luhn Mod-10 card checksum validation and 6-digit Bank Identification Number (BIN) mapping. |
| **Authentication** | SMS OTP via Service Lines (خط خدماتی) | Passwordless 5-digit verification bypassing telecom DND blacklists (`*800#`) with Redis sliding-window rate limits. |
| **National Identity** | Iranian National Code (کد ملی) | Official Mod-11 checksum verification with identical repeating digit rejection (`1111111111` rejected). |
| **Regulatory Seals** | Enamad & FATA Cyber Police | Center for E-Commerce Development trust badge, 7-day return policy, and 12-month immutable security audit logging. |

---

## 3. Directory Structure

```
Haven/
├── docs/
│   ├── ARCHITECTURE.md          # Complete Technical Architecture Specification
│   ├── LOCALIZATION.md          # Typography, Currency, VAT, IPG & SMS Protocols
│   ├── DATABASE_SCHEMA.md       # Relational Schema Design, DDL & Indexing Strategy
│   ├── API_CONTRACTS.md         # Component & REST API Contracts (RFC 7807 Error Model)
│   └── ROADMAP.md               # 16-Sprint Phased Roadmap (MVP to Marketplace)
├── prisma/
│   └── schema.prisma            # Production-grade Prisma Schema with Postgres & BigInt
├── public/
│   └── fonts/                   # Self-hosted Persian fonts (Vazirmatn variable font)
├── src/
│   ├── app/                     # Next.js 15 App Router
│   │   ├── layout.tsx           # RTL Root Layout (<html lang="fa" dir="rtl">)
│   │   ├── globals.css          # Tailwind CSS and Persian Typography rules
│   │   └── page.tsx             # Haven Storefront Landing Page Blueprint
│   ├── lib/
│   │   ├── iranian/
│   │   │   ├── national-code.ts # Mod-11 Iranian National Code validator
│   │   │   ├── phone-number.ts  # Iranian mobile normalization & operator detection
│   │   │   ├── currency.ts      # Toman/Rial conversion, 10% VAT & Persian numerals
│   │   │   └── shetab.ts        # Shetab 16-digit Luhn check & Bank BIN lookup
│   │   └── errors/
│   │       └── api-error.ts     # Localized RFC 7807 Problem Details error class
│   └── types/                   # Shared TypeScript contracts
├── .env.example                 # Comprehensive environment configuration template
├── docker-compose.yml           # PostgreSQL 16 & Redis 7 development containers
├── package.json                 # Monorepo scripts, dependencies, and engines
├── tsconfig.json                # TypeScript configuration with path aliases (@/*)
├── tailwind.config.ts           # Tailwind CSS configuration with Persian fonts
└── README.md                    # Setup, execution, architectural overview, and guide
```

---

## 4. Getting Started & Setup Guide

### 4.1 Prerequisites
- **Node.js**: `v20.x` or `v22.x` / `v24.x` LTS
- **Package Manager**: `npm` (v10+) or `pnpm` (v9+)
- **Docker & Docker Compose**: For local PostgreSQL 16 and Redis 7 containers

---

### 4.2 Step-by-Step Installation

#### 1. Clone & Enter Project Directory
```bash
cd c:\Users\See\Documents\Antigravity\Haven
```

#### 2. Configure Environment Variables
Create your local `.env` configuration from the provided template:
```bash
# On Windows PowerShell
Copy-Item .env.example .env

# On Linux / macOS
cp .env.example .env
```

#### 3. Install Dependencies
```bash
npm install
```

#### 4. Launch PostgreSQL and Redis Containers
Start background infrastructure using Docker Compose (use `docker.exe` if on Windows PowerShell):
```bash
docker compose up -d
# or: docker.exe compose up -d
```
Verify container health:
```bash
docker compose ps
# or: docker.exe compose ps
```
Both `haven-postgres` (port 5432) and `haven-redis` (port 6379) should report `healthy`.

#### 5. Validate & Synchronize Database Schema
Verify the Prisma schema and push it to your PostgreSQL database:
```bash
# Validate Prisma schema syntax and relations
npm run prisma:validate

# Push schema directly to the database
npm run prisma:push

# Generate typed Prisma client
npm run prisma:generate
```

#### 6. Run the Test Suite
Execute the automated test suite verifying Iranian localization utilities and error handling:
```bash
npm test
```

#### 7. Launch Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to view the storefront landing page.

---

## 5. Architectural Documentation Suite

Deep-dive documentation is available in the `docs/` directory:

- [**docs/LOCAL_DEVELOPMENT.md**](./docs/LOCAL_DEVELOPMENT.md): Step-by-Step Local Environment & Setup Guide, Docker management, and Troubleshooting.
- [**docs/ARCHITECTURE.md**](./docs/ARCHITECTURE.md): Complete Technical Architecture Specification, Modular Monolith design, Hexagonal boundaries, Next.js 15 App Router & RSC, PostgreSQL 16 & Redis 7, BullMQ, event bus, and Iranian cloud hosting.
- [**docs/LOCALIZATION.md**](./docs/LOCALIZATION.md): Iranian Market Localization: Vazirmatn typography, RTL layout rules, Toman currency, 10% VAT, ZarinPal v4, Behpardakht Mellat, Saman SEP, Shetab Luhn validation, SMS OTP service lines, and Enamad/FATA compliance.
- [**docs/DATABASE_SCHEMA.md**](./docs/DATABASE_SCHEMA.md): Complete Database Schema, Prisma models, PostgreSQL DDL, relationships, foreign key constraints, GIN indexes, and BigInt pricing.
- [**docs/API_CONTRACTS.md**](./docs/API_CONTRACTS.md): RESTful API Endpoints (`/api/v1/*`), request/response contracts, and RFC 7807 localized Problem Details error model.
- [**docs/ROADMAP.md**](./docs/ROADMAP.md): Actionable 16-Sprint Execution Roadmap (Phase 1 MVP, Phase 2 Core Enhancements, Phase 3 Scale & Marketplace).

---

## 6. License & Legal Information

This project is licensed under the MIT License. Activities within Iran are subject to the Electronic Commerce Act of the Islamic Republic of Iran (قانون تجارت الکترونیکی) and Central Bank (CBI / شاپرک) directives.

## Admin dashboard data

The /admin dashboard reads live orders, successful payments, customer counts, and product inventory from PostgreSQL through Prisma. Configure a strong ADMIN_DASHBOARD_TOKEN in .env, start PostgreSQL with docker compose up -d postgres, apply the Prisma schema with 
pm run prisma:push, and sign in to /admin with that token. The dashboard intentionally shows no fabricated sales figures. It requires a reachable database and real store records; the local database is not bundled in the project ZIP.
