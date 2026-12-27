import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './storefront.css';
import './vibe.css';
import { StoreShell } from '@/components/ui/store-shell';
import { ThemeProvider } from '@/components/ui/theme-provider';
import { GlobalPageLoader } from '@/components/ui/global-page-loader';

const rokh = localFont({
  src: '../../public/fonts/RokhVFGX.ttf',
  variable: '--font-rokh',
  display: 'swap',
  weight: '100 900',
});
const iranSans = localFont({
  src: '../../public/fonts/IRANSansXVF.ttf',
  variable: '--font-iran-sans',
  display: 'swap',
  weight: '100 900',
});

const siteUrl = process.env.APP_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'هاون | لباس زنانه به سبک خودت',
    template: '%s | هاون',
  },
  description:
    'شلوارهای راحتی، تیشرت و بلوز زنانه؛ مجموعه روزمره هاون با عکس‌های واقعی محصولات.',
  applicationName: 'هاون',
  keywords: [
    'لباس زنانه',
    'شلوار راحتی',
    'تیشرت زنانه',
    'بلوز زنانه',
    'مد روزمره',
    'لباس ایرانی',
    'هاون',
  ],
  authors: [{ name: 'هاون' }],
  creator: 'هاون',
  publisher: 'هاون',
  category: 'fashion',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'fa_IR',
    siteName: 'هاون',
    url: '/',
    title: 'هاون | لباس زنانه به سبک خودت',
    description:
      'شلوارهای راحتی، تیشرت و بلوز زنانه؛ مجموعه روزمره هاون با عکس‌های واقعی محصولات.',
    images: [
      {
        url: '/images/products/pink-edited.webp',
        width: 940,
        height: 1674,
        alt: 'شلوار راه‌راه صورتی با بلوز کرم',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'هاون | لباس زنانه به سبک خودت',
    description:
      'شلوارهای راحتی، تیشرت و بلوز زنانه؛ مجموعه روزمره هاون با عکس‌های واقعی محصولات.',
    images: ['/images/products/pink-edited.webp'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#bc264b' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={`${iranSans.variable} ${rokh.variable}`}>
      <body className="vk-root min-h-screen bg-haven-ivory font-sans text-haven-noir antialiased">
        <ThemeProvider>
          <StoreShell>{children}</StoreShell>
          <GlobalPageLoader />
        </ThemeProvider>
      </body>
    </html>
  );
}

