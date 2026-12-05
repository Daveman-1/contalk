'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import VerificationModal, { isSafetyVerified } from '@/components/VerificationModal';

let pendingActionCallback = null;

/**
 * Action-triggered Safety Gate:
 * Lets visitors freely browse and read ConTalk, and only prompts the
 * 18+ / Guidelines / reCAPTCHA modal when they attempt a write action
 * (posting, replying, commenting, DMing, or chatting).
 *
 * Returns true if already verified (callback runs immediately),
 * or false if the modal was opened (callback runs after verification).
 */
export function requireSafetyGate(onAllowed) {
  if (typeof window === 'undefined') return false;
  if (isSafetyVerified()) {
    onAllowed?.();
    return true;
  }
  pendingActionCallback = typeof onAllowed === 'function' ? onAllowed : null;
  window.dispatchEvent(new CustomEvent('contalk_require_safety_gate'));
  return false;
}

export default function GlobalSafetyGate() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleRequire = () => {
      if (isSafetyVerified()) {
        const cb = pendingActionCallback;
        pendingActionCallback = null;
        cb?.();
        return;
      }
      setOpen(true);
    };

    window.addEventListener('contalk_require_safety_gate', handleRequire);
    return () => {
      window.removeEventListener('contalk_require_safety_gate', handleRequire);
    };
  }, []);

  // Close pending modal if the user navigates away
  useEffect(() => {
    setOpen(false);
    pendingActionCallback = null;
  }, [pathname]);

  if (!open) return null;

  return (
    <VerificationModal
      isOpen={open}
      onClose={() => {
        setOpen(false);
        pendingActionCallback = null;
      }}
      onComplete={() => {
        setOpen(false);
        const cb = pendingActionCallback;
        pendingActionCallback = null;
        cb?.();
      }}
    />
  );
}
