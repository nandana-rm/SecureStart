import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { Download, ArrowUpRight, Search, TrendingUp } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  isRealBackendToken,
  module3Api,
  reportsApi,
  scanApi,
  websiteApi,
} from '../services/api';

export default function ScanHistory() {
  const { id: routeWebsiteId } = useParams();
  const { websites: contextSites, scans: contextScans, showToast } = useSecurity();

  const [filterDomain, setFilterDomain] = useState('ALL');
  const [search, setSearch] = useState('');
  const [liveSites, setLiveSites] = useState([]);
  const [liveScans, setLiveScans] = useState([]);
  const [liveHistoryPayload, setLiveHistoryPayload] = useState(null);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [loading, setLoading] = useState(isRealBackendToken());

  useEffect(() => {
    let active = true;
    async function hydrateHistory() {
      if (!isRealBackendToken()) {
        setIsLiveMode(false);
        setLoading(false);
        return;
      }

      try {
        const [sitesRes, scansRes] = await Promise.all([
          websiteApi.list(),
          scanApi.list({ skipAuthRedirect: true }),
        ]);

        let historyData = null;
        if (routeWebsiteId) {
          historyData = await module3Api
            .getWebsiteHistory(routeWebsiteId)
            .catch(() => null);
        }

        if (!active) return;
        setLiveSites(Array.isArray(sitesRes) ? sitesRes : []);
        setLiveScans(Array.isArray(scansRes) ? scansRes : []);
        setLiveHistoryPayload(historyData);
        setIsLiveMode(true);
      } catch {
        if (active) setIsLiveMode(false);
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrateHistory();
    return () => {
      active = false;
    };
  }, [routeWebsiteId]);

  const sites = isLiveMode ? liveSites : contextSites;

  const mergedScans = useMemo(() => {
    if (isLiveMode && liveHistoryPayload) {
      return liveHistoryPayload.history.map((item) => ({
        scan_id: item.scan_id,
        website_id: liveHistoryPayload.website_id,
        domain: liveHistoryPayload.domain,
        started_at: item.date,
        completed_at: item.date,
        security_score: item.security_score,
        score_rating: item.score_rating,
        status: item.status,
        total_vulnerabilities: item.total_vulnerabilities,
      }));
    }

    if (isLiveMode) {
      const siteById = Object.fromEntries(liveSites.map((s) => [s.website_id, s]));
      return liveScans
        .filter((s) => !routeWebsiteId || s.website_id === routeWebsiteId)
        .map((s) => ({
          ...s,
          domain: s.domain || siteById[s.website_id]?.domain || s.website_id,
        }));
    }

    return contextScans.filter(
      (s) => !routeWebsiteId || s.website_id === routeWebsiteId
    );
  }, [isLiveMode, liveHistoryPayload, liveSites, liveScans, contextScans, routeWebsiteId]);

  const availableDomains = useMemo(() => {
    const set = new Set();
    sites.forEach((s) => s.domain && set.add(s.domain));
    mergedScans.forEach((s) => s.domain && set.add(s.domain));
    return Array.from(set);
  }, [sites, mergedScans]);

  const filteredScans = useMemo(
    () =>
      mergedScans.filter((s) => {
        const matchesDomain = filterDomain === 'ALL' || s.domain === filterDomain;
        const matchesSearch = (s.domain || '')
          .toLowerCase()
          .includes(search.toLowerCase());
        return matchesDomain && matchesSearch;
      }),
    [mergedScans, filterDomain, search]
  );

  const trendData = useMemo(() => {
    if (isLiveMode && liveHistoryPayload?.trend_data?.length) {
      return liveHistoryPayload.trend_data.map((pt) => ({
        date: pt.date,
        score: pt.security_score,
      }));
    }

    return [...filteredScans]
      .filter((s) => s.security_score !== null && s.security_score !== undefined)
      .sort(
        (a, b) =>
          new Date(a.completed_at || a.started_at || a.created_at) -
          new Date(b.completed_at || b.started_at || b.created_at)
      )
      .map((s) => ({
        date: new Date(
          s.completed_at || s.started_at || s.created_at
        ).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: s.security_score,
      }));
  }, [isLiveMode, liveHistoryPayload, filteredScans]);

  const scoreDelta =
    trendData.length >= 2
      ? trendData[trendData.length - 1].score - trendData[0].score
      : null;

  const handleDownload = async (scan) => {
    if (isLiveMode && !scan.scan_id.startsWith('scan-')) {
      try {
        showToast(`Compiling PDF report for ${scan.domain}...`, 'info');
        const filename = await reportsApi.downloadScanPdf(
          scan.scan_id,
          `SecureStart_Security_Report_${scan.domain}.pdf`
        );
        showToast(`Downloaded ${filename}`, 'success');
      } catch (err) {
        showToast(err.message || 'Failed to download PDF report.', 'error');
      }
      return;
    }

    showToast('Sign in with a backend account to download compiled ReportLab PDFs.', 'info');
  };

  if (loading) {
    return <LoadingSpinner message="Loading scan history & security trends..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="pb-2 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {liveHistoryPayload
              ? `Checkup History — ${liveHistoryPayload.domain}`
              : 'Security Checkup History'}
          </h2>
          <p className="text-xs text-charcoal-400 mt-0.5">
            Track live OWASP ZAP scans, discovered endpoints, and passive alert counts over time.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-charcoal-800 border border-white/[0.08] text-charcoal-300">
          {isLiveMode ? 'Live API' : 'Workspace Sync'}
        </span>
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
          <div className="flex items-center gap-2">
            {scoreDelta !== null && (
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                  scoreDelta >= 0
                    ? 'text-cyber-green bg-cyber-green/10 border-cyber-green/20'
                    : 'text-peach bg-peach/10 border-peach/20'
                }`}
              >
                {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts Trend
              </span>
            )}
            <span className="text-[11px] font-bold text-lavender bg-lavender/10 border border-lavender/20 px-2 py-0.5 rounded-full">
              {filteredScans.length} Scan{filteredScans.length === 1 ? '' : 's'}
            </span>
          </div>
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
              {availableDomains.map((dom) => (
                <option key={dom} value={dom}>
                  {dom}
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
                  <th className="pb-2.5">Timestamp</th>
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
                      {new Date(
                        scan.started_at || scan.completed_at || scan.created_at
                      ).toLocaleDateString('en-US', {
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
                      {scan.total_vulnerability_count ?? scan.total_vulnerabilities ?? scan.total_vulns ?? 0}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={scan.status} type="status" />
                    </td>
                    <td className="py-3 text-right space-x-1.5">
                      <button
                        onClick={() => handleDownload(scan)}
                        disabled={String(scan.status || '').toUpperCase() !== 'COMPLETED'}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-charcoal-300 hover:text-white font-medium transition inline-flex items-center gap-1 border border-white/[0.06] disabled:opacity-40"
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
        )}
      </div>
    </div>
  );
}
