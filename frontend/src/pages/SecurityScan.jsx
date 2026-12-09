import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  Play,
  CheckCircle2,
  AlertTriangle,
  Globe,
  Cpu,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  Loader2,
  Radar,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function SecurityScan() {
  const navigate = useNavigate();
  const { websites, triggerScan, checkZapHealth, activeScanningSiteId, apiLoading } = useSecurity();

  const verifiedSites = websites.filter((w) => w.is_verified);
  const [selectedSiteId, setSelectedSiteId] = useState(
    verifiedSites.length > 0 ? verifiedSites[0].website_id : websites[0]?.website_id || ''
  );

  const [scanState, setScanState] = useState('IDLE'); // IDLE | Pending | Running | Completed | Failed
  const [phaseLabel, setPhaseLabel] = useState('');
  const [completedScanResult, setCompletedScanResult] = useState(null);
  const [scanError, setScanError] = useState(null);
  const [zapHealth, setZapHealth] = useState({ checked: false, available: false, version: null, error: null });

  useEffect(() => {
    if (!selectedSiteId || !websites.some((w) => w.website_id === selectedSiteId)) {
      const next = verifiedSites[0]?.website_id || websites[0]?.website_id || '';
      if (next) setSelectedSiteId(next);
    }
  }, [websites, selectedSiteId]);

  useEffect(() => {
    let cancelled = false;
    checkZapHealth().then((health) => {
      if (!cancelled) {
        setZapHealth({ checked: true, ...health });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedSite = websites.find((w) => w.website_id === selectedSiteId) || websites[0];
  const isVerified = Boolean(selectedSite?.is_verified);

  const sprint1Checks = [
    {
      num: 1,
      title: 'Approved Target Allowlist Validation',
      desc: 'Validates the registered URL against approved test targets (ports 5500, 5501, 3000) before dispatching ZAP.',
      icon: ShieldCheck,
      source: 'BACKEND GUARD',
    },
    {
      num: 2,
      title: 'Bounded OWASP ZAP Spider (Max Depth 2)',
      desc: 'Crawls accessible pages, navigation links, and forms within a 2-minute timeout cap without modifying site state.',
      icon: Globe,
      source: 'ZAP SPIDER',
    },
    {
      num: 3,
      title: 'OWASP ZAP Passive Security Inspection',
      desc: 'Analyzes HTTP headers, cookies, server disclosures, and response patterns passively with zero active exploits.',
      icon: Cpu,
      source: 'ZAP PASSIVE',
    },
    {
      num: 4,
      title: 'Alert Normalization & Persistence',
      desc: 'Standardizes retrieved ZAP alerts (High/Medium/Low/Informational, confidence, suggested solution) into PostgreSQL.',
      icon: Radar,
      source: 'MODULE 2 API',
    },
  ];

  const handleStartScan = async () => {
    if (!selectedSite || !isVerified) return;

    setScanError(null);
    setCompletedScanResult(null);
    setScanState('Pending');
    setPhaseLabel('Validating target URL and queueing OWASP ZAP assessment...');

    const result = await triggerScan(selectedSite.website_id, (info) => {
      if (info?.status) setScanState(info.status);
      if (info?.phaseLabel) setPhaseLabel(info.phaseLabel);
    });

    if (result && !result.failed) {
      setCompletedScanResult(result);
      setScanState('Completed');
    } else {
      setScanState('Failed');
      setScanError(
        result?.error ||
          `Unable to complete OWASP ZAP scan for ${selectedSite.domain}. Verify Docker ZAP and the target server are running.`
      );
    }
  };

  if (apiLoading && websites.length === 0) {
    return (
      <div className="max-w-4xl mx-auto linear-card p-10 text-center space-y-3">
        <Loader2 className="w-6 h-6 text-lavender animate-spin mx-auto" />
        <p className="text-xs font-semibold text-charcoal-300">Loading verified websites from backend...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="pb-2 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Store Security Checkup</h2>
          <p className="text-xs text-charcoal-400 mt-0.5">
            Run automated, non-destructive OWASP ZAP spidering and passive inspection on verified websites.
          </p>
        </div>

        {zapHealth.checked && (
          <span
            className={`spectra-pill text-[11px] font-semibold border self-start sm:self-auto ${
              zapHealth.available
                ? 'bg-cyber-green/10 text-cyber-green border-cyber-green/25'
                : 'bg-cyber-red/10 text-cyber-red border-cyber-red/25'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                zapHealth.available ? 'bg-cyber-green' : 'bg-cyber-red'
              }`}
            />
            {zapHealth.available ? `OWASP ZAP v${zapHealth.version} Connected` : 'OWASP ZAP Offline'}
          </span>
        )}
      </div>

      {zapHealth.checked && !zapHealth.available && (
        <div className="linear-card p-4 border border-cyber-red/30 bg-cyber-red/10 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-white">OWASP ZAP Daemon Unavailable</p>
            <p className="text-charcoal-300 mt-0.5">
              {zapHealth.error || 'Start the ZAP Docker container (`docker compose up -d zap`) to run live scans.'}
            </p>
          </div>
        </div>
      )}

      {websites.length === 0 ? (
        <div className="linear-card p-8 text-center space-y-4">
          <Globe className="w-8 h-8 text-lavender mx-auto" />
          <div>
            <h3 className="text-sm font-bold text-white">No Registered Websites</h3>
            <p className="text-xs text-charcoal-400 mt-1">
              Add and verify an approved target (`http://localhost:5500`, `5501`, or `3000`) before starting a scan.
            </p>
          </div>
          <Link
            to="/websites"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs transition"
          >
            Manage Websites <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <>
          {/* Target Selector Card */}
          <div className="linear-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Select Store or Website
                </label>
                <select
                  value={selectedSiteId}
                  disabled={scanState === 'Running' || scanState === 'Pending'}
                  onChange={(e) => setSelectedSiteId(e.target.value)}
                  className="bg-charcoal-900 border border-white/[0.08] text-white rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-lavender transition pr-8"
                >
                  {websites.map((w) => (
                    <option key={w.website_id} value={w.website_id}>
                      {w.domain} ({w.is_verified ? 'Verified' : 'Unverified'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2.5">
                <StatusBadge status={isVerified} type="verification" />
                {selectedSite?.latest_score !== null && selectedSite?.latest_score !== undefined && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-charcoal-900 text-lavender border border-white/[0.06]">
                    Score: {selectedSite.latest_score}/100
                  </span>
                )}
              </div>
            </div>

            {!isVerified && (
              <div className="bg-cyber-amber/10 border border-cyber-amber/25 rounded-xl p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-cyber-amber shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-white">Target Verification Required</h4>
                    <p className="text-[11px] text-charcoal-300 mt-0.5 leading-relaxed">
                      Scanning unverified targets is prohibited. Verify {selectedSite?.domain} against the backend allowlist before scanning.
                    </p>
                  </div>
                </div>
                <Link
                  to={`/websites/${selectedSite?.website_id}/verify`}
                  className="px-3.5 py-1.5 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shrink-0 transition"
                >
                  Verify Domain
                </Link>
              </div>
            )}

            <div className="bg-charcoal-900/80 rounded-xl p-3 border border-white/[0.05] text-xs text-charcoal-300 space-y-1 leading-relaxed">
              <div className="flex items-center gap-1.5 text-white font-semibold text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-lavender" />
                <span>Sprint 1: Non-Destructive OWASP ZAP Spider &amp; Passive Assessment</span>
              </div>
              <p className="text-charcoal-400 text-[11px]">
                Executes live OWASP ZAP spidering (max depth 2, max 2 minutes) and passive inspection. Custom Python checks and weighted risk scoring will join this pipeline in Sprint 2.
              </p>
            </div>
          </div>

          {scanState === 'IDLE' ? (
            <div className="linear-card p-5 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight mb-0.5">
                  Sprint 1 Automated Scan Pipeline (OWASP ZAP Passive)
                </h3>
                <p className="text-[11px] text-charcoal-400">
                  Target URL: <span className="text-white font-mono font-semibold">{selectedSite?.url}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sprint1Checks.map((check) => {
                  const Icon = check.icon;
                  return (
                    <div
                      key={check.num}
                      className="p-3 rounded-xl bg-charcoal-900/80 border border-white/[0.05] flex items-start gap-3"
                    >
                      <div className="w-7 h-7 rounded-lg bg-charcoal-800 border border-white/[0.06] flex items-center justify-center text-lavender shrink-0 mt-0.5">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-xs font-semibold text-white">{check.title}</span>
                          <span className="text-[9px] font-mono px-1 rounded bg-charcoal-800 text-charcoal-400">
                            {check.source}
                          </span>
                        </div>
                        <p className="text-[10px] text-charcoal-400 leading-snug">{check.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3.5 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs text-charcoal-400">
                  Mode: <span className="text-white font-semibold">Passive Only (No Destructive Payloads)</span>
                </span>

                <button
                  onClick={handleStartScan}
                  disabled={!isVerified || Boolean(activeScanningSiteId)}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Play className="w-3.5 h-3.5 fill-charcoal-950" /> Start ZAP Security Scan
                </button>
              </div>
            </div>
          ) : scanState === 'Failed' ? (
            <div className="linear-card p-6 space-y-4 animate-fade-in border border-cyber-red/25">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyber-red/10 border border-cyber-red/25 flex items-center justify-center text-cyber-red shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Security Scan Failed</h3>
                  <p className="text-xs text-charcoal-300 mt-1 leading-relaxed">{scanError}</p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  onClick={() => setScanState('IDLE')}
                  className="text-xs text-charcoal-400 hover:text-white transition"
                >
                  Cancel &amp; Back
                </button>
                <button
                  onClick={handleStartScan}
                  className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Retry Security Scan
                </button>
              </div>
            </div>
          ) : (
            /* LIVE BACKEND SCAN STATUS (No fake progress percentages) */
            <div className="linear-card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                    Live Backend Scan Status
                  </span>
                  <h3 className="text-base font-bold text-white">
                    {scanState === 'Pending' && 'Scan Pending in Queue...'}
                    {scanState === 'Running' && 'OWASP ZAP Spidering & Passive Inspection Running...'}
                    {scanState === 'Completed' && 'OWASP ZAP Security Scan Completed!'}
                  </h3>
                </div>
                <StatusBadge status={scanState} type="status" />
              </div>

              <div className="bg-charcoal-900/90 rounded-xl p-4 border border-white/[0.05] flex items-center gap-3">
                {scanState === 'Completed' ? (
                  <CheckCircle2 className="w-4 h-4 text-cyber-green shrink-0" />
                ) : (
                  <Loader2 className="w-4 h-4 text-lavender animate-spin shrink-0" />
                )}
                <span className="text-xs text-charcoal-200 font-medium">
                  {phaseLabel || 'Communicating with FastAPI & OWASP ZAP...'}
                </span>
              </div>

              {scanState === 'Completed' && completedScanResult && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-charcoal-900 to-lavender/10 border border-lavender/30 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in">
                  <div>
                    <span className="text-xs text-cyber-green font-bold flex items-center gap-1.5 mb-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Assessment Saved to Database
                    </span>
                    <p className="text-sm font-bold text-white">
                      Discovered <span className="text-lavender font-mono">{completedScanResult.discovered_url_count}</span> URLs &bull;{' '}
                      <span className="text-peach font-mono">{completedScanResult.total_vulnerability_count}</span> ZAP Alerts
                    </p>
                    <p className="text-[11px] text-charcoal-400">
                      Duration: {completedScanResult.duration} &bull; Weighted risk scoring will be added in Sprint 2.
                    </p>
                  </div>

                  <button
                    onClick={() => navigate(`/scans/${completedScanResult.scan_id}`)}
                    className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center gap-2 shrink-0 transition"
                  >
                    View Scan Results <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
