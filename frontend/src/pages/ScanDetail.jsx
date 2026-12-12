import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import {
  ArrowLeft,
  Download,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Copy,
  Check,
  CheckCircle2,
  Globe,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import SegmentedRiskBar from '../components/SegmentedRiskBar';
import LoadingSpinner from '../components/LoadingSpinner';
import RemediationTrackerCard from '../components/RemediationTrackerCard';
import {
  isRealBackendToken,
  module3Api,
  reportsApi,
  scanApi,
  websiteApi,
} from '../services/api';

const SEVERITY_ORDER = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
  Informational: 4,
};

const PRIORITY_LABELS = {
  1: 'Fix Immediately',
  2: 'Fix Soon',
  3: 'Best Practice',
};

function computeRating(score) {
  if (score === null || score === undefined) return 'Sprint 2 Pending';
  if (score >= 80) return 'Good';
  if (score >= 50) return 'Needs Attention';
  return 'At Risk';
}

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
  const {
    websites,
    scans,
    vulnerabilities: contextVulns,
    showToast,
  } = useSecurity();

  const [liveScan, setLiveScan] = useState(null);
  const [liveWebsite, setLiveWebsite] = useState(null);
  const [remediations, setRemediations] = useState([]);
  const [loading, setLoading] = useState(isRealBackendToken());
  const [loadError, setLoadError] = useState(null);
  const [isLiveMode, setIsLiveMode] = useState(false);

  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [expandedVulns, setExpandedVulns] = useState({});
  const [showUrls, setShowUrls] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [savingRemId, setSavingRemId] = useState(null);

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

      const [siteData, remList] = await Promise.all([
        websiteApi.get(scanData.website_id).catch(() => null),
        module3Api.listRemediations(scanData.website_id).catch(() => []),
      ]);
      if (siteData) setLiveWebsite(siteData);
      if (Array.isArray(remList)) setRemediations(remList);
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
      : contextVulns.filter((v) =>
          activeScan ? v.scan_id === activeScan.scan_id : false
        );

    return [...raw].sort(
      (a, b) =>
        (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99) ||
        (a.name || '').localeCompare(b.name || '')
    );
  }, [isLiveMode, liveScan, contextVulns, activeScan]);

  // Auto-expand first finding once loaded
  useEffect(() => {
    if (activeVulns.length > 0 && Object.keys(expandedVulns).length === 0) {
      const firstKey = activeVulns[0].vuln_id || activeVulns[0].finding_id;
      if (firstKey) setExpandedVulns({ [firstKey]: true });
    }
  }, [activeVulns]);

  const toggleExpand = (id) => {
    setExpandedVulns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading && !activeScan) {
    return <LoadingSpinner message="Loading live security assessment & findings..." />;
  }

  if (!activeScan) {
    return (
      <div className="linear-card p-8 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-cyber-red mx-auto" />
        <div>
          <h3 className="text-sm font-bold text-white">Scan Assessment Unavailable</h3>
          <p className="text-xs text-charcoal-400 mt-1">
            {loadError || 'No scan record found for this ID. Run a new ZAP scan or verify backend connectivity.'}
          </p>
        </div>
        <Link
          to="/scans"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-lavender text-charcoal-950 font-bold text-xs"
        >
          Go to Security Scan
        </Link>
      </div>
    );
  }

  const domain =
    liveWebsite?.domain ||
    activeScan.domain ||
    websites.find((w) => w.website_id === activeScan.website_id)?.domain ||
    'Target Website';

  const score = activeScan.security_score ?? null;
  const hasScore = score !== null && score !== undefined;
  const rating = activeScan.score_rating || activeScan.rating || computeRating(score);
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

  const pieData = [
    { name: 'Critical', value: severityCounts.Critical, color: '#F43F5E' },
    { name: 'High', value: severityCounts.High, color: '#FF9B70' },
    { name: 'Medium', value: severityCounts.Medium, color: '#F59E0B' },
    { name: 'Low', value: severityCounts.Low, color: '#A5A8FF' },
    { name: 'Info', value: severityCounts.Informational, color: '#525466' },
  ].filter((p) => p.value > 0);

  const filteredVulns = activeVulns.filter((v) =>
    filterSeverity === 'ALL' ? true : v.severity === filterSeverity
  );

  const handleCopyText = (text, key, label) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    showToast(`${label} copied`, 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleGenerateAiRemediations = async () => {
    if (!isLiveMode) {
      showToast('Sign in with a backend account to generate AI remediations.', 'info');
      return;
    }
    setGeneratingAi(true);
    try {
      const res = await module3Api.remediateScan(activeScan.scan_id, true);
      showToast(
        `Generated ${res.generated} remediation guides (${res.ai_count} AI, ${res.fallback_count} fallback).`,
        'success'
      );
      await loadLiveScanData();
    } catch (err) {
      showToast(err.message || 'Failed to generate AI remediations.', 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleDownloadPDF = async () => {
    setDownloadingPdf(true);
    try {
      if (isLiveMode) {
        showToast(`Compiling PDF report for ${domain}...`, 'info');
        const filename = await reportsApi.downloadScanPdf(
          activeScan.scan_id,
          `SecureStart_Security_Report_${domain}.pdf`
        );
        showToast(`Downloaded ${filename}`, 'success');
      } else {
        showToast('Sign in with a live backend account to compile server-side ReportLab PDFs.', 'info');
      }
    } catch (err) {
      showToast(err.message || 'Could not download PDF report.', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCopyDeveloperBrief = () => {
    const brief = [
      `=== SECURESTART ZAP ASSESSMENT SUMMARY ===`,
      `Website: ${domain}`,
      `Scan ID: ${activeScan.scan_id}`,
      `Status: ${activeScan.status}`,
      `Security Score: ${hasScore ? `${score}/100 (${rating})` : 'Sprint 2 Pending'}`,
      `Discovered URLs: ${discoveredCount}`,
      `Total Findings: ${activeVulns.length}`,
      ``,
      ...activeVulns.map(
        (v, i) =>
          `[#${i + 1}] ${v.name} (${v.severity} | Confidence: ${v.confidence || 'N/A'})\n` +
          `Target URL: ${v.affected_url}\n` +
          `Description: ${v.description || 'N/A'}\n` +
          `Suggested Solution: ${v.solution || v.suggested_solution || v.recommendation?.developer_instructions || 'Review affected resource.'}\n`
      ),
      `==========================================`,
    ].join('\n');

    navigator.clipboard?.writeText(brief);
    showToast('Scan findings brief copied to clipboard!', 'success');
  };

  const handleUpdateRemediation = async (remId, payload) => {
    if (!isLiveMode || remId.startsWith('demo-rem-')) {
      setRemediations((prev) =>
        prev.map((r) => (r.rem_id === remId ? { ...r, ...payload } : r))
      );
      showToast('Updated remediation progress locally.', 'success');
      return;
    }

    setSavingRemId(remId);
    try {
      const updated = await module3Api.updateRemediation(remId, payload);
      setRemediations((prev) => prev.map((r) => (r.rem_id === remId ? updated : r)));
      showToast('Remediation tracker updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update remediation status.', 'error');
    } finally {
      setSavingRemId(null);
    }
  };

  const totalTicks = 26;
  const activeTicks = hasScore ? Math.round((score / 100) * totalTicks) : 0;
  const ratingBadgeStyle = !hasScore
    ? 'bg-charcoal-900 text-lavender border-white/[0.08]'
    : score >= 80
    ? 'bg-cyber-green/12 text-cyber-green border-cyber-green/25'
    : score >= 50
    ? 'bg-cyber-amber/12 text-cyber-amber border-cyber-amber/25'
    : 'bg-cyber-red/12 text-cyber-red border-cyber-red/25';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-400 hover:text-white transition mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Store Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Store Security Report: <span className="text-lavender font-mono">{domain}</span>
            </h2>
            <StatusBadge status={activeScan.status} type="status" />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-charcoal-800 border border-white/[0.08] text-charcoal-300">
              {isLiveMode ? 'Live API' : 'Workspace Sync'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLiveMode && normStatus === 'COMPLETED' && (
            <button
              onClick={handleGenerateAiRemediations}
              disabled={generatingAi}
              className="px-3.5 py-2 rounded-xl bg-charcoal-800 hover:bg-white/[0.06] border border-white/[0.08] text-lavender font-semibold text-xs transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingAi ? 'animate-spin' : ''}`} />
              {generatingAi ? 'Generating AI...' : 'Refresh AI Fixes'}
            </button>
          )}
          <button
            onClick={handleCopyDeveloperBrief}
            className="px-3.5 py-2 rounded-xl bg-charcoal-800 hover:bg-white/[0.06] border border-white/[0.08] text-charcoal-200 hover:text-white font-semibold text-xs transition flex items-center justify-center gap-1.5"
            title="Copy plain-text summary formatted for your web developer"
          >
            <Copy className="w-3.5 h-3.5 text-lavender" /> Copy Findings Brief
          </button>
          <button
            onClick={handleDownloadPDF}
            disabled={downloadingPdf || normStatus !== 'COMPLETED'}
            className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? 'Compiling PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="linear-card p-3.5 border border-cyber-amber/30 bg-cyber-amber/10 text-xs text-cyber-amber flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {normStatus === 'FAILED' && (
        <div className="linear-card p-4 border border-cyber-red/30 bg-cyber-red/10 text-xs text-cyber-red flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-white">Scan Failed</p>
            <p className="text-charcoal-200 mt-0.5">{activeScan.error_message || 'Scan could not complete.'}</p>
          </div>
        </div>
      )}

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        {/* Radial Score Gauge Card */}
        <div className="md:col-span-2 linear-card p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block">
                Security Health Score
              </span>
              <p className="text-[11px] text-charcoal-400 mt-0.5">
                {hasScore ? 'Dynamic weighted assessment score' : 'Risk scoring engine scheduled for Sprint 2'}
              </p>
            </div>
            <span className={`spectra-pill border text-[11px] font-bold ${ratingBadgeStyle}`}>
              {rating}
            </span>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-36 h-28 flex flex-col items-center justify-end shrink-0">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 120 75">
                {Array.from({ length: totalTicks }).map((_, i) => {
                  const angle = -180 + (i / (totalTicks - 1)) * 180;
                  const rad = (angle * Math.PI) / 180;
                  const r1 = 44;
                  const r2 = 54;
                  const x1 = 60 + r1 * Math.cos(rad);
                  const y1 = 65 + r1 * Math.sin(rad);
                  const x2 = 60 + r2 * Math.cos(rad);
                  const y2 = 65 + r2 * Math.sin(rad);
                  const isLit = hasScore && i < activeTicks;

                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isLit ? '#A5A8FF' : 'rgba(255, 255, 255, 0.08)'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
              <div className="absolute bottom-0 flex flex-col items-center">
                <span className="text-2xl font-extrabold text-white tracking-tight metric-num">
                  {hasScore ? score : '—'}
                </span>
                <span className="text-[10px] font-semibold text-charcoal-400">
                  {hasScore ? 'Out of 100' : 'Sprint 2'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-charcoal-300">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-peach"></span>
                <span>High Severity: {severityCounts.High}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber"></span>
                <span>Medium Severity: {severityCounts.Medium}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-lavender"></span>
                <span>Low Severity: {severityCounts.Low}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-charcoal-400"></span>
                <span>Informational: {severityCounts.Informational}</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-charcoal-400 font-medium">
            <span>
              Completed: {activeScan.completed_at ? new Date(activeScan.completed_at).toLocaleString() : 'In progress'}
            </span>
            <span>Duration: {formatDuration(activeScan.started_at, activeScan.completed_at, activeScan.duration)}</span>
          </div>
        </div>

        {/* Donut Chart: Findings Distribution */}
        <div className="linear-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Findings Breakdown
            </span>
            <span className="text-xs font-bold text-white metric-num">{activeVulns.length} Total</span>
          </div>

          {pieData.length === 0 ? (
            <div className="h-28 flex flex-col items-center justify-center text-center text-cyber-green text-xs font-semibold gap-1.5">
              <ShieldCheck className="w-7 h-7" />
              <span>0 Vulnerabilities</span>
            </div>
          ) : (
            <div className="h-28 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={32}
                    outerRadius={48}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#15161c',
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      fontSize: '11px',
                      color: '#fff',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 text-[10px] pt-2 border-t border-white/[0.06]">
            {pieData.length === 0 ? (
              <span className="col-span-2 text-center text-charcoal-400">0 findings reported</span>
            ) : (
              pieData.map((p) => (
                <div key={p.name} className="flex items-center gap-1.5 text-charcoal-300">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  ></span>
                  <span>
                    {p.name}: {p.value}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Telemetry Stats Card */}
        <div className="linear-card p-5 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-2.5">
              Assessment Telemetry
            </span>
            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">Discovered URLs</span>
                <span className="font-bold text-white text-sm metric-num">{discoveredCount} URLs</span>
              </div>
              <div>
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">Scanner Engine</span>
                <span className="font-medium text-charcoal-200">OWASP ZAP Passive</span>
              </div>
              <div>
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">Remediation Engine</span>
                <span className="font-semibold text-lavender flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Gemini + Fallback JSON
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-white/[0.06] text-[10px] text-cyber-green font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Passive spider &amp; analysis only
          </div>
        </div>
      </div>

      {/* Discovered URLs Section (Actual ZAP Spider Results) */}
      <div className="linear-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <Globe className="w-4 h-4 text-lavender" />
              Discovered URLs ({discoveredCount})
            </h3>
            <p className="text-[11px] text-charcoal-400">
              Actual endpoints mapped by the OWASP ZAP bounded spider (max depth 2).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowUrls((prev) => !prev)}
            className="px-3 py-1 rounded-lg bg-charcoal-800 border border-white/[0.08] text-[11px] font-semibold text-charcoal-200 hover:text-white flex items-center gap-1 transition"
          >
            {showUrls ? 'Hide URLs' : 'Show URLs'}
            {showUrls ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {showUrls && (
          discoveredUrls.length > 0 ? (
            <div className="max-h-48 overflow-y-auto bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-3 space-y-1.5">
              {discoveredUrls.map((u, idx) => (
                <div key={`${u}-${idx}`} className="text-[11px] font-mono text-charcoal-200 flex items-center gap-2 truncate">
                  <span className="text-charcoal-500 text-[10px] w-6 shrink-0">{idx + 1}.</span>
                  <span className="truncate">{u}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-charcoal-400 bg-charcoal-900/60 border border-dashed border-white/[0.06] rounded-xl p-4">
              No spider URLs recorded for this scan yet.
            </div>
          )
        )}
      </div>

      {/* Vulnerabilities Matrix Section */}
      <div className="linear-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">
              Detected Security Weaknesses ({activeVulns.length})
            </h3>
            <p className="text-[11px] text-charcoal-400">
              Sorted by severity. Expand any issue for ZAP evidence, suggested fixes, and Module 3 AI explanations.
            </p>
          </div>

          <div className="segmented-control flex-wrap">
            {['ALL', 'Critical', 'High', 'Medium', 'Low', 'Informational'].map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSeverity(sev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  filterSeverity === sev
                    ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                    : 'text-charcoal-400 hover:text-white'
                }`}
              >
                {sev === 'Informational' ? 'Info' : sev}
              </button>
            ))}
          </div>
        </div>

        {filteredVulns.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-white/[0.06] rounded-xl">
            <ShieldCheck className="w-7 h-7 text-cyber-green mx-auto" />
            <p className="text-xs font-bold text-white">
              {activeVulns.length === 0 ? 'No Vulnerabilities Detected' : 'No Findings Matching Severity Filter'}
            </p>
            <p className="text-[11px] text-charcoal-400">
              {activeVulns.length === 0
                ? 'OWASP ZAP passive scanning completed with zero reported alerts.'
                : 'Select ALL to view all detected alerts for this scan.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredVulns.map((vuln) => {
              const cardKey = vuln.vuln_id || vuln.finding_id;
              const isExpanded = Boolean(expandedVulns[cardKey]);
              const rec = vuln.recommendation;
              const solutionText = vuln.solution || vuln.suggested_solution;
              const priorityLabel =
                rec?.priority_label || PRIORITY_LABELS[rec?.priority] || 'Fix Soon';

              return (
                <div
                  key={cardKey}
                  className="bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-4 hover:border-white/[0.12] transition-all duration-150"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <StatusBadge status={vuln.severity} type="severity" />
                        <SegmentedRiskBar severity={vuln.severity} />
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-charcoal-800 text-charcoal-300 border border-white/[0.05]">
                          {vuln.source}
                        </span>
                        {vuln.confidence && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-lavender/10 text-lavender border border-lavender/20">
                            Confidence: {vuln.confidence}
                          </span>
                        )}
                        <span className="text-[10px] text-charcoal-400 font-medium">
                          {vuln.category}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-white tracking-tight">{vuln.name}</h4>
                      {vuln.description && (
                        <p className="text-[11px] text-charcoal-300 leading-relaxed">
                          {vuln.description}
                        </p>
                      )}
                      <code className="text-[10px] text-charcoal-500 font-mono block truncate">
                        Target: {vuln.affected_url}
                      </code>
                    </div>

                    <button
                      onClick={() => toggleExpand(cardKey)}
                      className="px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-white/[0.05] border border-white/[0.08] text-[11px] font-semibold text-lavender flex items-center gap-1 self-start shrink-0 transition"
                    >
                      <Sparkles className="w-3 h-3 text-lavender" />
                      {isExpanded ? 'Hide Details' : 'View Details & Fix'}
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-white/[0.06] bg-[#111218] -mx-4 -mb-4 p-4 rounded-b-xl space-y-3.5 animate-fade-in">
                      {vuln.evidence && (
                        <div className="bg-[#0b0c0f] border border-white/[0.06] rounded-lg p-2.5 font-mono text-[11px] text-charcoal-200">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] text-charcoal-400 uppercase font-bold">
                              Technical Evidence:
                            </span>
                            <button
                              onClick={() => handleCopyText(vuln.evidence, `ev-${cardKey}`, 'Evidence')}
                              className="text-[10px] text-charcoal-400 hover:text-white flex items-center gap-1"
                            >
                              {copiedId === `ev-${cardKey}` ? (
                                <Check className="w-3 h-3 text-cyber-green" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedId === `ev-${cardKey}` ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre className="text-lavender whitespace-pre-wrap break-all">
                            {vuln.evidence}
                          </pre>
                        </div>
                      )}

                      {solutionText && (
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-bold text-cyber-green uppercase tracking-wider block">
                            Suggested Solution (OWASP ZAP):
                          </span>
                          <p className="text-xs text-charcoal-200 leading-relaxed">{solutionText}</p>
                        </div>
                      )}

                      {!rec ? (
                        <div className="flex items-center justify-between text-xs text-charcoal-300 bg-charcoal-900/60 border border-white/[0.05] rounded-lg p-2.5">
                          <span>AI remediation has not been generated for this finding yet.</span>
                          {isLiveMode && (
                            <button
                              onClick={handleGenerateAiRemediations}
                              className="px-3 py-1 rounded-lg bg-lavender text-charcoal-950 font-bold text-[11px]"
                            >
                              Generate Fix Guide
                            </button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-white text-[11px] uppercase tracking-wider">
                              AI Remediation Analysis
                            </span>
                            <span
                              className={`spectra-pill font-bold ${
                                rec.priority === 1
                                  ? 'bg-cyber-red/10 text-cyber-red border-cyber-red/25'
                                  : rec.priority === 2
                                  ? 'bg-peach/10 text-peach border-peach/25'
                                  : 'bg-lavender/10 text-lavender border-lavender/25'
                              }`}
                            >
                              Priority {rec.priority}: {priorityLabel}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <span className="text-[10px] font-bold text-charcoal-400 uppercase tracking-wider block">
                              Plain-English Explanation:
                            </span>
                            <p className="text-xs text-charcoal-200 leading-relaxed">
                              {rec.explanation}
                            </p>
                          </div>

                          <div className="space-y-0.5">
                            <span className="text-[10px] font-bold text-peach uppercase tracking-wider block">
                              Business Impact If Left Unfixed:
                            </span>
                            <p className="text-xs text-charcoal-300 leading-relaxed">
                              {rec.business_impact}
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-cyber-green uppercase tracking-wider block">
                              Step-by-Step Fix Instructions:
                            </span>
                            <ol className="space-y-1.5 text-xs text-charcoal-200 list-decimal list-inside bg-charcoal-900/90 p-3 rounded-lg border border-white/[0.05]">
                              {(rec.remediation_steps || []).map((step, idx) => (
                                <li key={idx} className="leading-relaxed font-medium">
                                  <span className="text-white">{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>

                          {rec.developer_instructions && (
                            <div className="bg-[#0b0c0f] border border-white/[0.06] rounded-lg p-2.5 font-mono text-[11px]">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[9px] text-charcoal-400 uppercase font-bold flex items-center gap-1">
                                  <Terminal className="w-3 h-3 text-lavender" /> Developer Config
                                  Snippet:
                                </span>
                                <button
                                  onClick={() =>
                                    handleCopyText(
                                      rec.developer_instructions,
                                      `dev-${cardKey}`,
                                      'Developer snippet'
                                    )
                                  }
                                  className="text-[10px] text-charcoal-400 hover:text-white flex items-center gap-1"
                                >
                                  {copiedId === `dev-${cardKey}` ? (
                                    <Check className="w-3 h-3 text-cyber-green" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  {copiedId === `dev-${cardKey}` ? 'Copied' : 'Copy'}
                                </button>
                              </div>
                              <pre className="text-cyber-green whitespace-pre-wrap break-all">
                                {rec.developer_instructions}
                              </pre>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cross-Scan Remediation Progress & Verification Section */}
      {remediations.length > 0 && (
        <div className="linear-card p-5 space-y-4">
          <div className="pb-3 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">
                Remediation Progress &amp; Verification Tracker
              </h3>
              <p className="text-[11px] text-charcoal-400">
                Track developer fix progress separately from automated cross-scan verification.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-charcoal-300">
              {remediations.filter((r) => r.verified_status === 'Verified Resolved').length} /{' '}
              {remediations.length} Verified Resolved
            </span>
          </div>

          <div className="space-y-3">
            {remediations.map((record) => (
              <RemediationTrackerCard
                key={record.rem_id}
                record={record}
                onUpdate={handleUpdateRemediation}
                saving={savingRemId === record.rem_id}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
