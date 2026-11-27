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
  ChevronRight,
  ShieldCheck,
  TrendingUp,
  Globe,
  Clock,
  Sparkles,
  ShieldAlert,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Lock,
  FileSearch,
  Server,
  FileCheck,
  Cpu,
  Search,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import AddWebsiteModal from '../components/AddWebsiteModal';
import RadialScoreGauge from '../components/RadialScoreGauge';
import SegmentedRiskBar from '../components/SegmentedRiskBar';
import AiInsightsCard from '../components/AiInsightsCard';
import ThreatTacticsOrbital from '../components/ThreatTacticsOrbital';

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    user,
    websites,
    scans,
    vulnerabilities,
    activeWebsiteId,
    setActiveWebsiteId,
  } = useSecurity();

  const [timeRange, setTimeRange] = useState('30D');
  const [threatSearch, setThreatSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Determine current focus: 'ALL' or a specific website
  const isAllSelected = activeWebsiteId === 'ALL';
  const focusedSite = !isAllSelected
    ? websites.find((w) => w.website_id === activeWebsiteId) || websites[0]
    : websites[0];

  // Filtered dataset based on website switcher
  const filteredScans = isAllSelected
    ? scans
    : scans.filter((s) => s.website_id === focusedSite?.website_id);

  const filteredVulns = isAllSelected
    ? vulnerabilities
    : vulnerabilities.filter((v) => v.website_id === focusedSite?.website_id);

  // Metrics computation
  const totalWebsites = websites.length;
  const verifiedWebsites = websites.filter((w) => w.is_verified).length;
  const unverifiedWebsites = totalWebsites - verifiedWebsites;

  // Score determination
  let displayScore = null;
  let scoreRating = 'Not Scanned';

  if (!isAllSelected && focusedSite) {
    displayScore = focusedSite.latest_score;
    scoreRating = focusedSite.rating || 'Not Scanned';
  } else if (isAllSelected && websites.length > 0) {
    const scannedSites = websites.filter((w) => w.latest_score !== null);
    if (scannedSites.length > 0) {
      const avg = Math.round(
        scannedSites.reduce((acc, s) => acc + s.latest_score, 0) / scannedSites.length
      );
      displayScore = avg;
      scoreRating = avg >= 80 ? 'Good' : avg >= 50 ? 'Needs Attention' : 'At Risk';
    }
  }

  const isScanned = displayScore !== null;

  // Vulnerability counts
  const totalCritical = filteredVulns.filter((v) => v.severity === 'Critical').length;
  const totalHigh = filteredVulns.filter((v) => v.severity === 'High').length;
  const totalMedium = filteredVulns.filter((v) => v.severity === 'Medium').length;
  const totalLow = filteredVulns.filter((v) => v.severity === 'Low').length;
  const totalFindings = filteredVulns.length;

  // Trajectory chart data
  const scoreTrendData =
    filteredScans.length > 0
      ? [
          { date: 'Nov 04', score: 58 },
          { date: 'Nov 09', score: 62 },
          { date: 'Nov 14', score: 65 },
          { date: 'Nov 19', score: 71 },
          { date: 'Nov 23', score: displayScore || 78 },
        ]
      : [];

  // Shield Areas
  const shieldAreas = isScanned
    ? [
        { name: 'Private Files & Passwords', count: totalCritical > 0 ? 1 : 0, color: '#F43F5E', note: 'Exposed /.env file needs immediate blocking' },
        { name: 'Customer Checkout & Encryption', count: totalHigh > 0 ? 2 : 0, color: '#FF9B70', note: 'SSL certificates & HSTS redirection' },
        { name: 'Browser Hacker & Script Shield', count: totalMedium > 0 ? 2 : 0, color: '#A5A8FF', note: 'CSP and clickjacking response headers' },
        { name: 'Shopper Account Session Cookies', count: totalLow > 0 ? 1 : 0, color: '#C084FC', note: 'HttpOnly and SameSite cookie flags' },
      ]
    : [
        { name: 'Private Files & Passwords', count: 0, color: '#525466', note: 'Pending scan assessment' },
        { name: 'Customer Checkout & Encryption', count: 0, color: '#525466', note: 'Pending scan assessment' },
        { name: 'Browser Hacker & Script Shield', count: 0, color: '#525466', note: 'Pending scan assessment' },
        { name: 'Shopper Account Session Cookies', count: 0, color: '#525466', note: 'Pending scan assessment' },
      ];

  const recentScans = filteredScans.slice(0, 5);

  const displayedThreats = filteredVulns.filter((v) => {
    if (!threatSearch.trim()) return true;
    const q = threatSearch.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      v.affected_url.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Header Greeting & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Good morning, {user?.name?.split(' ')[0] || 'Store Owner'}
            </h2>
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-green shadow-[0_0_6px_#10B981]"></span>
          </div>
          <p className="text-xs text-charcoal-400 mt-0.5 font-medium">
            {user?.company ? `${user.company} • ` : ''}Website security health & vulnerability assessment.
          </p>
        </div>

        {/* Website Selector Dropdown & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {totalWebsites > 0 && (
            <div className="flex items-center gap-1.5 bg-charcoal-850 border border-white/[0.08] rounded-xl px-2.5 py-1.5">
              <Layers className="w-3.5 h-3.5 text-lavender shrink-0" />
              <select
                value={activeWebsiteId}
                onChange={(e) => setActiveWebsiteId(e.target.value)}
                className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer pr-2"
                title="Filter dashboard by registered website"
              >
                <option value="ALL" className="bg-charcoal-900 text-white">
                  All Websites ({totalWebsites})
                </option>
                {websites.map((site) => (
                  <option key={site.website_id} value={site.website_id} className="bg-charcoal-900 text-white">
                    {site.domain} ({site.is_verified ? (site.latest_score !== null ? `${site.latest_score}/100` : 'Verified') : 'Unverified'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-white/[0.08] hover:border-white/[0.15] bg-white/[0.03] hover:bg-white/[0.06] text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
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
              className={`px-4 py-2 rounded-xl font-bold text-xs shadow-card-glow transition flex items-center gap-1.5 ${
                focusedSite && !focusedSite.is_verified
                  ? 'bg-peach hover:bg-peach-hover text-charcoal-950'
                  : 'bg-lavender hover:bg-lavender-hover text-charcoal-950'
              }`}
            >
              {focusedSite && !focusedSite.is_verified ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify Ownership
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-charcoal-950" />
                  Run Security Checkup
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 2. CASE A: EMPTY DASHBOARD FOR FIRST-TIME USERS */}
      {totalWebsites === 0 ? (
        <div className="space-y-6">
          {/* Welcoming Hero Card */}
          <div className="linear-card p-8 sm:p-10 border border-white/[0.08] bg-gradient-to-b from-charcoal-850 to-charcoal-850/60 shadow-modal text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shadow-card-glow">
              <Globe className="w-7 h-7" />
            </div>

            <div className="max-w-md mx-auto space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-semibold text-lavender">
                <Sparkles className="w-3.5 h-3.5 text-lavender" />
                <span>Account Ready • Evaluation Workspace</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                No websites registered yet.
              </h3>
              <p className="text-xs sm:text-sm text-charcoal-300 leading-relaxed">
                SecureStart performs automated, non-destructive vulnerability assessments on your public web properties to ensure customer checkout protection and SSL compliance.
              </p>
            </div>

            {/* Explanation notice */}
            <div className="max-w-lg mx-auto p-3.5 rounded-xl bg-charcoal-900/90 border border-white/[0.06] text-xs text-charcoal-300 text-left flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-peach shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-white block mb-0.5">Verification Requirement</span>
                <p className="text-[11px] text-charcoal-400 leading-relaxed">
                  You must register and verify domain ownership before starting an automated security scan. This ensures safe and ethical vulnerability testing.
                </p>
              </div>
            </div>

            <div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-6 py-3 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs sm:text-sm shadow-card-glow inline-flex items-center gap-2 transition"
              >
                <Plus className="w-4 h-4" /> Add Your Website
              </button>
            </div>
          </div>

          {/* Clean 0-state summary cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="linear-card p-5">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-2">
                Store Security Score
              </span>
              <div className="text-2xl font-extrabold text-charcoal-400">Not Available Yet</div>
              <div className="pt-3 mt-3 border-t border-white/[0.06] text-[11px] text-charcoal-500">
                Awaiting first website registration & audit
              </div>
            </div>

            <div className="linear-card p-5">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-2">
                Monitored Websites
              </span>
              <div className="text-3xl font-extrabold text-white">0</div>
              <div className="pt-3 mt-3 border-t border-white/[0.06] text-[11px] text-charcoal-500">
                0 Verified • 0 Pending
              </div>
            </div>

            <div className="linear-card p-5">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-2">
                Detected Action Items
              </span>
              <div className="text-3xl font-extrabold text-white">0</div>
              <div className="pt-3 mt-3 border-t border-white/[0.06] text-[11px] text-charcoal-500">
                Scan your website to reveal potential risks
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 2. CASE B: NORMAL DASHBOARD WITH REGISTERED WEBSITES */
        <div className="space-y-6">
          {/* Action-Required Banner if focused site is unverified or unscanned */}
          {focusedSite && (!focusedSite.is_verified || focusedSite.latest_score === null) && (
            <div className="linear-card p-5 bg-gradient-to-r from-charcoal-850 via-charcoal-850 to-lavender/5 border border-white/[0.08] shadow-card-glow space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-charcoal-800 border border-white/[0.08] flex items-center justify-center text-lavender shrink-0">
                    <Globe className="w-4 h-4 text-lavender" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
                        Target Website
                      </span>
                      <span className="w-1 h-1 rounded-full bg-charcoal-600"></span>
                      <span className="text-[10px] text-lavender font-mono">{focusedSite.domain}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                      <span>{focusedSite.url}</span>
                      <a href={focusedSite.url} target="_blank" rel="noreferrer" className="text-charcoal-400 hover:text-white">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge status={focusedSite.is_verified} type="verification" />
                  <span className="spectra-pill bg-charcoal-800 text-charcoal-300 border border-white/[0.06] text-[11px]">
                    Status: {focusedSite.latest_score !== null ? 'Scanned' : 'Not Scanned'}
                  </span>
                </div>
              </div>

              {/* Status details & prompt */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-charcoal-900/80 rounded-xl p-3 border border-white/[0.05]">
                <div>
                  <span className="text-[9px] font-bold text-charcoal-400 uppercase tracking-wider block mb-0.5">
                    Website URL
                  </span>
                  <span className="font-mono text-xs text-white font-semibold truncate block">
                    {focusedSite.url}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-bold text-charcoal-400 uppercase tracking-wider block mb-0.5">
                    Security Score
                  </span>
                  <span className="text-xs font-bold text-charcoal-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyber-amber/80"></span>
                    {focusedSite.latest_score !== null ? `${focusedSite.latest_score}/100` : 'Not Available Yet'}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-bold text-charcoal-400 uppercase tracking-wider block mb-0.5">
                    Scan Status
                  </span>
                  <span className="text-xs font-bold text-charcoal-300 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${focusedSite.is_verified ? 'bg-cyber-green' : 'bg-charcoal-500'}`}></span>
                    {focusedSite.latest_score !== null ? 'Completed' : focusedSite.is_verified ? 'Ready to Scan' : 'Not Scanned'}
                  </span>
                </div>
              </div>

              {/* Next step CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-xs text-charcoal-300">
                  <span className="font-bold text-white text-xs block flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-lavender" />
                    {!focusedSite.is_verified ? 'Next Step: Verify Domain Ownership' : 'Next Step: Run Initial Security Checkup'}
                  </span>
                  <p className="text-[11px] text-charcoal-400 leading-relaxed">
                    {!focusedSite.is_verified
                      ? 'Before scanning, confirm you legitimately administer this website via a DNS TXT record or HTML verification file.'
                      : 'Ownership confirmed! Execute an automated non-destructive scan to audit your website SSL and checkout protection.'}
                  </p>
                </div>

                {!focusedSite.is_verified ? (
                  <Link
                    to={`/websites/${focusedSite.website_id}/verify`}
                    className="px-4 py-2 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow flex items-center justify-center gap-2 shrink-0 transition"
                  >
                    <ShieldCheck className="w-4 h-4" /> Verify Ownership
                  </Link>
                ) : (
                  <button
                    onClick={() => navigate('/scans')}
                    className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center justify-center gap-2 shrink-0 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-charcoal-950" /> Start Security Scan
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 3. Top Metrics Row (Inspired by Insighta & Spectra) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Radial Speedometer Score Gauge (from Insighta) */}
            <div className="linear-card p-5 flex flex-col justify-between relative overflow-hidden group">
              <div className="flex items-start justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-lavender shadow-[0_0_8px_#A5A8FF]"></span>
                  <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider">
                    {isAllSelected ? 'Average Health Score' : 'Security Health Score'}
                  </span>
                </div>
                {isScanned && (
                  <Link
                    to={`/scans/${filteredScans[0]?.scan_id || 'scan-shopnova-latest'}`}
                    className="text-charcoal-400 hover:text-white transition p-1"
                    title="View full report"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                )}
              </div>

              {/* Radial Arc Gauge Visual */}
              <div className="my-2 flex justify-center">
                <RadialScoreGauge score={displayScore} rating={scoreRating} />
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-charcoal-400 font-medium">
                <span className="truncate">
                  {isAllSelected ? `Across ${totalWebsites} Registered Sites` : focusedSite?.domain || 'Target'}
                </span>
                {isScanned ? (
                  <span className="text-cyber-green flex items-center gap-1 font-semibold">
                    <TrendingUp className="w-3 h-3" /> Baseline Assessed
                  </span>
                ) : (
                  <span className="text-peach font-semibold flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Ready for Scan
                  </span>
                )}
              </div>
            </div>

            {/* Card 2: Monitored Websites (Insighta stat style) */}
            <div className="linear-card p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyber-green shadow-[0_0_8px_#10B981]"></span>
                  <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider">
                    Monitored Websites
                  </span>
                </div>
                <Link to="/websites" className="text-charcoal-400 hover:text-white transition p-1">
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="my-4 flex items-baseline gap-3">
                <span className="text-4xl font-extrabold text-white tracking-tight metric-num">
                  {totalWebsites}
                </span>
                <span className="text-xs text-charcoal-400 font-medium">Store Domains</span>
                <span className="ml-auto spectra-pill bg-cyber-green/12 text-cyber-green border border-cyber-green/25 font-bold text-[11px]">
                  +1 Active
                </span>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-cyber-green font-semibold">{verifiedWebsites} Verified & Active</span>
                  <span className="text-cyber-amber font-semibold">{unverifiedWebsites} Awaiting Token</span>
                </div>
                <div className="w-full h-1.5 bg-charcoal-900 rounded-full overflow-hidden flex gap-0.5">
                  <div
                    className="bg-cyber-green h-full rounded-sm"
                    style={{ width: `${totalWebsites > 0 ? (verifiedWebsites / totalWebsites) * 100 : 0}%` }}
                  ></div>
                  <div
                    className="bg-cyber-amber h-full rounded-sm"
                    style={{ width: `${totalWebsites > 0 ? (unverifiedWebsites / totalWebsites) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Card 3: Action Items & Findings */}
            <div className="linear-card p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-peach shadow-[0_0_8px_#FF9B70]"></span>
                  <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider">
                    Security Findings
                  </span>
                </div>
                {isScanned && (
                  <Link to="/scans" className="text-charcoal-400 hover:text-white transition p-1">
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                )}
              </div>

              <div className="my-4 flex items-baseline gap-3">
                <span className="text-4xl font-extrabold text-white tracking-tight metric-num">
                  {isScanned ? totalFindings : 0}
                </span>
                <span className="text-xs text-charcoal-400 font-medium">
                  {isScanned ? 'Issues Detected' : 'Pending Checkup'}
                </span>
                {isScanned && totalCritical > 0 && (
                  <span className="ml-auto spectra-pill bg-cyber-red/12 text-cyber-red border border-cyber-red/25 font-bold text-[11px]">
                    1 Urgent
                  </span>
                )}
              </div>

              {isScanned ? (
                <div className="grid grid-cols-4 gap-1.5 pt-3 border-t border-white/[0.06]">
                  <div className="bg-charcoal-900/80 px-2 py-1.5 rounded-lg text-center border border-white/[0.04]">
                    <span className="text-[9px] text-cyber-red font-bold uppercase block">Urgent</span>
                    <span className="text-xs font-bold text-white metric-num">{totalCritical}</span>
                  </div>
                  <div className="bg-charcoal-900/80 px-2 py-1.5 rounded-lg text-center border border-white/[0.04]">
                    <span className="text-[9px] text-peach font-bold uppercase block">High</span>
                    <span className="text-xs font-bold text-white metric-num">{totalHigh}</span>
                  </div>
                  <div className="bg-charcoal-900/80 px-2 py-1.5 rounded-lg text-center border border-white/[0.04]">
                    <span className="text-[9px] text-cyber-amber font-bold uppercase block">Medium</span>
                    <span className="text-xs font-bold text-white metric-num">{totalMedium}</span>
                  </div>
                  <div className="bg-charcoal-900/80 px-2 py-1.5 rounded-lg text-center border border-white/[0.04]">
                    <span className="text-[9px] text-lavender font-bold uppercase block">Low</span>
                    <span className="text-xs font-bold text-white metric-num">{totalLow}</span>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-white/[0.06] text-[11px] text-charcoal-400">
                  Run your first checkup to scan for vulnerabilities
                </div>
              )}
            </div>
          </div>

          {/* 4. Middle Section: Security Progress Chart + Threat Tactics Radar (Fortexa) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Trajectory Area Chart - 2 Cols */}
            <div className="lg:col-span-2 linear-card p-5 flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight">Store Security Trajectory</h3>
                  <p className="text-[11px] text-charcoal-400 font-medium">Score progression over recent automated checkups</p>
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

              {filteredScans.length > 0 ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scoreTrendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id="scoreAreaGlow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#A5A8FF" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#A5A8FF" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="date" stroke="#373945" fontSize={11} tickLine={false} />
                      <YAxis domain={[40, 100]} stroke="#373945" fontSize={11} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#15161c',
                          borderColor: 'rgba(255,255,255,0.08)',
                          borderRadius: '10px',
                          color: '#fff',
                          fontSize: '11px',
                          boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
                        }}
                        formatter={(val) => [`${val}/100`, 'Health Score']}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#A5A8FF"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#scoreAreaGlow)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-60 w-full rounded-xl border border-dashed border-white/[0.08] flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-10 h-10 rounded-xl bg-charcoal-800 flex items-center justify-center text-charcoal-400 mb-2">
                    <TrendingUp className="w-5 h-5 text-lavender" />
                  </div>
                  <h4 className="text-xs font-bold text-white mb-1">No Checkup History Yet</h4>
                  <p className="text-[11px] text-charcoal-400 max-w-sm mb-3">
                    Security score progression and trendlines will appear here automatically once you run your first automated checkup.
                  </p>
                  {focusedSite?.is_verified ? (
                    <button
                      onClick={() => navigate('/scans')}
                      className="px-4 py-1.5 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow transition flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3 fill-charcoal-950" /> Start Security Scan
                    </button>
                  ) : (
                    <Link
                      to={`/websites/${focusedSite?.website_id}/verify`}
                      className="px-4 py-1.5 rounded-lg bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow transition flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Verify Ownership First
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Threat Tactics Orbital Radar (Fortexa inspired) - 1 Col */}
            <div className="linear-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-bold text-white tracking-tight">Threat Tactics & Scope</h3>
                  <span className="text-[10px] text-charcoal-400 font-semibold px-2 py-0.5 rounded bg-charcoal-900 border border-white/[0.05]">
                    Assessment Radar
                  </span>
                </div>
                <p className="text-[11px] text-charcoal-400 mb-3">Target areas audited across your business domain</p>
              </div>

              <div className="my-auto py-2">
                <ThreatTacticsOrbital findings={filteredVulns} />
              </div>
            </div>
          </div>

          {/* 5. AI Remediation Advisor Card (Insighta) + Shield Areas */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* AI Insights Gradient Card (Insighta inspired) - 1 Col */}
            <div className="lg:col-span-1">
              <AiInsightsCard
                website={focusedSite}
                findingsCount={totalFindings}
                scanId={filteredScans[0]?.scan_id || 'scan-shopnova-latest'}
              />
            </div>

            {/* Store Shield Protection Battery - 2 Cols */}
            <div className="lg:col-span-2 linear-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-bold text-white tracking-tight">Store Shield Protection Status</h3>
                  <span className="text-[10px] text-charcoal-400 font-semibold px-2 py-0.5 rounded bg-charcoal-900 border border-white/[0.05]">
                    Coverage Matrix
                  </span>
                </div>
                <p className="text-[11px] text-charcoal-400 mb-4">Protection level across your store's core infrastructure</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shieldAreas.map((area) => (
                    <div key={area.name} className="p-3 rounded-xl bg-charcoal-900/80 border border-white/[0.05] space-y-1.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-semibold text-white">{area.name}</span>
                        <span className="font-bold text-charcoal-300">{area.count} issue(s)</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[1, 2, 3, 4, 5].map((slot) => {
                          const isFilled = slot <= area.count;
                          return (
                            <div
                              key={slot}
                              className="h-1.5 rounded-sm transition-all duration-300"
                              style={{
                                backgroundColor: isFilled ? area.color : 'rgba(255, 255, 255, 0.05)',
                              }}
                            ></div>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-charcoal-400 leading-tight">{area.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
                <span className="text-charcoal-400">Automated Audit Engine:</span>
                <span className="font-semibold text-lavender">Non-destructive OWASP ZAP & custom checks</span>
              </div>
            </div>
          </div>

          {/* 6. Security Threats Table (Fortexa inspired design) */}
          <div className="linear-card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white tracking-tight">Security Threats & Exposures</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-peach/10 text-peach border border-peach/25">
                    {displayedThreats.length} Active
                  </span>
                </div>
                <p className="text-[11px] text-charcoal-400">Identified attack vectors and recommended remediation steps</p>
              </div>

              {/* Search threats */}
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter threats..."
                  value={threatSearch}
                  onChange={(e) => setThreatSearch(e.target.value)}
                  className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/70 transition"
                />
              </div>
            </div>

            {displayedThreats.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-charcoal-400 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="pb-3 pl-1">Target Entity</th>
                      <th className="pb-3">Vulnerability Title</th>
                      <th className="pb-3">Risk Level</th>
                      <th className="pb-3">Security Source</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right pr-1">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {displayedThreats.map((vuln) => (
                      <tr key={vuln.vuln_id} className="hover:bg-white/[0.02] transition group">
                        {/* Target Entity */}
                        <td className="py-3 pl-1">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-charcoal-900 border border-white/[0.08] flex items-center justify-center text-lavender font-bold text-xs shrink-0">
                              <Globe className="w-3.5 h-3.5" />
                            </div>
                            <div className="overflow-hidden">
                              <span className="font-semibold text-white block truncate leading-tight">
                                {focusedSite?.domain || 'Target Store'}
                              </span>
                              <span className="text-[10px] text-charcoal-400 font-mono truncate block">
                                {vuln.affected_url}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Title */}
                        <td className="py-3 font-semibold text-white max-w-xs">
                          <span className="truncate block">{vuln.name}</span>
                          <span className="text-[10px] text-charcoal-400 font-normal block truncate">
                            {vuln.description}
                          </span>
                        </td>

                        {/* Segmented Risk Level Bar (Fortexa) */}
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <SegmentedRiskBar severity={vuln.severity} />
                            <span className="text-[11px] font-bold text-charcoal-300">
                              {vuln.severity}
                            </span>
                          </div>
                        </td>

                        {/* Source Tag */}
                        <td className="py-3">
                          <span className="spectra-pill bg-charcoal-900 border border-white/[0.06] text-[10px] text-charcoal-300 font-mono">
                            {vuln.source || 'OWASP A05'}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3">
                          <span className="spectra-pill bg-cyber-red/12 text-cyber-red border border-cyber-red/25 font-bold text-[11px]">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyber-red shadow-[0_0_6px_#F43F5E]"></span>
                            Open
                          </span>
                        </td>

                        {/* Action Link */}
                        <td className="py-3 text-right pr-1">
                          <Link
                            to={`/scans/${vuln.scan_id || 'scan-shopnova-latest'}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-lavender hover:underline"
                          >
                            <span>Fix Guide</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-charcoal-400 text-xs border border-dashed border-white/[0.06] rounded-xl space-y-1">
                <p className="font-medium text-charcoal-300">No Weaknesses Matching Filter</p>
                <p className="text-[11px]">All checked items conform to security baselines.</p>
              </div>
            )}
          </div>

          {/* 7. My Registered Websites Section */}
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">My Stores & Websites</h3>
                <p className="text-[11px] text-charcoal-400">Manage individual domain assessment results and ownership tokens</p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="text-xs text-lavender font-semibold hover:underline flex items-center gap-1"
              >
                + Add Another Website
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {websites.map((site) => (
                <div
                  key={site.website_id}
                  className={`linear-card p-5 flex flex-col justify-between transition-all ${
                    activeWebsiteId === site.website_id ? 'border-lavender/50 ring-1 ring-lavender/30' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <StatusBadge status={site.is_verified} type="verification" />
                      {site.latest_score !== null ? (
                        <span className="text-[11px] font-bold text-lavender bg-lavender/10 border border-lavender/20 px-2 py-0.5 rounded-full metric-num">
                          {site.latest_score}/100
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-charcoal-400 px-2 py-0.5 rounded bg-charcoal-900 border border-white/[0.05]">
                          Not Scanned
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-white truncate" title={site.domain}>
                      {site.domain}
                    </h4>
                    <a
                      href={site.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-charcoal-400 hover:text-lavender inline-flex items-center gap-1 mt-0.5 truncate max-w-full font-mono"
                    >
                      {site.url} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>

                    <div className="mt-3.5 bg-charcoal-900/80 rounded-xl p-2.5 border border-white/[0.05] flex justify-between items-center text-xs">
                      <div>
                        <span className="text-[9px] text-charcoal-400 block uppercase font-bold">Health Status</span>
                        <span className="font-semibold text-charcoal-200 text-[11px]">{site.rating}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-charcoal-400 block uppercase font-bold">Last Checkup</span>
                        <span className="font-semibold text-charcoal-300 text-[11px]">
                          {site.last_scanned_at ? '2 hours ago' : 'Never'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3.5 mt-4 border-t border-white/[0.06] flex items-center gap-2">
                    {site.is_verified ? (
                      <>
                        <button
                          onClick={() => {
                            setActiveWebsiteId(site.website_id);
                            navigate('/scans');
                          }}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3 h-3 fill-charcoal-950" /> Checkup
                        </button>
                        <Link
                          to={site.latest_score !== null ? `/scans/scan-shopnova-latest` : `/scans`}
                          className="py-1.5 px-3 rounded-lg border border-white/[0.08] hover:bg-white/[0.04] text-charcoal-300 hover:text-white text-xs font-semibold transition"
                        >
                          {site.latest_score !== null ? 'Results' : 'Audit'}
                        </Link>
                      </>
                    ) : (
                      <Link
                        to={`/websites/${site.website_id}/verify`}
                        className="w-full py-1.5 px-3 rounded-lg bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" /> Verify Ownership
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Website Modal Dialog */}
      <AddWebsiteModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
    </div>
  );
}
