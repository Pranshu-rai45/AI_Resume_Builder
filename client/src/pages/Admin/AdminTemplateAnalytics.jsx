import { useState, useEffect, useCallback } from 'react';
import { Layers, RefreshCw } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';

const AdminTemplateAnalytics = () => {
  const { isDark } = useTheme();
  const { platformStatus } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getTemplateStats();
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load template analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const disabledTemplates = platformStatus?.disabledTemplates || [];
  const distribution = data?.distribution || [];

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Template Analytics"
        subtitle="Usage share and download performance across all 10 ResumeAI templates"
        actions={
          <button
            type="button"
            onClick={loadTemplates}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error ? (
        <ErrorBanner message={error} onRetry={loadTemplates} />
      ) : (
        <div className="space-y-6">
          <AdminCard title="Template Usage & Downloads Comparison" subtitle="All 10 templates compared side by side">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#49383D' : '#E5D9C9'} />
                  <XAxis dataKey="template" tick={{ fill: isDark ? '#C9BAB2' : '#625851', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: isDark ? '#C9BAB2' : '#625851', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#2B2225' : '#FFFFFF',
                      borderColor: isDark ? '#49383D' : '#E5D9C9',
                      borderRadius: '12px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="count" name="Resumes Created" fill="#6B172B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="downloads" name="Total Downloads" fill="#C6A15B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </AdminCard>

          <AdminCard title="Per-Template Breakdown" subtitle="Manage template availability in Website Settings">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {distribution.map((t) => {
                const isDisabled = disabledTemplates.includes(t.template);
                return (
                  <div
                    key={t.template}
                    className="p-4 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[var(--color-secondary)]" />
                        <span className="text-sm font-bold text-[var(--color-heading)] capitalize">{t.template}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isDisabled ? 'bg-red-500/15 text-red-500' : 'bg-[#1F4B3C]/15 text-[var(--color-success)]'
                      }`}>
                        {isDisabled ? 'Disabled' : 'Active'}
                      </span>
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--color-body)]">Resumes</span>
                        <span className="font-semibold text-[var(--color-heading)]">{t.count}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--color-body)]">Downloads</span>
                        <span className="font-semibold text-[var(--color-heading)]">{t.downloads}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--color-body)]">Share</span>
                        <span className="font-semibold text-[var(--color-secondary)]">{t.sharePercent}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </AdminCard>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminTemplateAnalytics;
