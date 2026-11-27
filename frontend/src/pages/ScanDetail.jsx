import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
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
  ExternalLink,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import SegmentedRiskBar from '../components/SegmentedRiskBar';

export default function ScanDetail() {
  const { scan_id } = useParams();
  const navigate = useNavigate();
  const { scans, vulnerabilities, showToast } = useSecurity();

  const scan = scans.find((s) => s.scan_id === scan_id) || scans[0];
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [expandedVulns, setExpandedVulns] = useState({
    'vuln-1-sensitive-env': true,
  });
  const [copiedEvidence, setCopiedEvidence] = useState(null);

  const toggleExpand = (id) => {
    setExpandedVulns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const score = scan?.security_score ?? 78;

  // Donut chart data
  const pieData = [
    { name: 'Critical', value: scan?.severity_breakdown?.Critical || 1, color: '#F43F5E' },
    { name: 'High', value: scan?.severity_breakdown?.High || 2, color: '#FF9B70' },
    { name: 'Medium', value: scan?.severity_breakdown?.Medium || 2, color: '#F59E0B' },
    { name: 'Low', value: scan?.severity_breakdown?.Low || 1, color: '#A5A8FF' },
    { name: 'Info', value: scan?.severity_breakdown?.Informational || 1, color: '#525466' },
  ].filter((p) => p.value > 0);

  const filteredVulns = vulnerabilities.filter((v) => {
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
    showToast(`Generating executive PDF security report for ${scan.domain}...`, 'info');
    setTimeout(() => {
      const content = `SecureStart Executive Security Assessment\nDomain: ${scan.domain}\nScore: ${score}/100\nCompleted: ${new Date(scan.completed_at).toLocaleString()}\nTotal Findings: ${vulnerabilities.length}\n`;
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SecureStart_Report_${scan.domain}_${Date.now()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDF Report generated and downloaded successfully!', 'success');
    }, 800);
  };

  const handleCopyDeveloperBrief = () => {
    const brief = [
      `=== SECURESTART ACTION PLAN FOR WEB DEVELOPER ===`,
      `Website: ${scan?.domain}`,
      `Security Score: ${score}/100 (${scan?.rating || 'Needs Attention'})`,
      `Audit Date: ${new Date(scan?.completed_at || Date.now()).toLocaleDateString()}`,
      `Total Action Items: ${vulnerabilities.length}`,
      ``,
      ...vulnerabilities.map((v, i) => (
        `[#${i + 1}] ${v.name} (${v.severity} Severity)\n` +
        `Target URL: ${v.affected_url}\n` +
        `Why this matters: ${v.recommendation?.business_impact || 'Security risk'}\n` +
        `Steps to fix:\n` +
        (v.recommendation?.remediation_steps || []).map((s, idx) => `  ${idx + 1}. ${s}`).join('\n') +
        `\n`
      )),
      `==================================================`
    ].join('\n');

    navigator.clipboard?.writeText(brief);
    showToast('Developer Action Brief copied to clipboard!', 'success');
  };

  // Radial tick gauge generator (inspired by Insighta Quality Score)
  const totalTicks = 26;
  const activeTicks = Math.round((score / 100) * totalTicks);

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
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Store Security Report: <span className="text-lavender font-mono">{scan?.domain}</span>
            </h2>
            <StatusBadge status={scan?.status} type="status" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyDeveloperBrief}
            className="px-3.5 py-2 rounded-xl bg-charcoal-800 hover:bg-white/[0.06] border border-white/[0.08] text-charcoal-200 hover:text-white font-semibold text-xs transition flex items-center justify-center gap-1.5"
            title="Copy plain-text summary formatted for your freelance web developer"
          >
            <Copy className="w-3.5 h-3.5 text-lavender" /> Copy for Developer
          </button>
          <button
            onClick={handleDownloadPDF}
            className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center justify-center gap-2 transition"
          >
            <Download className="w-3.5 h-3.5" /> Download Report
          </button>
        </div>
      </div>

      {/* Top Summary Cards (with Insighta-inspired Radial Gauge) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        {/* Radial Score Gauge Card - 2 Cols */}
        <div className="md:col-span-2 linear-card p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block">
                Security Health Score
              </span>
              <p className="text-[11px] text-charcoal-400 mt-0.5">Automated baseline assessment score</p>
            </div>
            <span className="spectra-pill bg-cyber-amber/12 text-cyber-amber border border-cyber-amber/25 text-[11px] font-bold">
              {scan?.rating || (score >= 80 ? 'Good' : 'Needs Attention')}
            </span>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            {/* Radial Arc Tick Gauge */}
            <div className="relative w-36 h-28 flex flex-col items-center justify-end shrink-0">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 120 75">
                {Array.from({ length: totalTicks }).map((_, i) => {
                  // Angle from -180 to 0 degrees (semi-circle arc)
                  const angle = -180 + (i / (totalTicks - 1)) * 180;
                  const rad = (angle * Math.PI) / 180;
                  const r1 = 44;
                  const r2 = 54;
                  const x1 = 60 + r1 * Math.cos(rad);
                  const y1 = 65 + r1 * Math.sin(rad);
                  const x2 = 60 + r2 * Math.cos(rad);
                  const y2 = 65 + r2 * Math.sin(rad);
                  const isLit = i < activeTicks;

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
                <span className="text-3xl font-extrabold text-white tracking-tight metric-num">{score}</span>
                <span className="text-[10px] font-semibold text-charcoal-400">Average Score</span>
              </div>
            </div>

            {/* Deductions context */}
            <div className="space-y-1.5 text-xs text-charcoal-300">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-red"></span>
                <span>Critical Exposure: −20 pts</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-peach"></span>
                <span>High Severity Misconfig: −20 pts</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber"></span>
                <span>Medium SSL/CSP Warnings: −10 pts</span>
              </div>
              <p className="text-[10px] text-charcoal-500 pt-0.5">
                Score calculates from base 100 with floor at 0.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-charcoal-400 font-medium">
            <span>Completed: {new Date(scan?.completed_at).toLocaleDateString()}</span>
            <span>Duration: {scan?.duration || '1m 42s'}</span>
          </div>
        </div>

        {/* Donut Chart: Findings Distribution - 1 Col */}
        <div className="linear-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Findings Breakdown
            </span>
            <span className="text-xs font-bold text-white metric-num">{vulnerabilities.length} Total</span>
          </div>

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

          <div className="grid grid-cols-2 gap-1 text-[10px] pt-2 border-t border-white/[0.06]">
            {pieData.map((p) => (
              <div key={p.name} className="flex items-center gap-1.5 text-charcoal-300">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.color }}></span>
                <span>{p.name}: {p.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Telemetry Stats Card - 1 Col */}
        <div className="linear-card p-5 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-2.5">
              Assessment Scopes
            </span>
            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">Pages Audited</span>
                <span className="font-bold text-white text-sm metric-num">{scan?.pages_scanned || 28} Pages</span>
              </div>
              <div>
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">Check Modules</span>
                <span className="font-medium text-charcoal-200">6 Python Checks + ZAP</span>
              </div>
              <div>
                <span className="text-charcoal-500 block text-[9px] font-bold uppercase">Remediation Engine</span>
                <span className="font-semibold text-lavender flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Gemini 1.5 Flash
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-white/[0.06] text-[10px] text-cyber-green font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Non-destructive passive checks
          </div>
        </div>
      </div>

      {/* Vulnerabilities Matrix Section */}
      <div className="linear-card p-5 space-y-4">
        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Detected Security Weaknesses</h3>
            <p className="text-[11px] text-charcoal-400">
              Expand any weakness to view technical evidence, business impact, and AI remediation guide.
            </p>
          </div>

          <div className="segmented-control">
            {['ALL', 'Critical', 'High', 'Medium', 'Low'].map((sev) => (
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

        {/* Vulnerability Cards List (Linear Accordion Style) */}
        <div className="space-y-3">
          {filteredVulns.map((vuln) => {
            const isExpanded = Boolean(expandedVulns[vuln.vuln_id]);
            const rec = vuln.recommendation;

            return (
              <div
                key={vuln.vuln_id}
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
                      <span className="text-[10px] text-charcoal-400 font-medium">{vuln.category}</span>
                    </div>

                    <h4 className="text-xs font-bold text-white tracking-tight">{vuln.name}</h4>
                    <p className="text-[11px] text-charcoal-300 leading-relaxed">{vuln.description}</p>
                    <code className="text-[10px] text-charcoal-500 font-mono block truncate">
                      Target: {vuln.affected_url}
                    </code>
                  </div>

                  <button
                    onClick={() => toggleExpand(vuln.vuln_id)}
                    className="px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-white/[0.05] border border-white/[0.08] text-[11px] font-semibold text-lavender flex items-center gap-1 self-start shrink-0 transition"
                  >
                    <Sparkles className="w-3 h-3 text-lavender" />
                    {isExpanded ? 'Hide Fix Guide' : 'Expand Fix Guide'}
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                {/* Expanded AI Fix Guide */}
                {isExpanded && rec && (
                  <div className="mt-4 pt-4 border-t border-white/[0.06] bg-[#111218] -mx-4 -mb-4 p-4 rounded-b-xl space-y-3.5 animate-fade-in">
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
                        Priority {rec.priority}: {rec.priority_label}
                      </span>
                    </div>

                    {/* Technical Evidence */}
                    {vuln.evidence && (
                      <div className="bg-[#0b0c0f] border border-white/[0.06] rounded-lg p-2.5 font-mono text-[11px] text-charcoal-200 relative group">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[9px] text-charcoal-400 uppercase font-bold">
                            Technical Evidence:
                          </span>
                          <button
                            onClick={() => handleCopyEvidence(vuln.evidence, vuln.vuln_id)}
                            className="text-[10px] text-charcoal-400 hover:text-white flex items-center gap-1"
                          >
                            {copiedEvidence === vuln.vuln_id ? (
                              <Check className="w-3 h-3 text-cyber-green" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedEvidence === vuln.vuln_id ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <pre className="text-lavender whitespace-pre-wrap">{vuln.evidence}</pre>
                      </div>
                    )}

                    {/* Plain-English Explanation */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-charcoal-400 uppercase tracking-wider block">
                        Plain-English Explanation:
                      </span>
                      <p className="text-xs text-charcoal-200 leading-relaxed">{rec.explanation}</p>
                    </div>

                    {/* Business Impact */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-peach uppercase tracking-wider block">
                        Business Impact If Left Unfixed:
                      </span>
                      <p className="text-xs text-charcoal-300 leading-relaxed">{rec.business_impact}</p>
                    </div>

                    {/* Step-by-Step Remediation */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-cyber-green uppercase tracking-wider block">
                        Step-by-Step Fix Instructions:
                      </span>
                      <ol className="space-y-1.5 text-xs text-charcoal-200 list-decimal list-inside bg-charcoal-900/90 p-3 rounded-lg border border-white/[0.05]">
                        {rec.remediation_steps.map((step, idx) => (
                          <li key={idx} className="leading-relaxed font-medium">
                            <span className="text-white">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
