import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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
  ArrowUpRight,
  Search,
  TrendingUp,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function ScanHistory() {
  const { scans, websites } = useSecurity();

  const [filterDomain, setFilterDomain] = useState('ALL');
  const [search, setSearch] = useState('');

  const availableDomains = Array.from(
    new Set([
      ...websites.map((w) => w.domain).filter(Boolean),
      ...scans.map((s) => s.domain).filter(Boolean),
    ])
  );

  const filteredScans = scans.filter((s) => {
    const domain = s.domain || '';
    const matchesDomain = filterDomain === 'ALL' || domain === filterDomain;
    const matchesSearch = domain.toLowerCase().includes(search.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  const trendData = filteredScans
    .filter((s) => s.security_score !== null && s.security_score !== undefined)
    .slice()
    .reverse()
    .map((s) => ({
      date: new Date(s.completed_at || s.started_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      score: s.security_score,
    }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="pb-2 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Security Checkup History</h2>
          <p className="text-xs text-charcoal-400 mt-0.5">
            Track live OWASP ZAP scans, discovered endpoints, and passive alert counts over time.
          </p>
        </div>
      </div>

      {/* Historical Trend Chart */}
      <div className="linear-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Security Score Progression</h3>
            <p className="text-[11px] text-charcoal-400">
              {trendData.length > 0
                ? 'Score progression across completed assessments'
                : 'Score trend plotting activates once weighted risk scoring is added in Sprint 2'}
            </p>
          </div>
          <span className="text-[11px] font-bold text-lavender bg-lavender/10 border border-lavender/20 px-2 py-0.5 rounded-full">
            {filteredScans.length} Scan{filteredScans.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="h-52 w-full">
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="date" stroke="#373945" fontSize={11} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#373945" fontSize={11} tickLine={false} />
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
          ) : (
            <div className="h-full rounded-xl border border-dashed border-white/[0.08] flex flex-col items-center justify-center text-center p-4">
              <TrendingUp className="w-5 h-5 text-lavender mb-1.5" />
              <p className="text-xs font-bold text-white">Score Trend Pending Sprint 2</p>
              <p className="text-[11px] text-charcoal-400 mt-0.5 max-w-md">
                All Sprint 1 scan records, discovered URL counts, and ZAP alerts are persisted below and ready for Sprint 2 scoring.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Scans Table Card */}
      <div className="linear-card p-5 space-y-4">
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
              {availableDomains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredScans.length === 0 ? (
          <div className="py-10 text-center text-xs text-charcoal-400 border border-dashed border-white/[0.06] rounded-xl">
            No scans recorded yet. Go to <Link to="/scans" className="text-lavender underline">Security Checkup</Link> to launch an OWASP ZAP scan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-charcoal-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="pb-2.5">Domain</th>
                  <th className="pb-2.5">Started</th>
                  <th className="pb-2.5">Score</th>
                  <th className="pb-2.5">Discovered URLs</th>
                  <th className="pb-2.5">Findings</th>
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
                        {scan.security_score !== null && scan.security_score !== undefined
                          ? `${scan.security_score}/100`
                          : 'Sprint 2'}
                      </span>
                    </td>
                    <td className="py-3 text-charcoal-400 font-medium">
                      {scan.discovered_url_count ?? 0} URLs
                    </td>
                    <td className="py-3 text-charcoal-300 font-semibold metric-num">
                      {scan.total_vulnerability_count ?? scan.total_vulns ?? 0}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={scan.status} type="status" />
                    </td>
                    <td className="py-3 text-right">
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
        )}
      </div>
    </div>
  );
}
