/**
 * Seeds the Neon database with clearly-labeled demo orders so the storefront
 * and admin panel can be tested without real customers.
 *
 *   - DEMO-PAID-...      PAID, in preparation
 *   - DEMO-PENDING-...   awaiting receipt upload (card-to-card)
 *   - DEMO-EXPIRED-...   payment deadline passed
 *
 * Order numbers carry the DEMO- prefix so they can never collide with a
 * real HVN- order number or trip the SMS auto-verify hook. Re-running the
 * script deletes and recreates these orders (and their items).
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DEMO_PREFIX = 'DEMO';

const PRODUCTS = {
  pinkStripePants: 'cmxghm94h000410cek4yjh26b',
  caramelTee: 'cmxghmgi6001i10ce7ceatfh2',
};

const now = Date.now();
const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000);
const twoHoursFromNow = new Date(now + 2 * 60 * 60 * 1000);

const DEMO_ORDERS = [
  {
    orderNumber: 'DEMO-PAID-2026',
    customerName: 'الهام محمدی',
    customerPhone: '09121234567',
    customerEmail: 'demo.alham@example.com',
    address: 'تهران، خیابان ولیعصر، پلاک ۱۰۰',
    postalCode: '1234567890',
    status: 'PAID',
    paymentMethod: 'CARD_TO_CARD',
    paidAt: twoHoursAgo,
    paymentVerifiedAt: twoHoursAgo,
    paymentVerifiedBy: 'demo-seed',
    paymentReference: 'DEMO-REF-PAID-2026',
    totalAmount: 810000,
    items: [
      { productId: PRODUCTS.pinkStripePants, title: 'شلوار راحتی راه‌راه صورتی', colorName: 'صورتی', size: 'M', quantity: 1, unitPrice: 790000 },
      { productId: PRODUCTS.caramelTee, title: 'تیشرت آجری با گلدوزی کوچک', colorName: 'آجری', size: 'S', quantity: 1, unitPrice: 400000 },
    ],
  },
  {
    orderNumber: 'DEMO-PENDING-2026',
    customerName: 'سارا محمدی',
    customerPhone: '09301112233',
    customerEmail: 'demo.sara@example.com',
    address: 'تهران، خیابان ولیعصر، پلاک ۵۰',
    postalCode: '1987654321',
    status: 'PENDING_PAYMENT',
    paymentMethod: 'CARD_TO_CARD',
    paymentReference: 'DEMO-REF-PENDING-2026',
    merchantCardPan: '2259183344556677',
    merchantBankName: 'بانک تجارت',
    paymentExpiredAt: twoHoursFromNow,
    totalAmount: 800000,
    items: [
      { productId: PRODUCTS.pinkStripePants, title: 'شلوار راحتی راه‌راه صورتی', colorName: 'صورتی', size: 'L', quantity: 1, unitPrice: 790000 },
    ],
  },
  {
    orderNumber: 'DEMO-EXPIRED-2026',
    customerName: 'نیما احمدی',
    customerPhone: '09123334455',
    customerEmail: 'demo.nima@example.com',
    address: 'اصفهان، خیابان چهار باغ، کوچه ۱۲',
    postalCode: '8158158158',
    status: 'PENDING_PAYMENT',
    paymentMethod: 'CARD_TO_CARD',
    paymentReference: 'DEMO-REF-EXPIRED-2026',
    merchantCardPan: '2259183344556677',
    merchantBankName: 'بانک تجارت',
    paymentExpiredAt: twoHoursAgo,
    totalAmount: 580000,
    items: [
      { productId: PRODUCTS.caramelTee, title: 'تیشرت آجری با گلدوزی کوچک', colorName: 'آجری', size: 'M', quantity: 1, unitPrice: 400000 },
    ],
  },
];

async function main() {
  // Idempotency: drop stale demo orders (items cascade).
  const existing = await prisma.order.findMany({
    where: { orderNumber: { startsWith: DEMO_PREFIX } },
    select: { orderNumber: true },
  });
  for (const order of existing) {
    await prisma.order.delete({ where: { orderNumber: order.orderNumber } });
  }

  for (const demo of DEMO_ORDERS) {
    const { items, ...fields } = demo;
    await prisma.order.create({
      data: {
        ...fields,
        createdAt: twoHoursAgo,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            title: item.title,
            colorName: item.colorName,
            size: item.size,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        },
      },
    });
  }

  const count = await prisma.order.count({ where: { orderNumber: { startsWith: DEMO_PREFIX } } });
  const pendingItems = await prisma.orderItem.count({
    where: { order: { orderNumber: { startsWith: DEMO_PREFIX } } },
  });
  console.log(`Seeded ${count} demo orders with ${pendingItems} items.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
