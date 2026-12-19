import { useState, useEffect, useCallback } from 'react';
import {
  Search, Eye, Ban, CheckCircle2, LogOut, Trash2, RotateCcw,
  Sparkles, Shield, ChevronLeft, ChevronRight, X, Mail, Phone, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, ConfirmModal, EmptyState, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';

const formatIst = (iso) => {
  if (!iso) return 'Never';
  try {
    return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return '—';
  }
};

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: 15 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [verification, setVerification] = useState('all');
  const [registeredFrom, setRegisteredFrom] = useState('');
  const [registeredTo, setRegisteredTo] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  // Selected user detail drawer/modal
  const [detailUser, setDetailUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Action confirmation modal
  const [actionModal, setActionModal] = useState({ open: false, type: '', user: null });
  const [actionReason, setActionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getUsers({
        search: search.trim() || undefined,
        status,
        verification,
        registeredFrom: registeredFrom || undefined,
        registeredTo: registeredTo || undefined,
        sortBy,
        sortOrder,
        page,
        limit: 15
      });
      setUsers(res.data || []);
      setPagination(res.pagination || { page: 1, pages: 1, total: 0, limit: 15 });
    } catch (err) {
      setError(err.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [search, status, verification, registeredFrom, registeredTo, sortBy, sortOrder, page]);

  useEffect(() => {
    const t = setTimeout(loadUsers, 250);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const openUserDetails = async (u) => {
    setDetailLoading(true);
    setDetailUser({ _id: u._id, name: u.name, maskedEmail: u.maskedEmail });
    try {
      const res = await adminService.getUserById(u._id);
      setDetailUser(res.data);
    } catch (err) {
      toast.error(err.message || 'Could not load user details');
      setDetailUser(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openAction = (type, u) => {
    setActionReason('');
    setActionModal({ open: true, type, user: u });
  };

  const executeAction = async () => {
    const { type, user } = actionModal;
    if (!user) return;
    setActionLoading(true);
    try {
      if (type === 'block') await adminService.blockUser(user._id, actionReason);
      else if (type === 'unblock') await adminService.unblockUser(user._id, actionReason);
      else if (type === 'force-logout') await adminService.forceLogoutUser(user._id, actionReason);
      else if (type === 'soft-delete') await adminService.softDeleteUser(user._id, actionReason);
      else if (type === 'restore') await adminService.restoreUser(user._id, actionReason);
      else if (type === 'reset-ai') await adminService.resetUserAiQuota(user._id, actionReason);

      toast.success('Action completed and logged');
      setActionModal({ open: false, type: '', user: null });
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const modalConfig = {
    block: {
      title: `Block ${actionModal.user?.name || 'User'}?`,
      desc: 'Blocking immediately revokes active sessions and prevents login until unblocked.',
      confirmLabel: 'Block User',
      danger: true,
      requireReason: true
    },
    unblock: {
      title: `Unblock ${actionModal.user?.name || 'User'}?`,
      desc: 'This restores login and normal platform access for the user.',
      confirmLabel: 'Unblock User',
      danger: false,
      requireReason: false
    },
    'force-logout': {
      title: `Force Logout ${actionModal.user?.name || 'User'}?`,
      desc: 'Increments tokenVersion so all existing JWT sessions are immediately invalidated.',
      confirmLabel: 'Revoke Sessions',
      danger: true,
      requireReason: false
    },
    'soft-delete': {
      title: `Soft Delete ${actionModal.user?.name || 'User'}?`,
      desc: 'Deactivates account and revokes active tokens without permanently erasing database records.',
      confirmLabel: 'Soft Delete',
      danger: true,
      requireReason: true
    },
    restore: {
      title: `Restore ${actionModal.user?.name || 'User'}?`,
      desc: 'Restores the soft-deleted user account back to active status.',
      confirmLabel: 'Restore Account',
      danger: false,
      requireReason: false
    },
    'reset-ai': {
      title: `Reset Daily AI Quota for ${actionModal.user?.name || 'User'}?`,
      desc: 'Resets today’s daily AI counter to 0 and records an audit log entry.',
      confirmLabel: 'Reset Quota',
      danger: false,
      requireReason: false
    }
  }[actionModal.type] || {};

  return (
    <AdminLayout>
      <AdminPageHeader
        title="User Management"
        subtitle={`Manage registered users, verification state, sessions, and quotas (${pagination.total} matching)`}
      />

      {/* Search & Filters */}
      <AdminCard className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-body)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by name, email, or phone..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/35"
            />
          </div>

          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
            <option value="deleted">Soft Deleted</option>
          </select>

          <select
            value={verification}
            onChange={(e) => { setVerification(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
          >
            <option value="all">All Verifications</option>
            <option value="verified">Email & Phone Verified</option>
            <option value="email_verified">Email Verified</option>
            <option value="phone_verified">Phone Verified</option>
            <option value="unverified">Unverified</option>
          </select>

          <div className="flex gap-2">
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [f, o] = e.target.value.split(':');
                setSortBy(f);
                setSortOrder(o);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="lastActiveAt:desc">Recently Active</option>
              <option value="aiUsageCount:desc">Highest AI Usage</option>
              <option value="name:asc">Name A-Z</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-[var(--color-border)] text-xs">
          <span className="text-[var(--color-body)] font-medium">Registered between:</span>
          <input
            type="date"
            value={registeredFrom}
            onChange={(e) => { setRegisteredFrom(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-heading)]"
          />
          <span className="text-[var(--color-body)]">to</span>
          <input
            type="date"
            value={registeredTo}
            onChange={(e) => { setRegisteredTo(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-heading)]"
          />
          {(registeredFrom || registeredTo || search || status !== 'all' || verification !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch(''); setStatus('all'); setVerification('all');
                setRegisteredFrom(''); setRegisteredTo(''); setPage(1);
              }}
              className="text-[var(--color-primary)] dark:text-[#DFC690] font-semibold hover:underline ml-auto"
            >
              Clear filters
            </button>
          )}
        </div>
      </AdminCard>

      {error ? (
        <ErrorBanner message={error} onRetry={loadUsers} />
      ) : (
        <AdminCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-beige)]/45 text-[11px] uppercase tracking-wider text-[var(--color-heading)]">
                  <th className="py-3.5 px-4 font-semibold">User</th>
                  <th className="py-3.5 px-3 font-semibold">Masked Contacts</th>
                  <th className="py-3.5 px-3 font-semibold">Verification</th>
                  <th className="py-3.5 px-3 font-semibold">Registered / Last Login</th>
                  <th className="py-3.5 px-3 font-semibold text-center">Resumes</th>
                  <th className="py-3.5 px-3 font-semibold text-center">AI Usage</th>
                  <th className="py-3.5 px-3 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] text-xs">
                {loading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td colSpan={8} className="py-4 px-4">
                        <div className="h-6 rounded bg-[var(--color-beige)]/70 w-full" />
                      </td>
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6">
                      <EmptyState title="No users matched" description="Try clearing your filters or search query." />
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelfAdmin = u.role === 'admin';
                    return (
                      <tr key={u._id} className="hover:bg-[var(--color-beige)]/25 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[#6B172B]/12 border border-[var(--color-border)] flex items-center justify-center font-bold text-[var(--color-primary)] dark:text-[#DFC690] shrink-0">
                              {u.name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-[var(--color-heading)] flex items-center gap-1.5">
                                <span className="truncate max-w-[150px]">{u.name}</span>
                                {isSelfAdmin && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#6B172B] text-[#DFC690] text-[10px] font-bold">
                                    <Shield className="w-2.5 h-2.5" /> Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--color-body)] capitalize">{u.plan} plan</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="text-[var(--color-heading)] font-mono text-[11px]">{u.maskedEmail}</div>
                          <div className="text-[var(--color-body)] font-mono text-[11px] mt-0.5">{u.maskedPhone || 'No mobile'}</div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1">
                          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold mr-1 ${
                            u.isEmailVerified ? 'bg-[#1F4B3C]/12 text-[var(--color-success)]' : 'bg-[#C87D28]/12 text-[var(--color-warning)]'
                          }`}>
                            Email: {u.isEmailVerified ? 'Verified' : 'Pending'}
                          </div>
                          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            u.isPhoneVerified ? 'bg-[#1F4B3C]/12 text-[var(--color-success)]' : 'bg-[var(--color-beige)] text-[var(--color-body)]'
                          }`}>
                            SMS: {u.isPhoneVerified ? 'Verified' : 'Pending'}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-[11px]">
                          <div className="text-[var(--color-heading)]">Joined: {formatIst(u.createdAt)}</div>
                          <div className="text-[var(--color-body)] mt-0.5">Login: {formatIst(u.lastLogin)}</div>
                        </td>

                        <td className="py-3.5 px-3 text-center font-semibold text-[var(--color-heading)]">
                          {u.resumeCount}
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <div className="font-semibold text-[var(--color-heading)]">{u.aiUsageCount}</div>
                          <div className="text-[10px] text-[var(--color-body)]">today: {u.dailyAiUsageCount}</div>
                        </td>

                        <td className="py-3.5 px-3">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-semibold capitalize ${
                            u.accountStatus === 'deleted'
                              ? 'bg-zinc-500/15 text-zinc-400'
                              : u.accountStatus === 'blocked'
                                ? 'bg-red-500/15 text-red-500'
                                : 'bg-[#1F4B3C]/15 text-[var(--color-success)]'
                          }`}>
                            {u.accountStatus}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openUserDetails(u)}
                              title="View details"
                              className="p-1.5 rounded-lg hover:bg-[var(--color-beige)] text-[var(--color-heading)]"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {!isSelfAdmin && (
                              <>
                                {u.isBlocked ? (
                                  <button
                                    type="button"
                                    onClick={() => openAction('unblock', u)}
                                    title="Unblock user"
                                    className="p-1.5 rounded-lg hover:bg-[#1F4B3C]/15 text-[var(--color-success)]"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openAction('block', u)}
                                    title="Block user"
                                    className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-500"
                                  >
                                    <Ban className="w-4 h-4" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openAction('force-logout', u)}
                                  title="Force logout"
                                  className="p-1.5 rounded-lg hover:bg-[#C87D28]/15 text-[var(--color-warning)]"
                                >
                                  <LogOut className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openAction('reset-ai', u)}
                                  title="Reset daily AI quota"
                                  className="p-1.5 rounded-lg hover:bg-[var(--color-beige)] text-[var(--color-secondary)]"
                                >
                                  <Sparkles className="w-4 h-4" />
                                </button>

                                {u.deletedAt ? (
                                  <button
                                    type="button"
                                    onClick={() => openAction('restore', u)}
                                    title="Restore account"
                                    className="p-1.5 rounded-lg hover:bg-[#1F4B3C]/15 text-[var(--color-success)]"
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openAction('soft-delete', u)}
                                    title="Soft delete account"
                                    className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-500"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
            <span className="text-[var(--color-body)]">
              Page {pagination.page} of {pagination.pages} ({pagination.total} users)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-beige)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-beige)]"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </AdminCard>
      )}

      {/* User Details Modal (Zero secrets / zero private resume content) */}
      {detailUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--color-border)]">
              <h3 className="text-lg font-bold text-[var(--color-heading)]">User Account Summary</h3>
              <button type="button" onClick={() => setDetailUser(null)} className="p-1.5 rounded-lg hover:bg-[var(--color-beige)]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-8 text-center text-sm text-[var(--color-body)]">Loading account summary...</div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
                  <span className="text-[var(--color-body)]">Full Name</span>
                  <span className="font-semibold text-[var(--color-heading)]">{detailUser.name}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
                  <span className="text-[var(--color-body)] flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email (masked)</span>
                  <span className="font-mono text-xs text-[var(--color-heading)]">{detailUser.maskedEmail}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
                  <span className="text-[var(--color-body)] flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Mobile (masked)</span>
                  <span className="font-mono text-xs text-[var(--color-heading)]">{detailUser.maskedPhone || 'Not provided'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
                  <span className="text-[var(--color-body)] flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Resumes / Downloads</span>
                  <span className="font-semibold text-[var(--color-heading)]">
                    {detailUser.resumeCount ?? 0} resumes • {detailUser.totalDownloads ?? 0} exports
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
                  <span className="text-[var(--color-body)] flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> AI Usage</span>
                  <span className="font-semibold text-[var(--color-heading)]">
                    {detailUser.aiUsageCount ?? 0} total ({detailUser.dailyAiUsageCount ?? 0} today)
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
                  <span className="text-[var(--color-body)]">Last Active (IST)</span>
                  <span className="text-xs text-[var(--color-heading)]">{formatIst(detailUser.lastActiveAt)}</span>
                </div>
                {detailUser.blockReason && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-500">
                    <strong>Block Reason:</strong> {detailUser.blockReason}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={actionModal.open}
        title={modalConfig.title}
        description={modalConfig.desc}
        confirmLabel={modalConfig.confirmLabel}
        danger={modalConfig.danger}
        requireReason={modalConfig.requireReason}
        reason={actionReason}
        onReasonChange={setActionReason}
        onConfirm={executeAction}
        onCancel={() => setActionModal({ open: false, type: '', user: null })}
        loading={actionLoading}
      />
    </AdminLayout>
  );
};

export default AdminUsers;
