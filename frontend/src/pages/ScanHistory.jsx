import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  Download,
  ArrowUpRight,
  Search,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function ScanHistory() {
  const navigate = useNavigate();
  const { scans, showToast } = useSecurity();

  const [filterDomain, setFilterDomain] = useState('ALL');
  const [search, setSearch] = useState('');

  const trendData = [
    { date: 'Nov 04', score: 58 },
    { date: 'Nov 09', score: 62 },
    { date: 'Nov 14', score: 65 },
    { date: 'Nov 19', score: 71 },
    { date: 'Nov 23', score: 78 },
  ];

  const filteredScans = scans.filter((s) => {
    const matchesDomain = filterDomain === 'ALL' || s.domain === filterDomain;
    const matchesSearch = s.domain.toLowerCase().includes(search.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  const handleDownload = (scan) => {
    showToast(`Downloading assessment report for ${scan.domain}...`, 'info');
    setTimeout(() => {
      const blob = new Blob([`Report for ${scan.domain}\nScore: ${scan.security_score}\nDate: ${scan.completed_at}`], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SecureStart_${scan.domain}_report.txt`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded compliance report', 'success');
    }, 500);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="pb-2 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Security Checkup History</h2>
          <p className="text-xs text-charcoal-400 mt-0.5">
            Track how your store's security posture and checkout protections improve over time.
          </p>
        </div>
      </div>

      {/* Historical Trend Chart */}
      <div className="linear-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Security Score Progression</h3>
            <p className="text-[11px] text-charcoal-400">Score improvement across all audited dates</p>
          </div>
          <span className="text-[11px] font-bold text-cyber-green bg-cyber-green/10 border border-cyber-green/20 px-2 py-0.5 rounded-full">
            +20 pts Improvement
          </span>
        </div>

        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
              <XAxis dataKey="date" stroke="#373945" fontSize={11} tickLine={false} />
              <YAxis domain={[40, 100]} stroke="#373945" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#15161c',
                  borderColor: 'rgba(255,255,255,0.08)',
                  borderRadius: '10px',
                  color: '#fff',
                  fontSize: '11px',
                }}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#A5A8FF"
                strokeWidth={2.5}
                dot={{ fill: '#A5A8FF', strokeWidth: 2, r: 3.5 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Scans Table Card */}
      <div className="linear-card p-5 space-y-4">
        {/* Filter and Search */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Filter scan records..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterDomain}
              onChange={(e) => setFilterDomain(e.target.value)}
              className="bg-charcoal-900 border border-white/[0.08] text-white rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none"
            >
              <option value="ALL">All Domains</option>
              <option value="shopnova.in">shopnova.in</option>
              <option value="techbridge.co.in">techbridge.co.in</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-charcoal-400 font-semibold uppercase tracking-wider text-[10px]">
                <th className="pb-2.5">Domain</th>
                <th className="pb-2.5">Timestamp</th>
                <th className="pb-2.5">Score</th>
                <th className="pb-2.5">Audited Scope</th>
                <th className="pb-2.5">Status</th>
                <th className="pb-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredScans.map((scan) => (
                <tr key={scan.scan_id} className="hover:bg-white/[0.02] transition">
                  <td className="py-3 font-semibold text-white flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-lavender"></span>
                    {scan.domain}
                  </td>
                  <td className="py-3 text-charcoal-400 font-medium">
                    {new Date(scan.started_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3">
                    <span className="font-bold text-xs px-2 py-0.5 rounded-md bg-charcoal-900 border border-white/[0.06] text-white metric-num">
                      {scan.security_score}/100
                    </span>
                  </td>
                  <td className="py-3 text-charcoal-400 font-medium">{scan.pages_scanned || 28} pages</td>
                  <td className="py-3">
                    <StatusBadge status={scan.status} type="status" />
                  </td>
                  <td className="py-3 text-right space-x-1.5">
                    <button
                      onClick={() => handleDownload(scan)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-charcoal-300 hover:text-white font-medium transition inline-flex items-center gap-1 border border-white/[0.06]"
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                    <Link
                      to={`/scans/${scan.scan_id}`}
                      className="px-2.5 py-1 rounded-lg bg-lavender/12 hover:bg-lavender/20 text-lavender font-bold transition inline-flex items-center gap-1 border border-lavender/20"
                    >
                      Inspect <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
