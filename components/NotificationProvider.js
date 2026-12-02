'use client';

import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import UserAvatar from '@/components/UserAvatar';
import { getIdentity } from '@/lib/identity';
import { getNotificationPreview } from '@/lib/stickers';
import { X } from 'lucide-react';

const NotificationContext = createContext({
  notifications: [],
  unreadCount: 0,
  unreadBySenderId: {},
  onlineUsers: [],
  roomPresence: {},
  blockedUsers: [],
  blockedUserIds: new Set(),
  sessionReady: false,
  storageMode: 'local',
  soundEnabled: true,
  browserPermission: 'default',
  toggleSound: () => {},
  requestBrowserPermission: async () => {},
  markAllRead: () => {},
  markRead: () => {},
  clearSenderUnread: () => {},
  clearAll: () => {},
  setActiveDmPartnerId: () => {},
  setActiveRoomId: () => {},
  refreshPresence: async () => {},
  refreshBlocked: async () => {},
  blockUser: async () => {},
  unblockUser: async () => {},
  notifyMatchFound: () => {},
});

function playChime(kind = 'normal') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    if (kind === 'match') {
      // Celebratory two-stage match sound
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(1046.50, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
      setTimeout(() => ctx.close().catch(() => {}), 500);
      return;
    }

    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {}
}

export function NotificationProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [roomPresence, setRoomPresence] = useState({});
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [sessionReady, setSessionReady] = useState(false);
  const [storageMode, setStorageMode] = useState('local');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [browserPermission, setBrowserPermission] = useState('default');

  const blockedIdsRef = useRef(new Set());
  const blockedUserIds = new Set(blockedUsers.map((b) => b.id));
  useEffect(() => {
    blockedIdsRef.current = new Set(blockedUsers.map((b) => b.id));
  }, [blockedUsers]);

  const activeDmPartnerIdRef = useRef(null);
  const activeRoomIdRef = useRef(null);
  const lastPresenceIdRef = useRef(null);
  const pathnameRef = useRef(pathname);
  const soundEnabledRef = useRef(true);
  const seenInboxIdsRef = useRef(new Set());
  const inboxInitializedRef = useRef(false);

  useEffect(() => {
    pathnameRef.current = pathname;
    if (pathname !== '/browse') activeDmPartnerIdRef.current = null;
    if (pathname !== '/rooms') activeRoomIdRef.current = null;
  }, [pathname]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    try {
      const savedSound = localStorage.getItem('ct_notif_sound');
      if (savedSound === 'off') {
        setSoundEnabled(false);
        soundEnabledRef.current = false;
      }
      if (typeof Notification !== 'undefined') {
        setBrowserPermission(Notification.permission);
      }
    } catch {}
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const unreadBySenderId = notifications.reduce((acc, n) => {
    if (!n.read && n.senderId) {
      acc[n.senderId] = (acc[n.senderId] || 0) + 1;
    }
    return acc;
  }, {});

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const cleanTitle = document.title.replace(/^\(\d+\)\s+/, '');
    document.title = unreadCount > 0 ? `(${unreadCount}) ${cleanTitle}` : cleanTitle;
  }, [unreadCount, pathname]);

  const pushNotification = useCallback(
    (item) => {
      const entry = {
        id: item.id || `${Date.now()}_${Math.random()}`,
        title: item.title,
        body: item.body,
        href: item.href,
        senderId: item.senderId || null,
        senderName: item.senderName || 'ConTalk',
        senderAvatar: item.senderAvatar || null,
        type: item.type || 'dm',
        timestamp: item.timestamp || new Date().toISOString(),
        read: false,
      };

      setNotifications((prev) => [entry, ...prev].slice(0, 40));
      setToasts((prev) => [entry, ...prev].slice(0, 3));

      if (soundEnabledRef.current) {
        playChime();
      }

      if (
        typeof document !== 'undefined' &&
        document.hidden &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          const n = new Notification(entry.title, { body: entry.body });
          n.onclick = () => {
            window.focus();
            if (entry.href) router.push(entry.href);
          };
        } catch {}
      }

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== entry.id));
      }, 5500);
    },
    [router]
  );

  const sendLeavePresence = useCallback((idToLeave, useBeacon = false) => {
    if (typeof window === 'undefined' || !idToLeave) return;
    const payload = JSON.stringify({ action: 'leave', id: idToLeave });
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        navigator.sendBeacon('/api/presence', new Blob([payload], { type: 'application/json' }));
        return;
      } catch {}
    }
    fetch('/api/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }, []);

  // Unified App-Wide Presence Heartbeat (1 connection per tab instead of multiple sockets!)
  const sendHeartbeat = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const identity = getIdentity();
    if (!identity.id) return;

    // If user switched between Anon and Account, remove the previous identity immediately
    if (lastPresenceIdRef.current && lastPresenceIdRef.current !== identity.id) {
      sendLeavePresence(lastPresenceIdRef.current, false);
    }
    lastPresenceIdRef.current = identity.id;

    try {
      const res = await fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: identity.id,
          name: identity.name,
          isAnon: identity.isAnon,
          avatar: identity.avatar,
          activeRoomId: activeRoomIdRef.current,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.onlineUsers)) setOnlineUsers(data.onlineUsers);
      if (data.roomPresence && typeof data.roomPresence === 'object') setRoomPresence(data.roomPresence);
      if (data.storage) setStorageMode(data.storage);
    } catch {}
  }, [sendLeavePresence]);

  const bootstrapSession = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      const preferredAnonId = localStorage.getItem('ct_anon_id') || undefined;
      const preferredAnonName = localStorage.getItem('ct_anon_name') || undefined;
      const token = localStorage.getItem('ct_token') || '';
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/session', {
        method: 'POST',
        headers,
        body: JSON.stringify({ preferredAnonId, preferredAnonName }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.anon?.id) {
          localStorage.setItem('ct_anon_id', data.anon.id);
          localStorage.setItem('ct_anon_name', data.anon.name || 'Anon');
        }
        if (data?.account?.id) {
          const prevUser = localStorage.getItem('ct_user');
          if (!prevUser) {
            localStorage.setItem(
              'ct_user',
              JSON.stringify({
                id: data.account.id,
                username: data.account.name,
                avatar: data.account.avatar || null,
              })
            );
          }
        }
        setSessionReady(true);
      }
    } catch {}
  }, []);

  const refreshBlocked = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      const res = await fetch('/api/safety/block', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.blocked)) setBlockedUsers(data.blocked);
    } catch {}
  }, []);

  const blockUserAction = useCallback(async (targetId, targetName = 'User') => {
    if (!targetId) return false;
    try {
      const res = await fetch('/api/safety/block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, targetName }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data.blocked)) setBlockedUsers(data.blocked);
      setNotifications((prev) => prev.filter((n) => n.senderId !== targetId));
      return true;
    } catch {
      return false;
    }
  }, []);

  const unblockUserAction = useCallback(async (targetId) => {
    if (!targetId) return false;
    try {
      const res = await fetch(`/api/safety/block?targetId=${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data.blocked)) setBlockedUsers(data.blocked);
      return true;
    } catch {
      return false;
    }
  }, []);

  const notifyMatchFound = useCallback(
    ({ strangerName, strangerAvatar }) => {
      const title = 'Random Match Found! 🎉';
      const body = `You are now connected with ${strangerName || 'a stranger'}. Say hello!`;

      if (soundEnabledRef.current) {
        playChime('match');
      }

      pushNotification({
        id: `match_${Date.now()}`,
        type: 'match',
        title,
        body,
        senderName: strangerName || 'Stranger',
        senderAvatar: strangerAvatar || null,
        href: '/random',
        timestamp: new Date().toISOString(),
      });

      if (
        typeof document !== 'undefined' &&
        document.hidden &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          const n = new Notification(title, {
            body,
            icon: '/icon.svg',
          });
          n.onclick = () => {
            window.focus();
          };
        } catch {}
      }
    },
    [pushNotification]
  );

  // Poll DM & Event Inbox for Real-Time Notifications
  const pollInbox = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const identity = getIdentity();
    if (!identity.id) return;

    try {
      const res = await fetch('/api/inbox', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const events = Array.isArray(data.events) ? data.events : [];

      if (!inboxInitializedRef.current) {
        for (const ev of events) {
          if (ev && ev.id) seenInboxIdsRef.current.add(ev.id);
        }
        inboxInitializedRef.current = true;
        return;
      }

      const fresh = events
        .filter((ev) => ev && ev.id && !seenInboxIdsRef.current.has(ev.id))
        .reverse();

      for (const msg of fresh) {
        seenInboxIdsRef.current.add(msg.id);
        if (msg.senderId === identity.id) continue;
        if (blockedIdsRef.current.has(msg.senderId)) continue;

        const type = msg.type || 'dm';

        // Don't show DM notification if active on that conversation
        if (type === 'dm') {
          const viewingSameDm =
            pathnameRef.current === '/browse' &&
            activeDmPartnerIdRef.current === msg.senderId &&
            !document.hidden;
          if (viewingSameDm) continue;
        }

        // Don't show room mention if active in that room
        if (type === 'mention' && msg.roomId) {
          const cleanRoom = msg.roomId.replace(/^chatroom:/, '');
          const viewingSameRoom =
            pathnameRef.current === '/rooms' &&
            activeRoomIdRef.current === cleanRoom &&
            !document.hidden;
          if (viewingSameRoom) continue;
        }

        let defaultTitle = `New message from ${msg.sender || 'Someone'}`;
        if (type === 'reply') defaultTitle = `${msg.sender || 'Someone'} replied to your take`;
        else if (type === 'like') defaultTitle = `${msg.sender || 'Someone'} liked your take`;
        else if (type === 'mention') defaultTitle = `${msg.sender || 'Someone'} mentioned you`;
        else if (type === 'match') defaultTitle = 'Random Match Found! 🎉';

        pushNotification({
          id: msg.id,
          type: type,
          senderId: msg.senderId,
          senderName: msg.sender || 'Someone',
          senderAvatar: msg.senderAvatar || null,
          title: msg.title || defaultTitle,
          body: getNotificationPreview(msg.content),
          href: msg.href || (msg.senderId ? `/browse?chatWith=${encodeURIComponent(msg.senderId)}` : '/feed'),
          timestamp: msg.timestamp || new Date().toISOString(),
        });
      }
    } catch {}
  }, [pushNotification]);

  useEffect(() => {
    let active = true;
    const pingAiChannels = () => {
      fetch('/api/ai/cron?source=client', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.generatedCount > 0) {
            window.dispatchEvent(new Event('posts_changed'));
          }
        })
        .catch(() => {});
    };

    (async () => {
      await bootstrapSession();
      if (!active) return;
      sendHeartbeat();
      pollInbox();
      refreshBlocked();
      pingAiChannels();
    })();

    const presenceTimer = setInterval(() => {
      if (!document.hidden) sendHeartbeat();
    }, 6000);

    const inboxTimer = setInterval(() => {
      if (!document.hidden) pollInbox();
    }, 3000);

    const aiCronTimer = setInterval(() => {
      if (!document.hidden) pingAiChannels();
    }, 10 * 60 * 1000);

    const onVisibility = () => {
      if (!document.hidden) {
        sendHeartbeat();
        pollInbox();
      }
    };

    const onAuthChange = async () => {
      seenInboxIdsRef.current = new Set();
      inboxInitializedRef.current = false;
      await bootstrapSession();
      sendHeartbeat();
      pollInbox();
      refreshBlocked();
    };

    const onPageExit = () => {
      const id = lastPresenceIdRef.current || getIdentity().id;
      if (id) sendLeavePresence(id, true);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('auth_change', onAuthChange);
    window.addEventListener('pagehide', onPageExit);
    window.addEventListener('beforeunload', onPageExit);

    return () => {
      active = false;
      clearInterval(presenceTimer);
      clearInterval(inboxTimer);
      clearInterval(aiCronTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('auth_change', onAuthChange);
      window.removeEventListener('pagehide', onPageExit);
      window.removeEventListener('beforeunload', onPageExit);
    };
  }, [bootstrapSession, sendHeartbeat, sendLeavePresence, pollInbox, refreshBlocked]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ct_notif_sound', next ? 'on' : 'off');
      } catch {}
      if (next) playChime();
      return next;
    });
  }, []);

  const requestBrowserPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setBrowserPermission(result);
    } catch {}
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const markRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const clearSenderUnread = useCallback((senderId) => {
    if (!senderId) return;
    setNotifications((prev) =>
      prev.map((n) => (n.senderId === senderId ? { ...n, read: true } : n))
    );
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  const setActiveDmPartnerId = useCallback((partnerId) => {
    activeDmPartnerIdRef.current = partnerId || null;
  }, []);

  const setActiveRoomId = useCallback(
    (roomId) => {
      activeRoomIdRef.current = roomId || null;
      sendHeartbeat();
    },
    [sendHeartbeat]
  );

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        unreadBySenderId,
        onlineUsers,
        roomPresence,
        blockedUsers,
        blockedUserIds,
        sessionReady,
        storageMode,
        soundEnabled,
        browserPermission,
        toggleSound,
        requestBrowserPermission,
        markAllRead,
        markRead,
        clearSenderUnread,
        clearAll,
        setActiveDmPartnerId,
        setActiveRoomId,
        refreshPresence: sendHeartbeat,
        refreshBlocked,
        blockUser: blockUserAction,
        unblockUser: unblockUserAction,
        notifyMatchFound,
      }}
    >
      {children}

      {/* Floating Real-Time Notification Toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-16 left-3 right-3 sm:top-auto sm:left-auto sm:bottom-5 sm:right-5 sm:w-[320px] z-[60] flex flex-col gap-2.5 pointer-events-none">
          {toasts.map((toast) => {
            const borderCol =
              toast.type === 'reply'
                ? '#10B981'
                : toast.type === 'mention'
                ? '#F59E0B'
                : toast.type === 'match'
                ? '#06B6D4'
                : toast.type === 'like'
                ? '#F43F5E'
                : '#6366F1';

            const actionLabel =
              toast.type === 'reply'
                ? 'View take →'
                : toast.type === 'mention'
                ? 'Open room →'
                : toast.type === 'match'
                ? 'Go to match →'
                : toast.type === 'like'
                ? 'View take →'
                : 'Open chat →';

            return (
              <div
                key={toast.id}
                className="pointer-events-auto surface-card rounded-2xl p-3.5 animate-toast flex items-start gap-3 border-l-4 shadow-xl"
                style={{ borderLeftColor: borderCol }}
              >
                <UserAvatar
                  avatar={toast.senderAvatar}
                  seed={toast.senderId || toast.senderName}
                  name={toast.senderName}
                  size={36}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {toast.title}
                      </span>
                      {toast.type === 'reply' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded uppercase bg-emerald-500/20 text-emerald-300">
                          Reply
                        </span>
                      )}
                      {toast.type === 'mention' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded uppercase bg-amber-500/20 text-amber-300">
                          Mention
                        </span>
                      )}
                      {toast.type === 'match' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded uppercase bg-cyan-500/20 text-cyan-300">
                          Match
                        </span>
                      )}
                      {toast.type === 'like' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded uppercase bg-rose-500/20 text-rose-300">
                          Like
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => dismissToast(toast.id)}
                      className="text-xs p-0.5 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center flex-shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label="Dismiss notification"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <p className="text-xs line-clamp-2 mt-0.5 break-words" style={{ color: 'var(--text-secondary)' }}>
                    {toast.body}
                  </p>
                  {toast.href && (
                    <button
                      onClick={() => {
                        markRead(toast.id);
                        dismissToast(toast.id);
                        router.push(toast.href);
                      }}
                      className="mt-2 text-[11px] font-semibold hover:underline"
                      style={{ color: 'var(--accent-purple)' }}
                    >
                      {actionLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
