import { useState, useEffect, useCallback } from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, Clock, Coins, RotateCcw, Save } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, DateRangeBar, ErrorBanner, EmptyState } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';

const AdminAIUsage = () => {
  const { isDark } = useTheme();
  const { refreshPlatformStatus } = useAuth();
  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [data, setData] = useState(null);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [dailyAiLimit, setDailyAiLimit] = useState(20);
  const [savingLimits, setSavingLimits] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAiData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usageRes, settingsRes] = await Promise.all([
        adminService.getAiUsage({
          range,
          startDate: range === 'custom' ? startDate : undefined,
          endDate: range === 'custom' ? endDate : undefined
        }),
        adminService.getSettings()
      ]);
      setData(usageRes.data);
      if (settingsRes.data) {
        setAiEnabled(settingsRes.data.aiEnabled !== false);
        setDailyAiLimit(Number(settingsRes.data.dailyAiLimit ?? 20));
      }
    } catch (err) {
      setError(err.message || 'Failed to load AI usage analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, startDate, endDate]);

  useEffect(() => {
    loadAiData();
  }, [loadAiData]);

  const handleSaveAiPolicy = async (e) => {
    e.preventDefault();
    setSavingLimits(true);
    try {
      await adminService.updateSettings({
        aiEnabled,
        dailyAiLimit: Number(dailyAiLimit),
        reason: 'Updated AI policy from AI Usage dashboard'
      });
      await refreshPlatformStatus();
      toast.success('AI quota & availability updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update AI settings');
    } finally {
      setSavingLimits(false);
    }
  };

  const handleResetUserQuota = async (userId, name) => {
    try {
      await adminService.resetUserAiQuota(userId, `Admin reset daily AI quota for ${name}`);
      toast.success(`Daily AI quota reset for ${name}`);
      loadAiData();
    } catch (err) {
      toast.error(err.message || 'Failed to reset quota');
    }
  };

  const gridStroke = isDark ? '#49383D' : '#E5D9C9';
  const tickStyle = { fill: isDark ? '#C9BAB2' : '#625851', fontSize: 11 };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Gemini AI Usage Management"
        subtitle="Track request volume, latency, token metrics, and enforce daily quotas (prompts & resume content are never logged)"
      />

      <DateRangeBar
        range={range}
        setRange={setRange}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        onRefresh={loadAiData}
        loading={loading}
      />

      {error ? (
        <ErrorBanner message={error} onRetry={loadAiData} />
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
              <Sparkles className="w-5 h-5 text-[var(--color-secondary)] mb-2" />
              <div className="text-2xl font-bold text-[var(--color-heading)]">{data?.totalRequests ?? 0}</div>
              <div className="text-xs text-[var(--color-body)] mt-1">Total Gemini Requests</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
              <CheckCircle2 className="w-5 h-5 text-[var(--color-success)] mb-2" />
              <div className="text-2xl font-bold text-[var(--color-heading)]">{data?.successfulRequests ?? 0}</div>
              <div className="text-xs text-[var(--color-body)] mt-1">Successful ({data?.dailyUsage ?? 0} today)</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
              <AlertTriangle className="w-5 h-5 text-[var(--color-warning)] mb-2" />
              <div className="text-2xl font-bold text-[var(--color-heading)]">{data?.failedRequests ?? 0}</div>
              <div className="text-xs text-[var(--color-body)] mt-1">Failed AI Requests</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
              <Clock className="w-5 h-5 text-[var(--color-primary)] dark:text-[#DFC690] mb-2" />
              <div className="text-2xl font-bold text-[var(--color-heading)]">{data?.avgResponseMs ?? 0} ms</div>
              <div className="text-xs text-[var(--color-body)] mt-1">Avg Response Time</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
              <Coins className="w-5 h-5 text-[var(--color-secondary)] mb-2" />
              <div className="text-2xl font-bold text-[var(--color-heading)]">
                {(data?.totalTokens ?? 0).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-[var(--color-body)] mt-1">Tracked Token Usage</div>
            </div>
          </div>

          {/* Policy Controls */}
          <AdminCard title="AI Controls & Daily Quota Enforcement" subtitle="Changes apply immediately across all backend AI endpoints">
            <form onSubmit={handleSaveAiPolicy} className="flex flex-wrap items-end gap-5">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiEnabled}
                  onChange={(e) => setAiEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#6B172B]"
                />
                <span className="text-sm font-medium text-[var(--color-heading)]">
                  Enable Gemini AI Features Globally
                </span>
              </label>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">
                  Daily Request Limit per User (0 = unlimited)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={dailyAiLimit}
                  onChange={(e) => setDailyAiLimit(e.target.value)}
                  className="w-40 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
                />
              </div>

              <button
                type="submit"
                disabled={savingLimits}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {savingLimits ? 'Saving...' : 'Save AI Policy'}
              </button>
            </form>
          </AdminCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AdminCard title="AI Requests Over Time" subtitle="Success vs failed breakdown">
              {data?.trend?.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="date" tick={tickStyle} />
                      <YAxis allowDecimals={false} tick={tickStyle} />
                      <Tooltip />
                      <Legend />
                      <Area type="monotone" dataKey="success" name="Success" stroke="#1F4B3C" fill="#1F4B3C" fillOpacity={0.25} />
                      <Area type="monotone" dataKey="failed" name="Failed" stroke="#C87D28" fill="#C87D28" fillOpacity={0.25} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyState />}
            </AdminCard>

            <AdminCard title="Usage by AI Feature" subtitle="Summary, experience, skills, cover letter, grammar, ATS">
              {data?.byFeature?.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.byFeature}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="feature" tick={tickStyle} />
                      <YAxis allowDecimals={false} tick={tickStyle} />
                      <Tooltip />
                      <Bar dataKey="total" name="Requests" fill="#6B172B" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyState />}
            </AdminCard>
          </div>

          <AdminCard title="Top Users by AI Consumption" subtitle="Reset an individual user's daily quota with audit logging">
            {data?.topUsers?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[var(--color-heading)]">
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Masked Email</th>
                      <th className="py-2.5 px-3">Plan</th>
                      <th className="py-2.5 px-3">Total Requests</th>
                      <th className="py-2.5 px-3">Today</th>
                      <th className="py-2.5 px-3 text-right">Quota</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {data.topUsers.map((u) => (
                      <tr key={u._id}>
                        <td className="py-2.5 px-3 font-semibold text-[var(--color-heading)]">{u.name}</td>
                        <td className="py-2.5 px-3 font-mono">{u.maskedEmail}</td>
                        <td className="py-2.5 px-3 capitalize">{u.plan}</td>
                        <td className="py-2.5 px-3 font-semibold">{u.aiUsageCount}</td>
                        <td className="py-2.5 px-3">{u.dailyAiUsageCount}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleResetUserQuota(u._id, u.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--color-secondary)]/50 text-[var(--color-primary)] dark:text-[#DFC690] hover:bg-[var(--color-secondary)]/10 font-semibold"
                          >
                            <RotateCcw className="w-3 h-3" /> Reset Daily
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState title="No AI usage recorded yet" />}
          </AdminCard>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminAIUsage;
