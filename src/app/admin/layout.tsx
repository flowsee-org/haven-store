import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../admin.css';
import '../admin-vibe.css';
import { VibeToaster } from '@/components/vibe/toast';

export const metadata: Metadata = {
  title: 'پنل مدیریت',
  description: 'پنل مدیریت فروشگاه هاون.',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <VibeToaster />
    </>
  );
}
