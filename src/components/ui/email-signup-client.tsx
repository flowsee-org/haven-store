'use client';

import { useRouter } from 'next/navigation';
import { EmailSignupPanel } from '@/components/ui/auth-modal';

/** Page wrapper for /signup and /register; the form itself lives in the shared auth modal module. */
export function EmailSignupForm() {
  const router = useRouter();

  return (
    <main id="main" className="section-shell auth-page">
      <div className="auth-card">
        <EmailSignupPanel
          variant="page"
          onDone={() => {
            router.push('/account');
            router.refresh();
          }}
        />
      </div>
    </main>
  );
}
