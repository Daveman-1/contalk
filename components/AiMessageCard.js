'use client';

import { useEffect, useState } from 'react';
import { Sparkles, BookOpen, Film, Tv, Send, MessageCircle, ChevronRight, BarChart3 } from 'lucide-react';
import UserAvatar from '@/components/UserAvatar';

export function parseAiMessage(content) {
  const str = String(content || '');
  if (str.startsWith('[ai_story]')) {
    try {
      const data = JSON.parse(str.slice('[ai_story]'.length));
      if (data && typeof data === 'object') return { type: 'story', data };
    } catch {}
  }
  if (str.startsWith('[ai_dilemma]')) {
    try {
      const data = JSON.parse(str.slice('[ai_dilemma]'.length));
      if (data && typeof data === 'object') return { type: 'dilemma', data };
    } catch {}
  }
  if (str.startsWith('[ai_post]')) {
    try {
      const data = JSON.parse(str.slice('[ai_post]'.length));
      if (data && typeof data === 'object') return { type: 'post', data };
    } catch {}
  }
  return null;
}

function TelegramDiscussBar({ threadCount = 0, threadAvatars = [], onOpenDiscussion }) {
  if (!onOpenDiscussion) return null;

  const label =
    threadCount === 0
      ? 'Leave a comment · Discuss'
      : threadCount === 1
        ? '1 comment · Discuss'
        : `${threadCount} comments · Discuss`;

  return (
    <button
      type="button"
      onClick={onOpenDiscussion}
      className="w-full mt-1 pt-2.5 border-t flex items-center justify-between gap-2 text-left group transition-colors"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center gap-2 min-w-0">
        {threadAvatars.length > 0 ? (
          <div className="flex items-center -space-x-1.5 flex-shrink-0">
            {threadAvatars.slice(0, 3).map((av, idx) => (
              <div
                key={av.id || idx}
                className="rounded-full ring-2"
                style={{ '--tw-ring-color': 'var(--bg-elevated)' }}
              >
                <UserAvatar avatar={av.avatar} seed={av.id || av.name} name={av.name} size={20} />
              </div>
            ))}
          </div>
        ) : (
          <MessageCircle size={15} style={{ color: 'var(--brand-primary)' }} />
        )}
        <span
          className="text-xs font-semibold truncate group-hover:underline"
          style={{ color: 'var(--brand-primary)' }}
        >
          {label}
        </span>
      </div>
      <ChevronRight
        size={16}
        className="flex-shrink-0 transition-transform group-hover:translate-x-0.5"
        style={{ color: 'var(--brand-primary)' }}
      />
    </button>
  );
}

export default function AiMessageCard({
  parsed,
  messageId = null,
  roomId = null,
  pillVotes = null,
  onVoted = null,
  onShareChoice,
  threadCount = 0,
  threadAvatars = [],
  onOpenDiscussion = null,
  inDiscussion = false,
}) {
  const [selectedPill, setSelectedPill] = useState(null); // null | 'red' | 'blue'
  const [sharedChoice, setSharedChoice] = useState(false);
  const [optimisticVotes, setOptimisticVotes] = useState(null);

  useEffect(() => {
    setOptimisticVotes(null);
    setSharedChoice(false);
    if (!messageId || typeof window === 'undefined') {
      setSelectedPill(null);
      return;
    }
    try {
      const saved = localStorage.getItem(`ct_pill_choice_${messageId}`);
      setSelectedPill(saved === 'red' || saved === 'blue' ? saved : null);
    } catch {
      setSelectedPill(null);
    }
  }, [messageId]);

  useEffect(() => {
    if (!messageId || typeof window === 'undefined') return;
    const onChoiceChanged = (e) => {
      if (e.detail?.messageId === messageId) {
        setSelectedPill(e.detail.choice);
        setSharedChoice(false);
      }
    };
    window.addEventListener('ct_pill_choice_changed', onChoiceChanged);
    return () => window.removeEventListener('ct_pill_choice_changed', onChoiceChanged);
  }, [messageId]);

  if (!parsed) return null;

  if (parsed.type === 'story') {
    const { title, originalStory, perspectiveOf, fullStory } = parsed.data;
    return (
      <div
        className="rounded-2xl border p-4 sm:p-5 max-w-[560px] w-full shadow-md space-y-3"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'rgba(140, 123, 255, 0.35)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
            style={{ background: 'rgba(140, 123, 255, 0.16)', color: 'var(--brand-primary)' }}
          >
            <BookOpen size={11} />
            Perspective Story · AI
          </span>
          {originalStory && (
            <span
              className="text-[11px] font-medium px-2 py-0.5 rounded-full"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
            >
              Original: {originalStory}
            </span>
          )}
        </div>

        <div>
          <h3 className="text-base sm:text-lg font-extrabold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {title}
          </h3>
          {perspectiveOf && (
            <p className="text-xs font-semibold mt-1" style={{ color: 'var(--brand-mint)' }}>
              Told from the perspective of: {perspectiveOf}
            </p>
          )}
        </div>

        <div
          className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words space-y-2 pt-2 border-t"
          style={{ color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
        >
          {fullStory}
        </div>

        {!inDiscussion && (
          <TelegramDiscussBar
            threadCount={threadCount}
            threadAvatars={threadAvatars}
            onOpenDiscussion={onOpenDiscussion}
          />
        )}
      </div>
    );
  }

  if (parsed.type === 'dilemma') {
    const { category, title, context, scenario, redPill, bluePill, question } = parsed.data;
    const activeChoice = selectedPill === 'red' ? redPill : selectedPill === 'blue' ? bluePill : null;
    const isAnime = String(category || '').toLowerCase().includes('anime');

    const baseRed = Number(pillVotes?.red) || 0;
    const baseBlue = Number(pillVotes?.blue) || 0;
    const displayVotes = optimisticVotes || { red: baseRed, blue: baseBlue };
    const redCount = Number(displayVotes.red) || 0;
    const blueCount = Number(displayVotes.blue) || 0;
    const totalVotes = redCount + blueCount;
    const redPct = totalVotes > 0 ? Math.round((redCount / totalVotes) * 100) : 50;
    const bluePct = totalVotes > 0 ? 100 - redPct : 50;

    const handlePickPill = async (choice) => {
      const prevChoice = selectedPill;
      setSelectedPill(choice);
      setSharedChoice(false);

      if (messageId && typeof window !== 'undefined') {
        try {
          localStorage.setItem(`ct_pill_choice_${messageId}`, choice);
          window.dispatchEvent(
            new CustomEvent('ct_pill_choice_changed', { detail: { messageId, choice } })
          );
        } catch {}
      }

      if (prevChoice === choice) return;

      // Optimistic live vote update
      let nextRed = Number(displayVotes.red) || 0;
      let nextBlue = Number(displayVotes.blue) || 0;
      if (prevChoice === 'red') nextRed = Math.max(0, nextRed - 1);
      if (prevChoice === 'blue') nextBlue = Math.max(0, nextBlue - 1);
      if (choice === 'red') nextRed += 1;
      if (choice === 'blue') nextBlue += 1;
      const optimistic = { red: nextRed, blue: nextBlue };
      if (messageId && onVoted) {
        onVoted(messageId, optimistic);
      } else {
        setOptimisticVotes(optimistic);
      }

      if (!roomId || !messageId) return;

      try {
        const res = await fetch('/api/ai/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomId, messageId, choice }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.votes) {
            if (onVoted) {
              setOptimisticVotes(null);
              onVoted(messageId, data.votes);
            } else {
              setOptimisticVotes(data.votes);
            }
          }
        }
      } catch {}
    };

    const handleShare = () => {
      if (!selectedPill || !activeChoice || !onShareChoice || sharedChoice) return;
      const pillEmoji = selectedPill === 'red' ? '🔴 Red Pill' : '🔵 Blue Pill';
      const result = onShareChoice(`I chose the ${pillEmoji} on "${title}": ${activeChoice.label}`);
      if (result !== false) {
        setSharedChoice(true);
      }
    };

    return (
      <div
        className="rounded-2xl border p-4 sm:p-5 max-w-[560px] w-full shadow-md space-y-3.5"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'rgba(46, 230, 197, 0.3)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
            style={{
              background: isAnime ? 'rgba(236, 72, 153, 0.15)' : 'rgba(46, 230, 197, 0.14)',
              color: isAnime ? '#F472B6' : 'var(--brand-mint)',
            }}
          >
            {isAnime ? <Tv size={11} /> : <Film size={11} />}
            {category || 'Movie / Anime Choice'} · AI
          </span>
          {context && (
            <span
              className="text-[11px] font-medium px-2 py-0.5 rounded-full"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
            >
              {context}
            </span>
          )}
        </div>

        <div>
          <h3 className="text-base sm:text-lg font-extrabold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {title}
          </h3>
          <p className="text-xs sm:text-sm leading-relaxed mt-1.5 whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>
            {scenario}
          </p>
        </div>

        {/* Interactive Red Pill / Blue Pill Choice Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => handlePickPill('red')}
            className="text-left p-3 rounded-xl border transition-all"
            style={{
              background:
                selectedPill === 'red'
                  ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.28), rgba(185, 28, 28, 0.2))'
                  : 'rgba(239, 68, 68, 0.09)',
              borderColor: selectedPill === 'red' ? '#EF4444' : 'rgba(239, 68, 68, 0.35)',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500 shadow-sm shadow-red-500/60 flex-shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-400">
                  Red Pill
                </span>
              </div>
              {selectedPill === 'red' && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-300">
                  Your pick
                </span>
              )}
            </div>
            <p className="text-xs sm:text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {redPill?.label}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handlePickPill('blue')}
            className="text-left p-3 rounded-xl border transition-all"
            style={{
              background:
                selectedPill === 'blue'
                  ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.28), rgba(29, 78, 216, 0.2))'
                  : 'rgba(59, 130, 246, 0.09)',
              borderColor: selectedPill === 'blue' ? '#3B82F6' : 'rgba(59, 130, 246, 0.35)',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-blue-500 shadow-sm shadow-blue-500/60 flex-shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-400">
                  Blue Pill
                </span>
              </div>
              {selectedPill === 'blue' && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300">
                  Your pick
                </span>
              )}
            </div>
            <p className="text-xs sm:text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {bluePill?.label}
            </p>
          </button>
        </div>

        {/* Live Community Split Poll Bar (revealed after picking a pill) */}
        {selectedPill && totalVotes > 0 && (
          <div
            className="rounded-xl px-3.5 py-2.5 border space-y-2 animate-fadeIn"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className="text-red-400">🔴 {redPct}% Red Pill</span>
              <span className="text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>
                {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
              </span>
              <span className="text-blue-400">Blue Pill {bluePct}% 🔵</span>
            </div>
            <div
              className="h-2.5 w-full rounded-full overflow-hidden flex"
              style={{ background: 'var(--bg-elevated)' }}
              role="img"
              aria-label={`Community vote split: ${redPct}% Red Pill, ${bluePct}% Blue Pill from ${totalVotes} votes`}
            >
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${redPct}%`,
                  background: 'linear-gradient(90deg, #EF4444, #DC2626)',
                }}
              />
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${bluePct}%`,
                  background: 'linear-gradient(90deg, #2563EB, #3B82F6)',
                }}
              />
            </div>
          </div>
        )}

        {/* Consequence Reveal */}
        {activeChoice ? (
          <div
            className="rounded-xl p-3.5 border space-y-2.5 animate-fadeIn"
            style={{
              background: 'var(--bg-surface)',
              borderColor: selectedPill === 'red' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(59, 130, 246, 0.4)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: selectedPill === 'red' ? '#F87171' : '#60A5FA' }}
              >
                Possible Consequence ({selectedPill === 'red' ? 'Red Pill' : 'Blue Pill'})
              </span>
              <button
                type="button"
                onClick={() => handlePickPill(selectedPill === 'red' ? 'blue' : 'red')}
                className="text-[11px] underline"
                style={{ color: 'var(--text-muted)' }}
              >
                Switch to {selectedPill === 'red' ? 'Blue' : 'Red'} Pill
              </button>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {activeChoice.consequence}
            </p>
            {onShareChoice && (
              <button
                type="button"
                onClick={handleShare}
                disabled={sharedChoice}
                className="btn-soft px-3 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send size={12} />
                <span>
                  {sharedChoice
                    ? 'Posted to discussion!'
                    : inDiscussion
                      ? 'Post my choice to comments'
                      : 'Share my choice in Discussion'}
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
              Tap Red Pill or Blue Pill above to reveal the consequences &amp; live vote split. {question}
            </p>
            {totalVotes > 0 && (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
              >
                <BarChart3 size={10} />
                {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'} cast
              </span>
            )}
          </div>
        )}

        {!inDiscussion && (
          <TelegramDiscussBar
            threadCount={threadCount}
            threadAvatars={threadAvatars}
            onOpenDiscussion={onOpenDiscussion}
          />
        )}
      </div>
    );
  }

  // Custom Admin AI Channel Post
  const { channelName, title, body } = parsed.data;
  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 max-w-[560px] w-full shadow-md space-y-2.5"
      style={{
        background: 'var(--bg-elevated)',
        borderColor: 'rgba(140, 123, 255, 0.35)',
      }}
    >
      <span
        className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
        style={{ background: 'rgba(140, 123, 255, 0.16)', color: 'var(--brand-primary)' }}
      >
        <Sparkles size={11} />
        {channelName || 'AI Channel'} · AI
      </span>
      <h3 className="text-base sm:text-lg font-extrabold leading-snug" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      <div
        className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words pt-1.5 border-t"
        style={{ color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
      >
        {body}
      </div>

      {!inDiscussion && (
        <TelegramDiscussBar
          threadCount={threadCount}
          threadAvatars={threadAvatars}
          onOpenDiscussion={onOpenDiscussion}
        />
      )}
    </div>
  );
}
