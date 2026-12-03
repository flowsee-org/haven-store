import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { StoreShell } from '@/components/ui/store-shell';
import { ThemeProvider } from '@/components/ui/theme-provider';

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
export const metadata: Metadata = { title: 'هاون | لباس زنانه به سبک خودت', description: 'شلوارهای راحتی، تیشرت و بلوز زنانه؛ مجموعه روزمره هاون با عکس‌های واقعی محصولات.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#bc264b' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fa" dir="rtl" className={`${iranSans.variable} ${rokh.variable}`}><body className="min-h-screen bg-haven-ivory font-sans text-haven-noir antialiased"><ThemeProvider><StoreShell>{children}</StoreShell></ThemeProvider></body></html>;
}

