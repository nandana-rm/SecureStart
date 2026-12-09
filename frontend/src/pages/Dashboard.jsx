import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  Plus,
  Play,
  ArrowUpRight,
  ExternalLink,
  ShieldCheck,
  TrendingUp,
  Globe,
  Clock,
  Sparkles,
  Layers,
  CheckCircle2,
  Search,
  Pencil,
  Trash2,
  Radar,
  Shield,
  SlidersHorizontal,
  ArrowRight,
  Activity,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import AddWebsiteModal from '../components/AddWebsiteModal';
import EditWebsiteModal from '../components/EditWebsiteModal';
import DeleteWebsiteModal from '../components/DeleteWebsiteModal';
import RadialScoreGauge from '../components/RadialScoreGauge';
import SegmentedRiskBar from '../components/SegmentedRiskBar';
import AiInsightsCard from '../components/AiInsightsCard';
import ThreatTacticsOrbital from '../components/ThreatTacticsOrbital';
import { formatRelativeTime } from '../utils/urlValidator';

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    user,
    websites,
    scans,
    vulnerabilities,
    activeWebsiteId,
    setActiveWebsiteId,
    apiLoading,
    apiError,
  } = useSecurity();

  const [timeRange, setTimeRange] = useState('30D');
  const [threatSearch, setThreatSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [intelTab, setIntelTab] = useState('ai'); // 'ai' | 'shield'
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSite, setEditingSite] = useState(null);
  const [deletingSite, setDeletingSite] = useState(null);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Determine current focus: 'ALL' or a specific website
  const isAllSelected = activeWebsiteId === 'ALL';
  const focusedSite = !isAllSelected
    ? websites.find((w) => w.website_id === activeWebsiteId) || websites[0]
    : websites[0];

  const filteredScans = isAllSelected
    ? scans
    : scans.filter((s) => s.website_id === focusedSite?.website_id);

  const filteredVulns = isAllSelected
    ? vulnerabilities
    : vulnerabilities.filter((v) => v.website_id === focusedSite?.website_id);

  const totalWebsites = websites.length;
  const verifiedWebsites = websites.filter((w) => w.is_verified).length;
  const unverifiedWebsites = totalWebsites - verifiedWebsites;

  let displayScore = null;
  let scoreRating = 'Not Scanned';

  if (!isAllSelected && focusedSite) {
    displayScore = focusedSite.latest_score ?? null;
    scoreRating =
      displayScore !== null
        ? focusedSite.rating
        : filteredScans.some((s) => String(s.status).toUpperCase() === 'COMPLETED')
        ? 'ZAP Scanned (Sprint 2 Score Pending)'
        : 'Not Scanned';
  } else if (isAllSelected && websites.length > 0) {
    const scannedSites = websites.filter((w) => w.latest_score !== null && w.latest_score !== undefined);
    if (scannedSites.length > 0) {
      const avg = Math.round(
        scannedSites.reduce((acc, s) => acc + s.latest_score, 0) / scannedSites.length
      );
      displayScore = avg;
      scoreRating = avg >= 80 ? 'Good' : avg >= 50 ? 'Needs Attention' : 'At Risk';
    } else if (filteredScans.some((s) => String(s.status).toUpperCase() === 'COMPLETED')) {
      scoreRating = 'ZAP Scanned (Sprint 2 Score Pending)';
    }
  }

  const isScanned =
    displayScore !== null ||
    filteredScans.some((s) => String(s.status).toUpperCase() === 'COMPLETED');

  const totalCritical = filteredVulns.filter((v) => v.severity === 'Critical').length;
  const totalHigh = filteredVulns.filter((v) => v.severity === 'High').length;
  const totalMedium = filteredVulns.filter((v) => v.severity === 'Medium').length;
  const totalLow = filteredVulns.filter((v) => v.severity === 'Low').length;
  const totalInfo = filteredVulns.filter((v) => v.severity === 'Informational').length;
  const totalFindings = filteredVulns.length;

  // Real scan score trajectory (only populated when completed scans carry Sprint 2 scores)
  const scoreTrendData = filteredScans
    .filter((s) => String(s.status).toUpperCase() === 'COMPLETED' && s.security_score !== null && s.security_score !== undefined)
    .slice()
    .reverse()
    .map((s) => ({
      date: new Date(s.completed_at || s.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      score: s.security_score,
    }));

  const shieldAreas = [
    { name: 'High Severity Alerts', count: totalCritical + totalHigh, color: '#F43F5E', note: 'Critical & High ZAP findings' },
    { name: 'Medium Risk Policies', count: totalMedium, color: '#FF9B70', note: 'Missing CSP / framing protections' },
    { name: 'Low Risk Disclosures', count: totalLow, color: '#A5A8FF', note: 'Cookie flags & banner disclosures' },
    { name: 'Informational Signals', count: totalInfo, color: '#C084FC', note: 'Technology & passive notices' },
  ];

  const displayedThreats = filteredVulns.filter((v) => {
    const matchesSeverity = severityFilter === 'ALL' || v.severity === severityFilter;
    if (!matchesSeverity) return false;
    if (!threatSearch.trim()) return true;
    const q = threatSearch.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      v.affected_url.toLowerCase().includes(q)
    );
  });

  // Compute current lifecycle stage (PRD: Register -> Verify -> Map Surface -> Scan -> Fix & Verify)
  const currentStage =
    totalWebsites === 0
      ? 1
      : !focusedSite?.is_verified
      ? 2
      : focusedSite?.latest_score === null
      ? 3
      : totalFindings > 0
      ? 5
      : 4;

  const lifecycleStages = [
    { step: 1, label: 'Register Target' },
    { step: 2, label: 'Allowlist Verify' },
    { step: 3, label: 'Attack Surface' },
    { step: 4, label: 'Security Scan' },
    { step: 5, label: 'AI Fix & Rescan' },
  ];

  const getScoreBadgeClass = (score) => {
    if (score === null || score === undefined) {
      return 'bg-charcoal-900 text-charcoal-400 border-white/[0.06]';
    }
    if (score >= 80) return 'bg-cyber-green/10 text-cyber-green border-cyber-green/25';
    if (score >= 50) return 'bg-cyber-amber/10 text-cyber-amber border-cyber-amber/25';
    return 'bg-cyber-red/10 text-cyber-red border-cyber-red/25';
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {apiError && (
        <div className="linear-card p-3.5 border border-cyber-red/30 bg-cyber-red/10 text-xs text-cyber-red flex items-center justify-between gap-2">
          <span>Backend API Unavailable: {apiError}</span>
        </div>
      )}
      {apiLoading && websites.length === 0 && (
        <div className="linear-card p-4 text-xs text-charcoal-300">
          Loading workspace data from FastAPI...
        </div>
      )}
      {/* ===================================================================== */}
      {/* 1. COMMAND COCKPIT HERO + LIFECYCLE PIPELINE + QUICK SITE SWITCHER    */}
      {/* ===================================================================== */}
      <section className="linear-card p-5 sm:p-6 bg-gradient-to-br from-charcoal-850 via-[#171824] to-lavender/[0.08] cyber-grid-bg relative overflow-hidden">
        {/* Ambient Glow Accent */}
        <div className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-lavender/[0.09] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-peach/[0.06] blur-3xl" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-charcoal-900/90 border border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-charcoal-200">
              <span className="w-1.5 h-1.5 rounded-full bg-cyber-green shadow-[0_0_8px_#10B981] animate-pulse" />
              <span>Security Command Cockpit</span>
              <span className="text-charcoal-500">•</span>
              <span className="text-lavender">{verifiedWebsites}/{totalWebsites} Verified</span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
                {greeting}, {user?.name?.split(' ')[0] || 'Business Owner'}
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-300 mt-1">
                {user?.company ? `${user.company} — ` : ''}
                Guided attack surface discovery, passive scanning, and fix verification in one workspace.
              </p>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2.5 rounded-xl border border-white/[0.1] hover:border-lavender/40 bg-charcoal-900/80 hover:bg-charcoal-800 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-lavender" />
              Add Website
            </button>

            {totalWebsites > 0 && (
              <button
                onClick={() => {
                  if (focusedSite && !focusedSite.is_verified) {
                    navigate(`/websites/${focusedSite.website_id}/verify`);
                  } else {
                    navigate('/scans');
                  }
                }}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                  focusedSite && !focusedSite.is_verified
                    ? 'bg-peach hover:bg-peach-hover text-charcoal-950 shadow-peach-glow'
                    : 'bg-lavender hover:bg-lavender-hover text-charcoal-950 shadow-card-glow'
                }`}
              >
                {focusedSite && !focusedSite.is_verified ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verify {focusedSite.domain}
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-charcoal-950" />
                    Run Security Checkup
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Interactive Target Pill Rail + 5-Stage Lifecycle Stepper */}
        <div className="relative z-10 mt-5 pt-4 border-t border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Quick Site Pill Switcher */}
          {totalWebsites > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 shrink-0 flex items-center gap-1">
                <Layers className="w-3 h-3 text-lavender" /> Focus:
              </span>
              <button
                type="button"
                onClick={() => setActiveWebsiteId('ALL')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition shrink-0 ${
                  isAllSelected
                    ? 'bg-lavender/15 text-white border-lavender/40 shadow-[0_0_12px_rgba(165,168,255,0.16)]'
                    : 'bg-charcoal-900/75 text-charcoal-400 border-white/[0.06] hover:text-white'
                }`}
              >
                All Sites ({totalWebsites})
              </button>
              {websites.map((site) => {
                const selected = activeWebsiteId === site.website_id;
                return (
                  <button
                    key={site.website_id}
                    type="button"
                    onClick={() => setActiveWebsiteId(site.website_id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition inline-flex items-center gap-1.5 shrink-0 ${
                      selected
                        ? 'bg-lavender/15 text-white border-lavender/40 shadow-[0_0_12px_rgba(165,168,255,0.16)]'
                        : 'bg-charcoal-900/75 text-charcoal-300 border-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        site.is_verified ? 'bg-cyber-green' : 'bg-cyber-amber'
                      }`}
                    />
                    <span className="font-mono">{site.domain}</span>
                    {site.latest_score !== null && (
                      <span className="text-[10px] text-lavender font-bold metric-num">
                        {site.latest_score}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-charcoal-400">
              Register your first website to begin the 5-stage security workflow.
            </div>
          )}

          {/* Compact 5-Stage Lifecycle Stepper */}
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {lifecycleStages.map((item, idx) => {
              const done = item.step < currentStage;
              const active = item.step === currentStage;
              return (
                <React.Fragment key={item.step}>
                  <div
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border flex items-center gap-1 transition ${
                      done
                        ? 'bg-cyber-green/10 text-cyber-green border-cyber-green/25'
                        : active
                        ? 'bg-lavender/15 text-lavender border-lavender/35'
                        : 'bg-charcoal-900/60 text-charcoal-500 border-white/[0.05]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                    ) : (
                      <span className="font-mono">0{item.step}</span>
                    )}
                    <span>{item.label}</span>
                  </div>
                  {idx < lifecycleStages.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-charcoal-600 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. CASE A: EMPTY WORKSPACE HERO                                       */}
      {/* ===================================================================== */}
      {totalWebsites === 0 ? (
        <div className="linear-card p-8 sm:p-12 text-center space-y-5 border-dashed border-white/[0.12]">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shadow-card-glow">
            <Globe className="w-7 h-7" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Your Security Workspace is Ready
            </h3>
            <p className="text-xs sm:text-sm text-charcoal-300 leading-relaxed">
              Add a website to verify it against the allowlist, map its pages and forms, and receive plain-English vulnerability fixes.
            </p>
          </div>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-6 py-3 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs sm:text-sm shadow-card-glow inline-flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" /> Register First Website
          </button>
        </div>
      ) : (
        <>
          {/* ================================================================= */}
          {/* 3. BENTO TIER 1: ASYMMETRIC POSTURE CORE + TRAJECTORY & SEVERITY  */}
          {/* ================================================================= */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left 5 Cols: Unified Security Posture Core */}
            <div className="xl:col-span-5 linear-card p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-lavender" />
                  <span className="text-[11px] font-bold text-charcoal-300 uppercase tracking-wider">
                    {isAllSelected ? 'Fleet Health Posture' : `${focusedSite?.domain} Posture`}
                  </span>
                </div>
                {isScanned && filteredScans[0]?.scan_id && (
                  <Link
                    to={`/scans/${filteredScans[0].scan_id}`}
                    className="text-[11px] font-semibold text-lavender hover:underline inline-flex items-center gap-1"
                  >
                    Full Audit <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              <div className="my-2 flex justify-center">
                <RadialScoreGauge score={displayScore} rating={scoreRating} />
              </div>

              {/* Fleet Verification Progress + Quick Verdict */}
              <div className="mt-3 pt-4 border-t border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-charcoal-400 font-medium">Allowlist Verification</span>
                  <span className="font-bold text-white metric-num">
                    {verifiedWebsites} verified • {unverifiedWebsites} pending
                  </span>
                </div>
                <div className="w-full h-2 bg-charcoal-900 rounded-full overflow-hidden flex gap-0.5 p-0.5 border border-white/[0.05]">
                  <div
                    className="bg-cyber-green h-full rounded-full transition-all duration-500"
                    style={{ width: `${totalWebsites > 0 ? (verifiedWebsites / totalWebsites) * 100 : 0}%` }}
                  />
                  <div
                    className="bg-cyber-amber h-full rounded-full transition-all duration-500"
                    style={{ width: `${totalWebsites > 0 ? (unverifiedWebsites / totalWebsites) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Score Trajectory + Interactive Severity Bar */}
            <div className="xl:col-span-7 linear-card p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-lavender" />
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Security Score Trajectory
                    </h3>
                  </div>
                  <p className="text-[11px] text-charcoal-400 mt-0.5">
                    Score progression across baseline and post-fix verification scans
                  </p>
                </div>

                <div className="segmented-control self-start sm:self-auto">
                  {['7D', '30D', '90D'].map((range) => (
                    <button
                      key={range}
                      onClick={() => setTimeRange(range)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition ${
                        timeRange === range
                          ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                          : 'text-charcoal-400 hover:text-white'
                      }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>

              {scoreTrendData.length > 0 ? (
                <div className="h-48 sm:h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scoreTrendData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                      <defs>
                        <linearGradient id="scoreAreaGlow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#A5A8FF" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#A5A8FF" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="date" stroke="#525466" fontSize={11} tickLine={false} />
                      <YAxis domain={[0, 100]} stroke="#525466" fontSize={11} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#15161c',
                          borderColor: 'rgba(255,255,255,0.1)',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '11px',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.45)',
                        }}
                        formatter={(val) => [`${val}/100`, 'Security Score']}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#A5A8FF"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#scoreAreaGlow)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-48 rounded-xl border border-dashed border-white/[0.08] flex flex-col items-center justify-center p-6 text-center">
                  <TrendingUp className="w-6 h-6 text-lavender mb-2" />
                  <p className="text-xs font-bold text-white">
                    {filteredScans.length > 0
                      ? `${filteredScans.length} Live Scan${filteredScans.length === 1 ? '' : 's'} Recorded`
                      : 'No Scan History Yet'}
                  </p>
                  <p className="text-[11px] text-charcoal-400 mt-1 max-w-sm">
                    {filteredScans.length > 0
                      ? 'OWASP ZAP spider & passive findings are active. Score trajectory plotting activates in Sprint 2 when weighted scoring is connected.'
                      : 'Verify an approved target and run your first OWASP ZAP scan to view live results.'}
                  </p>
                </div>
              )}

              {/* Interactive Severity Quick-Filter Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-white/[0.06]">
                {[
                  { key: 'ALL', label: 'All Findings', count: totalFindings, color: 'text-white', dot: 'bg-lavender' },
                  { key: 'Critical', label: 'Critical', count: totalCritical, color: 'text-cyber-red', dot: 'bg-cyber-red' },
                  { key: 'High', label: 'High', count: totalHigh, color: 'text-peach', dot: 'bg-peach' },
                  { key: 'Medium', label: 'Medium', count: totalMedium, color: 'text-cyber-amber', dot: 'bg-cyber-amber' },
                  { key: 'Low', label: 'Low', count: totalLow, color: 'text-lavender', dot: 'bg-lavender' },
                ].map((item) => {
                  const active = severityFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSeverityFilter(active && item.key !== 'ALL' ? 'ALL' : item.key)}
                      className={`px-3 py-2 rounded-xl border text-left transition ${
                        active
                          ? 'bg-white/[0.08] border-lavender/40 shadow-sm'
                          : 'bg-charcoal-900/75 border-white/[0.05] hover:border-white/[0.12]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
                          {item.label}
                        </span>
                        <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                      </div>
                      <div className={`text-lg font-extrabold metric-num mt-0.5 ${item.color}`}>
                        {item.count}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* 4. BENTO TIER 2: FLEET DOCK + RADAR + TABBED AI/SHIELD ADVISOR    */}
          {/* ================================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Zone A (5 Cols): Interactive Website Fleet Dock (Module 1 CRUD) */}
            <div className="lg:col-span-5 linear-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-lavender" />
                      <h3 className="text-sm font-bold text-white tracking-tight">
                        Registered Website Fleet
                      </h3>
                    </div>
                    <p className="text-[11px] text-charcoal-400 mt-0.5">
                      Click any asset to inspect, edit, verify, or launch a scan
                    </p>
                  </div>
                  <Link
                    to="/websites"
                    className="text-[11px] font-semibold text-lavender hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    Manage All <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {websites.map((site) => {
                    const isFocused = activeWebsiteId === site.website_id;
                    return (
                      <div
                        key={site.website_id}
                        onClick={() => setActiveWebsiteId(site.website_id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isFocused
                            ? 'bg-lavender/[0.08] border-lavender/40 shadow-[0_0_15px_rgba(165,168,255,0.12)]'
                            : 'bg-charcoal-900/80 border-white/[0.06] hover:border-white/[0.14]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  site.is_verified
                                    ? 'bg-cyber-green shadow-[0_0_6px_#10B981]'
                                    : 'bg-cyber-amber shadow-[0_0_6px_#F59E0B]'
                                }`}
                              />
                              <h4 className="text-xs font-bold text-white truncate">
                                {site.domain}
                              </h4>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border metric-num ${getScoreBadgeClass(
                                  site.latest_score
                                )}`}
                              >
                                {site.latest_score !== null ? `${site.latest_score}/100` : 'New'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-[10px] text-charcoal-400 font-mono truncate">
                              <span className="truncate">{site.url}</span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1 shrink-0 font-sans">
                                <Clock className="w-2.5 h-2.5" />
                                {formatRelativeTime(site.last_scanned_at)}
                              </span>
                            </div>
                          </div>

                          {/* Row Quick Actions */}
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {site.is_verified ? (
                              <>
                                <Link
                                  to={`/websites/${site.website_id}/attack-surface`}
                                  className="px-2 py-1 rounded-lg border border-white/[0.1] hover:border-lavender/40 bg-charcoal-850 text-charcoal-200 hover:text-white font-semibold text-[10px] inline-flex items-center gap-1 transition"
                                  title="Map Attack Surface"
                                >
                                  <Radar className="w-2.5 h-2.5 text-lavender" /> Map
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveWebsiteId(site.website_id);
                                    navigate('/scans');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-[10px] inline-flex items-center gap-1 transition"
                                  title="Run Checkup"
                                >
                                  <Play className="w-2.5 h-2.5 fill-charcoal-950" /> Scan
                                </button>
                              </>
                            ) : (
                              <Link
                                to={`/websites/${site.website_id}/verify`}
                                className="px-2 py-1 rounded-lg bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-[10px] inline-flex items-center gap-1 transition"
                              >
                                <ShieldCheck className="w-2.5 h-2.5" /> Verify
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingSite(site)}
                              className="p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-white/[0.06] transition"
                              title="Edit URL"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingSite(site)}
                              className="p-1.5 rounded-lg text-charcoal-400 hover:text-cyber-red hover:bg-cyber-red/10 transition"
                              title="Delete Website"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="text-lavender font-semibold hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Website
                </button>
                <span className="text-charcoal-400">
                  {focusedSite ? (
                    <StatusBadge status={focusedSite.is_verified} type="verification" />
                  ) : null}
                </span>
              </div>
            </div>

            {/* Zone B (3 Cols): Threat Tactics Radar */}
            <div className="lg:col-span-3 linear-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <Radar className="w-4 h-4 text-peach" />
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Tactics Radar
                    </h3>
                  </div>
                  <span className="text-[10px] text-charcoal-400 font-semibold px-2 py-0.5 rounded bg-charcoal-900 border border-white/[0.05]">
                    Scope
                  </span>
                </div>
                <p className="text-[11px] text-charcoal-400 mb-2">
                  Audited surface domains
                </p>
              </div>

              <div className="my-auto py-1">
                <ThreatTacticsOrbital findings={filteredVulns} />
              </div>
            </div>

            {/* Zone C (4 Cols): Tabbed AI Advisor & Shield Matrix */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-charcoal-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-lavender" />
                  Actionable Intelligence
                </span>
                <div className="segmented-control">
                  <button
                    type="button"
                    onClick={() => setIntelTab('ai')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition ${
                      intelTab === 'ai'
                        ? 'bg-white/[0.09] text-white border border-white/[0.08]'
                        : 'text-charcoal-400 hover:text-white'
                    }`}
                  >
                    AI Advisor
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntelTab('shield')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition ${
                      intelTab === 'shield'
                        ? 'bg-white/[0.09] text-white border border-white/[0.08]'
                        : 'text-charcoal-400 hover:text-white'
                    }`}
                  >
                    Shield Matrix
                  </button>
                </div>
              </div>

              {intelTab === 'ai' ? (
                <div className="flex-1 flex flex-col">
                  <AiInsightsCard
                    website={focusedSite}
                    findingsCount={totalFindings}
                    scanId={filteredScans[0]?.scan_id || ''}
                  />
                </div>
              ) : (
                <div className="linear-card p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-lavender" />
                        <h3 className="text-sm font-bold text-white">Shield Protection Matrix</h3>
                      </div>
                      <span className="text-[10px] text-charcoal-400 font-mono">4 Pillars</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                      {shieldAreas.map((area) => (
                        <div
                          key={area.name}
                          className="p-2.5 rounded-xl bg-charcoal-900/80 border border-white/[0.05] space-y-1.5"
                        >
                          <div className="flex justify-between text-[11px]">
                            <span className="font-semibold text-white">{area.name}</span>
                            <span className="font-bold text-charcoal-300">{area.count} issue(s)</span>
                          </div>
                          <div className="grid grid-cols-5 gap-1">
                            {[1, 2, 3, 4, 5].map((slot) => (
                              <div
                                key={slot}
                                className="h-1.5 rounded-sm transition-all duration-300"
                                style={{
                                  backgroundColor:
                                    slot <= area.count ? area.color : 'rgba(255, 255, 255, 0.06)',
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-charcoal-400">
                    <span>Engine: OWASP ZAP Passive + Python</span>
                    <Link to="/scans" className="text-lavender font-semibold hover:underline">
                      Run Scan
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ================================================================= */}
          {/* 5. BENTO TIER 3: RESPONSIVE SECURITY THREATS & ACTION FEED        */}
          {/* ================================================================= */}
          <div className="linear-card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-white tracking-tight">
                    Security Threats &amp; Action Feed
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-peach/10 text-peach border border-peach/25">
                    {displayedThreats.length} Shown
                  </span>
                  {severityFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSeverityFilter('ALL')}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-lavender/10 text-lavender border border-lavender/25 hover:bg-lavender/20 transition inline-flex items-center gap-1"
                    >
                      <SlidersHorizontal className="w-2.5 h-2.5" />
                      {severityFilter} ×
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-charcoal-400 mt-0.5">
                  Prioritized exposures with plain-English remediation sheets
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter threats or URL..."
                  value={threatSearch}
                  onChange={(e) => setThreatSearch(e.target.value)}
                  className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/70 transition"
                />
              </div>
            </div>

            {displayedThreats.length > 0 ? (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-charcoal-400 font-semibold uppercase tracking-wider text-[10px]">
                        <th className="pb-3 pl-1">Affected Endpoint</th>
                        <th className="pb-3">Vulnerability</th>
                        <th className="pb-3">Severity</th>
                        <th className="pb-3">Source</th>
                        <th className="pb-3 text-right pr-1">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {displayedThreats.map((vuln) => (
                        <tr key={vuln.vuln_id} className="hover:bg-white/[0.02] transition">
                          <td className="py-3 pl-1 max-w-[200px]">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-charcoal-900 border border-white/[0.08] flex items-center justify-center text-lavender shrink-0">
                                <Globe className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[11px] text-charcoal-300 font-mono truncate">
                                {vuln.affected_url}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 max-w-md pr-3">
                            <span className="font-semibold text-white block truncate">{vuln.name}</span>
                            <span className="text-[10px] text-charcoal-400 block truncate">
                              {vuln.description}
                            </span>
                          </td>
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              <SegmentedRiskBar severity={vuln.severity} />
                              <span className="text-[11px] font-bold text-charcoal-200">
                                {vuln.severity}
                              </span>
                            </div>
                          </td>
                          <td className="py-3">
                            <span className="spectra-pill bg-charcoal-900 border border-white/[0.06] text-[10px] text-charcoal-300 font-mono">
                              {vuln.source || 'CUSTOM'}
                            </span>
                          </td>
                          <td className="py-3 text-right pr-1">
                            <Link
                              to={`/scans/${vuln.scan_id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-lavender hover:underline"
                            >
                              Inspect <ArrowUpRight className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Threat Cards */}
                <div className="md:hidden space-y-3">
                  {displayedThreats.map((vuln) => (
                    <div
                      key={vuln.vuln_id}
                      className="p-3.5 rounded-xl bg-charcoal-900/80 border border-white/[0.06] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-white leading-snug">{vuln.name}</span>
                        <StatusBadge status={vuln.severity} type="severity" />
                      </div>
                      <p className="text-[11px] text-charcoal-400 line-clamp-2">{vuln.description}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.05] text-[11px]">
                        <span className="font-mono text-charcoal-400 truncate max-w-[60%]">
                          {vuln.affected_url}
                        </span>
                        <Link
                          to={`/scans/${vuln.scan_id}`}
                          className="text-lavender font-semibold inline-flex items-center gap-1 shrink-0"
                        >
                          Inspect <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-charcoal-400 text-xs border border-dashed border-white/[0.06] rounded-xl space-y-1">
                <p className="font-medium text-charcoal-300">No Weaknesses Matching Filter</p>
                <p className="text-[11px]">
                  {isScanned
                    ? 'Clear the filter or search query to view all findings.'
                    : 'Run a security scan on a verified website to populate findings.'}
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Website CRUD Modals */}
      <AddWebsiteModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
      <EditWebsiteModal
        isOpen={Boolean(editingSite)}
        onClose={() => setEditingSite(null)}
        website={editingSite}
      />
      <DeleteWebsiteModal
        isOpen={Boolean(deletingSite)}
        onClose={() => setDeletingSite(null)}
        website={deletingSite}
      />
    </div>
  );
}
