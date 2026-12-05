'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, MessageCircle, Send, X } from 'lucide-react';
import UserAvatar from '@/components/UserAvatar';
import AiMessageCard from '@/components/AiMessageCard';
import { requireSafetyGate } from '@/components/GlobalSafetyGate';
import { getIdentity } from '@/lib/identity';

function formatCommentTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function PostDiscussionDrawer({
  isOpen,
  onClose,
  roomId,
  parentMessage,
  parsed,
  myId,
  blockedIds = null,
  pillVotes = null,
  onVoted = null,
  onCommentCountChange,
}) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const prevCountRef = useRef(0);

  const parentId = parentMessage?.id || null;

  const fetchComments = useCallback(
    async (initial = false) => {
      if (!parentId) return;
      if (initial) setLoading(true);
      try {
        const res = await fetch(
          `/api/messages/thread?messageId=${encodeURIComponent(parentId)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.comments)) {
          setComments((prev) => {
            const pending = prev.filter(
              (c) =>
                String(c.id || '').startsWith('local_') &&
                Date.now() - new Date(c.timestamp).getTime() < 8000
            );
            return [...data.comments, ...pending];
          });
        }
      } catch {
      } finally {
        if (initial) setLoading(false);
      }
    },
    [parentId]
  );

  useEffect(() => {
    if (!isOpen || !parentId) {
      setComments([]);
      prevCountRef.current = 0;
      return;
    }

    fetchComments(true);
    const timer = setInterval(() => {
      if (!document.hidden) fetchComments(false);
    }, 2000);
    return () => clearInterval(timer);
  }, [isOpen, parentId, fetchComments]);

  useEffect(() => {
    if (comments.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: prevCountRef.current === 0 ? 'auto' : 'smooth' });
    }
    prevCountRef.current = comments.length;
  }, [comments.length]);

  if (!isOpen || !parentMessage || !parsed) return null;

  const executePostComment = async (trimmed, clearDraft = false) => {
    const identity = getIdentity();
    const optimisticId = `local_${Date.now()}_${Math.random()}`;
    if (clearDraft) setDraft('');
    setSending(true);
    setError('');

    setComments((prev) => [
      ...prev,
      {
        id: optimisticId,
        parentMessageId: parentId,
        sender: identity.name,
        senderId: identity.id,
        senderAvatar: identity.avatar,
        content: trimmed,
        timestamp: new Date().toISOString(),
      },
    ]);

    try {
      const res = await fetch('/api/messages/thread', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          messageId: parentId,
          content: trimmed,
          senderAvatar: identity.avatar,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== optimisticId));
        setError(data.error || 'Could not post comment.');
        setTimeout(() => setError(''), 4000);
      } else {
        if (data.comment) {
          setComments((prev) => prev.map((c) => (c.id === optimisticId ? data.comment : c)));
        }
        if (data.meta) {
          onCommentCountChange?.(parentId, data.meta);
        }
      }
    } catch {
      setComments((prev) => prev.filter((c) => c.id !== optimisticId));
      setError('Network error. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const postComment = (textToSend, clearDraft = false) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || !roomId || !parentId || sending) return false;
    return requireSafetyGate(() => executePostComment(trimmed, clearDraft));
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    postComment(text, true);
  };

  const visibleComments =
    blockedIds && blockedIds.size > 0
      ? comments.filter((c) => !blockedIds.has(c.senderId))
      : comments;

  const postTitle = parsed?.data?.title || 'Discussion';

  return (
    <div
      className="fixed inset-0 z-[65] flex justify-end bg-black/60 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full sm:w-[480px] md:w-[540px] h-full flex flex-col border-l shadow-2xl"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Telegram-Style Discussion Top Bar */}
        <div
          className="px-3.5 sm:px-4 py-3 border-b flex items-center justify-between gap-2 flex-shrink-0"
          style={{ background: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="btn-soft p-2 flex-shrink-0"
              aria-label="Back to channel"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <MessageCircle size={14} style={{ color: 'var(--brand-primary)' }} />
                <h2 className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {postTitle}
                </h2>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {visibleComments.length === 0
                  ? 'Discussion · Be the first to comment'
                  : `${visibleComments.length} ${visibleComments.length === 1 ? 'comment' : 'comments'}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex-shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close discussion"
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Original Post + Comments */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 py-4 space-y-4">
          {/* Pinned Original Story / Red-Blue Pill Card */}
          <div>
            <AiMessageCard
              parsed={parsed}
              messageId={parentId}
              roomId={roomId}
              pillVotes={pillVotes}
              onVoted={onVoted}
              inDiscussion={true}
              onShareChoice={(choiceText) => postComment(choiceText)}
            />
          </div>

          {/* Divider */}
          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
            <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Comments ({visibleComments.length})
            </span>
            <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
          </div>

          {loading && visibleComments.length === 0 ? (
            <div className="py-10 flex justify-center">
              <div className="spinner" />
            </div>
          ) : visibleComments.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <MessageCircle size={28} className="mx-auto opacity-40" style={{ color: 'var(--text-muted)' }} />
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                No comments yet
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {parsed.type === 'dilemma'
                  ? 'Pick Red Pill or Blue Pill above and share which side you chose!'
                  : 'Share your take on this perspective below!'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleComments.map((c, idx) => {
                const isMe = c.senderId === myId;
                return (
                  <div
                    key={c.id || idx}
                    className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                  >
                    <div
                      className={`flex items-start gap-2 max-w-[88%] ${
                        isMe ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {!isMe && (
                        <UserAvatar
                          avatar={c.senderAvatar}
                          seed={c.senderId || c.sender}
                          name={c.sender}
                          size={28}
                          className="mt-0.5"
                        />
                      )}
                      <div className={`flex flex-col gap-1 ${isMe ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`px-3.5 py-2 text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap ${
                            isMe ? 'bubble-mine' : 'bubble-other'
                          }`}
                        >
                          {c.content}
                        </div>
                        <div className="flex items-center gap-1.5 px-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {!isMe && <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>{c.sender}</span>}
                          <span>{formatCommentTime(c.timestamp)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Bottom Comment Input */}
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t flex-shrink-0 space-y-2"
          style={{
            background: 'var(--bg-panel)',
            borderColor: 'var(--border-subtle)',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
          }}
        >
          {error && (
            <div className="px-3 py-1.5 rounded-xl text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20">
              {error}
            </div>
          )}
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-2xl border"
            style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1000}
              placeholder="Write a comment..."
              className="flex-1 bg-transparent outline-none text-base sm:text-sm"
              style={{ color: 'var(--text-primary)' }}
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="btn-indigo px-3 py-1.5 text-xs inline-flex items-center gap-1.5 flex-shrink-0 disabled:opacity-45"
            >
              <Send size={13} />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
