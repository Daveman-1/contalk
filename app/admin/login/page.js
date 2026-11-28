'use client';

import { useState } from 'react';
import Link from 'next/link';
import ConTalkLogo from '@/components/ConTalkLogo';
import { useRouter, usePathname } from 'next/navigation';

export default function AdminLoginPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const from = pathname.includes('from=') ? new URLSearchParams(pathname.split('?')[1] || '').get('from') : '/admin';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Invalid admin username or password');
        return;
      }
      await res.json();
      router.push(from || '/admin');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hero-canvas min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <ConTalkLogo variant="full" size={140} showTagline={false} />
          </Link>
        </div>

        <div className="surface-card rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            Admin Portal Sign-In
          </h2>
          <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>
            Enter your admin username and password for audited accountability.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Admin Username
              </label>
              <input
                type="text"
                className="themed-input py-3 px-4 text-sm w-full"
                placeholder="admin, dave, etc."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Admin Password
              </label>
              <input
                type="password"
                className="themed-input py-3 px-4 text-sm w-full"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="text-red-500 text-xs bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-cta w-full py-3 text-sm shadow-lg disabled:opacity-45"
              disabled={loading || !password || !username}
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal'}
            </button>
          </form>

          <p className="text-center mt-6 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
            Return to{' '}
            <Link href="/" className="font-semibold hover:underline" style={{ color: 'var(--accent-purple)' }}>
              ConTalk
            </Link>
          </p>

          <footer className="mt-4 pt-4 border-t text-center" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Initial login username: <strong>admin</strong> | Default password: <strong>admin</strong>
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
