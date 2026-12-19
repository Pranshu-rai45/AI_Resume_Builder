import { useState, useEffect, useCallback } from 'react';
import {
  Users, Wifi, Activity, UserCheck, UserPlus, CalendarPlus, ShieldCheck,
  ShieldAlert, UserX, FileText, Download, Sparkles, AlertTriangle,
  MessageSquare, Globe, RefreshCw, TrendingUp, TrendingDown, Clock
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area } from 'recharts';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, StatSkeletonGrid, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';

const CARD_META = {
  totalUsers: { icon: Users, accent: '#6B172B' },
  onlineUsers: { icon: Wifi, accent: '#1F4B3C' },
  dailyActiveUsers: { icon: Activity, accent: '#C6A15B' },
  monthlyActiveUsers: { icon: UserCheck, accent: '#6B172B' },
  newUsersToday: { icon: UserPlus, accent: '#1F4B3C' },
  newUsersThisMonth: { icon: CalendarPlus, accent: '#C6A15B' },
  verifiedUsers: { icon: ShieldCheck, accent: '#1F4B3C' },
  unverifiedUsers: { icon: ShieldAlert, accent: '#C87D28' },
  blockedUsers: { icon: UserX, accent: '#A46F6B' },
  totalResumes: { icon: FileText, accent: '#6B172B' },
  totalDownloads: { icon: Download, accent: '#C6A15B' },
  totalAiRequests: { icon: Sparkles, accent: '#6B172B' },
  failedAiRequests: { icon: AlertTriangle, accent: '#C87D28' },
  totalFeedback: { icon: MessageSquare, accent: '#1F4B3C' },
  uniqueVisitors: { icon: Globe, accent: '#C6A15B' }
};

const formatIstTime = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium'
    });
  } catch {
    return iso;
  }
};

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const res = await adminService.getDashboard();
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Refresh stats every 45s while visible
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchDashboard({ silent: true });
      }
    }, 45 * 1000);
    return () => clearInterval(id);
  }, [fetchDashboard]);

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Platform Overview"
        subtitle={`Real-time MongoDB analytics • Reporting timezone: ${data?.timezone || 'Asia/Kolkata'}`}
        actions={
          <div className="flex items-center gap-3">
            {data?.updatedAt && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--color-body)] bg-[var(--color-surface)] border border-[var(--color-border)] px-3 py-1.5 rounded-xl">
                <Clock className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                Updated {formatIstTime(data.updatedAt)} IST
              </span>
            )}
            <button
              type="button"
              onClick={() => fetchDashboard({ silent: true })}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        }
      />

      {error ? (
        <ErrorBanner message={error} onRetry={() => fetchDashboard()} />
      ) : loading && !data ? (
        <StatSkeletonGrid count={15} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {(data?.cards || []).map((card) => {
            const meta = CARD_META[card.id] || { icon: Activity, accent: '#6B172B' };
            const Icon = meta.icon;
            const hasTrend = Array.isArray(card.trend) && card.trend.length > 0;
            const isPositive = typeof card.percentChange === 'number' && card.percentChange >= 0;

            return (
              <div
                key={card.id}
                className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 shadow-[0_4px_20px_rgba(41,35,33,0.06)] hover:border-[var(--color-secondary)]/70 transition-all flex flex-col justify-between min-h-[154px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[var(--color-beige)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-primary)] dark:text-[#DFC690]">
                    <Icon className="w-4 h-4" />
                  </div>

                  {card.hasHistoricalData && typeof card.percentChange === 'number' ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        isPositive
                          ? 'bg-[#1F4B3C]/12 text-[var(--color-success)]'
                          : 'bg-red-500/12 text-red-500'
                      }`}
                    >
                      {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {isPositive ? '+' : ''}
                      {card.percentChange}%
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--color-beige)] text-[var(--color-body)]">
                      {card.isEstimate ? '2m live est.' : 'No historical data'}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <div className="text-2xl font-bold text-[var(--color-heading)] tabular-nums">
                      {Number(card.value ?? 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs font-medium text-[var(--color-body)] mt-1">
                      {card.label}
                    </div>
                  </div>

                  {hasTrend && (
                    <div className="w-16 h-10 shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={card.trend}>
                          <Area
                            type="monotone"
                            dataKey="count"
                            stroke="#C6A15B"
                            strokeWidth={1.75}
                            fill="#C6A15B"
                            fillOpacity={0.22}
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminDashboard;
