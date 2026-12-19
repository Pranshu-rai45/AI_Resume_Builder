import { BrowserRouter, Link, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ShieldAlert, Wrench, Mail } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ResumeProvider } from './context/ResumeContext';
import AppRouter from './router/AppRouter';
import './index.css';

const ThemedToaster = () => {
  const { isDark } = useTheme();
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          background: isDark ? '#2B2225' : '#FFFFFF',
          color: isDark ? '#F8F3EB' : '#292321',
          border: isDark ? '1px solid #49383D' : '1px solid #E5D9C9',
          borderRadius: '12px',
          boxShadow: isDark ? '0 16px 40px rgba(0,0,0,0.45)' : '0 8px 30px rgba(41,35,33,0.12)',
          padding: '12px 16px',
          fontSize: '14px',
          fontFamily: 'Inter, sans-serif'
        },
        success: {
          iconTheme: { primary: isDark ? '#72B99A' : '#1F4B3C', secondary: '#FFFFFF' }
        },
        error: {
          iconTheme: { primary: isDark ? '#F87171' : '#B91C1C', secondary: '#FFFFFF' }
        }
      }}
    />
  );
};

const MaintenanceGate = ({ children }) => {
  const { platformStatus, isAdmin, loading } = useAuth();
  const location = useLocation();

  const isAdminLoginRoute = location.pathname.startsWith('/admin');
  const showMaintenance = !loading && platformStatus?.maintenanceMode && !isAdmin && !isAdminLoginRoute;

  if (!showMaintenance) {
    return children;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--color-background)] text-[var(--color-body)]">
      <div className="max-w-lg w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl p-8 md:p-10 text-center shadow-[0_12px_40px_rgba(41,35,33,0.08)]">
        <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-[var(--color-beige)] border border-[var(--color-secondary)]/40 flex items-center justify-center text-[var(--color-primary)]">
          <Wrench className="w-8 h-8" />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-beige)] text-[var(--color-primary)] mb-4">
          <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
          Scheduled Maintenance
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-heading)] mb-3">
          {platformStatus.websiteName || 'ResumeAI'} Will Be Right Back
        </h1>
        <p className="text-sm md:text-base text-[var(--color-body)] leading-relaxed mb-6">
          {platformStatus.maintenanceMessage || 'ResumeAI is undergoing scheduled maintenance to improve your experience. Please check back shortly.'}
        </p>
        {platformStatus.supportEmail && (
          <div className="inline-flex items-center gap-2 text-xs text-[var(--color-body)] bg-[var(--color-background)] px-4 py-2 rounded-xl border border-[var(--color-border)] mb-6">
            <Mail className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
            <span>Need help? {platformStatus.supportEmail}</span>
          </div>
        )}
        <div className="pt-4 border-t border-[var(--color-border)] flex justify-center">
          <Link
            to="/admin/login"
            className="text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            Administrator Recovery Login
          </Link>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ResumeProvider>
            <MaintenanceGate>
              <AppRouter />
            </MaintenanceGate>
            <ThemedToaster />
          </ResumeProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
