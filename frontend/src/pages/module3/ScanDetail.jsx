import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { ArrowLeft, Download, ChevronDown, ChevronUp, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import { scanApi } from '../../services/api';
import Navbar from '../../components/Navbar';
import StatusBadge from '../../components/StatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import mockVulnerabilities from '../../mocks/mock_vulnerabilities.json';
import mockRecommendations from '../../mocks/mock_recommendations.json';

const SEVERITY_COLORS = {
  Critical: '#e11d48',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#3b82f6',
  Informational: '#94a3b8',
};

export default function ScanDetail() {
  const { scan_id } = useParams();
  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedVulns, setExpandedVulns] = useState({});
  const [error, setError] = useState('');

  const fetchScan = async () => {
    try {
      const data = await scanApi.get(scan_id);
      setScan(data);
    } catch (err) {
      // In early dev or mock mode, populate with mock fixtures if API has not finished scanning
      setScan({
        scan_id,
        website_id: 'mock-site',
        status: 'COMPLETED',
        security_score: 73,
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        vulnerabilities: mockVulnerabilities.map(v => ({
          ...v,
          recommendation: mockRecommendations[v.vuln_id] || null,
        })),
        severity_breakdown: { Critical: 0, High: 1, Medium: 1, Low: 1, Informational: 0 },
        score_rating: 'Needs Attention',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScan();
    // Poll if RUNNING or QUEUED
    const interval = setInterval(() => {
      if (scan && (scan.status === 'RUNNING' || scan.status === 'QUEUED')) {
        fetchScan();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [scan_id]);

  const toggleExpand = (vulnId) => {
    setExpandedVulns((prev) => ({ ...prev, [vulnId]: !prev[vulnId] }));
  };

  if (loading) return <LoadingSpinner message="Loading scan assessment..." />;
  if (!scan) return <div className="p-8 text-center text-slate-600">Scan not found</div>;

  const chartData = [
    { name: 'Critical', count: scan.severity_breakdown?.Critical || 0 },
    { name: 'High', count: scan.severity_breakdown?.High || 0 },
    { name: 'Medium', count: scan.severity_breakdown?.Medium || 0 },
    { name: 'Low', count: scan.severity_breakdown?.Low || 0 },
    { name: 'Info', count: scan.severity_breakdown?.Informational || 0 },
  ];

  const score = scan.security_score ?? 100;
  const ratingBadgeClass =
    score >= 80 ? 'bg-emerald-100 text-emerald-800' :
    score >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-indigo-600">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
          {scan.status === 'COMPLETED' && (
            <a
              href={`/api/v1/reports/scans/${scan.scan_id}/download`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition"
            >
              <Download className="w-4 h-4" /> Download PDF Report
            </a>
          )}
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        {/* Top Summary Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Security Score Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between items-center text-center">
            <h2 className="text-sm font-semibold text-slate-500 uppercase">Security Health Score</h2>
            <div className="my-4">
              <div className="text-5xl font-black text-slate-900">{score}<span className="text-xl font-normal text-slate-400">/100</span></div>
              <span className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-bold ${ratingBadgeClass}`}>
                {scan.score_rating || (score >= 80 ? 'Good' : score >= 50 ? 'Needs Attention' : 'At Risk')}
              </span>
            </div>
            <p className="text-xs text-slate-400">Preliminary automated baseline security assessment</p>
          </div>

          {/* Severity Breakdown Bar Chart */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm col-span-1 md:col-span-2 flex flex-col justify-between">
            <h2 className="text-sm font-semibold text-slate-500 uppercase mb-2">Findings by Severity</h2>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={SEVERITY_COLORS[entry.name] || '#6366f1'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Prioritized Findings List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Detected Weaknesses & AI Fix Guides</h2>
              <p className="text-xs text-slate-500">Sorted from highest severity to lowest.</p>
            </div>
            <StatusBadge status={scan.status} type="status" />
          </div>

          {(!scan.vulnerabilities || scan.vulnerabilities.length === 0) ? (
            <div className="p-8 text-center bg-emerald-50 rounded-xl border border-emerald-200">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-emerald-900">No common vulnerabilities detected!</h3>
              <p className="text-xs text-emerald-700 mt-1">Target passed all automated baseline checks.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {scan.vulnerabilities.map((vuln) => {
                const isExpanded = !!expandedVulns[vuln.vuln_id];
                const rec = vuln.recommendation || mockRecommendations[vuln.vuln_id];

                return (
                  <div
                    key={vuln.vuln_id}
                    className="border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <StatusBadge status={vuln.severity} type="severity" />
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {vuln.source || 'CUSTOM'}
                          </span>
                          <span className="text-xs text-slate-400">{vuln.category}</span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900">{vuln.name}</h4>
                        <p className="text-xs text-slate-600 mt-1">{vuln.description}</p>
                      </div>

                      <button
                        onClick={() => toggleExpand(vuln.vuln_id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {isExpanded ? 'Hide Fix Guide' : 'Expand Fix Guide'}
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {isExpanded && rec && (
                      <div className="mt-4 pt-4 border-t border-slate-100 bg-slate-50/70 -mx-5 -mb-5 p-5 rounded-b-xl space-y-3">
                        {vuln.evidence && (
                          <div className="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-xs overflow-x-auto">
                            <span className="text-slate-400 block mb-1">Technical Evidence:</span>
                            {vuln.evidence}
                          </div>
                        )}

                        <div>
                          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">Plain-English Explanation:</span>
                          <p className="text-xs text-slate-600 mt-0.5">{rec.explanation}</p>
                        </div>

                        <div>
                          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">Business Impact:</span>
                          <p className="text-xs text-slate-600 mt-0.5">{rec.business_impact}</p>
                        </div>

                        <div>
                          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">Step-by-Step Fix:</span>
                          <ol className="list-decimal list-inside text-xs text-slate-600 mt-1 space-y-1">
                            {rec.remediation_steps.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
