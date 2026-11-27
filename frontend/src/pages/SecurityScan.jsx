import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  Play,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Globe,
  FileSearch,
  Server,
  FileCheck,
  Cpu,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function SecurityScan() {
  const navigate = useNavigate();
  const { websites, triggerScan, activeScanningSiteId, showToast } = useSecurity();

  const verifiedSites = websites.filter((w) => w.is_verified);
  const [selectedSiteId, setSelectedSiteId] = useState(
    verifiedSites.length > 0 ? verifiedSites[0].website_id : websites[0]?.website_id
  );

  const [scanState, setScanState] = useState('IDLE');
  const [currentStep, setCurrentStep] = useState(null);
  const [progressPercent, setProgressPercent] = useState(0);
  const [completedScanResult, setCompletedScanResult] = useState(null);
  const [scanError, setScanError] = useState(null);

  const selectedSite = websites.find((w) => w.website_id === selectedSiteId) || websites[0];
  const isVerified = selectedSite?.is_verified;

  const checksList = [
    {
      num: 1,
      title: 'HTTP-to-HTTPS Redirection Enforcement',
      desc: 'Ensures all visitors and shoppers are immediately redirected to secure, encrypted checkout pages.',
      icon: Lock,
      source: 'SSL & NETWORK',
    },
    {
      num: 2,
      title: 'SSL/TLS Certificate Validity & Expiry',
      desc: 'Verifies certificate authority trust, expiry dates, and modern encryption to prevent browser warnings.',
      icon: ShieldCheck,
      source: 'CERTIFICATE',
    },
    {
      num: 3,
      title: 'Customer Protection Headers',
      desc: 'Checks CSP, HSTS, and X-Frame-Options to stop hackers from framing your store or injecting rogue scripts.',
      icon: FileSearch,
      source: 'BROWSER SHIELD',
    },
    {
      num: 4,
      title: 'Shopping Cart & Session Cookie Security',
      desc: 'Ensures checkout session tokens and customer login cookies have Secure, HttpOnly, and SameSite flags enabled.',
      icon: Globe,
      source: 'CUSTOMER DATA',
    },
    {
      num: 5,
      title: 'Server Information Disclosure',
      desc: 'Detects if your web server or hosting platform leaks internal software version banners to attackers.',
      icon: Server,
      source: 'HOSTING AUDIT',
    },
    {
      num: 6,
      title: 'Exposed Sensitive Files & Passwords',
      desc: 'Scans for accidentally exposed database configuration files (.env, .git, backups, or sql dumps).',
      icon: FileCheck,
      source: 'DATA PRIVACY',
    },
    {
      num: 7,
      title: 'Passive Security & Misconfiguration Crawler',
      desc: 'Safe, automated crawler that checks public pages for security misconfigurations without touching customer data.',
      icon: Cpu,
      source: 'PASSIVE CRAWLER',
    },
  ];

  const handleStartScan = async (simulateFailure = false) => {
    if (!isVerified) return;

    setScanError(null);
    setScanState('QUEUED');
    setProgressPercent(5);

    setTimeout(async () => {
      setScanState('RUNNING');

      const result = await triggerScan(
        selectedSite.website_id,
        (stepInfo) => {
          setCurrentStep(stepInfo);
          setProgressPercent(stepInfo.progress);
        },
        simulateFailure
      );

      if (result && !simulateFailure) {
        setCompletedScanResult(result);
        setScanState('COMPLETED');
      } else {
        setScanState('FAILED');
        setScanError(
          `Scan execution encountered a network socket timeout while contacting ${selectedSite.domain} on port 443. The target server did not acknowledge the security crawler within the timeout window.`
        );
      }
    }, 400);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="pb-2 border-b border-white/[0.06]">
        <h2 className="text-xl font-bold text-white tracking-tight">Store Security Checkup</h2>
        <p className="text-xs text-charcoal-400 mt-0.5">
          Run automated, non-destructive security checks to safeguard customer checkouts, prevent data leaks, and maintain site uptime.
        </p>
      </div>

      {/* Target Selector Card */}
      <div className="linear-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
              Select Store or Website
            </label>
            <select
              value={selectedSiteId}
              disabled={scanState === 'RUNNING' || scanState === 'QUEUED'}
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
            {selectedSite?.latest_score !== null && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-charcoal-900 text-lavender border border-white/[0.06]">
                Score: {selectedSite?.latest_score}/100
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
                  Scanning unverified domains is prohibited. Please verify that you own {selectedSite?.domain} via DNS TXT or HTML file before running scans.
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
            <span>Non-Destructive Assessment Guarantee • Demonstration Data</span>
          </div>
          <p className="text-charcoal-400 text-[11px]">
            SecureStart performs network handshakes, SSL inspection, response header evaluation, and passive crawling. All findings are labeled as demonstration data for Sprint evaluation.
          </p>
        </div>
      </div>

      {scanState === 'IDLE' ? (
        <div className="linear-card p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight mb-0.5">
              Automated Check Pipeline (7 Scopes)
            </h3>
            <p className="text-[11px] text-charcoal-400">
              The following checks will execute against <span className="text-white font-mono font-semibold">{selectedSite?.url}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {checksList.map((check) => {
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
            <div className="flex items-center gap-3">
              <span className="text-xs text-charcoal-400">
                Expected audit duration: <span className="text-white font-semibold">~1.5 minutes</span>
              </span>
              <button
                type="button"
                onClick={() => handleStartScan(true)}
                disabled={!isVerified || Boolean(activeScanningSiteId)}
                className="text-[11px] text-charcoal-500 hover:text-cyber-red transition underline font-medium"
                title="Test scan timeout failure state for Sprint evaluation"
              >
                Simulate Timeout Failure
              </button>
            </div>

            <button
              onClick={() => handleStartScan(false)}
              disabled={!isVerified || Boolean(activeScanningSiteId)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="w-3.5 h-3.5 fill-charcoal-950" /> Start Security Checkup
            </button>
          </div>
        </div>
      ) : scanState === 'FAILED' ? (
        /* FAILED SCAN ERROR STATE WITH RETRY */
        <div className="linear-card p-6 space-y-4 animate-fade-in border border-cyber-red/25">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyber-red/10 border border-cyber-red/25 flex items-center justify-center text-cyber-red shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Security Checkup Encountered an Error</h3>
              <p className="text-xs text-charcoal-300 mt-1 leading-relaxed">{scanError}</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-charcoal-900 border border-white/[0.05] text-[11px] text-charcoal-400 font-mono">
            Error Code: SEC_CONN_TIMEOUT_443 • Probe: HTTP/2 TLS Handshake
          </div>

          <div className="pt-2 flex items-center justify-between">
            <button
              onClick={() => setScanState('IDLE')}
              className="text-xs text-charcoal-400 hover:text-white transition"
            >
              Cancel & Back to Checkup
            </button>
            <button
              onClick={() => handleStartScan(false)}
              className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center gap-2 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Retry Security Checkup
            </button>
          </div>
        </div>
      ) : (
        /* ANIMATED SCANNING PIPELINE */
        <div className="linear-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                Checkup Progress Status
              </span>
              <h3 className="text-base font-bold text-white">
                {scanState === 'QUEUED' && 'Queued for Store Security Worker...'}
                {scanState === 'RUNNING' && 'Analyzing Storefront Security & Checkouts...'}
                {scanState === 'COMPLETED' && 'Security Checkup Completed Successfully!'}
              </h3>
            </div>
            <StatusBadge status={scanState} type="status" />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-lavender">
                {currentStep ? currentStep.label : 'Initializing checkup...'}
              </span>
              <span className="text-white metric-num">{progressPercent}%</span>
            </div>
            <div className="w-full h-2.5 bg-charcoal-900 rounded-full overflow-hidden p-0.5 border border-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-lavender to-peach transition-all duration-500 shadow-sm"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>

          <div className="bg-charcoal-900/90 rounded-xl p-3.5 border border-white/[0.05] space-y-2.5">
            {[
              { num: 1, label: 'Checking SSL Certificate & Redirection...', threshold: 20 },
              { num: 2, label: 'Checking Secret File Leaks & Server Banners...', threshold: 45 },
              { num: 3, label: 'Auditing Shopping Cart & Session Cookies...', threshold: 70 },
              { num: 4, label: 'Calculating Store Security Score...', threshold: 85 },
              { num: 5, label: 'Generating AI Plain-English Fix Guides...', threshold: 100 },
            ].map((step) => {
              const isFinished = progressPercent >= step.threshold;
              const isCurrent = progressPercent < step.threshold && progressPercent >= step.threshold - 25;

              return (
                <div key={step.num} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    {isFinished ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyber-green shrink-0" />
                    ) : isCurrent ? (
                      <div className="w-3.5 h-3.5 border-2 border-lavender border-t-transparent rounded-full animate-spin shrink-0"></div>
                    ) : (
                      <div className="w-3.5 h-3.5 rounded-full border border-charcoal-600 bg-charcoal-800 shrink-0"></div>
                    )}
                    <span className={isFinished ? 'text-charcoal-200' : isCurrent ? 'text-white font-bold' : 'text-charcoal-500'}>
                      {step.label}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold text-charcoal-500">
                    {isFinished ? 'DONE' : isCurrent ? 'IN PROGRESS' : 'PENDING'}
                  </span>
                </div>
              );
            })}
          </div>

          {scanState === 'COMPLETED' && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-charcoal-900 to-lavender/10 border border-lavender/30 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in">
              <div>
                <span className="text-xs text-cyber-green font-bold flex items-center gap-1.5 mb-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Security Report Ready
                </span>
                <p className="text-sm font-bold text-white">
                  Store Score: <span className="text-lavender font-mono">{completedScanResult?.security_score}/100</span> ({completedScanResult?.rating})
                </p>
                <p className="text-[11px] text-charcoal-400">
                  Detected {completedScanResult?.total_vulns} weaknesses with prioritized plain-English fix steps.
                </p>
              </div>

              <button
                onClick={() => navigate(`/scans/${completedScanResult?.scan_id || 'scan-shopnova-latest'}`)}
                className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center gap-2 shrink-0 transition"
              >
                View Store Security Report <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
