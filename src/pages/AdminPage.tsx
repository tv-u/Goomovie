import {
  Activity,
  BarChart3,
  Clock,
  DollarSign,
  Download,
  Eye,
  Film,
  Globe,
  Lock,
  LogOut,
  Monitor,
  MousePointerClick,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Tv,
  Users,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {INDUSTRY_REGIONS, WORLD_INDUSTRY_DIRECTORY} from '../data/industries';
import {
  RANGE_OPTIONS,
  aggregateAnalytics,
  claimLocalAdmin,
  formatWatchDuration,
  isLocalAdminClaimed,
  loadLocalEvents,
  verifyLocalAdmin,
  type AnalyticsRange,
  type AnalyticsSummary,
} from '../lib/analytics';
import {isStaticHost} from '../lib/router';
import type {MediaItem} from '../types';

interface AdminPageProps {
  catalog: MediaItem[];
  tmdbLive: boolean;
}

type AuthMode = 'loading' | 'setup' | 'login';

export function AdminPage({catalog, tmdbLive}: AdminPageProps) {
  const staticMode = isStaticHost();
  const [authMode, setAuthMode] = useState<AuthMode>('loading');
  const [dataSource, setDataSource] = useState<'server' | 'local'>(staticMode ? 'local' : 'server');

  // Session token & auth state held strictly in React memory (never localStorage/sessionStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<string>('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [range, setRange] = useState<AnalyticsRange>('24h');
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState('');

  const [adsterraState, setAdsterraState] = useState<{
    configured: boolean;
    loading: boolean;
    error?: string;
    startDate?: string;
    finishDate?: string;
    totals?: {impressions: number; clicks: number; ctr: number; cpm: number; revenue: number};
    daily?: Array<{date: string; impressions: number; clicks: number; ctr: number; cpm: number; revenue: number}>;
  }>({configured: false, loading: false});

  // Check whether server/local admin credentials are already configured
  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      if (staticMode) {
        if (!active) return;
        setDataSource('local');
        setAuthMode(isLocalAdminClaimed() ? 'login' : 'setup');
        return;
      }
      try {
        const res = await fetch('/api/admin/status', {cache: 'no-store'});
        if (!res.ok) throw new Error('status_failed');
        const data = (await res.json()) as {ready?: boolean};
        if (!active) return;
        setDataSource('server');
        setAuthMode(data.ready ? 'login' : 'setup');
      } catch {
        if (!active) return;
        setDataSource('local');
        setAuthMode(isLocalAdminClaimed() ? 'login' : 'setup');
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, [staticMode]);

  const fetchAnalytics = useCallback(
    async (activeRange: AnalyticsRange, token: string | null) => {
      setLoadingStats(true);
      setStatsError('');
      try {
        if (dataSource === 'server' && token) {
          const res = await fetch(`/api/admin/analytics?range=${encodeURIComponent(activeRange)}`, {
            headers: {Authorization: `Bearer ${token}`},
            cache: 'no-store',
          });
          if (res.status === 401) {
            setSessionToken(null);
            setAdminUser('');
            setAuthError('Session expired. Please sign in again.');
            return;
          }
          if (!res.ok) throw new Error('fetch_failed');
          const data = (await res.json()) as {summary: AnalyticsSummary};
          setSummary(data.summary);

          // Fetch live Adsterra revenue/stats from protected server proxy
          setAdsterraState((prev) => ({...prev, loading: true, error: undefined}));
          try {
            const adRes = await fetch(
              `/api/admin/adsterra/stats?range=${encodeURIComponent(activeRange)}`,
              {
                headers: {Authorization: `Bearer ${token}`},
                cache: 'no-store',
              },
            );
            const adData = (await adRes.json()) as {
              configured?: boolean;
              error?: string;
              startDate?: string;
              finishDate?: string;
              totals?: {impressions: number; clicks: number; ctr: number; cpm: number; revenue: number};
              daily?: Array<{date: string; impressions: number; clicks: number; ctr: number; cpm: number; revenue: number}>;
            };
            if (!adRes.ok) {
              setAdsterraState({
                configured: Boolean(adData.configured),
                loading: false,
                error: adData.error || 'Could not load Adsterra stats.',
              });
            } else {
              setAdsterraState({
                configured: Boolean(adData.configured),
                loading: false,
                startDate: adData.startDate,
                finishDate: adData.finishDate,
                totals: adData.totals,
                daily: adData.daily,
              });
            }
          } catch {
            setAdsterraState({
              configured: false,
              loading: false,
              error: 'Unable to reach Adsterra stats route.',
            });
          }
        } else {
          setSummary(aggregateAnalytics(loadLocalEvents(), activeRange));
          setAdsterraState({configured: false, loading: false});
        }
      } catch {
        setStatsError('Could not load analytics right now. Try refreshing.');
      } finally {
        setLoadingStats(false);
      }
    },
    [dataSource],
  );

  useEffect(() => {
    if (sessionToken) {
      void fetchAnalytics(range, sessionToken);
    }
  }, [sessionToken, range, fetchAnalytics]);

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setAuthError('Username must be at least 3 characters.');
      return;
    }
    if (password.length < 4) {
      setAuthError('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      if (dataSource === 'server') {
        const res = await fetch('/api/admin/setup', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({username: cleanUser, password}),
        });
        const data = (await res.json()) as {token?: string; username?: string; error?: string};
        if (!res.ok || !data.token) {
          setAuthError(data.error || 'Setup failed.');
          return;
        }
        setAdminUser(data.username || cleanUser);
        setSessionToken(data.token);
        setPassword('');
        setConfirmPassword('');
      } else {
        await claimLocalAdmin(cleanUser, password);
        setAdminUser(cleanUser);
        setSessionToken('local-memory-session');
        setPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setAuthError((err as Error)?.message || 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!username.trim() || !password) {
      setAuthError('Enter your admin username and password.');
      return;
    }
    setAuthBusy(true);
    try {
      if (dataSource === 'server') {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({username: username.trim(), password}),
        });
        const data = (await res.json()) as {token?: string; username?: string; error?: string};
        if (!res.ok || !data.token) {
          setAuthError(data.error || 'Invalid username or password.');
          return;
        }
        setAdminUser(data.username || username.trim());
        setSessionToken(data.token);
        setPassword('');
      } else {
        const ok = await verifyLocalAdmin(username.trim(), password);
        if (!ok) {
          setAuthError('Invalid username or password.');
          return;
        }
        setAdminUser(username.trim());
        setSessionToken('local-memory-session');
        setPassword('');
      }
    } catch {
      setAuthError('Unable to sign in right now.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    const token = sessionToken;
    setSessionToken(null);
    setAdminUser('');
    setSummary(null);
    setAuthError('');
    if (dataSource === 'server' && token) {
      void fetch('/api/admin/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${token}`},
      }).catch(() => {});
    }
  };

  const catalogHealth = useMemo(() => {
    const movies = catalog.filter((i) => i.category === 'movie').length;
    const tv = catalog.filter((i) => i.category === 'tv').length;
    const anime = catalog.filter((i) => i.category === 'anime').length;
    const withPoster = catalog.filter((i) => /^https?:\/\//.test(i.poster || '')).length;
    const posterPct = catalog.length > 0 ? Math.round((withPoster / catalog.length) * 100) : 0;
    return {
      total: catalog.length,
      movies,
      tv,
      anime,
      withPoster,
      posterPct,
      regions: INDUSTRY_REGIONS.length,
      industries: WORLD_INDUSTRY_DIRECTORY.length,
    };
  }, [catalog]);

  const handleExportJson = () => {
    if (!summary) return;
    const blob = new Blob([JSON.stringify({exportedAt: new Date().toISOString(), source: dataSource, summary}, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goomovies-analytics-${range}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (!summary) return;
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = [
      ['Metric', 'Value'],
      ['Range', range],
      ['Source', dataSource],
      ['Total Visits', summary.totalVisits],
      ['Unique Visitors', summary.uniqueVisitors],
      ['Total Watch Seconds', summary.totalWatchSeconds],
      ['Total Watch Formatted', formatWatchDuration(summary.totalWatchSeconds)],
      ['Title Views', summary.titleViews],
      ['Avg Watch Seconds / Visit', summary.avgWatchSecondsPerVisit],
      [],
      ['Top Title', 'Category', 'Views', 'Watch Seconds'],
      ...summary.topTitles.map((t) => [t.title, t.category, t.views, t.watchSeconds]),
    ];
    const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goomovies-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Unauthenticated Gate ---
  if (!sessionToken) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-7 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#00A8FF] via-[#00E5FF] to-[#8758FF] text-[#04101f] shadow-lg">
              {authMode === 'setup' ? <ShieldCheck className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {authMode === 'setup' ? 'First-Run Admin Setup' : 'Admin Analytics Sign In'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-[#AAB6C8]">
                {dataSource === 'server' ? 'Server-verified protected dashboard' : 'Local-device browser analytics mode'}
              </p>
            </div>
          </div>

          {authMode === 'loading' ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-[#AAB6C8]">
              Checking admin configuration…
            </div>
          ) : authMode === 'setup' ? (
            <form onSubmit={(e) => void handleSetup(e)} className="mt-6 space-y-4">
              <p className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs leading-relaxed text-cyan-800 dark:text-cyan-200">
                No admin account is set yet. Claim your admin username and password once — it is stored securely as a salted hash and never embedded in code.
              </p>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#AAB6C8]">Admin Username</span>
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username"
                  className="h-11 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#AAB6C8]">Create Password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 4 chars)"
                  className="h-11 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#AAB6C8]">Confirm Password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="h-11 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </label>
              {authError && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-medium text-red-700 dark:text-red-300">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="btn-primary h-11 w-full text-sm font-bold disabled:opacity-60"
              >
                {authBusy ? 'Creating Admin Account…' : 'Create Admin Account & Open Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleLogin(e)} className="mt-6 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#AAB6C8]">Username</span>
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Admin username"
                  className="h-11 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#AAB6C8]">Password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Admin password"
                  className="h-11 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </label>
              {authError && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-medium text-red-700 dark:text-red-300">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="btn-primary h-11 w-full text-sm font-bold disabled:opacity-60"
              >
                {authBusy ? 'Signing In…' : 'Sign In to Analytics'}
              </button>
              <p className="text-center text-[11px] text-slate-500 dark:text-[#AAB6C8]/80">
                Session stays in memory only and clears automatically when you close this tab.
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  // --- Authenticated Real Analytics Dashboard ---
  const maxSeriesVisits = Math.max(1, ...(summary?.series.map((s) => s.visits) || [1]));
  const maxSeriesWatch = Math.max(1, ...(summary?.series.map((s) => s.watchSeconds) || [1]));
  const totalDeviceVisits = Math.max(
    1,
    ...(summary ? [summary.byDevice.reduce((acc, d) => acc + d.visits, 0)] : [1]),
  );

  return (
    <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              GOOMOVIES Admin Analytics
            </h1>
            <span
              className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                dataSource === 'server'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
              }`}
            >
              {dataSource === 'server' ? 'Live Server Data' : 'Local Device Data'}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-[#AAB6C8]">
            Signed in as <strong className="text-slate-900 dark:text-white">{adminUser}</strong> · 100% real tracked visits and watch time (zero fake or dummy numbers).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchAnalytics(range, sessionToken)}
            disabled={loadingStats}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!summary}
            className="btn-secondary h-9 px-3 text-xs disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={!summary}
            className="btn-secondary h-9 px-3 text-xs disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Time Range Selector */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Analytics time range">
        {RANGE_OPTIONS.map((opt) => {
          const active = range === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setRange(opt.value)}
              className={`h-9 rounded-xl px-3.5 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f] shadow-[0_6px_18px_-6px_rgba(0,229,255,0.7)]'
                  : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] text-slate-700 dark:text-[#AAB6C8] hover:border-[#00A8FF]/50'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {statsError && (
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {statsError}
        </div>
      )}

      {dataSource === 'local' && (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          You are viewing static hosting (GitHub Pages / Cloudflare Pages), so counts reflect real visits and watch time recorded in this browser only. For worldwide multi-user analytics across all visitors, deploy with the Node/Express server (`server.ts`) or connect a persistent backend.
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          {label: 'Total Visits', value: String(summary?.totalVisits ?? 0), icon: Eye, color: 'text-[#00E5FF]'},
          {label: 'Unique Visitors', value: String(summary?.uniqueVisitors ?? 0), icon: Users, color: 'text-[#8758FF]'},
          {label: 'Total Watch Time', value: formatWatchDuration(summary?.totalWatchSeconds ?? 0), icon: Clock, color: 'text-[#20D99A]'},
          {label: 'Title Views', value: String(summary?.titleViews ?? 0), icon: Film, color: 'text-amber-400'},
          {label: 'Avg Watch / Visit', value: formatWatchDuration(summary?.avgWatchSecondsPerVisit ?? 0), icon: Activity, color: 'text-rose-400'},
        ].map(({label, value, icon: Icon, color}) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-5 shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#AAB6C8]">{label}</span>
              <Icon className={`h-4 w-4 ${color}`} aria-hidden="true" />
            </div>
            <p className="mt-3 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* Activity Chart */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Real Visits &amp; Watch Time Activity
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-[#AAB6C8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#00A8FF]" />
              Visits
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#20D99A]" />
              Watch Time
            </span>
          </div>
        </div>

        {summary && summary.eventCount > 0 ? (
          <div className="grid grid-cols-6 gap-2 pt-4 sm:grid-cols-12">
            {summary.series.map((bucket, idx) => {
              const visitPct = Math.round((bucket.visits / maxSeriesVisits) * 100);
              const watchPct = Math.round((bucket.watchSeconds / maxSeriesWatch) * 100);
              return (
                <div key={`${bucket.label}-${idx}`} className="flex flex-col items-center gap-2">
                  <div
                    className="flex h-36 w-full items-end justify-center gap-1 rounded-lg bg-slate-100 dark:bg-[#141F32]/70 px-1 pt-2"
                    title={`${bucket.label}: ${bucket.visits} visits, ${formatWatchDuration(bucket.watchSeconds)} watch time`}
                  >
                    <div
                      className="w-1/2 rounded-t bg-gradient-to-t from-[#0077CC] to-[#00E5FF] transition-all"
                      style={{height: `${bucket.visits > 0 ? Math.max(8, visitPct) : 0}%`}}
                    />
                    <div
                      className="w-1/2 rounded-t bg-gradient-to-t from-[#109467] to-[#20D99A] transition-all"
                      style={{height: `${bucket.watchSeconds > 0 ? Math.max(8, watchPct) : 0}%`}}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-[#AAB6C8] truncate max-w-full">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 py-12 text-center text-sm text-slate-500 dark:text-[#AAB6C8]">
            No real visits or watch-time events recorded yet for this time range. Open movies or browse pages to start seeing live data.
          </div>
        )}
      </section>

      {/* Breakdowns: Devices + Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 shadow-md space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Device Breakdown
          </h2>
          <div className="space-y-3">
            {(summary?.byDevice || [
              {device: 'mobile', visits: 0, uniqueVisitors: 0},
              {device: 'tablet', visits: 0, uniqueVisitors: 0},
              {device: 'desktop', visits: 0, uniqueVisitors: 0},
            ]).map((d) => {
              const Icon = d.device === 'mobile' ? Smartphone : d.device === 'tablet' ? Tablet : Monitor;
              const pct = summary && summary.totalVisits > 0 ? Math.round((d.visits / totalDeviceVisits) * 100) : 0;
              return (
                <div key={d.device} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold capitalize text-slate-800 dark:text-white">
                      <Icon className="h-4 w-4 text-[#00E5FF]" />
                      {d.device}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-[#AAB6C8]">
                      {d.visits} visits · {d.uniqueVisitors} unique ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#141F32]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00A8FF] to-[#8758FF]"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 shadow-md space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Category Breakdown
          </h2>
          {summary && summary.byCategory.length > 0 ? (
            <div className="space-y-2.5">
              {summary.byCategory.slice(0, 8).map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#141F32]/70 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-semibold capitalize text-slate-800 dark:text-white">
                    {c.category}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-[#AAB6C8]">
                    {c.visits} visits · {formatWatchDuration(c.watchSeconds)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-slate-500 dark:text-[#AAB6C8]">
              Category stats appear automatically as users browse movies, TV, anime, and industries.
            </p>
          )}
        </section>
      </div>

      {/* Top Watched Titles */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 shadow-md space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Top Watched Titles
        </h2>
        {summary && summary.topTitles.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#AAB6C8]">
                  <th className="py-2.5 pr-4 font-semibold">Title</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">TMDB ID</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Heartbeats</th>
                  <th className="py-2.5 font-semibold text-right">Watch Time</th>
                </tr>
              </thead>
              <tbody>
                {summary.topTitles.map((t) => (
                  <tr
                    key={t.mediaId}
                    className="border-b border-slate-100 dark:border-white/5 text-slate-800 dark:text-slate-100"
                  >
                    <td className="py-2.5 pr-4 font-semibold">{t.title}</td>
                    <td className="py-2.5 pr-4 capitalize text-slate-500 dark:text-[#AAB6C8]">{t.category}</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-500 dark:text-[#AAB6C8]">{t.mediaId}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-right">{t.views}</td>
                    <td className="py-2.5 font-mono tabular-nums text-right text-[#20D99A]">
                      {formatWatchDuration(t.watchSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-4 text-sm text-slate-500 dark:text-[#AAB6C8]">
            No watch-time sessions recorded in this time range yet.
          </p>
        )}
      </section>

      {/* Live Adsterra Revenue & Impressions (Server-side X-API-Key) */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-[#20D99A]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Adsterra Account Earnings
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-[#AAB6C8]">
            {adsterraState.configured
              ? adsterraState.startDate && adsterraState.finishDate
                ? `${adsterraState.startDate} → ${adsterraState.finishDate}`
                : 'Connected via server API key'
              : 'Server API key not set'}
          </span>
        </div>

        {adsterraState.loading ? (
          <p className="py-4 text-sm text-slate-500 dark:text-[#AAB6C8]">
            Loading live Adsterra stats…
          </p>
        ) : adsterraState.error ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300">
            {adsterraState.error}
          </div>
        ) : !adsterraState.configured ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141F32]/50 p-4 text-xs leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
            To see live Adsterra revenue, impressions, clicks, CTR, and CPM here, add{' '}
            <code className="rounded bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
              ADSTERRA_API_KEY
            </code>{' '}
            (and optional{' '}
            <code className="rounded bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
              ADSTERRA_DOMAIN_ID
            </code>
            ) in your server environment secrets (<strong>Settings → Secrets</strong>) — the key stays strictly server-side and is never exposed in browser code.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                {label: 'Revenue', value: `$${(adsterraState.totals?.revenue ?? 0).toFixed(4)}`, icon: DollarSign, color: 'text-[#20D99A]'},
                {label: 'Impressions', value: String(adsterraState.totals?.impressions ?? 0), icon: Eye, color: 'text-[#00E5FF]'},
                {label: 'Clicks', value: String(adsterraState.totals?.clicks ?? 0), icon: MousePointerClick, color: 'text-[#8758FF]'},
                {label: 'CTR', value: `${(adsterraState.totals?.ctr ?? 0).toFixed(2)}%`, icon: Activity, color: 'text-amber-400'},
                {label: 'Avg CPM', value: `$${(adsterraState.totals?.cpm ?? 0).toFixed(3)}`, icon: BarChart3, color: 'text-rose-400'},
              ].map(({label, value, icon: Icon, color}) => (
                <div key={label} className="rounded-xl bg-slate-50 dark:bg-[#141F32]/70 p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#AAB6C8]">
                    <span>{label}</span>
                    <Icon className={`h-3.5 w-3.5 ${color}`} aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 font-display text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {adsterraState.daily && adsterraState.daily.length > 0 ? (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#AAB6C8]">
                      <th className="py-2 pr-4 font-semibold">Date</th>
                      <th className="py-2 pr-4 font-semibold text-right">Impressions</th>
                      <th className="py-2 pr-4 font-semibold text-right">Clicks</th>
                      <th className="py-2 pr-4 font-semibold text-right">CTR</th>
                      <th className="py-2 pr-4 font-semibold text-right">CPM</th>
                      <th className="py-2 font-semibold text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adsterraState.daily.slice(0, 14).map((row) => (
                      <tr key={row.date} className="border-b border-slate-100 dark:border-white/5 text-slate-800 dark:text-slate-100">
                        <td className="py-2 pr-4 font-mono">{row.date}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-right">{row.impressions}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-right">{row.clicks}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-right">{row.ctr.toFixed(2)}%</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-right">${row.cpm.toFixed(3)}</td>
                        <td className="py-2 font-mono tabular-nums text-right text-[#20D99A]">${row.revenue.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-[#AAB6C8]">
                No Adsterra impressions recorded yet for this date range.
              </p>
            )}
          </>
        )}
      </section>

      {/* Live Catalog Health */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 shadow-md space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Live Catalog &amp; Sync Health
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-[#AAB6C8]">
            <Globe className="h-3.5 w-3.5 text-[#00E5FF]" />
            {tmdbLive ? 'TMDB Live API Connected' : 'Synced Static Catalog Active'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {label: 'Total Indexed', value: catalogHealth.total, icon: Film},
            {label: 'Movies', value: catalogHealth.movies, icon: Film},
            {label: 'TV Shows', value: catalogHealth.tv, icon: Tv},
            {label: 'Anime', value: catalogHealth.anime, icon: Activity},
            {label: 'World Industries', value: `${catalogHealth.industries} (${catalogHealth.regions} regions)`, icon: Globe},
            {label: 'Verified Posters', value: `${catalogHealth.posterPct}%`, icon: ShieldCheck},
          ].map(({label, value, icon: Icon}) => (
            <div key={label} className="rounded-xl bg-slate-50 dark:bg-[#141F32]/70 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#AAB6C8]">
                <span>{label}</span>
                <Icon className="h-3.5 w-3.5 text-[#00E5FF]" />
              </div>
              <p className="mt-1.5 font-display text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {value}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
