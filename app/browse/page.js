'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import WorkspaceShell from '@/components/WorkspaceShell';
import ChatBox from '@/components/ChatBox';
import UserList from '@/components/UserList';
import UserAvatar from '@/components/UserAvatar';
import ReportModal from '@/components/ReportModal';
import { requireSafetyGate } from '@/components/GlobalSafetyGate';
import { useNotifications } from '@/components/NotificationProvider';
import { getIdentity, getDmRoomId } from '@/lib/identity';
import { MessageSquare, Flag, Ban, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default function BrowsePage() {
  const {
    onlineUsers,
    unreadBySenderId,
    clearSenderUnread,
    setActiveDmPartnerId,
    blockedUserIds,
    blockUser,
  } = useNotifications();
  const [activeUserId, setActiveUserId] = useState(null);
  const [activeUserSnapshot, setActiveUserSnapshot] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sendError, setSendError] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [myId, setMyId] = useState('');
  const [myIdentity, setMyIdentity] = useState({ id: '', name: 'Anon', isAnon: true });
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    setActiveDmPartnerId(activeUserId);
    if (activeUserId) clearSenderUnread(activeUserId);
    return () => setActiveDmPartnerId(null);
  }, [activeUserId, setActiveDmPartnerId, clearSenderUnread]);

  useEffect(() => {
    const syncIdentity = () => {
      const identity = getIdentity();
      setMyId(identity.id);
      setMyIdentity(identity);
    };
    syncIdentity();

    window.addEventListener('auth_change', syncIdentity);
    return () => {
      window.removeEventListener('auth_change', syncIdentity);
    };
  }, []);

  // Only show people who are currently online and not blocked (both anonymous visitors & registered accounts)
  const onlineDirectory = useMemo(() => {
    const byId = new Map();
    for (const u of onlineUsers) {
      if (!u || !u.id || blockedUserIds.has(u.id)) continue;
      byId.set(u.id, {
        id: u.id,
        name: u.name,
        avatar: u.avatar || null,
        isAnon: Boolean(u.isAnon),
        online: true,
      });
    }
    return Array.from(byId.values());
  }, [onlineUsers, blockedUserIds]);

  const activeUser = useMemo(() => {
    if (!activeUserId) return null;
    const liveMatch = onlineDirectory.find((u) => u.id === activeUserId);
    if (liveMatch) return liveMatch;
    if (activeUserSnapshot && activeUserSnapshot.id === activeUserId) {
      return { ...activeUserSnapshot, online: false };
    }
    return null;
  }, [onlineDirectory, activeUserId, activeUserSnapshot]);

  const pollMessages = useCallback(async (partnerId, initial = false) => {
    const identity = getIdentity();
    if (!partnerId || !identity.id) return;
    const roomId = getDmRoomId(identity.id, partnerId);
    if (initial) setLoadingHistory(true);
    try {
      const res = await fetch(
        `/api/messages?roomId=${encodeURIComponent(roomId)}&myId=${encodeURIComponent(identity.id)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.messages)) {
        setMessages((prev) => {
          const pendingLocals = prev.filter(
            (m) =>
              String(m.id || '').startsWith('local_') &&
              Date.now() - new Date(m.timestamp).getTime() < 8000
          );
          return [...data.messages, ...pendingLocals];
        });
      }
      setIsPartnerTyping(Array.isArray(data.typingUsers) && data.typingUsers.length > 0);
    } catch {
    } finally {
      if (initial) setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (!activeUserId) {
      setMessages([]);
      setIsPartnerTyping(false);
      return;
    }

    pollMessages(activeUserId, true);
    const timer = setInterval(() => {
      if (!document.hidden) pollMessages(activeUserId, false);
    }, 1500);

    return () => clearInterval(timer);
  }, [activeUserId, pollMessages]);

  const handleChatWith = useCallback((user) => {
    setActiveUserId(user.id);
    setActiveUserSnapshot(user);
    clearSenderUnread(user.id);
  }, [clearSenderUnread]);

  // Auto-open DM when navigated from /feed?chatWith=<userId> or Notification toast
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current || typeof window === 'undefined' || onlineDirectory.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('chatWith');
    if (!targetId) return;
    const match = onlineDirectory.find((u) => u.id === targetId && u.id !== myId);
    if (match) {
      autoOpenedRef.current = true;
      handleChatWith(match);
    }
  }, [onlineDirectory, myId, handleChatWith]);

  const executeSend = async (content) => {
    if (!activeUser) return;
    const identity = getIdentity();
    const roomId = getDmRoomId(identity.id, activeUser.id);
    const optimisticId = `local_${Date.now()}_${Math.random()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: optimisticId,
        content,
        sender: identity.name,
        senderId: identity.id,
        senderAvatar: identity.avatar,
        timestamp: new Date().toISOString(),
      },
    ]);

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          recipientId: activeUser.id,
          content,
          sender: identity.name,
          senderId: identity.id,
          senderAvatar: identity.avatar,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSendError('');
        if (data.message) {
          setMessages((prev) =>
            prev.map((m) => (m.id === optimisticId ? data.message : m))
          );
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setSendError(errData.error || 'Message could not be sent.');
        setTimeout(() => setSendError(''), 4000);
      }
    } catch (err) {
      console.error('Failed to send DM:', err);
    }
  };

  const handleSend = (content) => {
    if (!activeUser) return;
    requireSafetyGate(() => executeSend(content));
  };

  const handleTyping = (isTyping) => {
    if (!activeUser) return;
    const identity = getIdentity();
    const roomId = getDmRoomId(identity.id, activeUser.id);
    fetch('/api/typing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId,
        userId: identity.id,
        userName: identity.name,
        isTyping,
      }),
    }).catch(() => {});
  };

  return (
    <WorkspaceShell
      sectionLabel="Messages"
      pageLabel={activeUser ? `Chat with ${activeUser.name}` : 'Direct Chat'}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search people..."
      showMobileBottomNav={!activeUser}
    >
      <div className="h-full flex overflow-hidden">
        {/* Column 2: Middle Directory & DMs */}
        <div
          className={`${activeUser ? 'hidden md:block' : 'block'} w-full md:w-[270px] flex-shrink-0 border-r h-full`}
          style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-panel)' }}
        >
          <UserList
            users={onlineDirectory}
            onChat={handleChatWith}
            activeUserId={activeUser?.id}
            myId={myId}
            unreadCounts={unreadBySenderId}
            filter={filter}
            onFilterChange={setFilter}
            search={search}
          />
        </div>

        {/* Column 3: Main Chat Window (edge-to-edge on mobile for max typing space) */}
        <div
          className={`${activeUser ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0 h-full p-0 sm:p-6`}
          style={{ background: 'var(--bg-app)' }}
        >
          {activeUser ? (
            <>
              <div
                className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-0 sm:py-0 sm:mb-4 border-b sm:border-b-0 flex-shrink-0"
                style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    onClick={() => {
                      setActiveUserId(null);
                      setActiveUserSnapshot(null);
                    }}
                    className="md:hidden btn-soft p-2 flex-shrink-0"
                    aria-label="Back to people"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>
                  <UserAvatar
                    avatar={activeUser.avatar}
                    seed={activeUser.id}
                    name={activeUser.name}
                    size={36}
                    online={activeUser.online}
                  />
                  <div className="min-w-0">
                    <h1 className="text-sm sm:text-xl font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {activeUser.name}
                    </h1>
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className={activeUser.online ? 'online-dot' : 'offline-dot'} />
                      <span className="truncate">
                        {activeUser.online ? 'Online' : 'Offline'} · {activeUser.isAnon ? 'Anon' : 'Account'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setReportTarget({
                        id: activeUser.id,
                        name: activeUser.name,
                        contextId: getDmRoomId(myId, activeUser.id),
                      })
                    }
                    className="btn-soft p-2 text-xs inline-flex items-center gap-1"
                    title={`Report ${activeUser.name}`}
                    aria-label={`Report ${activeUser.name}`}
                  >
                    <Flag size={14} />
                    <span className="hidden sm:inline">Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await blockUser(activeUser.id, activeUser.name);
                      if (ok) {
                        setActiveUserId(null);
                        setActiveUserSnapshot(null);
                      }
                    }}
                    className="btn-danger-soft p-2 text-xs inline-flex items-center gap-1"
                    title={`Block ${activeUser.name}`}
                    aria-label={`Block ${activeUser.name}`}
                  >
                    <Ban size={14} />
                    <span className="hidden sm:inline">Block</span>
                  </button>
                </div>
              </div>

              {/* Guest Retention Nudge Banner */}
              {myIdentity.isAnon && (
                <div
                  className="mx-3 my-2 sm:mx-0 sm:mb-3 p-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs flex-shrink-0 animate-fadeIn"
                  style={{
                    background: 'rgba(99, 102, 241, 0.08)',
                    borderColor: 'rgba(99, 102, 241, 0.25)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle size={15} className="text-indigo-400 flex-shrink-0" />
                    <span className="truncate text-[11px] sm:text-xs">
                      You are chatting as <strong>{myIdentity.name}</strong>. Chats are lost when you close this window.
                    </span>
                  </div>
                  <Link href="/signup" className="flex-shrink-0">
                    <span className="font-semibold text-indigo-400 hover:text-indigo-300 underline text-[11px] sm:text-xs whitespace-nowrap">
                      Save My Chats →
                    </span>
                  </Link>
                </div>
              )}

              <div
                className="flex-1 min-h-0 sm:rounded-2xl sm:border overflow-hidden"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                {loadingHistory && messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="spinner"></div>
                  </div>
                ) : (
                  <ChatBox
                    messages={messages}
                    onSend={handleSend}
                    onTyping={handleTyping}
                    isPartnerTyping={isPartnerTyping}
                    partnerName={activeUser.name}
                    partnerAvatar={activeUser.avatar}
                    myId={myId}
                    blockedIds={blockedUserIds}
                    errorBanner={sendError}
                    placeholder={`Message ${activeUser.name}`}
                  />
                )}
              </div>
            </>
          ) : (
            <div
              className="flex-1 rounded-2xl border flex flex-col items-center justify-center text-center px-8"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
                style={{ background: 'var(--bg-elevated)', color: 'var(--brand-primary)' }}
              >
                <MessageSquare size={30} />
              </div>
              <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                Select someone to chat
              </h2>
              <p className="text-xs sm:text-sm max-w-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Only people who are currently online appear here — anonymous or signed in. Pick anyone online to start a private conversation.
              </p>
            </div>
          )}
        </div>
      </div>
      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetId={reportTarget?.id}
        targetName={reportTarget?.name}
        contextType="dm"
        contextId={reportTarget?.contextId}
        onBlocked={() => {
          setActiveUserId(null);
          setActiveUserSnapshot(null);
        }}
      />
    </WorkspaceShell>
  );
}
