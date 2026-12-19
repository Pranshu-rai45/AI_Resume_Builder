import { AlertTriangle, Calendar, RefreshCw, Inbox } from 'lucide-react';

export const DATE_RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' }
];

export const AdminPageHeader = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-heading)] tracking-tight">{title}</h1>
      {subtitle && <p className="text-sm text-[var(--color-body)] mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const AdminCard = ({ title, subtitle, right, children, className = '' }) => (
  <div
    className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 shadow-[0_4px_20px_rgba(41,35,33,0.06)] ${className}`}
  >
    {(title || right) && (
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          {title && <h2 className="text-base font-semibold text-[var(--color-heading)]">{title}</h2>}
          {subtitle && <p className="text-xs text-[var(--color-body)] mt-0.5">{subtitle}</p>}
        </div>
        {right}
      </div>
    )}
    {children}
  </div>
);

export const StatSkeletonGrid = ({ count = 8 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="h-36 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 animate-pulse"
      >
        <div className="flex justify-between items-center mb-4">
          <div className="w-9 h-9 rounded-xl bg-[var(--color-beige)]" />
          <div className="w-16 h-5 rounded-full bg-[var(--color-beige)]" />
        </div>
        <div className="w-20 h-7 rounded-lg bg-[var(--color-beige)] mb-2" />
        <div className="w-28 h-4 rounded bg-[var(--color-beige)]" />
      </div>
    ))}
  </div>
);

export const ErrorBanner = ({ message, onRetry }) => (
  <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="flex items-center gap-3">
      <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
      <div>
        <div className="text-sm font-semibold text-[var(--color-heading)]">Unable to load data</div>
        <div className="text-xs text-[var(--color-body)]">{message || 'Please try again.'}</div>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white text-xs font-semibold transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" /> Retry
      </button>
    )}
  </div>
);

export const EmptyState = ({ title = 'No data available', description = 'Records will appear here once activity occurs.' }) => (
  <div className="py-12 px-4 text-center rounded-2xl bg-[var(--color-beige)]/40 border border-dashed border-[var(--color-border)]">
    <Inbox className="w-9 h-9 mx-auto mb-3 text-[var(--color-secondary)]" />
    <div className="text-sm font-semibold text-[var(--color-heading)]">{title}</div>
    <div className="text-xs text-[var(--color-body)] mt-1 max-w-md mx-auto">{description}</div>
  </div>
);

export const DateRangeBar = ({ range, setRange, startDate, setStartDate, endDate, setEndDate, onRefresh, loading }) => (
  <div className="flex flex-wrap items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-2 mb-6">
    <div className="flex items-center gap-1.5 px-2.5 text-xs font-medium text-[var(--color-body)]">
      <Calendar className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
      <span>Period:</span>
    </div>
    {DATE_RANGES.map((item) => (
      <button
        key={item.id}
        type="button"
        onClick={() => setRange(item.id)}
        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
          range === item.id
            ? 'bg-[#6B172B] text-white shadow-xs'
            : 'text-[var(--color-body)] hover:bg-[var(--color-beige)] hover:text-[var(--color-heading)]'
        }`}
      >
        {item.label}
      </button>
    ))}
    {range === 'custom' && (
      <div className="flex flex-wrap items-center gap-2 pl-2">
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-xs text-[var(--color-heading)]"
        />
        <span className="text-xs text-[var(--color-body)]">to</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-xs text-[var(--color-heading)]"
        />
      </div>
    )}
    {onRefresh && (
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-secondary)]/60 text-xs font-semibold text-[var(--color-primary)] dark:text-[#DFC690] hover:bg-[var(--color-secondary)]/10 transition-colors disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        Refresh
      </button>
    )}
  </div>
);

export const ConfirmModal = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  requireReason = false,
  reason = '',
  onReasonChange,
  onConfirm,
  onCancel,
  loading = false
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-6 shadow-2xl">
        <div className="flex items-start gap-3 mb-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            danger ? 'bg-red-500/15 text-red-500' : 'bg-[var(--color-beige)] text-[var(--color-primary)]'
          }`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--color-heading)]">{title}</h3>
            <p className="text-xs text-[var(--color-body)] mt-1 leading-relaxed">{description}</p>
          </div>
        </div>

        {requireReason && (
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
              Audit Reason (required)
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange?.(e.target.value)}
              placeholder="Explain why this administrative action is being performed..."
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-heading)] hover:bg-[var(--color-beige)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading || (requireReason && reason.trim().length < 3)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
              danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#6B172B] hover:bg-[#521020]'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
