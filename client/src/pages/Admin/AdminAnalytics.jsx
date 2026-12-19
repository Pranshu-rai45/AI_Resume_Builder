import { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import AdminLayout from '../../components/admin/AdminLayout';
import { AdminPageHeader, AdminCard, DateRangeBar, EmptyState, ErrorBanner } from '../../components/admin/AdminShared';
import adminService from '../../services/adminService';
import { useTheme } from '../../context/ThemeContext';

const PIE_COLORS_VERIFIED = ['#1F4B3C', '#C87D28'];
const PIE_COLORS_BLOCKED = ['#6B172B', '#A46F6B'];

const AdminAnalytics = () => {
  const { isDark } = useTheme();
  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAnalytics({
        range,
        startDate: range === 'custom' ? startDate : undefined,
        endDate: range === 'custom' ? endDate : undefined
      });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load analytics charts.');
    } finally {
      setLoading(false);
    }
  }, [range, startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const gridStroke = isDark ? '#49383D' : '#E5D9C9';
  const axisTick = { fill: isDark ? '#C9BAB2' : '#625851', fontSize: 11 };
  const tooltipStyle = {
    backgroundColor: isDark ? '#2B2225' : '#FFFFFF',
    borderColor: isDark ? '#49383D' : '#E5D9C9',
    borderRadius: '12px',
    color: isDark ? '#F8F3EB' : '#292321',
    fontSize: '12px'
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Website Analytics"
        subtitle={`Interactive growth, engagement, and platform trends (${data?.timezone || 'Asia/Kolkata'})`}
      />

      <DateRangeBar
        range={range}
        setRange={setRange}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        onRefresh={loadAnalytics}
        loading={loading}
      />

      {error ? (
        <ErrorBanner message={error} onRetry={loadAnalytics} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Daily user registrations — Line Chart */}
          <AdminCard title="Daily User Registrations" subtitle="New verified & pending registrations per day">
            {data?.dailyRegistrations?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.dailyRegistrations}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="date" tick={axisTick} />
                    <YAxis allowDecimals={false} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="count" name="Registrations" stroke="#6B172B" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 2. Monthly user growth — Area Chart */}
          <AdminCard title="Monthly User Growth" subtitle="Cumulative monthly signup cohorts">
            {data?.monthlyGrowth?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.monthlyGrowth}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="month" tick={axisTick} />
                    <YAxis allowDecimals={false} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="count" name="Users" stroke="#C6A15B" fill="#C6A15B" fillOpacity={0.28} strokeWidth={2.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 3. Daily active users — Line Chart */}
          <AdminCard title="Daily Active Users" subtitle="Unique authenticated users active per day">
            {data?.dailyActiveUsers?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.dailyActiveUsers}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="date" tick={axisTick} />
                    <YAxis allowDecimals={false} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="count" name="Active Users" stroke="#1F4B3C" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 4. Verified vs unverified users — Donut Chart */}
          <AdminCard title="Verified vs Unverified Users" subtitle="Email verification status split">
            {data?.verifiedVsUnverified?.some((d) => d.value > 0) ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.verifiedVsUnverified} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                      {data.verifiedVsUnverified.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS_VERIFIED[i % PIE_COLORS_VERIFIED.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 5. Resume creation trends — Bar Chart */}
          <AdminCard title="Resume Creation Trends" subtitle="New resumes created over the selected period">
            {data?.resumeTrends?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.resumeTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="date" tick={axisTick} />
                    <YAxis allowDecimals={false} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Resumes" fill="#6B172B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 6. Popular resume templates — Horizontal Bar Chart */}
          <AdminCard title="Popular Resume Templates" subtitle="Templates ranked by total resumes">
            {data?.popularTemplates?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.popularTemplates} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis type="number" allowDecimals={false} tick={axisTick} />
                    <YAxis type="category" dataKey="template" width={85} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Resumes" fill="#C6A15B" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 7. AI usage trends — Area Chart */}
          <AdminCard title="Gemini AI Usage Trends" subtitle="Successful vs failed AI generations">
            {data?.aiTrends?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.aiTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="date" tick={axisTick} />
                    <YAxis allowDecimals={false} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    <Area type="monotone" dataKey="success" name="Success" stroke="#1F4B3C" fill="#1F4B3C" fillOpacity={0.25} />
                    <Area type="monotone" dataKey="failed" name="Failed" stroke="#C87D28" fill="#C87D28" fillOpacity={0.25} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 8. Resume download trends — Line Chart */}
          <AdminCard title="Resume Download Trends" subtitle="Completed resume PDF exports per day">
            {data?.downloadTrends?.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.downloadTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="date" tick={axisTick} />
                    <YAxis allowDecimals={false} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="count" name="Downloads" stroke="#DFC690" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>

          {/* 9. Blocked vs active accounts — Donut Chart */}
          <AdminCard title="Blocked vs Active Accounts" subtitle="Account access enforcement ratio" className="lg:col-span-2">
            {data?.blockedVsActive?.some((d) => d.value > 0) ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.blockedVsActive} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                      {data.blockedVsActive.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS_BLOCKED[i % PIE_COLORS_BLOCKED.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState />}
          </AdminCard>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminAnalytics;
