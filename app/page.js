'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import FeedTimeline from '@/components/FeedTimeline';
import NotificationBell from '@/components/NotificationBell';
import ConTalkLogo from '@/components/ConTalkLogo';
import InteractiveChatNetwork from '@/components/InteractiveChatNetwork';
import MobileBottomNav from '@/components/MobileBottomNav';
import UserAvatar from '@/components/UserAvatar';
import AvatarPickerModal from '@/components/AvatarPickerModal';
import { useNotifications } from '@/components/NotificationProvider';
import { SunIcon, MoonIcon } from '@/components/ThemeIcon';
import { useTheme } from '@/components/ThemeProvider';
import { getIdentity } from '@/lib/identity';
import { Home, Rss, MessageSquare, Hash, Shuffle, Plus, ShieldCheck, Lock } from 'lucide-react';

export default function HomePage() {
  const { theme, toggleTheme } = useTheme();
  const { onlineUsers, refreshPresence } = useNotifications();
  const [identity, setIdentity] = useState({ id: '', name: 'Anon', isAnon: true, avatar: 'cloud' });
  const [anonFallback, setAnonFallback] = useState({ id: '', name: 'Anon' });
  const [postText, setPostText] = useState('');
  const [postAnonymously, setPostAnonymously] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const feedSectionRef = useRef(null);

  const onlineCount = onlineUsers.length;

  useEffect(() => {
    const sync = () => {
      const idObj = getIdentity();
      setIdentity(idObj);
      setAnonFallback({
        id: localStorage.getItem('ct_anon_id') || idObj.id,
        name: localStorage.getItem('ct_anon_name') || 'Anon',
      });
    };
    sync();
    window.addEventListener('auth_change', sync);
    return () => window.removeEventListener('auth_change', sync);
  }, []);

  const effectiveAuthor =
    !identity.isAnon && postAnonymously
      ? { id: anonFallback.id || identity.id, name: anonFallback.name || 'Anon', avatar: identity.avatar, isAnon: true }
      : identity;

  const handlePublishPost = async (e) => {
    e?.preventDefault();
    const trimmed = postText.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setStatusBanner('');

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId: effectiveAuthor.id,
          authorName: effectiveAuthor.name,
          authorAvatar: effectiveAuthor.avatar,
          isAnon: effectiveAuthor.isAnon,
          content: trimmed,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setPostText('');
        window.dispatchEvent(new CustomEvent('posts_changed', { detail: data.post }));
        setStatusBanner('Published to the Live Feed below!');
        setTimeout(() => setStatusBanner(''), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusBanner(err.error || 'Could not publish post.');
      }
    } catch {
      setStatusBanner('Network error — please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('ct_token');
    localStorage.removeItem('ct_user');
    window.dispatchEvent(new Event('auth_change'));
    setIdentity(getIdentity());
  };

  return (
    <div className="min-h-screen flex hero-canvas">
      {/* Slim Labeled Left Icon Rail (Desktop) */}
      <aside
        className="hidden sm:flex fixed left-0 top-0 bottom-0 w-[76px] z-40 flex-col items-center justify-between py-4 border-r"
        style={{ background: 'var(--bg-rail)', borderColor: 'var(--border-subtle)' }}
      >
        <Link
          href="/"
          className="flex flex-col items-center gap-1 transition-transform hover:scale-105"
          title="ConTalk Home"
        >
          <ConTalkLogo variant="mark" size={38} cutoutColor={theme === 'dark' ? '#101120' : '#F7F7FC'} />
          <span className="text-[10px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            ConTalk
          </span>
        </Link>

        <nav className="flex flex-col items-center gap-1.5 w-full px-1.5">
          {[
            { href: '/', label: 'Home', title: 'Home', icon: Home, active: true },
            { href: '/feed', label: 'Feed', title: 'Posts Feed', icon: Rss, active: false },
            { href: '/browse', label: 'Chats', title: 'Direct Messages & People', icon: MessageSquare, active: false },
            { href: '/rooms', label: 'Rooms', title: 'Group Chat Rooms', icon: Hash, active: false },
            { href: '/random', label: 'Random', title: 'Random Male / Female Chat', icon: Shuffle, active: false },
            { href: '/guidelines', label: 'Rules', title: 'Community Guidelines & Safety', icon: ShieldCheck, active: false },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.title}
                className="w-full py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all group"
                style={{
                  background: item.active ? 'var(--bg-active)' : 'transparent',
                  color: item.active ? 'var(--brand-primary)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!item.active) e.currentTarget.style.background = 'var(--bg-hover)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }}
                onMouseLeave={(e) => {
                  if (!item.active) e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = item.active ? 'var(--brand-primary)' : 'var(--text-secondary)';
                }}
              >
                <Icon size={18} strokeWidth={item.active ? 2.3 : 1.9} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <button
          onClick={toggleTheme}
          className="w-[64px] py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors"
          style={{ color: 'var(--text-secondary)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--bg-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={17} />}
          <span className="text-[10px] font-medium leading-none">
            {theme === 'dark' ? 'Light' : 'Dark'}
          </span>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 sm:pl-[76px] flex flex-col min-w-0">
        {/* Top Floating Bar */}
        <header className="w-full px-4 sm:px-8 pt-4 sm:pt-5 flex items-center justify-between gap-2">
          <div className="flex sm:hidden items-center gap-2 min-w-0">
            <Link href="/" className="flex items-center gap-1.5" aria-label="ConTalk Home">
              <ConTalkLogo variant="mark" size={32} />
              <span className="font-extrabold text-sm tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Con<span style={{ color: 'var(--brand-mint)' }}>Talk</span>
              </span>
            </Link>
          </div>

          <div />

          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href="/guidelines"
              className="sm:hidden w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--brand-mint)',
              }}
              title="Community Guidelines & Safety"
              aria-label="Community Guidelines"
            >
              <ShieldCheck size={16} />
            </Link>
            <button
              onClick={toggleTheme}
              className="sm:hidden w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={15} />}
            </button>
            <NotificationBell />
            {identity.isAnon ? (
              <Link href="/login">
                <button className="btn-cta px-3 sm:px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 shadow-lg">
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center text-white"
                    style={{ background: 'linear-gradient(135deg, #5B4AE3, #12B89A)' }}
                  >
                    <Plus size={13} strokeWidth={2.8} />
                  </span>
                  <span>Sign In</span>
                  <span className="hidden sm:inline">/ Join</span>
                </button>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link href="/browse">
                  <button className="btn-cta px-3 sm:px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5 shadow-lg max-w-[130px] sm:max-w-none">
                    <span className="online-dot"></span>
                    <span className="truncate">{identity.name}</span>
                  </button>
                </Link>
                <button onClick={handleLogout} className="hidden sm:inline-flex btn-soft px-3 py-2 text-xs">
                  Logout
                </button>
              </div>
            )}
          </div>
        </header>

        {/* ─── INTERACTIVE MOUSE-REACTIVE CONSTELLATION HERO ──────────────── */}
        <section className="flex flex-col items-center px-4 sm:px-8 pt-2 pb-6">
          <div
            className="w-full max-w-5xl rounded-3xl relative overflow-hidden border p-6 sm:p-8 flex flex-col items-center text-center transition-all shadow-xl group"
            style={{
              background:
                theme === 'dark'
                  ? 'radial-gradient(ellipse at 50% 0%, rgba(99, 102, 241, 0.18) 0%, rgba(12, 13, 24, 0.85) 75%)'
                  : 'radial-gradient(ellipse at 50% 0%, rgba(220, 230, 255, 0.7) 0%, rgba(248, 250, 252, 0.95) 75%)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* Full-width interactive canvas background */}
            <div className="absolute inset-0 z-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <InteractiveChatNetwork height={240} />
            </div>

            {/* Ambient glowing radial backdrop */}
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-36 rounded-full blur-3xl pointer-events-none -z-0"
              style={{
                background:
                  theme === 'dark'
                    ? 'radial-gradient(circle, rgba(99, 102, 241, 0.28) 0%, rgba(46, 230, 197, 0.15) 100%)'
                    : 'radial-gradient(circle, rgba(99, 102, 241, 0.18) 0%, rgba(46, 230, 197, 0.1) 100%)',
              }}
            />

            {/* Foreground Brand & Interactive Cue (pointer-events-none on wrapper, buttons pass-through) */}
            <div className="relative z-10 flex flex-col items-center select-none pointer-events-none">
              <div className="mb-2 transition-transform duration-300 group-hover:scale-105 pointer-events-auto">
                <ConTalkLogo variant="full" size={160} showTagline={false} />
              </div>

              <p
                className="text-xs sm:text-sm font-semibold tracking-wide uppercase mt-1 px-3 py-1 rounded-full border backdrop-blur-md"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--brand-mint)',
                }}
              >
                <span>Zero Traces · Real-Time Conversations · Move Your Mouse</span>
              </p>
            </div>
          </div>

          {/* ─── UNMISTAKABLE PUBLIC POST COMPOSER ──────────────────────────── */}
          <div className="w-full max-w-5xl mt-3">
            {identity.isAnon ? (
              <div
                className="surface-card rounded-2xl p-5 border text-center space-y-3"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="w-10 h-10 rounded-2xl mx-auto flex items-center justify-center"
                  style={{ background: 'rgba(99, 102, 241, 0.15)', color: 'var(--brand-primary)' }}
                >
                  <Lock size={18} />
                </div>
                <div className="max-w-md mx-auto">
                  <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    Sign in to post takes on the public feed
                  </h3>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Anyone can read takes, chat in lounges, and enter random matches. Publishing permanent public feed posts requires a free registered account.
                  </p>
                </div>
                <div className="flex justify-center gap-2 pt-1 max-w-xs mx-auto">
                  <Link href="/signup" className="flex-1">
                    <button type="button" className="btn-cta w-full py-2 text-xs font-semibold">
                      Create Account
                    </button>
                  </Link>
                  <Link href="/login" className="flex-1">
                    <button type="button" className="btn-soft w-full py-2 text-xs font-semibold">
                      Sign In
                    </button>
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handlePublishPost}
                className="surface-card rounded-2xl p-4 sm:p-5 border transition-all"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {/* Clear Public Post Header Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setAvatarModalOpen(true)}
                      className="flex-shrink-0 transition-transform hover:scale-105"
                      title="Change your avatar"
                    >
                      <UserAvatar
                        avatar={effectiveAuthor.avatar}
                        seed={effectiveAuthor.id}
                        name={effectiveAuthor.name}
                        size={36}
                      />
                    </button>
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                        Create a Public Post
                      </span>
                      <span
                        className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          background: 'var(--bg-active)',
                          color: 'var(--brand-primary)',
                        }}
                      >
                        Visible on Feed · as {effectiveAuthor.name}
                      </span>
                    </div>
                  </div>

                  <span className="text-[11px]" style={{ color: postText.length > 450 ? '#f59e0b' : 'var(--text-muted)' }}>
                    {postText.length}/500
                  </span>
                </div>

                {/* Post Textarea */}
                <textarea
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      handlePublishPost(e);
                    }
                  }}
                  maxLength={500}
                  rows={2}
                  placeholder="Write a public post for everyone on ConTalk... Use #hashtags to tag topics"
                  className="w-full bg-transparent outline-none resize-none text-sm sm:text-[15px] leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                />

                {statusBanner && (
                  <p className="text-xs mt-1 font-medium" style={{ color: 'var(--brand-mint)' }}>
                    {statusBanner}
                  </p>
                )}

                {/* Bottom Action Bar — Explicit "Publish Post" button (NOT a chat arrow) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPostText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}#`)}
                      className="btn-soft px-2.5 py-1 text-xs flex items-center gap-1"
                      title="Add #hashtag"
                    >
                      <span style={{ color: 'var(--brand-primary)' }}>#</span>
                      <span>Tag</span>
                    </button>

                    {!identity.isAnon && (
                      <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                        <input
                          type="checkbox"
                          checked={postAnonymously}
                          onChange={(e) => setPostAnonymously(e.target.checked)}
                          className="accent-indigo-500 rounded"
                        />
                        <span>Post anonymously</span>
                      </label>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !postText.trim()}
                    className="btn-indigo px-5 py-2 text-xs sm:text-sm flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                    <span>{submitting ? 'Publishing...' : 'Publish Post'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* ─── LIVE POSTS FEED RIGHT UNDERNEATH (PEEKING ABOVE THE FOLD) ───── */}
        <section
          ref={feedSectionRef}
          className="px-4 sm:px-8 pt-2 pb-28 sm:pb-20"
        >
          <div className="max-w-5xl mx-auto mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="online-dot"></span>
              <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                Live Public Feed
              </h2>
              <span className="hidden sm:inline text-xs" style={{ color: 'var(--text-muted)' }}>
                · Posts appear here instantly for everyone
              </span>
            </div>
            <Link href="/feed" className="btn-soft px-3 py-1 text-xs">
              Full Feed →
            </Link>
          </div>

          <FeedTimeline hideComposer={true} showInlineSearch={true} />
        </section>

        {/* Compact Legal & Safety Footer */}
        <footer
          className="px-4 sm:px-8 py-5 pb-24 sm:pb-8 border-t text-xs"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span>ConTalk · Say it. Stay anonymous.</span>
            <nav className="flex flex-wrap items-center gap-4" aria-label="Legal and safety links">
              <Link href="/terms" className="hover:underline">Terms</Link>
              <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
              <Link href="/guidelines" className="hover:underline">Community Guidelines</Link>
              <Link href="/guidelines#safety" className="hover:underline">Report a problem</Link>
            </nav>
          </div>
        </footer>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <MobileBottomNav />

      {avatarModalOpen && (
        <AvatarPickerModal
          currentAvatar={identity.avatar}
          onClose={() => setAvatarModalOpen(false)}
          onSaved={() => {
            setIdentity(getIdentity());
            refreshPresence();
          }}
        />
      )}
    </div>
  );
}
