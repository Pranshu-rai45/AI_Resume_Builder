import { useState, useEffect, useCallback } from 'react';
import { Save, ShieldAlert, Sparkles, Download, UserPlus, Layers } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, ConfirmModal, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';
import { useAuth } from '../../context/AuthContext';

const ALL_TEMPLATES = [
  'latex', 'modern', 'professional', 'minimal', 'creative',
  'corporate', 'executive', 'tech', 'elegant', 'compact'
];

const AdminSettings = () => {
  const { refreshPlatformStatus } = useAuth();
  const [form, setForm] = useState(null);
  const [initialCritical, setInitialCritical] = useState({
    maintenanceMode: false,
    aiEnabled: true,
    resumeDownloadEnabled: true,
    registrationEnabled: true
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getSettings();
      const s = res.data;
      setForm({
        websiteName: s.websiteName || 'ResumeAI',
        supportEmail: s.supportEmail || '',
        registrationEnabled: s.registrationEnabled !== false,
        maintenanceMode: Boolean(s.maintenanceMode),
        maintenanceMessage: s.maintenanceMessage || '',
        aiEnabled: s.aiEnabled !== false,
        resumeDownloadEnabled: s.resumeDownloadEnabled !== false,
        dailyAiLimit: Number(s.dailyAiLimit ?? 20),
        announcementBanner: {
          enabled: Boolean(s.announcementBanner?.enabled),
          text: s.announcementBanner?.text || '',
          type: s.announcementBanner?.type || 'info'
        },
        websiteNotification: s.websiteNotification || '',
        disabledTemplates: Array.isArray(s.disabledTemplates) ? s.disabledTemplates : []
      });
      setInitialCritical({
        maintenanceMode: Boolean(s.maintenanceMode),
        aiEnabled: s.aiEnabled !== false,
        resumeDownloadEnabled: s.resumeDownloadEnabled !== false,
        registrationEnabled: s.registrationEnabled !== false
      });
    } catch (err) {
      setError(err.message || 'Failed to load website settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const needsCriticalConfirmation = () => {
    if (!form) return false;
    const enablingMaintenance = !initialCritical.maintenanceMode && form.maintenanceMode;
    const disablingAi = initialCritical.aiEnabled && !form.aiEnabled;
    const disablingDownloads = initialCritical.resumeDownloadEnabled && !form.resumeDownloadEnabled;
    const disablingRegistration = initialCritical.registrationEnabled && !form.registrationEnabled;
    return enablingMaintenance || disablingAi || disablingDownloads || disablingRegistration;
  };

  const persistSettings = async (auditReason = '') => {
    setSaving(true);
    try {
      await adminService.updateSettings({
        ...form,
        dailyAiLimit: Number(form.dailyAiLimit),
        reason: auditReason || undefined
      });
      await Promise.all([loadSettings(), refreshPlatformStatus()]);
      setConfirmOpen(false);
      setReason('');
      toast.success('Website settings saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (needsCriticalConfirmation()) {
      setReason('');
      setConfirmOpen(true);
    } else {
      persistSettings();
    }
  };

  const toggleTemplate = (tpl) => {
    setForm((prev) => {
      const disabled = prev.disabledTemplates.includes(tpl);
      return {
        ...prev,
        disabledTemplates: disabled
          ? prev.disabledTemplates.filter((id) => id !== tpl)
          : [...prev.disabledTemplates, tpl]
      };
    });
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Website Settings"
        subtitle="Configure platform availability, maintenance mode, AI limits, banners, and template toggles"
      />

      {error ? (
        <ErrorBanner message={error} onRetry={loadSettings} />
      ) : loading || !form ? (
        <div className="h-72 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] animate-pulse" />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* General Branding & Support */}
            <AdminCard title="General Platform Info" subtitle="Public branding and support contact">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Website Name</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.websiteName}
                    onChange={(e) => setForm((f) => ({ ...f, websiteName: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Support Email</label>
                  <input
                    type="email"
                    maxLength={120}
                    value={form.supportEmail}
                    onChange={(e) => setForm((f) => ({ ...f, supportEmail: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">
                    Global Daily AI Request Limit (0 = unlimited)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={form.dailyAiLimit}
                    onChange={(e) => setForm((f) => ({ ...f, dailyAiLimit: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
                  />
                </div>
              </div>
            </AdminCard>

            {/* Critical Feature Controls */}
            <AdminCard title="Feature & Maintenance Controls" subtitle="Critical toggles prompt confirmation before saving">
              <div className="space-y-4">
                <label className="flex items-start justify-between gap-4 p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-[var(--color-warning)] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-[var(--color-heading)]">Maintenance Mode</div>
                      <div className="text-xs text-[var(--color-body)]">Displays maintenance page to normal users while keeping admin recovery active.</div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.maintenanceMode}
                    onChange={(e) => setForm((f) => ({ ...f, maintenanceMode: e.target.checked }))}
                    className="w-4 h-4 mt-1 accent-[#6B172B]"
                  />
                </label>

                {form.maintenanceMode && (
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Maintenance Message</label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={form.maintenanceMessage}
                      onChange={(e) => setForm((f) => ({ ...f, maintenanceMessage: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-xs text-[var(--color-heading)]"
                    />
                  </div>
                )}

                <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <UserPlus className="w-4 h-4 text-[var(--color-secondary)]" />
                    <span className="text-sm font-semibold text-[var(--color-heading)]">User Registration Enabled</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.registrationEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, registrationEnabled: e.target.checked }))}
                    className="w-4 h-4 accent-[#6B172B]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[var(--color-secondary)]" />
                    <span className="text-sm font-semibold text-[var(--color-heading)]">Gemini AI Generation Enabled</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.aiEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, aiEnabled: e.target.checked }))}
                    className="w-4 h-4 accent-[#6B172B]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-[var(--color-secondary)]" />
                    <span className="text-sm font-semibold text-[var(--color-heading)]">Resume Downloads Enabled</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.resumeDownloadEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, resumeDownloadEnabled: e.target.checked }))}
                    className="w-4 h-4 accent-[#6B172B]"
                  />
                </label>
              </div>
            </AdminCard>
          </div>

          {/* Banner & Notification */}
          <AdminCard title="Website Banner & Notification Message" subtitle="Plain-text banner displayed across the user dashboard">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-2.5">
                <input
                  id="banner-enabled"
                  type="checkbox"
                  checked={form.announcementBanner.enabled}
                  onChange={(e) => setForm((f) => ({
                    ...f,
                    announcementBanner: { ...f.announcementBanner, enabled: e.target.checked }
                  }))}
                  className="w-4 h-4 accent-[#6B172B]"
                />
                <label htmlFor="banner-enabled" className="text-sm font-semibold text-[var(--color-heading)] cursor-pointer">
                  Show Top Announcement Banner
                </label>
              </div>

              <select
                value={form.announcementBanner.type}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  announcementBanner: { ...f.announcementBanner, type: e.target.value }
                }))}
                className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
              >
                <option value="info">Information</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="maintenance">Maintenance</option>
                <option value="new_feature">New Feature</option>
              </select>

              <input
                type="text"
                maxLength={300}
                value={form.announcementBanner.text}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  announcementBanner: { ...f.announcementBanner, text: e.target.value }
                }))}
                placeholder="Banner message text..."
                className="px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
              />
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1">Website Notification Message</label>
              <input
                type="text"
                maxLength={300}
                value={form.websiteNotification}
                onChange={(e) => setForm((f) => ({ ...f, websiteNotification: e.target.value }))}
                placeholder="Optional short notice for logged-in users..."
                className="w-full px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)]"
              />
            </div>
          </AdminCard>

          {/* Template Availability */}
          <AdminCard title="Individual Template Availability" subtitle="Toggle which resume templates users can select when creating or updating resumes">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {ALL_TEMPLATES.map((tpl) => {
                const enabled = !form.disabledTemplates.includes(tpl);
                return (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => toggleTemplate(tpl)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                      enabled
                        ? 'border-[#1F4B3C]/40 bg-[#1F4B3C]/8 text-[var(--color-heading)]'
                        : 'border-red-500/35 bg-red-500/8 text-[var(--color-body)] opacity-75'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize">
                      <Layers className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                      {tpl}
                    </span>
                    <span className={`text-[10px] font-bold ${enabled ? 'text-[var(--color-success)]' : 'text-red-500'}`}>
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </AdminCard>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#6B172B] to-[#521020] text-white text-sm font-semibold shadow-[0_4px_14px_rgba(107,23,43,0.22)] hover:opacity-95 disabled:opacity-60"
            >
              <Save className="w-4 h-4 text-[#DFC690]" />
              {saving ? 'Saving Settings...' : 'Save Website Settings'}
            </button>
          </div>
        </form>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Critical Platform Change"
        description="You are about to enable maintenance mode or disable a core user feature (registration, AI generation, or resume downloads). Please confirm this change."
        confirmLabel="Confirm & Apply"
        danger
        requireReason
        reason={reason}
        onReasonChange={setReason}
        onConfirm={() => persistSettings(reason)}
        onCancel={() => setConfirmOpen(false)}
        loading={saving}
      />
    </AdminLayout>
  );
};

export default AdminSettings;
