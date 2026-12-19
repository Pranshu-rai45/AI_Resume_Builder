import { useState, useEffect, useCallback } from 'react';
import { Search, MessageSquare, CheckCircle2, Clock, CircleDot, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, EmptyState, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';

const STATUS_BADGES = {
  Open: 'bg-[#C87D28]/15 text-[var(--color-warning)]',
  'In Progress': 'bg-[#6B172B]/15 text-[var(--color-primary)] dark:text-[#DFC690]',
  Resolved: 'bg-[#1F4B3C]/15 text-[var(--color-success)]'
};

const AdminFeedback = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [notesDraft, setNotesDraft] = useState({});
  const [savingId, setSavingId] = useState('');

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getFeedbackList({
        search: search.trim() || undefined,
        status,
        category
      });
      const list = res.data || [];
      setItems(list);
      const drafts = {};
      list.forEach((f) => { drafts[f._id] = f.internalNotes || ''; });
      setNotesDraft(drafts);
    } catch (err) {
      setError(err.message || 'Failed to load feedback.');
    } finally {
      setLoading(false);
    }
  }, [search, status, category]);

  useEffect(() => {
    const t = setTimeout(loadFeedback, 250);
    return () => clearTimeout(t);
  }, [loadFeedback]);

  const handleUpdate = async (id, payload) => {
    setSavingId(id);
    try {
      const res = await adminService.updateFeedback(id, payload);
      setItems((prev) => prev.map((it) => (it._id === id ? { ...it, ...res.data } : it)));
      toast.success('Feedback updated');
    } catch (err) {
      toast.error(err.message || 'Update failed');
    } finally {
      setSavingId('');
    }
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Feedback Management"
        subtitle="Triage user bug reports, feature requests, and technical issues"
      />

      <AdminCard className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-body)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search feedback subject or message..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
          >
            <option value="all">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
          >
            <option value="all">All Categories</option>
            <option value="Bug Report">Bug Report</option>
            <option value="Feature Request">Feature Request</option>
            <option value="Technical Issue">Technical Issue</option>
            <option value="General Feedback">General Feedback</option>
          </select>
        </div>
      </AdminCard>

      {error ? (
        <ErrorBanner message={error} onRetry={loadFeedback} />
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="No feedback messages" description="Submitted user feedback will appear here for review." />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <AdminCard key={item._id}>
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--color-beige)] text-[var(--color-heading)]">
                      {item.category}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGES[item.status] || ''}`}>
                      {item.status}
                    </span>
                    <span className="text-xs text-[var(--color-body)]">
                      {new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[var(--color-heading)] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[var(--color-secondary)]" />
                    {item.subject}
                  </h3>
                  <p className="text-sm text-[var(--color-body)] whitespace-pre-wrap">{item.message}</p>
                  <div className="text-xs text-[var(--color-body)]">
                    Submitted by: <span className="font-semibold text-[var(--color-heading)]">{item.user?.name || 'User'}</span>{' '}
                    {item.user?.maskedEmail && <span className="font-mono">({item.user.maskedEmail})</span>}
                  </div>
                </div>

                <div className="lg:w-80 space-y-3 shrink-0">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={savingId === item._id}
                      onClick={() => handleUpdate(item._id, { status: 'Open' })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        item.status === 'Open'
                          ? 'bg-[#C87D28] text-white border-[#C87D28]'
                          : 'border-[var(--color-border)] text-[var(--color-heading)] hover:bg-[var(--color-beige)]'
                      }`}
                    >
                      <CircleDot className="w-3 h-3" /> Open
                    </button>
                    <button
                      type="button"
                      disabled={savingId === item._id}
                      onClick={() => handleUpdate(item._id, { status: 'In Progress' })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        item.status === 'In Progress'
                          ? 'bg-[#6B172B] text-white border-[#6B172B]'
                          : 'border-[var(--color-border)] text-[var(--color-heading)] hover:bg-[var(--color-beige)]'
                      }`}
                    >
                      <Clock className="w-3 h-3" /> In Progress
                    </button>
                    <button
                      type="button"
                      disabled={savingId === item._id}
                      onClick={() => handleUpdate(item._id, { status: 'Resolved' })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        item.status === 'Resolved'
                          ? 'bg-[#1F4B3C] text-white border-[#1F4B3C]'
                          : 'border-[var(--color-border)] text-[var(--color-heading)] hover:bg-[var(--color-beige)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> Resolved
                    </button>
                  </div>

                  <div>
                    <textarea
                      rows={2}
                      value={notesDraft[item._id] ?? ''}
                      onChange={(e) => setNotesDraft((d) => ({ ...d, [item._id]: e.target.value }))}
                      placeholder="Internal admin notes (not visible to users)..."
                      className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs text-[var(--color-heading)]"
                    />
                    <button
                      type="button"
                      disabled={savingId === item._id}
                      onClick={() => handleUpdate(item._id, { internalNotes: notesDraft[item._id] ?? '' })}
                      className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-beige)] hover:bg-[var(--color-secondary)]/25 text-xs font-semibold text-[var(--color-heading)]"
                    >
                      <Save className="w-3 h-3" /> Save Note
                    </button>
                  </div>
                </div>
              </div>
            </AdminCard>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminFeedback;
