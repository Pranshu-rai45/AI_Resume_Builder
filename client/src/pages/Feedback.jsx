import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, Clock, CheckCircle2, CircleDot } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/ui/Button';
import adminService from '../services/adminService';

const CATEGORIES = ['General Feedback', 'Bug Report', 'Feature Request', 'Technical Issue'];

const STATUS_STYLE = {
  Open: 'bg-[#C87D28]/15 text-[var(--color-warning)]',
  'In Progress': 'bg-[#6B172B]/15 text-[var(--color-primary)] dark:text-[#DFC690]',
  Resolved: 'bg-[#1F4B3C]/15 text-[var(--color-success)]'
};

const Feedback = () => {
  const [category, setCategory] = useState('General Feedback');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getMyFeedback();
      setHistory(res.feedback || []);
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (subject.trim().length < 3) {
      toast.error('Please enter a subject (at least 3 characters).');
      return;
    }
    if (message.trim().length < 10) {
      toast.error('Please enter details (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await adminService.submitFeedback({
        category,
        subject: subject.trim(),
        message: message.trim()
      });
      toast.success('Feedback submitted! Thank you.');
      setSubject('');
      setMessage('');
      loadHistory();
    } catch (err) {
      toast.error(err.message || 'Could not submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Feedback & Support"
      subtitle="Share bug reports, feature requests, or questions directly with the ResumeAI team"
    >
      <div className="p-4 lg:p-6 max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-lg font-bold text-[var(--color-heading)] flex items-center gap-2 mb-1">
            <MessageSquare className="w-5 h-5 text-[var(--color-secondary)]" />
            Send Feedback
          </h2>
          <p className="text-xs text-[var(--color-body)] mb-5">
            Your message helps us prioritize new resume templates and AI improvements.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">Subject</label>
              <input
                type="text"
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your feedback..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">Message</label>
              <textarea
                rows={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe what happened or what you'd like to see next..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
              />
              <div className="text-[11px] text-[var(--color-body)] text-right mt-1">{message.length}/2000</div>
            </div>

            <Button type="submit" variant="primary" loading={submitting} className="w-full justify-center">
              <Send className="w-4 h-4" />
              Submit Feedback
            </Button>
          </form>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-lg font-bold text-[var(--color-heading)] mb-1">Your Submissions</h2>
          <p className="text-xs text-[var(--color-body)] mb-5">Track status updates from our team</p>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl bg-[var(--color-beige)]/60 animate-pulse" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center rounded-xl bg-[var(--color-beige)]/35 border border-dashed border-[var(--color-border)]">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 text-[var(--color-secondary)]" />
              <div className="text-sm font-semibold text-[var(--color-heading)]">No feedback sent yet</div>
              <div className="text-xs text-[var(--color-body)] mt-1">Submit your first message using the form.</div>
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {history.map((item) => (
                <div key={item._id} className="p-4 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)]">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold text-[var(--color-secondary)]">{item.category}</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_STYLE[item.status] || ''}`}>
                      {item.status === 'Resolved' ? <CheckCircle2 className="w-3 h-3" /> : item.status === 'In Progress' ? <Clock className="w-3 h-3" /> : <CircleDot className="w-3 h-3" />}
                      {item.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[var(--color-heading)]">{item.subject}</div>
                  <p className="text-xs text-[var(--color-body)] mt-1 line-clamp-3">{item.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Feedback;
