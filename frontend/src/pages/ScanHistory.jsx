import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { Search, ArrowUpRight } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { isRealBackendToken, scanApi, websiteApi } from '../services/api';

export default function ScanHistory() {
  const { id: routeWebsiteId } = useParams();
  const navigate = useNavigate();
  const { websites: contextSites, scans: contextScans, apiError } = useSecurity();

  const [filterDomain, setFilterDomain] = useState('ALL');
  const [search, setSearch] = useState('');
  const [liveSites, setLiveSites] = useState([]);
  const [liveScans, setLiveScans] = useState([]);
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
        if (!active) return;
        setLiveSites(Array.isArray(sitesRes) ? sitesRes : []);
        setLiveScans(Array.isArray(scansRes) ? scansRes : []);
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
    if (isLiveMode) {
      const siteById = Object.fromEntries(liveSites.map((s) => [s.website_id, s]));
      return liveScans
        .filter((s) => !routeWebsiteId || s.website_id === routeWebsiteId)
        .map((s) => ({
          ...s,
          domain: s.domain || siteById[s.website_id]?.domain || s.website_id,
        }));
    }
    return contextScans.filter((s) => !routeWebsiteId || s.website_id === routeWebsiteId);
  }, [isLiveMode, liveSites, liveScans, contextScans, routeWebsiteId]);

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
        const matchesSearch = (s.domain || '').toLowerCase().includes(search.toLowerCase());
        return matchesDomain && matchesSearch;
      }),
    [mergedScans, filterDomain, search]
  );

  if (loading) {
    return <LoadingSpinner message="Loading scan history..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Scan History</h1>
          <p className="text-xs text-charcoal-400 mt-1">
            Review past website scans, statuses, and detected vulnerability counts.
          </p>
        </div>

        <Link
          to="/scans"
          className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs self-start sm:self-auto transition"
        >
          New Scan
        </Link>
      </div>

      {apiError && (
        <div className="rounded-2xl bg-cyber-red/10 border border-cyber-red/25 p-4 text-xs text-charcoal-200">
          {apiError}
        </div>
      )}

      {/* Filter & Scans Table */}
      <div className="linear-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Filter by website..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#15161d] border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/60 transition"
            />
          </div>

          <select
            value={filterDomain}
            onChange={(e) => setFilterDomain(e.target.value)}
            className="bg-[#15161d] border border-white/[0.08] text-white rounded-xl px-3 py-1.5 text-xs font-medium focus:outline-none w-full sm:w-auto"
          >
            <option value="ALL">All Websites</option>
            {availableDomains.map((dom) => (
              <option key={dom} value={dom}>
                {dom}
              </option>
            ))}
          </select>
        </div>

        {filteredScans.length === 0 ? (
          <div className="py-12 text-center text-xs text-charcoal-400">
            No scans recorded yet.{' '}
            <Link to="/scans" className="text-lavender hover:underline font-medium">
              Start a security scan
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium text-charcoal-400">
                  <th className="pb-3">Website</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">URLs Scanned</th>
                  <th className="pb-3">Findings</th>
                  <th className="pb-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredScans.map((scan) => (
                  <tr
                    key={scan.scan_id}
                    onClick={() => navigate(`/scans/${scan.scan_id}`)}
                    className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 font-medium text-white">{scan.domain}</td>
                    <td className="py-3.5 text-charcoal-400">
                      {new Date(scan.started_at || scan.completed_at || scan.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5">
                      <StatusBadge status={scan.status} type="status" />
                    </td>
                    <td className="py-3.5 text-charcoal-300 metric-num">
                      {scan.discovered_url_count ?? 0}
                    </td>
                    <td className="py-3.5 font-semibold text-white metric-num">
                      {scan.total_vulnerability_count ?? scan.total_vulns ?? 0}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link
                        to={`/scans/${scan.scan_id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-medium text-lavender hover:underline"
                      >
                        View <ArrowUpRight className="w-3.5 h-3.5" />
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
