import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Globe,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { isRealBackendToken, scanApi, websiteApi } from '../services/api';

const SEVERITY_ORDER = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
  Informational: 4,
};

function formatDuration(startedAt, completedAt, fallback) {
  if (fallback) return fallback;
  if (!startedAt || !completedAt) return 'Pending';
  const secs = Math.max(1, Math.round((new Date(completedAt) - new Date(startedAt)) / 1000));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

export default function ScanDetail() {
  const { scan_id } = useParams();
  const { websites, scans, vulnerabilities: contextVulns, showToast } = useSecurity();

  const [liveScan, setLiveScan] = useState(null);
  const [liveWebsite, setLiveWebsite] = useState(null);
  const [loading, setLoading] = useState(isRealBackendToken());
  const [loadError, setLoadError] = useState(null);
  const [isLiveMode, setIsLiveMode] = useState(false);

  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [expandedVulns, setExpandedVulns] = useState({});
  const [showUrls, setShowUrls] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fallbackScan = useMemo(
    () => scans.find((s) => s.scan_id === scan_id) || null,
    [scans, scan_id]
  );

  const loadLiveScanData = useCallback(async () => {
    if (!isRealBackendToken() || !scan_id) {
      setIsLiveMode(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const scanData = await scanApi.get(scan_id, { skipAuthRedirect: true });
      setLiveScan(scanData);
      setIsLiveMode(true);

      const siteData = await websiteApi.get(scanData.website_id).catch(() => null);
      if (siteData) setLiveWebsite(siteData);
    } catch (err) {
      setLoadError(err?.message || 'Unable to fetch scan details from backend API.');
      setIsLiveMode(false);
    } finally {
      setLoading(false);
    }
  }, [scan_id]);

  useEffect(() => {
    loadLiveScanData();
  }, [loadLiveScanData]);

  const activeScan = isLiveMode ? liveScan : fallbackScan;

  const activeVulns = useMemo(() => {
    const raw = isLiveMode
      ? liveScan?.vulnerabilities || []
      : contextVulns.filter((v) => (activeScan ? v.scan_id === activeScan.scan_id : false));

    return [...raw].sort(
      (a, b) =>
        (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99) ||
        (a.name || '').localeCompare(b.name || '')
    );
  }, [isLiveMode, liveScan, contextVulns, activeScan]);

  const toggleExpand = (id) => {
    setExpandedVulns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading && !activeScan) {
    return <LoadingSpinner message="Loading scan details..." />;
  }

  if (!activeScan) {
    return (
      <div className="linear-card p-8 text-center space-y-3">
        <AlertCircle className="w-7 h-7 text-cyber-red mx-auto" />
        <h2 className="text-sm font-semibold text-white">Scan Not Found</h2>
        <p className="text-xs text-charcoal-400">
          {loadError || 'No scan record found for this ID.'}
        </p>
        <Link
          to="/scans"
          className="inline-flex items-center px-4 py-2 rounded-xl bg-lavender text-[#13141a] font-semibold text-xs"
        >
          Go to Security Scans
        </Link>
      </div>
    );
  }

  const domain =
    liveWebsite?.domain ||
    activeScan.domain ||
    websites.find((w) => w.website_id === activeScan.website_id)?.domain ||
    'Website';

  const discoveredUrls = Array.isArray(activeScan.discovered_urls) ? activeScan.discovered_urls : [];
  const discoveredCount = activeScan.discovered_url_count ?? discoveredUrls.length;
  const normStatus = String(activeScan.status || '').toUpperCase();

  const severityCounts = {
    Critical: activeScan?.severity_breakdown?.Critical ?? activeVulns.filter((v) => v.severity === 'Critical').length,
    High: activeScan?.severity_breakdown?.High ?? activeVulns.filter((v) => v.severity === 'High').length,
    Medium: activeScan?.severity_breakdown?.Medium ?? activeVulns.filter((v) => v.severity === 'Medium').length,
    Low: activeScan?.severity_breakdown?.Low ?? activeVulns.filter((v) => v.severity === 'Low').length,
    Informational:
      activeScan?.severity_breakdown?.Informational ??
      activeVulns.filter((v) => v.severity === 'Informational').length,
  };

  const filteredVulns = activeVulns.filter((v) =>
    filterSeverity === 'ALL' ? true : v.severity === filterSeverity
  );

  const handleCopyText = (text, key, label) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    showToast(`${label} copied`, 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopySummary = () => {
    const lines = [
      `SecureStart Scan Results`,
      `Website: ${domain}`,
      `Status: ${activeScan.status}`,
      `Discovered URLs: ${discoveredCount}`,
      `Total Findings: ${activeVulns.length}`,
      ``,
      ...activeVulns.map(
        (v, i) =>
          `[${i + 1}] ${v.name} (${v.severity})\n` +
          `Affected URL: ${v.affected_url}\n` +
          `Description: ${v.description || 'N/A'}\n` +
          `Suggested Fix: ${v.solution || v.suggested_solution || 'Review affected configuration.'}\n`
      ),
    ].join('\n');
    navigator.clipboard?.writeText(lines);
    showToast('Scan summary copied', 'success');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal-400 hover:text-white transition mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Scan History
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-white tracking-tight">{domain}</h1>
            <StatusBadge status={activeScan.status} type="status" />
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="px-3.5 py-2 rounded-xl bg-[#1d1f27] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-white inline-flex items-center gap-1.5 self-start sm:self-auto transition"
        >
          <Copy className="w-3.5 h-3.5 text-lavender" />
          Copy Summary
        </button>
      </div>

      {loadError && (
        <div className="linear-card p-3.5 border-cyber-amber/25 bg-cyber-amber/10 text-xs text-cyber-amber flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {normStatus === 'FAILED' && (
        <div className="linear-card p-4 border-cyber-red/25 bg-cyber-red/10 text-xs text-cyber-red flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-white">Scan Failed</p>
            <p className="text-charcoal-200 mt-0.5">{activeScan.error_message || 'Scan could not complete.'}</p>
          </div>
        </div>
      )}

      {/* 4 Clean Summary Cards (No fabricated score card) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="linear-card p-4">
          <p className="text-xs text-charcoal-400">Scan Date</p>
          <p className="text-sm font-semibold text-white mt-1.5">
            {activeScan.completed_at || activeScan.started_at
              ? new Date(activeScan.completed_at || activeScan.started_at).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Pending'}
          </p>
        </div>

        <div className="linear-card p-4">
          <p className="text-xs text-charcoal-400">Duration</p>
          <p className="text-sm font-semibold text-white mt-1.5 metric-num">
            {formatDuration(activeScan.started_at, activeScan.completed_at, activeScan.duration)}
          </p>
        </div>

        <div className="linear-card p-4">
          <p className="text-xs text-charcoal-400">URLs Discovered</p>
          <p className="text-xl font-bold text-white mt-1 metric-num">{discoveredCount}</p>
        </div>

        <div className="linear-card p-4">
          <p className="text-xs text-charcoal-400">Total Findings</p>
          <p className="text-xl font-bold text-white mt-1 metric-num">{activeVulns.length}</p>
        </div>
      </div>

      {/* Compact Severity Breakdown Strip */}
      <div className="linear-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-medium text-charcoal-300">Severity Breakdown</span>
        <div className="flex flex-wrap items-center gap-4">
          {[
            { label: 'Critical', count: severityCounts.Critical, dot: 'bg-cyber-red' },
            { label: 'High', count: severityCounts.High, dot: 'bg-peach' },
            { label: 'Medium', count: severityCounts.Medium, dot: 'bg-cyber-amber' },
            { label: 'Low', count: severityCounts.Low, dot: 'bg-lavender' },
            { label: 'Info', count: severityCounts.Informational, dot: 'bg-charcoal-500' },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5 text-charcoal-300">
              <span className={`w-2 h-2 rounded-full ${item.dot}`} />
              {item.label}: <strong className="text-white metric-num">{item.count}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Discovered URLs (Collapsible) */}
      <div className="linear-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-lavender" />
            <h2 className="text-sm font-semibold text-white">
              Discovered URLs ({discoveredCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowUrls((prev) => !prev)}
            className="px-3 py-1 rounded-lg bg-[#15161d] border border-white/[0.07] text-xs font-medium text-charcoal-200 hover:text-white inline-flex items-center gap-1 transition"
          >
            {showUrls ? 'Hide' : 'Show'}
            {showUrls ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showUrls && (
          discoveredUrls.length > 0 ? (
            <div className="max-h-56 overflow-y-auto bg-[#15161d] border border-white/[0.06] rounded-xl p-3 space-y-1.5">
              {discoveredUrls.map((u, idx) => (
                <div key={`${u}-${idx}`} className="text-xs font-mono text-charcoal-200 flex items-center gap-2 truncate">
                  <span className="text-charcoal-500 w-7 shrink-0">{idx + 1}.</span>
                  <span className="truncate">{u}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-charcoal-400">No discovered URLs recorded for this scan.</p>
          )
        )}
      </div>

      {/* Vulnerabilities List */}
      <div className="linear-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <h2 className="text-sm font-semibold text-white">
            Vulnerabilities ({filteredVulns.length})
          </h2>

          <div className="segmented-control flex-wrap">
            {['ALL', 'Critical', 'High', 'Medium', 'Low', 'Informational'].map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setFilterSeverity(sev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                  filterSeverity === sev
                    ? 'bg-white/[0.09] text-white'
                    : 'text-charcoal-400 hover:text-white'
                }`}
              >
                {sev === 'Informational' ? 'Info' : sev}
              </button>
            ))}
          </div>
        </div>

        {filteredVulns.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <ShieldCheck className="w-7 h-7 text-cyber-green mx-auto" />
            <p className="text-xs font-medium text-white">
              {activeVulns.length === 0
                ? 'No vulnerabilities detected in this scan.'
                : 'No vulnerabilities match the selected severity filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredVulns.map((vuln) => {
              const cardKey = vuln.vuln_id || vuln.finding_id;
              const isExpanded = Boolean(expandedVulns[cardKey]);
              const solutionText = vuln.solution || vuln.suggested_solution;

              return (
                <div
                  key={cardKey}
                  className="bg-[#15161d] border border-white/[0.06] rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={vuln.severity} type="severity" />
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#1d1f27] text-charcoal-300">
                          {vuln.source}
                        </span>
                        {vuln.confidence && (
                          <span className="text-[11px] text-charcoal-400">
                            Confidence: {vuln.confidence}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-white">{vuln.name}</h3>
                      <p className="text-[11px] font-mono text-charcoal-400 truncate">
                        {vuln.affected_url}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(cardKey)}
                      className="px-3 py-1.5 rounded-lg bg-[#1d1f27] border border-white/[0.07] text-xs font-medium text-charcoal-200 hover:text-white inline-flex items-center gap-1 self-start shrink-0 transition"
                    >
                      {isExpanded ? 'Hide Details' : 'Details'}
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-white/[0.06] space-y-3 text-xs">
                      {vuln.description && (
                        <div>
                          <p className="text-[11px] font-medium text-charcoal-400 mb-0.5">Description</p>
                          <p className="text-charcoal-200 leading-relaxed">{vuln.description}</p>
                        </div>
                      )}

                      {solutionText && (
                        <div>
                          <p className="text-[11px] font-medium text-cyber-green mb-0.5">Suggested Solution</p>
                          <p className="text-charcoal-200 leading-relaxed">{solutionText}</p>
                        </div>
                      )}

                      {vuln.evidence && (
                        <div className="bg-[#111218] border border-white/[0.06] rounded-lg p-3 font-mono text-[11px]">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-charcoal-400">Evidence</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(vuln.evidence, `ev-${cardKey}`, 'Evidence')}
                              className="text-charcoal-400 hover:text-white inline-flex items-center gap-1"
                            >
                              {copiedId === `ev-${cardKey}` ? (
                                <Check className="w-3 h-3 text-cyber-green" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedId === `ev-${cardKey}` ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre className="text-lavender whitespace-pre-wrap break-all">{vuln.evidence}</pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
