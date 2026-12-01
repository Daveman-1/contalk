'use client';

import { useState } from 'react';
import { Sparkles, BookOpen, Film, Tv, Send, MessageCircle, ChevronRight } from 'lucide-react';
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
  onShareChoice,
  threadCount = 0,
  threadAvatars = [],
  onOpenDiscussion = null,
  inDiscussion = false,
}) {
  const [selectedPill, setSelectedPill] = useState(null); // null | 'red' | 'blue'
  const [sharedChoice, setSharedChoice] = useState(false);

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

    const handleShare = () => {
      if (!selectedPill || !activeChoice || !onShareChoice || sharedChoice) return;
      const pillEmoji = selectedPill === 'red' ? '🔴 Red Pill' : '🔵 Blue Pill';
      onShareChoice(`I chose the ${pillEmoji} on "${title}": ${activeChoice.label}`);
      setSharedChoice(true);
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
            onClick={() => {
              setSelectedPill('red');
              setSharedChoice(false);
            }}
            className="text-left p-3 rounded-xl border transition-all"
            style={{
              background:
                selectedPill === 'red'
                  ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.28), rgba(185, 28, 28, 0.2))'
                  : 'rgba(239, 68, 68, 0.09)',
              borderColor: selectedPill === 'red' ? '#EF4444' : 'rgba(239, 68, 68, 0.35)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="w-3 h-3 rounded-full bg-red-500 shadow-sm shadow-red-500/60 flex-shrink-0" />
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-400">
                Red Pill
              </span>
            </div>
            <p className="text-xs sm:text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {redPill?.label}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPill('blue');
              setSharedChoice(false);
            }}
            className="text-left p-3 rounded-xl border transition-all"
            style={{
              background:
                selectedPill === 'blue'
                  ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.28), rgba(29, 78, 216, 0.2))'
                  : 'rgba(59, 130, 246, 0.09)',
              borderColor: selectedPill === 'blue' ? '#3B82F6' : 'rgba(59, 130, 246, 0.35)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="w-3 h-3 rounded-full bg-blue-500 shadow-sm shadow-blue-500/60 flex-shrink-0" />
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-400">
                Blue Pill
              </span>
            </div>
            <p className="text-xs sm:text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {bluePill?.label}
            </p>
          </button>
        </div>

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
                onClick={() => {
                  setSelectedPill(selectedPill === 'red' ? 'blue' : 'red');
                  setSharedChoice(false);
                }}
                className="text-[11px] underline"
                style={{ color: 'var(--text-muted)' }}
              >
                See {selectedPill === 'red' ? 'Blue' : 'Red'} Pill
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
          <p className="text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
            Tap Red Pill or Blue Pill above to reveal the possible consequences. {question}
          </p>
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
