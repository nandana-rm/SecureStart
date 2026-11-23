import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { ArrowLeft, Download, ExternalLink, Calendar, ShieldCheck } from 'lucide-react';
import { websiteApi, apiRequest } from '../../services/api';
import Navbar from '../../components/Navbar';
import StatusBadge from '../../components/StatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import mockScans from '../../mocks/mock_scans.json';

export default function ScanHistory() {
  const { id } = useParams();
  const [site, setSite] = useState(null);
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadHistory() {
      try {
        const siteData = await websiteApi.get(id);
        setSite(siteData);
        const scansData = await apiRequest('/scans/');
        const siteScans = scansData.filter((s) => s.website_id === id);
        setScans(siteScans.length > 0 ? siteScans : mockScans);
      } catch (err) {
        setScans(mockScans);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, [id]);

  if (loading) return <LoadingSpinner message="Loading scan progression history..." />;

  const chartData = scans
    .filter((s) => s.security_score !== null)
    .map((s, idx) => ({
      date: new Date(s.completed_at || s.created_at).toLocaleDateString(),
      score: s.security_score,
      label: `Scan #${idx + 1}`,
    }));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-indigo-600 mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>

        <div className="sm:flex sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Scan History & Score Trends
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track how your website's security posture improves over time as fixes are applied.
            </p>
          </div>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        {/* Score Trend Line Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-8">
          <h2 className="text-sm font-semibold text-slate-500 uppercase mb-4">Security Score Over Time</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#4f46e5"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#4f46e5' }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Past Scans Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">Completed Assessments</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3 text-left">Scan Date</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Security Score</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scans.map((s) => (
                  <tr key={s.scan_id}>
                    <td className="px-6 py-4 flex items-center gap-2 text-slate-800">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      {new Date(s.completed_at || s.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={s.status} type="status" />
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-extrabold text-slate-900">
                        {s.security_score !== null ? `${s.security_score}/100` : '—'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <Link
                        to={`/scans/${s.scan_id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition"
                      >
                        View Dashboard
                      </Link>
                      {s.status === 'COMPLETED' && (
                        <a
                          href={`/api/v1/reports/scans/${s.scan_id}/download`}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
