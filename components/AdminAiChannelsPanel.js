'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import RoomIcon, { ROOM_ICON_KEYS } from '@/components/RoomIcon';
import { AVATARS } from '@/lib/avatars';
import {
  Sparkles,
  Play,
  Save,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Pause,
  Radio,
  ExternalLink,
} from 'lucide-react';

const INTERVAL_OPTIONS = [
  { value: 0, label: 'Manual only (Admin triggers)' },
  { value: 30, label: 'Every 30 minutes' },
  { value: 60, label: 'Every 1 hour' },
  { value: 180, label: 'Every 3 hours' },
  { value: 360, label: 'Every 6 hours' },
  { value: 720, label: 'Every 12 hours' },
  { value: 1440, label: 'Every 24 hours' },
];

const MODE_OPTIONS = [
  { value: 'perspective_story', label: 'Perspective Stories (Retold tale + Part 1 in Feed)' },
  { value: 'red_blue_pill', label: 'Red Pill or Blue Pill (Interactive 2-option dilemma)' },
  { value: 'custom', label: 'Custom AI Channel (Free-form prompt)' },
];

export default function AdminAiChannelsPanel({ onChannelsChanged }) {
  const [channels, setChannels] = useState([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [topicHints, setTopicHints] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [generatingId, setGeneratingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newChannel, setNewChannel] = useState({
    name: '',
    description: '',
    icon: 'zap',
    mode: 'custom',
    botName: '',
    botAvatar: 'robot',
    intervalMinutes: 60,
    crossPostToFeed: true,
    enabled: true,
    systemPrompt: '',
  });

  const flash = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: '', text: '' }), 5000);
  };

  const loadChannels = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/ai-channels', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data.channels) ? data.channels : [];
      setChannels(list);
      setGeminiConfigured(Boolean(data.geminiConfigured));
      const nextDrafts = {};
      for (const ch of list) {
        nextDrafts[ch.roomId] = {
          name: ch.name,
          description: ch.description,
          botName: ch.botName,
          botAvatar: ch.botAvatar || 'robot',
          mode: ch.mode || 'custom',
          enabled: ch.enabled !== false,
          crossPostToFeed: Boolean(ch.crossPostToFeed),
          intervalMinutes: Number(ch.intervalMinutes) || 0,
          systemPrompt: ch.systemPrompt || '',
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      console.error('[AdminAiChannelsPanel load]', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  const updateDraft = (roomId, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [roomId]: { ...(prev[roomId] || {}), ...patch },
    }));
  };

  const handleSave = async (roomId) => {
    const draft = drafts[roomId];
    if (!draft) return;
    setSavingId(roomId);
    try {
      const res = await fetch(`/api/admin/ai-channels/${encodeURIComponent(roomId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash('error', data.error || 'Failed to save AI channel settings.');
      } else {
        flash('success', `Saved prompt & settings for "${draft.name}".`);
        await loadChannels();
        onChannelsChanged?.();
      }
    } catch {
      flash('error', 'Network error saving channel.');
    } finally {
      setSavingId(null);
    }
  };

  const handleGenerate = async (roomId) => {
    setGeneratingId(roomId);
    try {
      const res = await fetch(`/api/admin/ai-channels/${encodeURIComponent(roomId)}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicHint: topicHints[roomId] || '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash('error', data.error || 'Gemini generation failed.');
      } else {
        setTopicHints((prev) => ({ ...prev, [roomId]: '' }));
        flash(
          'success',
          `Posted "${data.title}" (${data.model})${data.feedPost ? ' + cross-posted Part 1 to Live Feed!' : '!'}`
        );
        await loadChannels();
        onChannelsChanged?.();
      }
    } catch {
      flash('error', 'Network error generating post.');
    } finally {
      setGeneratingId(null);
    }
  };

  const handleDelete = async (roomId, name) => {
    if (!confirm(`Delete custom AI channel "${name}" and its room?`)) return;
    setDeletingId(roomId);
    try {
      const res = await fetch(`/api/admin/ai-channels/${encodeURIComponent(roomId)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash('error', data.error || 'Failed to delete AI channel.');
      } else {
        flash('success', `Deleted AI channel "${name}".`);
        await loadChannels();
        onChannelsChanged?.();
      }
    } catch {
      flash('error', 'Network error deleting channel.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/admin/ai-channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newChannel,
          botName: newChannel.botName.trim() || `${newChannel.name.trim()} AI`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash('error', data.error || 'Could not create AI channel.');
      } else {
        flash('success', `Created new AI channel "${data.channel?.name}"!`);
        setShowCreate(false);
        setNewChannel({
          name: '',
          description: '',
          icon: 'zap',
          mode: 'custom',
          botName: '',
          botAvatar: 'robot',
          intervalMinutes: 60,
          crossPostToFeed: true,
          enabled: true,
          systemPrompt: '',
        });
        await loadChannels();
        onChannelsChanged?.();
      }
    } catch {
      flash('error', 'Network error creating channel.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div id="ai-channels" className="mb-6 scroll-mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
            <Sparkles size={15} style={{ color: 'var(--brand-primary)' }} />
            <span>AI Channels &amp; Prompt Regulation (Gemini)</span>
          </h2>
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase"
            style={{
              background: geminiConfigured ? 'rgba(46, 230, 197, 0.16)' : 'rgba(244, 63, 94, 0.16)',
              color: geminiConfigured ? '#2EE6C5' : '#F43F5E',
            }}
          >
            {geminiConfigured ? 'Gemini Connected' : 'Missing GEMINI_API_KEY'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="btn-indigo px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
        >
          <Plus size={14} />
          <span>{showCreate ? 'Close Creator' : 'New AI Channel'}</span>
        </button>
      </div>

      {feedback.text && (
        <div
          className={`mb-3 p-3 rounded-xl text-xs flex items-center gap-2 border animate-fadeIn ${
            feedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
          }`}
        >
          {feedback.type === 'error' ? <AlertCircle size={14} /> : <Check size={14} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Create New AI Channel Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="surface-card rounded-2xl p-4 sm:p-5 border mb-4 space-y-3.5 animate-fadeIn"
          style={{ borderColor: 'var(--brand-primary)' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-primary)' }}>
              Create New AI Channel + Custom Prompt
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Channel Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                placeholder="e.g. Plot Twist Theatre, History Debates"
                value={newChannel.name}
                onChange={(e) => setNewChannel((c) => ({ ...c, name: e.target.value }))}
                className="themed-input py-2 px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                AI Bot Name
              </label>
              <input
                type="text"
                maxLength={32}
                placeholder="e.g. PlotTwist AI"
                value={newChannel.botName}
                onChange={(e) => setNewChannel((c) => ({ ...c, botName: e.target.value }))}
                className="themed-input py-2 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Channel Description
            </label>
            <input
              type="text"
              maxLength={180}
              placeholder="Short description shown in the Rooms list"
              value={newChannel.description}
              onChange={(e) => setNewChannel((c) => ({ ...c, description: e.target.value }))}
              className="themed-input py-2 px-3 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Format Mode
              </label>
              <select
                value={newChannel.mode}
                onChange={(e) => setNewChannel((c) => ({ ...c, mode: e.target.value }))}
                className="themed-input py-2 px-3 text-xs"
              >
                {MODE_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Auto-Post Schedule
              </label>
              <select
                value={newChannel.intervalMinutes}
                onChange={(e) =>
                  setNewChannel((c) => ({ ...c, intervalMinutes: Number(e.target.value) }))
                }
                className="themed-input py-2 px-3 text-xs"
              >
                {INTERVAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Bot Avatar
              </label>
              <select
                value={newChannel.botAvatar}
                onChange={(e) => setNewChannel((c) => ({ ...c, botAvatar: e.target.value }))}
                className="themed-input py-2 px-3 text-xs"
              >
                {AVATARS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Channel Icon
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ROOM_ICON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNewChannel((c) => ({ ...c, icon: key }))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center border transition-colors"
                  style={{
                    background: newChannel.icon === key ? 'var(--bg-active)' : 'var(--bg-elevated)',
                    borderColor: newChannel.icon === key ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color: newChannel.icon === key ? 'var(--brand-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <RoomIcon icon={key} size={15} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              System Prompt (How Gemini should write &amp; behave) *
            </label>
            <textarea
              required
              minLength={15}
              maxLength={4000}
              rows={4}
              placeholder="Write instructions for Gemini—tone, perspective, rules, topics to cover or avoid..."
              value={newChannel.systemPrompt}
              onChange={(e) => setNewChannel((c) => ({ ...c, systemPrompt: e.target.value }))}
              className="themed-input py-2.5 px-3 text-xs leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
              <input
                type="checkbox"
                checked={newChannel.crossPostToFeed}
                onChange={(e) =>
                  setNewChannel((c) => ({ ...c, crossPostToFeed: e.target.checked }))
                }
                className="w-4 h-4 rounded accent-indigo-500"
              />
              <span>Cross-post teaser / Part 1 to Live Feed</span>
            </label>

            <button type="submit" disabled={creating} className="btn-cta px-4 py-2 text-xs">
              {creating ? 'Creating...' : 'Create AI Channel'}
            </button>
          </div>
        </form>
      )}

      {/* Existing AI Channels List */}
      {loading ? (
        <div className="surface-card rounded-2xl p-8 flex justify-center border" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="spinner" />
        </div>
      ) : (
        <div className="space-y-4">
          {channels.map((ch) => {
            const d = drafts[ch.roomId] || ch;
            const isSaving = savingId === ch.roomId;
            const isGen = generatingId === ch.roomId;
            const isDel = deletingId === ch.roomId;

            return (
              <div
                key={ch.roomId}
                className="surface-card rounded-2xl p-4 sm:p-5 border space-y-3.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {/* Top Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: 'var(--bg-active)', color: 'var(--brand-primary)' }}
                    >
                      <RoomIcon icon={ch.icon} size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                          {ch.name}
                        </h3>
                        <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                          #{ch.slug}
                        </span>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase inline-flex items-center gap-1"
                          style={{
                            background: d.enabled ? 'rgba(46, 230, 197, 0.14)' : 'rgba(148, 163, 184, 0.18)',
                            color: d.enabled ? '#2EE6C5' : 'var(--text-muted)',
                          }}
                        >
                          {d.enabled ? <Radio size={10} /> : <Pause size={10} />}
                          {d.enabled ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {ch.totalPosts || 0} AI posts · Last posted:{' '}
                        {ch.lastPostedAt ? new Date(ch.lastPostedAt).toLocaleString() : 'Never yet'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/rooms?room=${encodeURIComponent(ch.roomId)}`}
                      target="_blank"
                      className="btn-soft px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                    >
                      <span>Open</span>
                      <ExternalLink size={12} />
                    </Link>
                    {!ch.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => handleDelete(ch.roomId, ch.name)}
                        disabled={isDel}
                        className="btn-danger-soft p-1.5 text-xs"
                        title="Delete custom AI channel"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Controls Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      AI Bot Name
                    </label>
                    <input
                      type="text"
                      value={d.botName || ''}
                      onChange={(e) => updateDraft(ch.roomId, { botName: e.target.value })}
                      className="themed-input py-1.5 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Auto-Post Interval
                    </label>
                    <select
                      value={d.intervalMinutes ?? 0}
                      onChange={(e) =>
                        updateDraft(ch.roomId, { intervalMinutes: Number(e.target.value) })
                      }
                      className="themed-input py-1.5 px-3 text-xs"
                    >
                      {INTERVAL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Format Mode
                    </label>
                    <select
                      value={d.mode || 'custom'}
                      onChange={(e) => updateDraft(ch.roomId, { mode: e.target.value })}
                      className="themed-input py-1.5 px-3 text-xs"
                    >
                      {MODE_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* System Prompt Editor */}
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    System Prompt (Regulate tone, rules, perspective, and topics)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={4000}
                    value={d.systemPrompt || ''}
                    onChange={(e) => updateDraft(ch.roomId, { systemPrompt: e.target.value })}
                    className="themed-input py-2 px-3 text-xs leading-relaxed"
                  />
                </div>

                {/* Toggles + Save */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.enabled)}
                        onChange={(e) => updateDraft(ch.roomId, { enabled: e.target.checked })}
                        className="w-4 h-4 rounded accent-emerald-500"
                      />
                      <span>AI Enabled</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.crossPostToFeed)}
                        onChange={(e) =>
                          updateDraft(ch.roomId, { crossPostToFeed: e.target.checked })
                        }
                        className="w-4 h-4 rounded accent-indigo-500"
                      />
                      <span>Cross-post Part 1 / Teaser to Live Feed</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSave(ch.roomId)}
                    disabled={isSaving}
                    className="btn-soft px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <Save size={13} />
                    <span>{isSaving ? 'Saving...' : 'Save Prompt & Settings'}</span>
                  </button>
                </div>

                {/* Manual Trigger Row */}
                <div
                  className="pt-3 border-t flex flex-col sm:flex-row gap-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <input
                    type="text"
                    value={topicHints[ch.roomId] || ''}
                    onChange={(e) =>
                      setTopicHints((prev) => ({ ...prev, [ch.roomId]: e.target.value }))
                    }
                    maxLength={160}
                    placeholder={
                      d.mode === 'perspective_story'
                        ? 'Optional story hint (e.g. "Cinderella from the fairy godmother’s eyes")'
                        : d.mode === 'red_blue_pill'
                          ? 'Optional movie/anime hint (e.g. "Attack on Titan — Erwin’s charge" or "The Dark Knight — Two Ferries")'
                          : 'Optional topic hint for this post...'
                    }
                    className="themed-input flex-1 py-2 px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleGenerate(ch.roomId)}
                    disabled={isGen || !geminiConfigured}
                    className="btn-indigo px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 flex-shrink-0 disabled:opacity-45"
                  >
                    <Play size={13} />
                    <span>{isGen ? 'Generating with Gemini...' : 'Generate & Post Now'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
