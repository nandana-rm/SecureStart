import React, { useState, useEffect } from 'react';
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
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import SegmentedRiskBar from '../components/SegmentedRiskBar';

export default function ScanDetail() {
  const { scan_id } = useParams();
  const { scans, vulnerabilities, fetchScanDetail, showToast } = useSecurity();

  const [fetchedDetail, setFetchedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    if (scan_id) {
      fetchScanDetail(scan_id)
        .then((res) => {
          if (!cancelled) {
            if (res) setFetchedDetail(res);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setLoadError(err?.message || 'Unable to fetch scan details from backend API.');
            setLoading(false);
          }
        });
    } else {
      setLoading(false);
    }
    return () => {
      cancelled = true;
    };
  }, [scan_id]);

  const scan =
    (fetchedDetail?.scan?.scan_id === scan_id ? fetchedDetail.scan : null) ||
    scans.find((s) => s.scan_id === scan_id) ||
    null;

  const scanVulns =
    fetchedDetail?.scan?.scan_id === scan_id
      ? fetchedDetail.vulnerabilities
      : vulnerabilities.filter((v) => v.scan_id === scan?.scan_id);

  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [expandedVulns, setExpandedVulns] = useState({});
  const [showUrls, setShowUrls] = useState(true);
  const [copiedEvidence, setCopiedEvidence] = useState(null);

  const toggleExpand = (id) => {
    setExpandedVulns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading && !scan) {
    return (
      <div className="linear-card p-10 text-center space-y-3">
        <Loader2 className="w-6 h-6 text-lavender animate-spin mx-auto" />
        <p className="text-xs text-charcoal-300 font-semibold">Loading live scan assessment...</p>
      </div>
    );
  }

  if (!scan) {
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

  const score = scan.security_score;
  const hasScore = score !== null && score !== undefined;
  const discoveredUrls = Array.isArray(scan.discovered_urls) ? scan.discovered_urls : [];
  const discoveredCount = scan.discovered_url_count ?? discoveredUrls.length;

  const pieData = [
    { name: 'Critical', value: scan?.severity_breakdown?.Critical ?? 0, color: '#F43F5E' },
    { name: 'High', value: scan?.severity_breakdown?.High ?? 0, color: '#FF9B70' },
    { name: 'Medium', value: scan?.severity_breakdown?.Medium ?? 0, color: '#F59E0B' },
    { name: 'Low', value: scan?.severity_breakdown?.Low ?? 0, color: '#A5A8FF' },
    { name: 'Info', value: scan?.severity_breakdown?.Informational ?? 0, color: '#525466' },
  ].filter((p) => p.value > 0);

  const filteredVulns = scanVulns.filter((v) => {
    if (filterSeverity === 'ALL') return true;
    return v.severity === filterSeverity;
  });

  const handleCopyEvidence = (text, id) => {
    navigator.clipboard?.writeText(text);
    setCopiedEvidence(id);
    showToast('Technical evidence copied', 'info');
    setTimeout(() => setCopiedEvidence(null), 2000);
  };

  const handleDownloadPDF = () => {
    showToast('PDF report generation is part of Module 3 (Sprint 3).', 'info');
  };

  const handleCopyDeveloperBrief = () => {
    const brief = [
      `=== SECURESTART ZAP ASSESSMENT SUMMARY ===`,
      `Website: ${scan.domain}`,
      `Scan ID: ${scan.scan_id}`,
      `Status: ${scan.status}`,
      `Discovered URLs: ${discoveredCount}`,
      `Total Findings: ${scanVulns.length}`,
      ``,
      ...scanVulns.map((v, i) => (
        `[#${i + 1}] ${v.name} (${v.severity} | Confidence: ${v.confidence || 'N/A'})\n` +
        `Target URL: ${v.affected_url}\n` +
        `Description: ${v.description || 'N/A'}\n` +
        `Suggested Solution: ${v.solution || v.suggested_solution || 'Pending Module 3 AI guide'}\n`
      )),
      `==========================================`,
    ].join('\n');

    navigator.clipboard?.writeText(brief);
    showToast('Scan findings brief copied to clipboard!', 'success');
  };

  const totalTicks = 26;
  const activeTicks = hasScore ? Math.round((score / 100) * totalTicks) : 0;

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
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Store Security Report: <span className="text-lavender font-mono">{scan.domain}</span>
            </h2>
            <StatusBadge status={scan.status} type="status" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyDeveloperBrief}
            className="px-3.5 py-2 rounded-xl bg-charcoal-800 hover:bg-white/[0.06] border border-white/[0.08] text-charcoal-200 hover:text-white font-semibold text-xs transition flex items-center justify-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-lavender" /> Copy Findings Brief
          </button>
          <button
            onClick={handleDownloadPDF}
            title="PDF generation belongs to Module 3 (Sprint 3)"
            className="px-4 py-2 rounded-xl bg-charcoal-800 border border-white/[0.08] text-charcoal-300 font-bold text-xs flex items-center justify-center gap-2 transition hover:text-white"
          >
            <Download className="w-3.5 h-3.5" /> PDF (Sprint 3)
          </button>
        </div>
      </div>

      {loadError && (
        <div className="linear-card p-3.5 border border-cyber-amber/30 bg-cyber-amber/10 text-xs text-cyber-amber flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {String(scan.status).toUpperCase() === 'FAILED' && (
        <div className="linear-card p-4 border border-cyber-red/30 bg-cyber-red/10 text-xs text-cyber-red flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-white">Scan Failed</p>
            <p className="text-charcoal-200 mt-0.5">{scan.error_message || 'Scan could not complete.'}</p>
          </div>
        </div>
      )}

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        {/* Radial Score Card - 2 Cols */}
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
            <span className="spectra-pill bg-charcoal-900 text-lavender border border-white/[0.08] text-[11px] font-bold">
              {hasScore ? scan.rating : 'Sprint 2 Pending'}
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
                  {hasScore ? 'Posture Score' : 'Sprint 2'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-charcoal-300">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-peach"></span>
                <span>High Severity: {scan?.severity_breakdown?.High ?? 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber"></span>
                <span>Medium Severity: {scan?.severity_breakdown?.Medium ?? 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-lavender"></span>
                <span>Low Severity: {scan?.severity_breakdown?.Low ?? 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-charcoal-400"></span>
                <span>Informational: {scan?.severity_breakdown?.Informational ?? 0}</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-charcoal-400 font-medium">
            <span>
              Completed: {scan.completed_at ? new Date(scan.completed_at).toLocaleString() : 'In progress'}
            </span>
            <span>Duration: {scan.duration || 'Pending'}</span>
          </div>
        </div>

        {/* Donut Chart: Findings Distribution - 1 Col */}
        <div className="linear-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Findings Breakdown
            </span>
            <span className="text-xs font-bold text-white metric-num">{scanVulns.length} Total</span>
          </div>

          <div className="h-28 w-full flex items-center justify-center">
            {pieData.length > 0 ? (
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
            ) : (
              <span className="text-[11px] text-charcoal-500">No findings recorded</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1 text-[10px] pt-2 border-t border-white/[0.06]">
            {pieData.length > 0 ? (
              pieData.map((p) => (
                <div key={p.name} className="flex items-center gap-1.5 text-charcoal-300">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.color }}></span>
                  <span>{p.name}: {p.value}</span>
                </div>
              ))
            ) : (
              <span className="col-span-2 text-charcoal-500">0 findings</span>
            )}
          </div>
        </div>

        {/* Telemetry Stats Card - 1 Col */}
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
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">AI Remediation</span>
                <span className="font-semibold text-charcoal-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Module 3 (Sprint 3)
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
              Detected Security Weaknesses ({scanVulns.length})
            </h3>
            <p className="text-[11px] text-charcoal-400">
              Actual OWASP ZAP passive alerts retrieved and normalized for this target.
            </p>
          </div>

          <div className="segmented-control">
            {['ALL', 'High', 'Medium', 'Low', 'Informational'].map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSeverity(sev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  filterSeverity === sev
                    ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                    : 'text-charcoal-400 hover:text-white'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        {filteredVulns.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-white/[0.06] rounded-xl">
            <ShieldCheck className="w-7 h-7 text-cyber-green mx-auto" />
            <p className="text-xs font-bold text-white">
              {scanVulns.length === 0 ? 'No Vulnerabilities Detected' : 'No Findings Matching Severity Filter'}
            </p>
            <p className="text-[11px] text-charcoal-400">
              {scanVulns.length === 0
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

              return (
                <div
                  key={cardKey}
                  className="bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-4 hover:border-white/[0.12] transition-all duration-150"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <StatusBadge status={vuln.severity} type="severity" />
                        <SegmentedRiskBar severity={vuln.severity} />
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-charcoal-800 text-charcoal-300 border border-white/[0.05]">
                          {vuln.source}
                        </span>
                        {vuln.confidence && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-lavender/10 text-lavender border border-lavender/20">
                            Confidence: {vuln.confidence}
                          </span>
                        )}
                        <span className="text-[10px] text-charcoal-400 font-medium">{vuln.category}</span>
                      </div>

                      <h4 className="text-xs font-bold text-white tracking-tight">{vuln.name}</h4>
                      {vuln.description && (
                        <p className="text-[11px] text-charcoal-300 leading-relaxed">{vuln.description}</p>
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
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-white/[0.06] bg-[#111218] -mx-4 -mb-4 p-4 rounded-b-xl space-y-3.5 animate-fade-in">
                      {vuln.evidence && (
                        <div className="bg-[#0b0c0f] border border-white/[0.06] rounded-lg p-2.5 font-mono text-[11px] text-charcoal-200 relative">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] text-charcoal-400 uppercase font-bold">
                              Technical Evidence:
                            </span>
                            <button
                              onClick={() => handleCopyEvidence(vuln.evidence, cardKey)}
                              className="text-[10px] text-charcoal-400 hover:text-white flex items-center gap-1"
                            >
                              {copiedEvidence === cardKey ? (
                                <Check className="w-3 h-3 text-cyber-green" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedEvidence === cardKey ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre className="text-lavender whitespace-pre-wrap">{vuln.evidence}</pre>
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

                      {rec ? (
                        <>
                          <div className="space-y-0.5">
                            <span className="text-[10px] font-bold text-charcoal-400 uppercase tracking-wider block">
                              AI Plain-English Explanation:
                            </span>
                            <p className="text-xs text-charcoal-200 leading-relaxed">{rec.explanation}</p>
                          </div>
                          <div className="space-y-0.5">
                            <span className="text-[10px] font-bold text-peach uppercase tracking-wider block">
                              Business Impact:
                            </span>
                            <p className="text-xs text-charcoal-300 leading-relaxed">{rec.business_impact}</p>
                          </div>
                        </>
                      ) : (
                        <div className="text-[11px] text-charcoal-400 bg-charcoal-900/60 border border-white/[0.05] rounded-lg p-2.5">
                          Module 3 AI plain-English remediation explanation is scheduled for Sprint 3.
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
