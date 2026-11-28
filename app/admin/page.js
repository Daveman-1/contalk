'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import WorkspaceShell from '@/components/WorkspaceShell';
import { Flag, ShieldBan, Users, MessageSquare, Trash2, Check, RotateCw, LogOut } from 'lucide-react';

function statCard(icon, label, value, color) {
  return (
    <div
      className="surface-card rounded-2xl p-4 sm:p-5"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {label}
          </p>
          <p className="text-xl sm:text-2xl font-bold" style={{ color: color, fontVariantNumeric: 'tabular-nums' }}>
            {value}
          </p>
        </div>
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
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
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [banUserId, setBanUserId] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banning, setBanning] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    try {
      const [sRes, rRes, bRes, roomsRes] = await Promise.all([
        fetch('/api/admin/stats', { cache: 'no-store' }),
        fetch('/api/admin/reports', { cache: 'no-store' }),
        fetch('/api/admin/bans', { cache: 'no-store' }),
        fetch('/api/rooms', { cache: 'no-store' }),
      ]);
      if (sRes.ok) setStats(await sRes.json());
      if (rRes.ok) {
        const d = await rRes.json();
        setReports(Array.isArray(d.reports) ? d.reports : []);
      }
      if (bRes.ok) {
        const d = await bRes.json();
        setBans(Array.isArray(d) ? d : []);
      }
      if (roomsRes.ok) {
        const d = await roomsRes.json();
        setRooms(Array.isArray(d.rooms) ? d.rooms : []);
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
    } catch (err) {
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

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/admin/login';
  };

  return (
    <WorkspaceShell sectionLabel="Admin" pageLabel="Dashboard" showMobileBottomNav={false}>
      <div className="h-full overflow-y-auto p-4 sm:p-6" style={{ background: 'var(--bg-app)' }}>
        {loading ? (
          <div className="surface-card rounded-2xl p-12 flex justify-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  ConTalk Admin
                </h1>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Safety operations, reports, bans, and room moderation.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRefreshKey((k) => k + 1)}
                  className="btn-soft px-3 py-2 text-xs flex items-center gap-1.5"
                  style={{ color: 'var(--text-primary)' }}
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

            {/* Stats */}
            {stats && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {statCard(<Users size={18} />, 'Online Users', stats.onlineUsers, '#818CF8')}
                {statCard(
                  <MessageSquare size={18} />,
                  'Pending Reports',
                  stats.pendingReports,
                  stats.pendingReports > 0 ? '#F43F5E' : '#2EE6C5'
                )}
                {statCard(<ShieldBan size={18} />, 'Total Bans', stats.totalBans, '#EC4899')}
                {statCard(<Flag size={18} />, 'Queue Waiting', stats.randomQueue, '#6366F1')}
              </div>
            )}

            {/* Alerts */}
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                <Flag size={14} className="flex-shrink-0" /> {error}
              </div>
            )}
            {success && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
                <Check size={14} className="flex-shrink-0" /> {success}
              </div>
            )}

            {/* Reports Queue */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Reports Queue
                </h2>
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase"
                  style={{
                    background: stats?.pendingReports > 0 ? 'rgba(244, 63, 94, 0.15)' : 'rgba(46, 230, 197, 0.15)',
                    color: stats?.pendingReports > 0 ? '#F43F5E' : '#2EE6C5',
                  }}
                >
                  {stats?.pendingReports || 0} pending
                </span>
              </div>
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-5">Reporter → Target</span>
                    <span className="col-span-3">Reason</span>
                    <span className="col-span-2">Context</span>
                    <span className="col-span-2">Action</span>
                  </div>
                </div>
                {reports.length === 0 ? (
                  <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>
                    No reports. All clear.
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {reports.map((r) => (
                      <div
                        key={r.id}
                        className="grid grid-cols-12 p-3 text-xs items-center"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span className="col-span-5 truncate" title={`${r.reporterName} → ${r.targetName}`}>
                          {r.reporterName} → {r.targetName}
                        </span>
                        <span className="col-span-3 truncate" title={r.reason}>
                          {r.reason}
                        </span>
                        <span className="col-span-2 truncate">
                          {r.contextType} {r.contextId ? `· ${String(r.contextId).slice(0, 12)}` : ''}
                        </span>
                        <span className="col-span-2 text-right">
                          <button
                            onClick={() => handleResolveReport(r.id)}
                            className="text-[10px] font-semibold px-2 py-1 rounded text-[#2EE6C5] hover:bg-[#2EE6C5]/10"
                          >
                            Resolve
                          </button>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {' · ' + new Date(r.createdAt).toLocaleDateString()}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bans */}
            <div className="mb-6">
              <h2 className="text-sm font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
                User Bans
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="surface-card rounded-2xl p-4 border" style={{ borderColor: 'var(--border-subtle)' }}>
                  <form onSubmit={handleBan} className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        User ID to ban
                      </label>
                      <input
                        type="text"
                        className="themed-input py-2.5 px-3 text-xs w-full"
                        placeholder="anon_... or user id"
                        value={banUserId}
                        onChange={(e) => setBanUserId(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        Reason
                      </label>
                      <input
                        type="text"
                        className="themed-input py-2.5 px-3 text-xs w-full"
                        placeholder="e.g. spam, harassment"
                        value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={banning || !banUserId || !banReason}
                      className="btn-danger-soft w-full py-2 text-xs disabled:opacity-45"
                    >
                      {banning ? 'Banning...' : 'Ban User'}
                    </button>
                  </form>
                </div>

                <div className="surface-card rounded-2xl p-4 overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="border-b mb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        Banned Users
                      </span>
                      <span className="text-[10px] font-bold" style={{ color: '#EC4899' }}>
                        {bans.length}
                      </span>
                    </div>
                  </div>
                  {bans.length === 0 ? (
                    <p className="text-[10px] text-center py-4" style={{ color: 'var(--text-muted)' }}>
                      No banned users.
                    </p>
                  ) : (
                    <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {bans.map((b) => (
                        <div key={b.id} className="p-3 text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }} title={b.id}>
                              {b.id}
                            </span>
                            <button
                              onClick={() => handleUnban(b.id)}
                              className="text-[10px] px-1.5 py-0.5 rounded text-[#2EE6C5] hover:bg-[#2EE6C5]/10"
                            >
                              Unban
                            </button>
                          </div>
                          <p className="text-[10px] text-[var(--text-muted)] truncate" title={b.reason}>
                            {b.reason}
                          </p>
                          <p className="text-[9px] text-[var(--text-muted)] mt-0.5">
                            {new Date(b.bannedAt).toLocaleDateString()} · by {b.bannedBy}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Rooms */}
            <div>
              <h2 className="text-sm font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
                Chat Rooms
              </h2>
              <div className="surface-card rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="grid grid-cols-12 p-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    <span className="col-span-7">Room</span>
                    <span className="col-span-3">Created By</span>
                    <span className="col-span-2">Action</span>
                  </div>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {/* Default rooms + any created rooms. We render from stats knowledge; fetch live list below. */}
                  {stats?.totalRooms === 0 && (
                    <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>
                      No rooms.
                    </div>
                  )}
                  {/* Rooms are listed by the client fetch below via /api/rooms */}
                  <div id="admin-rooms-list" />
                </div>
              </div>
            </div>

            <div className="mt-6 p-3 text-[10px] text-[var(--text-muted)] text-center">
              Admin session expires after 8 hours. Re-authenticate at /admin/login.
            </div>
          </>
        )}
      </div>
    </WorkspaceShell>
  );
}
