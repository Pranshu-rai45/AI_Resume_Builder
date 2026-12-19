import { useState, useEffect, useCallback } from 'react';
import { Megaphone, Plus, Edit3, Trash2, Globe, EyeOff, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, ConfirmModal, EmptyState, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';
import { useAuth } from '../../context/AuthContext';

const TYPE_META = {
  info: { label: 'Information', cls: 'bg-[#6B172B]/12 text-[var(--color-primary)] dark:text-[#DFC690]' },
  success: { label: 'Success', cls: 'bg-[#1F4B3C]/15 text-[var(--color-success)]' },
  warning: { label: 'Warning', cls: 'bg-[#C87D28]/15 text-[var(--color-warning)]' },
  maintenance: { label: 'Maintenance', cls: 'bg-red-500/15 text-red-500' },
  new_feature: { label: 'New Feature', cls: 'bg-[#C6A15B]/20 text-[var(--color-secondary)]' }
};

const toDatetimeLocal = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

const INITIAL_FORM = {
  title: '',
  message: '',
  type: 'info',
  isPublished: true,
  scheduledAt: '',
  expiresAt: ''
};

const AdminAnnouncements = () => {
  const { refreshPlatformStatus } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAnnouncements();
      setItems(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      toast.error('Title and message are required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        message: form.message.trim(),
        type: form.type,
        isPublished: Boolean(form.isPublished),
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null
      };

      if (editingId) {
        await adminService.updateAnnouncement(editingId, payload);
        toast.success('Announcement updated');
      } else {
        await adminService.createAnnouncement(payload);
        toast.success('Announcement created');
      }
      setEditingId(null);
      setForm(INITIAL_FORM);
      await Promise.all([loadAnnouncements(), refreshPlatformStatus()]);
    } catch (err) {
      toast.error(err.message || 'Failed to save announcement');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setForm({
      title: item.title || '',
      message: item.message || '',
      type: item.type || 'info',
      isPublished: Boolean(item.isPublished),
      scheduledAt: toDatetimeLocal(item.scheduledAt),
      expiresAt: toDatetimeLocal(item.expiresAt)
    });
  };

  const handleTogglePublish = async (item) => {
    try {
      await adminService.updateAnnouncement(item._id, { isPublished: !item.isPublished });
      toast.success(item.isPublished ? 'Announcement unpublished' : 'Announcement published');
      await Promise.all([loadAnnouncements(), refreshPlatformStatus()]);
    } catch (err) {
      toast.error(err.message || 'Status update failed');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminService.deleteAnnouncement(deleteTarget._id);
      toast.success('Announcement deleted');
      setDeleteTarget(null);
      await Promise.all([loadAnnouncements(), refreshPlatformStatus()]);
    } catch (err) {
      toast.error(err.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Announcements"
        subtitle="Publish scheduled plain-text announcements visible on the user dashboard"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <AdminCard
          title={editingId ? 'Edit Announcement' : 'Create Announcement'}
          subtitle="All announcement text is rendered safely as plain text"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Title</label>
              <input
                type="text"
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., New LaTeX Resume Export Speed Boost"
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
              >
                <option value="info">Information</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="maintenance">Maintenance</option>
                <option value="new_feature">New Feature</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Message</label>
              <textarea
                rows={4}
                maxLength={1000}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                placeholder="Write a clear announcement message..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">
                  Schedule Start (optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-xs text-[var(--color-heading)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">
                  Expiration (optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-xs text-[var(--color-heading)]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-[var(--color-heading)]">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))}
                className="w-4 h-4 accent-[#6B172B]"
              />
              Publish immediately (or at scheduled time)
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : editingId ? 'Update Announcement' : 'Create Announcement'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => { setEditingId(null); setForm(INITIAL_FORM); }}
                  className="px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-heading)] hover:bg-[var(--color-beige)]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </AdminCard>

        {/* List */}
        <div className="lg:col-span-2 space-y-4">
          {error ? (
            <ErrorBanner message={error} onRetry={loadAnnouncements} />
          ) : loading ? (
            <div className="h-48 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] animate-pulse" />
          ) : items.length === 0 ? (
            <EmptyState title="No announcements created" description="Create an announcement on the left to notify users." />
          ) : (
            items.map((item) => {
              const tMeta = TYPE_META[item.type] || TYPE_META.info;
              return (
                <AdminCard key={item._id}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${tMeta.cls}`}>
                          {tMeta.label}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.isPublished ? 'bg-[#1F4B3C]/15 text-[var(--color-success)]' : 'bg-[var(--color-beige)] text-[var(--color-body)]'
                        }`}>
                          {item.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[var(--color-heading)] flex items-center gap-2">
                        <Megaphone className="w-4 h-4 text-[var(--color-secondary)]" />
                        {item.title}
                      </h3>
                      <p className="text-sm text-[var(--color-body)] whitespace-pre-wrap">{item.message}</p>
                      <div className="flex flex-wrap gap-4 text-[11px] text-[var(--color-body)] pt-1">
                        {item.scheduledAt && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Starts: {new Date(item.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                          </span>
                        )}
                        {item.expiresAt && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Expires: {new Date(item.expiresAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-semibold text-[var(--color-heading)] hover:bg-[var(--color-beige)]"
                      >
                        {item.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                        {item.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="p-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-beige)] text-[var(--color-heading)]"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-1.5 rounded-lg border border-[var(--color-border)] hover:bg-red-500/15 text-red-500"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </AdminCard>
              );
            })
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Announcement?"
        description={`Are you sure you want to permanently remove "${deleteTarget?.title || ''}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </AdminLayout>
  );
};

export default AdminAnnouncements;
