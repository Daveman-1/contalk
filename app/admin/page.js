'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import WorkspaceShell from '@/components/WorkspaceShell';
import RoomIcon from '@/components/RoomIcon';
import UserAvatar from '@/components/UserAvatar';
import AdminAiChannelsPanel from '@/components/AdminAiChannelsPanel';
import {
  Flag,
  ShieldBan,
  Users,
  MessageSquare,
  Trash2,
  Check,
  RotateCw,
  LogOut,
  UserX,
  Rss,
  Hash,
  ShieldCheck,
  KeyRound,
  UserPlus,
  History,
  UserCheck,
} from 'lucide-react';

function statCard(icon, label, value, color) {
  return (
    <div
      className="surface-card rounded-2xl p-4 sm:p-5 border"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {label}
          </p>
          <p className="text-xl sm:text-2xl font-bold mt-0.5" style={{ color, fontVariantNumeric: 'tabular-nums' }}>
            {value}
          </p>
        </div>
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: color + '15', color }}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [bans, setBans] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [posts, setPosts] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [currentAdmin, setCurrentAdmin] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [banUserId, setBanUserId] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banning, setBanning] = useState(false);
  const [newAdminUser, setNewAdminUser] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [newAdminRole, setNewAdminRole] = useState('admin');
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    try {
      const [sRes, rRes, bRes, roomsRes, postsRes, adminsRes, auditRes] = await Promise.all([
        fetch('/api/admin/stats', { cache: 'no-store' }),
        fetch('/api/admin/reports', { cache: 'no-store' }),
        fetch('/api/admin/bans', { cache: 'no-store' }),
        fetch('/api/rooms', { cache: 'no-store' }),
        fetch('/api/admin/posts', { cache: 'no-store' }),
        fetch('/api/admin/admins', { cache: 'no-store' }),
        fetch('/api/admin/audit', { cache: 'no-store' }),
      ]);

      if (sRes.status === 401 || rRes.status === 401 || adminsRes.status === 401) {
        window.location.href = '/admin/login?from=/admin';
        return;
      }

      if (sRes.ok) setStats(await sRes.json());
      if (rRes.ok) {
        const d = await rRes.json();
        setReports(Array.isArray(d.reports) ? d.reports : []);
      }
      if (bRes.ok) {
        const d = await bRes.json();
        setBans(Array.isArray(d.bans) ? d.bans : Array.isArray(d) ? d : []);
      }
      if (roomsRes.ok) {
        const d = await roomsRes.json();
        setRooms(Array.isArray(d.rooms) ? d.rooms : []);
      }
      if (postsRes.ok) {
        const d = await postsRes.json();
        setPosts(Array.isArray(d.posts) ? d.posts : []);
      }
      if (adminsRes.ok) {
        const d = await adminsRes.json();
        setAdmins(Array.isArray(d.admins) ? d.admins : []);
        if (d.currentAdmin) setCurrentAdmin(d.currentAdmin);
      }
      if (auditRes.ok) {
        const d = await auditRes.json();
        setAuditLogs(Array.isArray(d.logs) ? d.logs : []);
      }
    } catch (err) {
      console.error('[admin dashboard] fetch failed', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const t = setInterval(fetchData, 15000);
    return () => clearInterval(t);
  }, [refreshKey]);

  const handleResolveReport = async (id) => {
    setError('');
    try {
      const res = await fetch(`/api/admin/reports/${encodeURIComponent(id)}/resolve`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to resolve');
      setSuccess('Report resolved.');
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to resolve report');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleQuickBan = (targetId, targetName) => {
    setBanUserId(targetId);
    setBanReason(`Safety violation reported against ${targetName || targetId}`);
    window.scrollTo({ top: 450, behavior: 'smooth' });
  };

  const handleBan = async (e) => {
    e.preventDefault();
    setError('');
    setBanning(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(banUserId)}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: banReason }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || 'Failed to ban user');
        return;
      }
      setSuccess(`User ${banUserId} banned.`);
      setBanUserId('');
      setBanReason('');
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBanning(false);
    }
  };

  const handleUnban = async (id) => {
    setError('');
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}/unban`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to unban');
      setSuccess(`User ${id} unbanned.`);
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to unban user');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleDeleteRoom = async (id, name) => {
    if (!window.confirm(`Delete room "${name}"? This cannot be undone.`)) return;
    setError('');
    try {
      const res = await fetch(`/api/admin/rooms/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete room');
      setSuccess(`Room "${name}" deleted.`);
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete room');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleDeletePost = async (id) => {
    if (!window.confirm('Delete this public take?')) return;
    setError('');
    try {
      const res = await fetch(`/api/admin/posts?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete post');
      setSuccess('Take deleted from feed.');
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete post');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (!newAdminUser || !newAdminPass) return;
    setCreatingAdmin(true);
    setError('');
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newAdminUser,
          password: newAdminPass,
          role: newAdminRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create admin');
      setSuccess(`Admin account "${data.admin?.username}" created successfully!`);
      setNewAdminUser('');
      setNewAdminPass('');
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to create admin');
      setTimeout(() => setError(''), 4000);
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleDeleteAdmin = async (id, username) => {
    if (!window.confirm(`Revoke admin privileges for "${username}"?`)) return;
    setError('');
    try {
      const res = await fetch(`/api/admin/admins?id=${encodeURIComponent(id)}&username=${encodeURIComponent(username)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete admin');
      setSuccess(`Admin "${username}" deleted.`);
      setRefreshKey((k) => k + 1);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete admin');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!newAdminPassword) return;
    if (newAdminPassword.length < 4) {
      setError('Password must be at least 4 characters long.');
      setTimeout(() => setError(''), 4000);
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setError('Passwords do not match.');
      setTimeout(() => setError(''), 4000);
      return;
    }

    setPasswordUpdating(true);
    setError('');
    try {
      const res = await fetch('/api/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: newAdminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update password');
      setSuccess('Admin password updated and saved directly to the database!');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to update password');
      setTimeout(() => setError(''), 4000);
    } finally {
      setPasswordUpdating(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/admin/login';
  };

  return (
    <WorkspaceShell sectionLabel="Admin" pageLabel="Dashboard" showMobileBottomNav={false}>
      <div className="h-full overflow-y-auto p-4 sm:p-6" style={{ background: 'var(--bg-app)' }}>
        {loading ? (
          <div className="surface-card rounded-2xl p-12 flex justify-center">
            <div className="spinner" />
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  ConTalk Admin Portal
                </h1>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Safety operations, reports queue, user bans, room moderation, and feed controls.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {currentAdmin && (
                  <span
                    className="text-xs px-2.5 py-1 rounded-xl flex items-center gap-1.5 border"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <UserCheck size={13} style={{ color: 'var(--brand-primary)' }} />
                    <span className="font-semibold">@{currentAdmin.username}</span>
                    <span className="text-[10px] uppercase font-bold text-indigo-400">({currentAdmin.role})</span>
                  </span>
                )}
                <button
                  onClick={() => setRefreshKey((k) => k + 1)}
                  className="btn-soft px-3 py-2 text-xs flex items-center gap-1.5"
                >
                  <RotateCw size={14} /> Refresh
                </button>
                <button
                  onClick={handleLogout}
                  className="btn-danger-soft px-3 py-2 text-xs flex items-center gap-1.5"
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            </div>

            {/* Stats Overview */}
            {stats && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
                {statCard(<Users size={18} />, 'Online Users', stats.onlineUsers || 0, '#818CF8')}
                {statCard(
                  <MessageSquare size={18} />,
                  'Pending Reports',
                  stats.pendingReports || 0,
                  stats.pendingReports > 0 ? '#F43F5E' : '#2EE6C5'
                )}
                {statCard(<ShieldBan size={18} />, 'Total Bans', bans.length || stats.totalBans || 0, '#EC4899')}
                {statCard(<Rss size={18} />, 'Total Posts', stats.totalPosts || posts.length || 0, '#2EE6C5')}
              </div>
            )}

            {/* Alerts */}
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2 animate-fadeIn">
                <Flag size={14} className="flex-shrink-0" /> {error}
              </div>
            )}
            {success && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2 animate-fadeIn">
                <Check size={14} className="flex-shrink-0" /> {success}
              </div>
            )}

            {/* AI Channels & Prompt Regulation */}
            <AdminAiChannelsPanel onChannelsChanged={() => setRefreshKey((k) => k + 1)} />

            {/* 1. Reports Queue */}
            <div id="reports" className="mb-6 scroll-mt-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    Safety Reports Queue
                  </h2>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase"
                    style={{
                      background: reports.length > 0 ? 'rgba(244, 63, 94, 0.15)' : 'rgba(46, 230, 197, 0.15)',
                      color: reports.length > 0 ? '#F43F5E' : '#2EE6C5',
                    }}
                  >
                    {reports.length} pending
                  </span>
                </div>
              </div>
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-4">Reporter → Target</span>
                    <span className="col-span-3">Reason</span>
                    <span className="col-span-2">Context</span>
                    <span className="col-span-3 text-right">Actions</span>
                  </div>
                </div>
                {reports.length === 0 ? (
                  <div className="p-8 text-center text-xs flex flex-col items-center justify-center gap-2" style={{ color: 'var(--text-muted)' }}>
                    <ShieldCheck size={28} className="text-[#2EE6C5]" />
                    <span>No pending reports. All clear!</span>
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {reports.map((r) => (
                      <div
                        key={r.id}
                        className="grid grid-cols-12 p-3 text-xs items-center gap-2"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span className="col-span-4 truncate font-medium" title={`${r.reporterName} → ${r.targetName}`}>
                          <span style={{ color: 'var(--text-muted)' }}>{r.reporterName}</span>
                          <span className="mx-1 text-[#8C7BFF]">→</span>
                          <strong style={{ color: 'var(--text-primary)' }}>{r.targetName}</strong>
                        </span>
                        <span className="col-span-3 truncate text-rose-400 font-semibold" title={r.reason}>
                          {r.reason}
                        </span>
                        <span className="col-span-2 truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {r.contextType || 'chat'} {r.contextId ? `· ${String(r.contextId).slice(0, 8)}` : ''}
                        </span>
                        <div className="col-span-3 flex items-center justify-end gap-1.5">
                          {r.targetId && (
                            <button
                              type="button"
                              onClick={() => handleQuickBan(r.targetId, r.targetName)}
                              className="text-[10px] font-semibold px-2 py-1 rounded bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors"
                              title="Ban this target user"
                            >
                              Ban
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleResolveReport(r.id)}
                            className="text-[10px] font-semibold px-2.5 py-1 rounded bg-[#2EE6C5]/10 text-[#2EE6C5] hover:bg-[#2EE6C5]/20 transition-colors"
                          >
                            Resolve
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 2. User Bans Management */}
            <div id="bans" className="mb-6 scroll-mt-6">
              <h2 className="text-sm font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
                User Bans Management
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Ban Form */}
                <div className="surface-card rounded-2xl p-4 sm:p-5 border" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h3 className="text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    <UserX size={14} className="text-rose-400" />
                    <span>Issue User Ban</span>
                  </h3>
                  <form onSubmit={handleBan} className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                        User ID or Handle
                      </label>
                      <input
                        type="text"
                        className="themed-input py-2.5 px-3 text-xs w-full"
                        placeholder="anon_... or user ID"
                        value={banUserId}
                        onChange={(e) => setBanUserId(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Ban Reason
                      </label>
                      <input
                        type="text"
                        className="themed-input py-2.5 px-3 text-xs w-full"
                        placeholder="e.g. Hate speech, harassment, spam"
                        value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={banning || !banUserId || !banReason}
                      className="btn-danger-soft w-full py-2.5 text-xs font-semibold disabled:opacity-45"
                    >
                      {banning ? 'Banning user...' : 'Confirm Ban'}
                    </button>
                  </form>
                </div>

                {/* Banned Users List */}
                <div className="lg:col-span-2 surface-card rounded-2xl p-4 sm:p-5 overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between border-b pb-3 mb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Active Bans ({bans.length})
                    </span>
                  </div>
                  {bans.length === 0 ? (
                    <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
                      No banned users.
                    </p>
                  ) : (
                    <div className="divide-y max-h-[220px] overflow-y-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                      {bans.map((b) => (
                        <div key={b.id} className="py-2.5 text-xs flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold block truncate" style={{ color: 'var(--text-primary)' }} title={b.id}>
                              {b.id}
                            </span>
                            <p className="text-[11px] text-rose-400 truncate mt-0.5" title={b.reason}>
                              {b.reason}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                              {new Date(b.bannedAt).toLocaleDateString()} · by {b.bannedBy}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnban(b.id)}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded bg-[#2EE6C5]/10 text-[#2EE6C5] hover:bg-[#2EE6C5]/20 flex-shrink-0 transition-colors"
                          >
                            Unban
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Feed Takes Moderation */}
            <div id="feed" className="mb-6 scroll-mt-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <Rss size={15} style={{ color: 'var(--brand-mint)' }} />
                  <span>Public Feed Takes Moderation</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {posts.length} takes loaded
                </span>
              </div>
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-3">Author</span>
                    <span className="col-span-6">Content Snippet</span>
                    <span className="col-span-2">Date</span>
                    <span className="col-span-1 text-right">Action</span>
                  </div>
                </div>
                {posts.length === 0 ? (
                  <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    No public feed posts yet.
                  </div>
                ) : (
                  <div className="divide-y max-h-[280px] overflow-y-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                    {posts.map((post) => (
                      <div
                        key={post.id}
                        className="grid grid-cols-12 p-3 text-xs items-center gap-2 hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <div className="col-span-3 flex items-center gap-2 min-w-0">
                          <UserAvatar
                            avatar={post.author_avatar}
                            seed={post.author_id}
                            name={post.author_name}
                            size={22}
                          />
                          <span className="truncate font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {post.author_name}
                          </span>
                        </div>
                        <span className="col-span-6 truncate" style={{ color: 'var(--text-secondary)' }} title={post.content}>
                          {post.content}
                        </span>
                        <span className="col-span-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {new Date(post.created_at).toLocaleDateString()}
                        </span>
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            className="p-1 rounded text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete this take"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Chat Rooms Management */}
            <div id="lounges" className="mb-6 scroll-mt-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <Hash size={15} style={{ color: 'var(--brand-primary)' }} />
                  <span>Chat Lounges &amp; Rooms</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {rooms.length} active lounges
                </span>
              </div>
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-5">Lounge</span>
                    <span className="col-span-4">Topic / Description</span>
                    <span className="col-span-2">Type</span>
                    <span className="col-span-1 text-right">Action</span>
                  </div>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {rooms.length === 0 ? (
                    <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                      No chat rooms found.
                    </div>
                  ) : (
                    rooms.map((room) => (
                      <div
                        key={room.id}
                        className="grid grid-cols-12 p-3 text-xs items-center gap-2 hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: 'var(--bg-elevated)', color: 'var(--brand-primary)' }}
                          >
                            <RoomIcon iconKey={room.icon} size={15} />
                          </div>
                          <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                            #{room.name}
                          </span>
                        </div>
                        <span className="col-span-4 truncate text-[11px]" style={{ color: 'var(--text-muted)' }} title={room.description}>
                          {room.description || 'General chat lounge'}
                        </span>
                        <div className="col-span-2">
                          {room.isDefault !== false ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-indigo-500/15 text-indigo-300">
                              Official
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-amber-500/15 text-amber-300">
                              Custom
                            </span>
                          )}
                        </div>
                        <div className="col-span-1 text-right">
                          {room.isDefault !== false ? (
                            <span className="text-[10px] text-[var(--text-muted)] italic">Locked</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(room.id, room.name)}
                              className="p-1 rounded text-rose-400 hover:bg-rose-500/10 transition-colors"
                              title="Delete room"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* 5. Team of Admins & Accountability */}
            <div id="team" className="mb-6 scroll-mt-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <UserPlus size={15} style={{ color: 'var(--brand-primary)' }} />
                  <span>Admin Team &amp; User Accounts</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {admins.length} custom admins configured
                </span>
              </div>

              {/* Create new admin account card */}
              <div
                className="surface-card rounded-2xl p-4 sm:p-5 border mb-3"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-xs mb-3 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Create Admin Account (Audited Usernames &amp; Passwords)
                </p>
                <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Username (e.g. dave, sarah)"
                    value={newAdminUser}
                    onChange={(e) => setNewAdminUser(e.target.value)}
                    required
                    minLength={3}
                    className="sm:col-span-4 px-3 py-2 rounded-xl text-xs border outline-none focus:border-indigo-500"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <input
                    type="password"
                    placeholder="Password (min 5 chars)"
                    value={newAdminPass}
                    onChange={(e) => setNewAdminPass(e.target.value)}
                    required
                    minLength={5}
                    className="sm:col-span-4 px-3 py-2 rounded-xl text-xs border outline-none focus:border-indigo-500"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <select
                    value={newAdminRole}
                    onChange={(e) => setNewAdminRole(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-xl text-xs border outline-none focus:border-indigo-500"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="admin">Admin</option>
                    <option value="superadmin">Superadmin</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creatingAdmin}
                    className="sm:col-span-2 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-opacity disabled:opacity-50"
                    style={{ background: 'var(--brand-primary)' }}
                  >
                    {creatingAdmin ? 'Creating...' : '+ Add Admin'}
                  </button>
                </form>
              </div>

              {/* Admins Table */}
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-4">Admin Username</span>
                    <span className="col-span-2">Role</span>
                    <span className="col-span-3">Created By</span>
                    <span className="col-span-2">Last Login</span>
                    <span className="col-span-1 text-right">Action</span>
                  </div>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {admins.length === 0 ? (
                    <div className="p-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                      No individual admin accounts created yet. You are using the default master admin. Create named accounts above for full accountability!
                    </div>
                  ) : (
                    admins.map((adm) => (
                      <div
                        key={adm.id}
                        className="grid grid-cols-12 p-3 text-xs items-center gap-2 hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <div className="col-span-4 flex items-center gap-2 min-w-0">
                          <UserAvatar user={{ name: adm.username }} size="xs" />
                          <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                            @{adm.username}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                              adm.role === 'superadmin'
                                ? 'bg-indigo-500/15 text-indigo-300'
                                : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {adm.role}
                          </span>
                        </div>
                        <span className="col-span-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          by @{adm.createdBy || 'system'}
                        </span>
                        <span className="col-span-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {adm.lastLogin ? new Date(adm.lastLogin).toLocaleDateString() : 'Never'}
                        </span>
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteAdmin(adm.id, adm.username)}
                            className="p-1 rounded text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete admin account"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* 6. Admin Accountability Audit Log */}
            <div id="audit" className="mb-6 scroll-mt-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <History size={15} style={{ color: 'var(--brand-primary)' }} />
                  <span>Admin Accountability &amp; Audit Trail</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {auditLogs.length} actions logged
                </span>
              </div>
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-3">Timestamp</span>
                    <span className="col-span-3">Admin</span>
                    <span className="col-span-3">Action</span>
                    <span className="col-span-3">Target / Details</span>
                  </div>
                </div>
                <div className="divide-y max-h-72 overflow-y-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                  {auditLogs.length === 0 ? (
                    <div className="p-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                      No audit events logged yet. Admin actions (bans, resolves, deletes, logins) will be recorded here with author accountability.
                    </div>
                  ) : (
                    auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="grid grid-cols-12 p-2.5 text-xs items-center gap-2 hover:bg-[var(--bg-hover)] transition-colors font-mono"
                      >
                        <span className="col-span-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} ({new Date(log.timestamp).toLocaleDateString()})
                        </span>
                        <div className="col-span-3 flex items-center gap-1.5 truncate">
                          <span className="font-semibold text-indigo-400">@{log.adminUsername}</span>
                        </div>
                        <div className="col-span-3">
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-amber-500/15 text-amber-300">
                            {log.action}
                          </span>
                        </div>
                        <span className="col-span-3 truncate text-[11px]" style={{ color: 'var(--text-secondary)' }} title={JSON.stringify(log.details || log.target)}>
                          {log.target ? `${log.target} ` : ''}
                          {log.details ? `(${typeof log.details === 'object' ? JSON.stringify(log.details) : log.details})` : ''}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* 7. Master Root Password Configuration */}
            <div id="password" className="mb-6 scroll-mt-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <KeyRound size={15} style={{ color: 'var(--brand-primary)' }} />
                  <span>Master Root Admin Password</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Database fallback password
                </span>
              </div>
              <div
                className="surface-card rounded-2xl p-4 sm:p-5 border"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                  Change the default root <code>@admin</code> password stored in the database. Individual admin users can also be created above.
                </p>
                <form onSubmit={handleUpdatePassword} className="flex flex-col sm:flex-row gap-2 max-w-xl">
                  <input
                    type="password"
                    placeholder="New password"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    required
                    minLength={4}
                    className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none focus:border-indigo-500"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <input
                    type="password"
                    placeholder="Confirm password"
                    value={confirmAdminPassword}
                    onChange={(e) => setConfirmAdminPassword(e.target.value)}
                    required
                    minLength={4}
                    className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none focus:border-indigo-500"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={passwordUpdating}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap transition-opacity disabled:opacity-50"
                    style={{ background: 'var(--brand-primary)' }}
                  >
                    {passwordUpdating ? 'Updating...' : 'Save Password'}
                  </button>
                </form>
              </div>
            </div>

            <div className="mt-8 p-3 text-[11px] text-[var(--text-muted)] text-center border-t border-[var(--border-subtle)]">
              Admin sessions are protected by 8-hour HttpOnly JWT cookies.
            </div>
          </>
        )}
      </div>
    </WorkspaceShell>
  );
}
