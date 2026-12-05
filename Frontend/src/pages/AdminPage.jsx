import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { request } from '../api';
import BrandMark from '../components/BrandMark';

const loadAdminSnapshot = async () => {
  const [meData, statsData] = await Promise.all([
    request('/api/auth/me').catch(() => null),
    request('/api/admin/stats'),
  ]);
  return {
    user: meData?.user || null,
    stats: statsData,
  };
};

const AdminPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError('');
    setForbidden(false);
    try {
      const snapshot = await loadAdminSnapshot();
      if (snapshot.user) setUser(snapshot.user);
      setStats(snapshot.stats);
      setLastUpdated(new Date());
    } catch (err) {
      if (err.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }
      if (err.status === 403) {
        setForbidden(true);
      }
      setError(err.message || 'Failed to load stats');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    let cancelled = false;
    const init = async () => {
      try {
        const snapshot = await loadAdminSnapshot();
        if (cancelled) return;
        if (snapshot.user) setUser(snapshot.user);
        setStats(snapshot.stats);
        setLastUpdated(new Date());
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        if (err.status === 403) {
          setForbidden(true);
        }
        setError(err.message || 'Failed to load stats');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const resolved = stats?.resolvedByAi ?? 0;
  const escalated = stats?.escalatedToHuman ?? 0;
  const total = resolved + escalated;
  const resolvedPct = total > 0 ? Math.round((resolved / total) * 100) : 0;
  const escalatedPct = total > 0 ? 100 - resolvedPct : 0;

  return (
    <div className="min-h-screen bg-paper-canvas flex flex-col">
      <header className="bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 sm:px-8 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="w-8 h-8 text-[var(--accent)]" />
            <div>
              <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                Customer Support
              </span>
              <span className="block font-mono-code text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Admin Operations
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/support"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] transition-colors"
            >
              Support Queue
            </Link>
            {user?.email && (
              <span className="hidden sm:inline text-xs text-[var(--ink-secondary)]">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-10">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
            <div>
              <p className="font-mono-code text-xs uppercase tracking-wider text-[var(--accent)]">
                Live Desk Metrics
              </p>
              <h1 className="font-display text-3xl font-medium tracking-tight text-[var(--ink-primary)] mt-1">
                Support Resolution Overview
              </h1>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                Counts across all conversations resolved autonomously by the AI agent versus handed off to human support.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {lastUpdated && (
                <span className="font-mono-code text-xs text-[var(--ink-muted)]">
                  Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading || refreshing}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-8 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-6 text-sm text-[var(--status-danger-ink)]"
            >
              <p className="font-semibold">
                {forbidden ? 'Admin access required' : 'Could not load statistics'}
              </p>
              <p className="mt-1">{error}</p>
              {forbidden && (
                <Link
                  to="/chat"
                  className="mt-4 inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  Return to Support Chat
                </Link>
              )}
            </div>
          ) : loading ? (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="h-40 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] animate-pulse" />
              <div className="h-40 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] animate-pulse" />
            </div>
          ) : (
            <>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[0_1px_2px_rgba(28,27,24,0.04)] border-t-4 border-t-[var(--accent)]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--ink-secondary)]">
                      Resolved by AI
                    </h2>
                    <span className="rounded-full border border-[var(--status-resolved-border)] bg-[var(--status-resolved-bg)] px-2.5 py-0.5 font-mono-code text-xs text-[var(--status-resolved-ink)]">
                      {resolvedPct}%
                    </span>
                  </div>
                  <p className="mt-4 font-display text-5xl font-medium tabular-nums text-[var(--ink-primary)]">
                    {resolved}
                  </p>
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    Conversations answered from order data and policy docs without escalation.
                  </p>
                </section>

                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[0_1px_2px_rgba(28,27,24,0.04)] border-t-4 border-t-[#D97706]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--ink-secondary)]">
                      Escalated to human
                    </h2>
                    <span className="rounded-full border border-[var(--status-escalated-border)] bg-[var(--status-escalated-bg)] px-2.5 py-0.5 font-mono-code text-xs text-[var(--status-escalated-ink)]">
                      {escalatedPct}%
                    </span>
                  </div>
                  <p className="mt-4 font-display text-5xl font-medium tabular-nums text-[var(--ink-primary)]">
                    {escalated}
                  </p>
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    Threads routed to a human specialist due to low confidence or direct request.
                  </p>
                </section>
              </div>

              <section className="mt-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-secondary)] mb-2.5">
                  <span>Outcome Distribution</span>
                  <span className="font-mono-code text-[var(--ink-muted)]">
                    {total} completed {total === 1 ? 'thread' : 'threads'}
                  </span>
                </div>
                {total > 0 ? (
                  <div
                    className="h-3 w-full rounded-full overflow-hidden bg-[var(--bg-subtle)] flex"
                    role="img"
                    aria-label={`${resolvedPct}% resolved by AI, ${escalatedPct}% escalated to human`}
                  >
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${resolvedPct}%` }}
                    />
                    <div
                      className="h-full bg-[#D97706] transition-all duration-300"
                      style={{ width: `${escalatedPct}%` }}
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">
                    No resolved or escalated conversations recorded yet.
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminPage;
