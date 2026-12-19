import { useState, useEffect, useCallback } from 'react';
import { History, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, EmptyState, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';

const ACTION_TYPES = [
  { id: 'all', label: 'All Actions' },
  { id: 'ADMIN_LOGIN_SUCCESS', label: 'Admin Login Success' },
  { id: 'ADMIN_LOGIN_FAILED', label: 'Admin Login Failed' },
  { id: 'ADMIN_MFA_ENROLLED', label: 'Admin MFA Enrolled' },
  { id: 'USER_BLOCKED', label: 'User Blocked' },
  { id: 'USER_UNBLOCKED', label: 'User Unblocked' },
  { id: 'USER_FORCE_LOGOUT', label: 'User Force Logout' },
  { id: 'USER_SOFT_DELETED', label: 'User Soft Deleted' },
  { id: 'USER_RESTORED', label: 'User Restored' },
  { id: 'USER_AI_QUOTA_RESET', label: 'AI Quota Reset' },
  { id: 'WEBSITE_SETTINGS_UPDATED', label: 'Website Settings Updated' },
  { id: 'AI_SETTINGS_UPDATED', label: 'AI Policy Updated' },
  { id: 'ANNOUNCEMENT_PUBLISHED', label: 'Announcement Published' },
  { id: 'FEEDBACK_UPDATED', label: 'Feedback Updated' },
  { id: 'ADMIN_PROMOTED', label: 'Admin Promoted' }
];

const AdminActivityLogs = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [actionType, setActionType] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getActivityLogs({ actionType, page, limit: 25 });
      setLogs(res.data || []);
      setPagination(res.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, [actionType, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Admin Activity Logs"
        subtitle="Immutable read-only audit trail of administrative security and configuration events"
        actions={
          <div className="flex items-center gap-2">
            <select
              value={actionType}
              onChange={(e) => { setActionType(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-heading)]"
            >
              {ACTION_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadLogs}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        }
      />

      {error ? (
        <ErrorBanner message={error} onRetry={loadLogs} />
      ) : (
        <AdminCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-beige)]/45 text-[11px] uppercase tracking-wider text-[var(--color-heading)]">
                  <th className="py-3 px-4 font-semibold">Timestamp (IST)</th>
                  <th className="py-3 px-3 font-semibold">Action</th>
                  <th className="py-3 px-3 font-semibold">Administrator</th>
                  <th className="py-3 px-3 font-semibold">Summary & Reason</th>
                  <th className="py-3 px-4 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] text-xs">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={5} className="py-3.5 px-4">
                        <div className="h-5 rounded bg-[var(--color-beige)]/70" />
                      </td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6">
                      <EmptyState title="No audit logs yet" />
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log._id} className="hover:bg-[var(--color-beige)]/25">
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] text-[var(--color-body)]">
                        {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--color-beige)] text-[10px] font-semibold text-[var(--color-heading)]">
                          <History className="w-3 h-3 text-[var(--color-secondary)]" />
                          {log.actionType}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {log.admin ? (
                          <div>
                            <div className="font-semibold text-[var(--color-heading)]">{log.admin.name}</div>
                            <div className="text-[10px] font-mono text-[var(--color-body)]">{log.admin.maskedEmail}</div>
                          </div>
                        ) : (
                          <span className="text-[var(--color-body)]">System / Unauthenticated</span>
                        )}
                      </td>
                      <td className="py-3 px-3 max-w-md">
                        <div className="text-[var(--color-heading)]">{log.summary}</div>
                        {log.reason && (
                          <div className="text-[11px] text-[var(--color-body)] mt-0.5">Reason: {log.reason}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          log.result === 'failure' ? 'bg-red-500/15 text-red-500' : 'bg-[#1F4B3C]/15 text-[var(--color-success)]'
                        }`}>
                          {log.result}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
            <span className="text-[var(--color-body)]">
              Page {pagination.page} of {pagination.pages} ({pagination.total} events)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] disabled:opacity-40"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </AdminCard>
      )}
    </AdminLayout>
  );
};

export default AdminActivityLogs;
