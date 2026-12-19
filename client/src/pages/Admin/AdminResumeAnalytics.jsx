import { useState, useEffect, useCallback } from 'react';
import { FileText, Download, Calendar, Users, Award, RefreshCw } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, ErrorBanner, EmptyState } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';
import { useTheme } from '../../context/ThemeContext';

const AdminResumeAnalytics = () => {
  const { isDark } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getResumeStats();
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load resume statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const kpis = [
    { label: 'Total Resumes Created', value: data?.totalResumes ?? 0, icon: FileText },
    { label: 'Created Today (IST)', value: data?.resumesToday ?? 0, icon: Calendar },
    { label: 'Created This Month', value: data?.resumesThisMonth ?? 0, icon: Calendar },
    { label: 'Avg Resumes Per User', value: data?.avgResumesPerUser ?? 0, icon: Users },
    { label: 'Total Resume Downloads', value: data?.totalDownloads ?? 0, icon: Download }
  ];

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Resume Analytics"
        subtitle="Aggregated creation and export activity (private resume contents are never exposed)"
        actions={
          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error ? (
        <ErrorBanner message={error} onRetry={loadStats} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {kpis.map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 shadow-[0_4px_20px_rgba(41,35,33,0.06)]"
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--color-beige)] flex items-center justify-center text-[var(--color-primary)] dark:text-[#DFC690] mb-3">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="text-2xl font-bold text-[var(--color-heading)] tabular-nums">{value}</div>
                <div className="text-xs text-[var(--color-body)] mt-1">{label}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AdminCard title="Most Popular Template" subtitle="Highest total resume count">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#6B172B] text-[#DFC690] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-lg font-bold text-[var(--color-heading)] capitalize">
                    {data?.mostPopularTemplate?.template || 'No data yet'}
                  </div>
                  <div className="text-xs text-[var(--color-body)]">
                    {data?.mostPopularTemplate
                      ? `${data.mostPopularTemplate.count} resumes • ${data.mostPopularTemplate.downloads} downloads`
                      : 'Create resumes to track popularity'}
                  </div>
                </div>
              </div>
            </AdminCard>

            <AdminCard title="Least Used Template" subtitle="Opportunity to promote or refine">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[var(--color-beige)] text-[var(--color-primary)] dark:text-[#DFC690] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-lg font-bold text-[var(--color-heading)] capitalize">
                    {data?.leastUsedTemplate?.template || '—'}
                  </div>
                  <div className="text-xs text-[var(--color-body)]">
                    {data?.leastUsedTemplate
                      ? `${data.leastUsedTemplate.count} resumes • ${data.leastUsedTemplate.downloads} downloads`
                      : '—'}
                  </div>
                </div>
              </div>
            </AdminCard>
          </div>

          <AdminCard title="30-Day Resume Creation Trend" subtitle="Daily new resumes created (Asia/Kolkata)">
            {data?.creationTrend?.length ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.creationTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#49383D' : '#E5D9C9'} />
                    <XAxis dataKey="date" tick={{ fill: isDark ? '#C9BAB2' : '#625851', fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: isDark ? '#C9BAB2' : '#625851', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#2B2225' : '#FFFFFF',
                        borderColor: isDark ? '#49383D' : '#E5D9C9',
                        borderRadius: '12px'
                      }}
                    />
                    <Area type="monotone" dataKey="count" name="Resumes Created" stroke="#6B172B" fill="#C6A15B" fillOpacity={0.28} strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState />
            )}
          </AdminCard>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminResumeAnalytics;
