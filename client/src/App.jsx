import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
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
          background: isDark ? '#0F172A' : '#FFFFFF',
          color: isDark ? '#F1F5F9' : '#0F172A',
          border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(15,23,42,0.1)',
          borderRadius: '12px',
          boxShadow: isDark ? '0 20px 60px rgba(0,0,0,0.45)' : '0 14px 36px rgba(15,23,42,0.12)',
          padding: '12px 16px',
          fontSize: '14px',
          fontFamily: 'Inter, sans-serif'
        },
        success: {
          iconTheme: { primary: '#10B981', secondary: '#fff' }
        },
        error: {
          iconTheme: { primary: '#EF4444', secondary: '#fff' }
        }
      }}
    />
  );
};

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ResumeProvider>
            <AppRouter />
            <ThemedToaster />
          </ResumeProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
