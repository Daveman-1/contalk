'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import WorkspaceShell from '@/components/WorkspaceShell';
import ChatBox from '@/components/ChatBox';
import UserAvatar from '@/components/UserAvatar';
import { useNotifications } from '@/components/NotificationProvider';
import { getIdentity } from '@/lib/identity';
import { Shuffle, UserMinus, ShieldCheck, Flag, Ban } from 'lucide-react';
import VerificationModal, { isSafetyVerified } from '@/components/VerificationModal';
import ReportModal from '@/components/ReportModal';

function GenderIcon({ gender, size = 15 }) {
  if (gender === 'female') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="9" r="5" />
        <path d="M12 14v7M9 18h6" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="14" r="5" />
      <path d="M19 5l-5.4 5.4M19 5h-5M19 5v5" />
    </svg>
  );
}

const STATES = {
  IDLE: 'idle',
  SEARCHING: 'searching',
  CHATTING: 'chatting',
  DISCONNECTED: 'disconnected',
};

const CATEGORIES = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
];

export default function RandomChatPage() {
  const { onlineUsers, blockUser, notifyMatchFound } = useNotifications();
  const [chatState, setChatState] = useState(STATES.IDLE);
  const [messages, setMessages] = useState([]);
  const [sendError, setSendError] = useState('');
  const [strangerId, setStrangerId] = useState(null);
  const [strangerName, setStrangerName] = useState('Stranger');
  const [strangerIsAnon, setStrangerIsAnon] = useState(true);
  const [strangerGender, setStrangerGender] = useState('male');
  const [strangerAvatar, setStrangerAvatar] = useState(null);
  const [isStrangerTyping, setIsStrangerTyping] = useState(false);
  const [queueCounts, setQueueCounts] = useState({ male: 0, female: 0 });
  const [reportOpen, setReportOpen] = useState(false);

  const [myGender, setMyGender] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [myId, setMyId] = useState('');
  const [myName, setMyName] = useState('Anonymous');
  // Fresh reCAPTCHA token obtained from the VerificationModal. Sent to the
  // backend so POST /api/random (action: 'join') can verify it server-side.
  const [captchaToken, setCaptchaToken] = useState('');
  const [showVerificationModal, setShowVerificationModal] = useState(false);

  const roomIdRef = useRef(null);
  const chatStateRef = useRef(STATES.IDLE);

  useEffect(() => {
    chatStateRef.current = chatState;
  }, [chatState]);

  useEffect(() => {
    try {
      const savedGender = localStorage.getItem('ct_gender');
      const savedTarget = localStorage.getItem('ct_looking_for');
      if (savedGender === 'male' || savedGender === 'female') setMyGender(savedGender);
      if (savedTarget === 'male' || savedTarget === 'female') setLookingFor(savedTarget);
    } catch {}
  }, []);

  const updateMyGender = (g) => {
    setMyGender(g);
    setCategoryError('');
    try {
      localStorage.setItem('ct_gender', g);
    } catch {}
  };

  const updateLookingFor = (g) => {
    setLookingFor(g);
    setCategoryError('');
    try {
      localStorage.setItem('ct_looking_for', g);
    } catch {}
  };

  const applyServerSession = useCallback((data) => {
    if (!data) return;
    if (data.queueCounts) {
      setQueueCounts({
        male: Number(data.queueCounts.male) || 0,
        female: Number(data.queueCounts.female) || 0,
      });
    }

    const session = data.session;
    if (!session) return;

    if (session.status === 'matched' && session.roomId) {
      if (chatStateRef.current === STATES.SEARCHING) {
        notifyMatchFound?.({
          strangerName: session.stranger || 'Stranger',
          strangerAvatar: session.strangerAvatar || null,
        });
      }
      roomIdRef.current = session.roomId;
      setStrangerId(session.partnerId || null);
      setStrangerName(session.stranger || 'Stranger');
      setStrangerIsAnon(session.strangerIsAnon !== false);
      setStrangerAvatar(session.strangerAvatar || null);
      setStrangerGender(session.strangerGender === 'female' ? 'female' : 'male');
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
      setIsStrangerTyping(Boolean(data.isPartnerTyping));
      setChatState(STATES.CHATTING);
    } else if (session.status === 'waiting') {
      roomIdRef.current = null;
      setIsStrangerTyping(false);
      setChatState(STATES.SEARCHING);
    } else if (session.status === 'disconnected') {
      roomIdRef.current = null;
      setIsStrangerTyping(false);
      setChatState(STATES.DISCONNECTED);
    }
  }, []);

  const pollStatus = useCallback(async () => {
    const identity = getIdentity();
    if (!identity.id) return;
    try {
      const res = await fetch(`/api/random?userId=${encodeURIComponent(identity.id)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      // Only update state machine if we're actively searching/chatting, or just update queueCounts when idle
      if (chatStateRef.current === STATES.IDLE || chatStateRef.current === STATES.DISCONNECTED) {
        if (data.queueCounts) {
          setQueueCounts({
            male: Number(data.queueCounts.male) || 0,
            female: Number(data.queueCounts.female) || 0,
          });
        }
        return;
      }
      applyServerSession(data);
    } catch {}
  }, [applyServerSession]);

  useEffect(() => {
    const syncIdentity = () => {
      const id = getIdentity();
      setMyId(id.id);
      setMyName(id.name);
    };
    syncIdentity();
    pollStatus();

    const intervalMs =
      chatState === STATES.SEARCHING || chatState === STATES.CHATTING ? 1400 : 5000;

    const timer = setInterval(() => {
      if (!document.hidden) pollStatus();
    }, intervalMs);

    window.addEventListener('auth_change', syncIdentity);
    return () => {
      clearInterval(timer);
      window.removeEventListener('auth_change', syncIdentity);
    };
  }, [chatState, pollStatus]);

  // Clean up queue/match when navigating away
  useEffect(() => {
    const leaveQuietly = () => {
      const id = getIdentity();
      if (!id.id) return;
      if (chatStateRef.current === STATES.SEARCHING || chatStateRef.current === STATES.CHATTING) {
        navigator.sendBeacon?.(
          '/api/random',
          new Blob([JSON.stringify({ action: 'leave', userId: id.id })], { type: 'application/json' })
        );
      }
    };
    window.addEventListener('beforeunload', leaveQuietly);
    return () => {
      window.removeEventListener('beforeunload', leaveQuietly);
      leaveQuietly();
    };
  }, []);

  const performJoin = async (token) => {
    const identity = getIdentity();
    setMessages([]);
    setIsStrangerTyping(false);
    setChatState(STATES.SEARCHING);
    try {
      const res = await fetch('/api/random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          userId: identity.id,
          name: identity.name,
          isAnon: identity.isAnon,
          avatar: identity.avatar,
          gender: myGender,
          lookingFor,
          captchaToken: token,
        }),
      });
      if (res.ok) {
        setCaptchaToken(''); // reCAPTCHA tokens are single-use
        setSendError('');
        applyServerSession(await res.json());
      } else {
        const errData = await res.json().catch(() => ({}));
        setSendError(errData.error || 'Could not join the queue.');
        setTimeout(() => setSendError(''), 4000);
        // A failed server check means the token is stale; clear it so the
        // next attempt re-prompts the verification modal.
        setCaptchaToken('');
      }
    } catch {}
  };

  const handleStart = async () => {
    if (!myGender || !lookingFor) {
      setCategoryError('Please select both "I am" and "Match me with" to start.');
      return;
    }
    // Require a fresh reCAPTCHA token before entering the matchmaking queue.
    // If the user isn't verified (or has no usable token yet), open the modal.
    if (!isSafetyVerified() || !captchaToken) {
      setShowVerificationModal(true);
      return;
    }
    await performJoin(captchaToken);
  };

  const handleSkip = async () => {
    const identity = getIdentity();
    setMessages([]);
    setIsStrangerTyping(false);
    roomIdRef.current = null;
    setChatState(STATES.SEARCHING);
    try {
      const res = await fetch('/api/random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'skip',
          requeue: true,
          userId: identity.id,
          name: identity.name,
          isAnon: identity.isAnon,
          avatar: identity.avatar,
          gender: myGender,
          lookingFor,
        }),
      });
      if (res.ok) applyServerSession(await res.json());
    } catch {}
  };

  const handleStop = async () => {
    const identity = getIdentity();
    setMessages([]);
    setIsStrangerTyping(false);
    roomIdRef.current = null;
    setChatState(STATES.IDLE);
    try {
      await fetch('/api/random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', userId: identity.id }),
      });
    } catch {}
  };

  const handleSend = async (content) => {
    if (!roomIdRef.current) return;
    const identity = getIdentity();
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
      const res = await fetch('/api/random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'message',
          roomId: roomIdRef.current,
          userId: identity.id,
          sender: identity.name,
          senderAvatar: identity.avatar,
          content,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSendError('');
        if (data.message) {
          setMessages((prev) => prev.map((m) => (m.id === optimisticId ? data.message : m)));
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setSendError(errData.error || 'Message could not be sent.');
        setTimeout(() => setSendError(''), 4000);
      }
    } catch {}
  };

  const handleTyping = (isTyping) => {
    if (!roomIdRef.current) return;
    const identity = getIdentity();
    fetch('/api/random', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'typing',
        roomId: roomIdRef.current,
        userId: identity.id,
        sender: identity.name,
        isTyping,
      }),
    }).catch(() => {});
  };

  const genderLabel = (g) => (g === 'female' ? 'Female' : 'Male');

  return (
    <WorkspaceShell
      sectionLabel="Random Chat"
      pageLabel={
        chatState === STATES.CHATTING
          ? `Chat with ${strangerName} (${genderLabel(strangerGender)})`
          : 'Male & Female Match'
      }
      showMobileBottomNav={chatState !== STATES.CHATTING}
    >
      <div className="h-full flex flex-col p-0 sm:p-6 overflow-y-auto" style={{ background: 'var(--bg-app)' }}>
        {chatState === STATES.CHATTING ? (
          <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto min-h-0">
            <div
              className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-0 sm:py-0 sm:mb-4 border-b sm:border-b-0 flex-shrink-0"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <UserAvatar avatar={strangerAvatar} seed={strangerName} name={strangerName} size={36} online={true} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <h1 className="text-sm sm:text-xl font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {strangerName}
                    </h1>
                    <span
                      className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                      style={{
                        background: strangerGender === 'female' ? 'rgba(236, 72, 153, 0.16)' : 'rgba(99, 102, 241, 0.2)',
                        color: strangerGender === 'female' ? '#F472B6' : '#818CF8',
                      }}
                    >
                      <GenderIcon gender={strangerGender} size={12} />
                      <span className="hidden sm:inline">{genderLabel(strangerGender)}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span className="online-dot"></span>
                    <span className="truncate">{strangerIsAnon ? 'Anon' : 'Account'} · Connected</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                {strangerId && (
                  <>
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="btn-soft p-2 text-xs"
                      title={`Report ${strangerName}`}
                      aria-label={`Report ${strangerName}`}
                    >
                      <Flag size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await blockUser(strangerId, strangerName);
                        handleStop();
                      }}
                      className="btn-danger-soft p-2 text-xs"
                      title={`Block ${strangerName} and end chat`}
                      aria-label={`Block ${strangerName}`}
                    >
                      <Ban size={14} />
                    </button>
                  </>
                )}
                <button onClick={handleSkip} className="btn-cta text-xs sm:text-sm py-1.5 sm:py-2 px-3 sm:px-4">
                  Skip →
                </button>
                <button onClick={handleStop} className="btn-danger-soft text-xs sm:text-sm py-1.5 sm:py-2 px-2.5 sm:px-3">
                  End
                </button>
              </div>
            </div>

            <div
              className="flex-1 min-h-0 sm:rounded-2xl sm:border overflow-hidden"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <ChatBox
                messages={messages}
                onSend={handleSend}
                onTyping={handleTyping}
                isPartnerTyping={isStrangerTyping}
                partnerName={strangerName}
                partnerAvatar={strangerAvatar}
                myId={myId}
                errorBanner={sendError}
                placeholder={`Message ${strangerName}`}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-4 sm:p-0">
            <div className="surface-card rounded-2xl p-7 sm:p-10 w-full max-w-lg text-center animate-fadeIn">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs mb-5"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                <span className="online-dot"></span>
                <span>
                  {onlineUsers.length > 0 || queueCounts.male > 0 || queueCounts.female > 0
                    ? `${Math.max(onlineUsers.length, 1)} online · ${queueCounts.male} Male / ${queueCounts.female} Female waiting`
                    : 'Live matchmaking ready · Be the first in queue'}
                </span>
              </div>

              {chatState === STATES.IDLE && (
                <>
                  <div className="w-16 h-16 rounded-2xl card-grad-indigo mx-auto mb-5 flex items-center justify-center text-white">
                    <Shuffle size={28} />
                  </div>
                  <h1 className="text-2xl font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                    Random Chat
                  </h1>
                  <p className="text-xs sm:text-sm mb-7" style={{ color: 'var(--text-muted)' }}>
                    Choose your category and who you want to match with as{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>{myName || 'Anonymous'}</strong>.
                  </p>

                  <div className="space-y-5 text-left mb-8">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                        I am
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {CATEGORIES.map((cat) => {
                          const selected = myGender === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => updateMyGender(cat.id)}
                              className="py-3 px-4 rounded-xl border font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                              style={{
                                background: selected ? (cat.id === 'male' ? '#6366F1' : '#EC4899') : 'var(--bg-elevated)',
                                color: selected ? '#ffffff' : 'var(--text-primary)',
                                borderColor: selected ? (cat.id === 'male' ? '#6366F1' : '#EC4899') : 'var(--border-subtle)',
                              }}
                            >
                              <GenderIcon gender={cat.id} size={16} />
                              <span>{cat.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                        Match me with
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {CATEGORIES.map((cat) => {
                          const selected = lookingFor === cat.id;
                          const waitingInCat = cat.id === 'male' ? queueCounts.male : queueCounts.female;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => updateLookingFor(cat.id)}
                              className="py-3 px-4 rounded-xl border font-semibold text-sm flex flex-col items-center justify-center gap-0.5 transition-all"
                              style={{
                                background: selected ? (cat.id === 'male' ? '#6366F1' : '#EC4899') : 'var(--bg-elevated)',
                                color: selected ? '#ffffff' : 'var(--text-primary)',
                                borderColor: selected ? (cat.id === 'male' ? '#6366F1' : '#EC4899') : 'var(--border-subtle)',
                              }}
                            >
                              <span className="flex items-center gap-1.5">
                                <GenderIcon gender={cat.id} size={15} />
                                <span>{cat.label}</span>
                              </span>
                              <span className="text-[11px] opacity-80 font-normal">
                                {waitingInCat > 0 ? `${waitingInCat} waiting` : 'Be the first'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {categoryError && (
                    <p className="text-xs text-rose-400 mb-3">{categoryError}</p>
                  )}

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-3">
                    <ShieldCheck size={14} className="text-[#2EE6C5]" />
                    <span>
                      18+ Self-Confirmed · Mutual Consent ·{' '}
                      <Link href="/guidelines" className="underline hover:text-[var(--text-primary)]">
                        Guidelines
                      </Link>
                    </span>
                  </div>

                  <button
                    onClick={handleStart}
                    disabled={!myGender || !lookingFor}
                    className="btn-cta w-full py-3.5 text-sm sm:text-base"
                  >
                    {myGender && lookingFor
                      ? `Start Chat with ${genderLabel(lookingFor)} →`
                      : 'Select your options to start'}
                  </button>
                </>
              )}

              {chatState === STATES.SEARCHING && (
                <>
                  <div className="spinner mx-auto mb-6"></div>
                  <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                    Finding a {genderLabel(lookingFor)} stranger...
                  </h2>
                  <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
                    You are queued as <strong>{genderLabel(myGender)}</strong> looking for{' '}
                    <strong>{genderLabel(lookingFor)}</strong>
                  </p>
                  <button onClick={handleStop} className="btn-soft px-6 py-2.5 text-sm">
                    Cancel &amp; Change Category
                  </button>
                </>
              )}

              {chatState === STATES.DISCONNECTED && (
                <>
                  <div
                    className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center"
                    style={{ background: 'rgba(99, 102, 241, 0.14)', color: 'var(--brand-primary)' }}
                  >
                    <UserMinus size={28} />
                  </div>
                  <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                    Stranger disconnected
                  </h2>
                  <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
                    Ready to match with another <strong>{genderLabel(lookingFor)}</strong> stranger?
                  </p>
                  <div className="flex gap-3 justify-center">
                    <button onClick={handleStart} className="btn-cta px-6 py-2.5 text-sm">
                      Next {genderLabel(lookingFor)} →
                    </button>
                    <button onClick={() => setChatState(STATES.IDLE)} className="btn-soft px-5 py-2.5 text-sm">
                      Change Category
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <VerificationModal
        isOpen={showVerificationModal}
        onClose={() => setShowVerificationModal(false)}
        onComplete={(token) => {
          setShowVerificationModal(false);
          setCaptchaToken(token);
          handleStart();
        }}
      />
      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetId={strangerId}
        targetName={strangerName}
        contextType="random"
        contextId={roomIdRef.current}
        onBlocked={() => handleStop()}
      />
    </WorkspaceShell>
  );
}
