/**
 * Seeds the local development database with the preview catalog and the
 * default category taxonomy.
 * Prices are demo values in Tomans so the full purchase flow can be tested.
 */
import { PrismaClient } from '@prisma/client';
import { products } from '../src/lib/mock-products.ts';

const prisma = new PrismaClient();

const categoryPrices = { شلوار: 790000, تیشرت: 490000, بلوز: 590000 };
const sizes = ['S', 'M', 'L', 'XL'];
const colorNames = {
  '#e7b4bd': 'صورتی',
  '#deb65b': 'زرد',
  '#333333': 'مشکی',
  '#9db5cd': 'آبی',
  '#c1b2ca': 'یاسی',
  '#b36e4c': 'آجری',
  '#eee6d4': 'کرم',
  '#252c3a': 'سرمه‌ای',
  '#efe7d5': 'کرم روشن',
};

const categories = [
  { slug: 'شلوار', title: 'شلوار', sortOrder: 1 },
  { slug: 'تیشرت', title: 'تیشرت', sortOrder: 2 },
  { slug: 'بلوز', title: 'بلوز', sortOrder: 3 },
];

async function main() {
  const categoryRecords = new Map();
  for (const category of categories) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { title: category.title, isActive: true, sortOrder: category.sortOrder },
      create: { slug: category.slug, title: category.title, isActive: true, sortOrder: category.sortOrder },
    });
    categoryRecords.set(category.slug, record.id);
  }

  for (const product of products) {
    const categorySlug = product.categorySlug ?? product.category;
    const record = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        title: product.name,
        description: product.description,
        category: { connect: { slug: categorySlug } },
        pattern: product.badge,
        basePrice: categoryPrices[product.category] ?? 590000,
        images: JSON.stringify([product.image, ...product.gallery]),
        isActive: true,
      },
      create: {
        title: product.name,
        slug: product.slug,
        description: product.description,
        category: { connect: { slug: categorySlug } },
        pattern: product.badge,
        basePrice: categoryPrices[product.category] ?? 590000,
        images: JSON.stringify([product.image, ...product.gallery]),
        isActive: true,
      },
    });

    for (const colorHex of product.color.length ? product.color : ['#eeeeee']) {
      for (const size of sizes) {
        await prisma.productVariant.upsert({
          where: {
            productId_colorHex_size: { productId: record.id, colorHex, size },
          },
          update: { stock: 15, priceDiff: 0 },
          create: {
            productId: record.id,
            colorName: colorNames[colorHex] ?? 'رنگ',
            colorHex,
            size,
            stock: 15,
            priceDiff: 0,
          },
        });
      }
    }
  }

  const count = await prisma.product.count();
  const categoryCount = await prisma.category.count();
  console.log(`Seeded ${products.length} products (${count} total in database).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
