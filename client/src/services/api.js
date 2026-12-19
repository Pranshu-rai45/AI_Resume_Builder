import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
});

// Request interceptor — attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — handle 401, blocked accounts, and maintenance mode
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data || {};
    const code = data.code;

    if (status === 401) {
      localStorage.removeItem('token');
      const authPages = ['/login', '/register', '/forgot-password', '/reset-password', '/admin/login', '/admin/forgot-password', '/admin/verify-otp', '/admin/reset-password'];
      const isAuthPage = authPages.some((p) => window.location.pathname.startsWith(p));
      if (!isAuthPage) {
        window.location.href = window.location.pathname.startsWith('/admin') ? '/admin/login' : '/login';
      }
    } else if (status === 403 && code === 'ACCOUNT_BLOCKED') {
      localStorage.removeItem('token');
      window.dispatchEvent(new CustomEvent('resumeai:blocked', { detail: { message: data.message } }));
    } else if (status === 503 && code === 'MAINTENANCE_MODE') {
      window.dispatchEvent(new CustomEvent('resumeai:maintenance', { detail: { message: data.message } }));
    }

    const message = data.message || error.message || 'Something went wrong';
    const err = new Error(message);
    err.status = status;
    err.code = code;
    err.data = data;
    return Promise.reject(err);
  }
);

export default api;
