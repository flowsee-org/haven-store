# Haven Local Development & Environment Setup Guide

این راهنما شامل مراحل راه‌اندازی، پیکربندی، مدیریت سرویس‌ها و رفع خطاهای محیط توسعه محلی پلتفرم هاون (Haven) است.

---

## ۱. پیش‌نیازها

- **Node.js**: نسخه `v20.x`، `v22.x` یا `v24.x`
- **Docker Desktop**: فعال و در حالت اجرا
- **پایگاه‌داده و کش**: PostgreSQL 16 و Redis 7 (از طریق داکر)

---

## ۲. اقدامات انجام‌شده در پیکربندی اولیه

1. **پیکربندی رجیستری و وابستگی‌ها (`.npmrc`)**:
   - ایجاد فایل `.npmrc` در ریشه پروژه با تنظیم `registry=https://registry.npmmirror.com` جهت پایداری دانلود بسته‌ها بدون قطعی و تایم‌اوت شبکه.
   - فعال‌سازی `legacy-peer-deps=true` برای جلوگیری از تداخل وابستگی‌های React 18 با Next.js 15.

2. **بهینه‌سازی تنظیمات Prisma و جلوگیری از تاخیر شبکه (`.env`)**:
   - افزودن متغیرهای `CHECKPOINT_DISABLE=1` و `PRISMA_TELEMETRY_INFORMATION=none` در `.env` و `.env.example` تا CLI پریزما هنگام اجرای دستورات معطل ارسال تلمتری یا بررسی به‌روزرسانی نشود.

3. **سازگاری تایپ‌اسکریپت (`tsconfig.json`)**:
   - فعال‌سازی `"allowImportingTsExtensions": true` در `tsconfig.json` جهت تطابق با ایمپورت‌های ماژول‌های بومی ایرانی (`.ts`).

4. **پیکربندی Next.js (`next.config.mjs`)**:
   - ایجاد `next.config.mjs` با مقدار `outputFileTracingRoot: process.cwd()` جهت جلوگیری از اخطار تداخل lockfileهای چندگانه در سیستم‌عامل.

---

## ۳. مراحل گام‌به‌گام راه‌اندازی (Step-by-Step)

### گام ۱: آماده‌سازی فایل متغیرهای محیطی
```powershell
# در ویندوز PowerShell
Copy-Item .env.example .env

# در لینوکس / مک
cp .env.example .env
```

### گام ۲: نصب بسته‌ها و وابستگی‌ها
```powershell
npm install
```

### گام ۳: اجرای کانتینرهای PostgreSQL و Redis
> **نکته در ویندوز**: در صورتی که فایل خالی در مسیر `C:\Windows\system32\docker` دستور `docker` را مسدود کند، همواره از `docker.exe` استفاده نمایید:

```powershell
# روشن کردن سرویس‌های داکر در پس‌زمینه
docker.exe compose up -d

# بررسی وضعیت سلامت سرویس‌ها
docker.exe compose ps
```
هر دو کانتینر `haven-postgres` (پورت ۵۴۳۲) و `haven-redis` (پورت ۶۳۷۹) باید در وضعیت `healthy` باشند.

### گام ۴: همگام‌سازی دیتابیس و تولید کلاینت Prisma
```powershell
# اعمال ساختار مدل‌ها به پایگاه‌داده PostgreSQL
npm run prisma:push

# تولید کلاینت تایپ‌شده پریزما
npm run prisma:generate
```

### گام ۵: اجرای تست‌های اعتبارسنجی
```powershell
npm test
```
تمام ۲۱ تست ماژول‌های اعتبارسنجی کد ملی، شماره موبایل، محاسبات تومان/ریال و مالیات ارزش افزوده، کارت‌های شتاب و خطاهای RFC 7807 باید با موفقیت پاس شوند.

### گام ۶: اجرای سرور توسعه Next.js
```powershell
npm run dev
```
برنامه روی آدرس زیر در دسترس خواهد بود:
**[http://localhost:3000](http://localhost:3000)**

---

## ۴. مدیریت و توقف سرویس‌ها

### متوقف کردن کانتینرها (بدون حذف داده‌ها):
```powershell
docker.exe compose stop
```

### شروع مجدد کانتینرهای متوقف‌شده:
```powershell
docker.exe compose start
```

### توقف کامل و پاک‌سازی کانتینرها:
```powershell
docker.exe compose down
```

### مشاهده لاگ‌های دیتابیس یا ردیس:
```powershell
docker.exe compose logs -f postgres
docker.exe compose logs -f redis
```

---

## ۵. عیب‌یابی مشکلات متداول (Troubleshooting)

| مشکل | علت احتمالی | راه‌حل |
| :--- | :--- | :--- |
| فریز شدن دستور `docker` در ویندوز | وجود فایل خالی ۰ بایتی در `C:\Windows\system32\docker` | صریحاً از دستور `docker.exe` یا `docker-compose.exe` استفاده کنید. |
| معلق ماندن `prisma generate` یا `prisma -v` | تلاش پریزما برای اتصال به سرور تلمتری | مقدار `CHECKPOINT_DISABLE=1` را در فایل `.env` یا متغیرهای محیطی سیستم ست کنید. |
| خطای `ERESOLVE unable to resolve dependency tree` | تداخل نسخه React 18 و Next.js 15 | مطمئن شوید فایل `.npmrc` حاوی `legacy-peer-deps=true` است، یا از `npm install --legacy-peer-deps` استفاده کنید. |
| خطای تایپ در ایمپورت پسوند `.ts` | عدم تنظیم پرچم تایپ‌اسکریپت | پرچم `"allowImportingTsExtensions": true` در `tsconfig.json` فعال باشد. |
