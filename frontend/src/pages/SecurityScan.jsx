import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  Play,
  CheckCircle2,
  AlertTriangle,
  Globe,
  ArrowRight,
  AlertCircle,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function SecurityScan() {
  const navigate = useNavigate();
  const { websites, triggerScan, checkZapHealth, activeScanningSiteId, apiLoading, apiError } = useSecurity();

  const verifiedSites = websites.filter((w) => w.is_verified);
  const [selectedSiteId, setSelectedSiteId] = useState(
    verifiedSites[0]?.website_id || websites[0]?.website_id || ''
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

  const handleStartScan = async () => {
    if (!selectedSite || !isVerified) return;

    setScanError(null);
    setCompletedScanResult(null);
    setScanState('Pending');
    setPhaseLabel('Starting security scan...');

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
          `Unable to complete scan for ${selectedSite.domain}. Ensure OWASP ZAP and the target website are running.`
      );
    }
  };

  if (apiLoading && websites.length === 0) {
    return (
      <div className="max-w-3xl mx-auto linear-card p-10 text-center space-y-3">
        <Loader2 className="w-5 h-5 text-lavender animate-spin mx-auto" />
        <p className="text-xs text-charcoal-400">Loading websites...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Security Scans</h1>
          <p className="text-xs text-charcoal-400 mt-1">
            Select a verified website to run a non-destructive OWASP ZAP passive scan.
          </p>
        </div>

        {zapHealth.checked && (
          <span
            className={`spectra-pill border self-start sm:self-auto ${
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
            {zapHealth.available ? `Scanner Connected (ZAP v${zapHealth.version})` : 'Scanner Offline'}
          </span>
        )}
      </div>

      {apiError && (
        <div className="rounded-2xl bg-cyber-red/10 border border-cyber-red/25 p-4 text-xs text-charcoal-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
          <span>{apiError}</span>
        </div>
      )}

      {zapHealth.checked && !zapHealth.available && (
        <div className="linear-card p-4 border-cyber-red/25 bg-cyber-red/10 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-semibold text-white">OWASP ZAP Daemon Unavailable</p>
            <p className="text-charcoal-300 mt-0.5">
              {zapHealth.error || 'Start the ZAP Docker container (`docker compose up -d zap`) to run scans.'}
            </p>
          </div>
        </div>
      )}

      {websites.length === 0 ? (
        <div className="linear-card p-10 text-center space-y-3">
          <Globe className="w-7 h-7 text-lavender mx-auto" />
          <h2 className="text-sm font-semibold text-white">No websites registered</h2>
          <p className="text-xs text-charcoal-400">
            Add and verify an approved website before starting a scan.
          </p>
          <Link
            to="/websites"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs transition"
          >
            Go to My Websites <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="linear-card p-6 space-y-5">
          {/* Target Selector */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.06]">
            <div className="flex-1 max-w-sm">
              <label className="block text-xs font-medium text-charcoal-300 mb-2">
                Target Website
              </label>
              <select
                value={selectedSiteId}
                disabled={scanState === 'Running' || scanState === 'Pending'}
                onChange={(e) => {
                  setSelectedSiteId(e.target.value);
                  if (scanState !== 'Running' && scanState !== 'Pending') {
                    setScanState('IDLE');
                    setScanError(null);
                    setCompletedScanResult(null);
                  }
                }}
                className="w-full bg-[#15161d] border border-white/[0.08] text-white rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-lavender/60 transition"
              >
                {websites.map((w) => (
                  <option key={w.website_id} value={w.website_id}>
                    {w.domain} ({w.is_verified ? 'Verified' : 'Unverified'})
                  </option>
                ))}
              </select>
            </div>

            <StatusBadge status={isVerified} type="verification" />
          </div>

          {!isVerified && (
            <div className="rounded-xl bg-cyber-amber/10 border border-cyber-amber/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-cyber-amber shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-white">Verification required</p>
                  <p className="text-charcoal-300 mt-0.5">
                    Verify {selectedSite?.domain} before starting a security scan.
                  </p>
                </div>
              </div>
              <Link
                to={`/websites/${selectedSite?.website_id}/verify`}
                className="px-3.5 py-2 rounded-xl bg-peach hover:bg-peach-hover text-[#13141a] font-semibold text-xs shrink-0 transition"
              >
                Verify Website
              </Link>
            </div>
          )}

          {/* IDLE Action State */}
          {scanState === 'IDLE' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div className="space-y-1">
                <p className="text-xs font-medium text-white font-mono">{selectedSite?.url}</p>
                <p className="text-xs text-charcoal-400">
                  Runs bounded spidering (max depth 2) and passive inspection with no active attacks.
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartScan}
                disabled={!isVerified || Boolean(activeScanningSiteId)}
                className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-[#13141a]" />
                Start Security Scan
              </button>
            </div>
          )}

          {/* FAILED State */}
          {scanState === 'Failed' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-cyber-red/10 border border-cyber-red/25 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-white">Scan Failed</p>
                  <p className="text-charcoal-300 mt-1">{scanError}</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setScanState('IDLE')}
                  className="text-xs text-charcoal-400 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStartScan}
                  className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Retry Scan
                </button>
              </div>
            </div>
          )}

          {/* PENDING / RUNNING / COMPLETED State */}
          {(scanState === 'Pending' || scanState === 'Running' || scanState === 'Completed') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {scanState === 'Completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-cyber-green shrink-0" />
                  ) : (
                    <Loader2 className="w-4 h-4 text-lavender animate-spin shrink-0" />
                  )}
                  <span className="text-xs font-medium text-white">
                    {phaseLabel || 'Communicating with OWASP ZAP...'}
                  </span>
                </div>
                <StatusBadge status={scanState} type="status" />
              </div>

              {scanState === 'Completed' && completedScanResult && (
                <div className="p-4 rounded-xl bg-[#15161d] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-white">Scan complete</p>
                    <p className="text-charcoal-300">
                      Discovered <span className="text-white font-semibold">{completedScanResult.discovered_url_count}</span> URLs and{' '}
                      <span className="text-peach font-semibold">{completedScanResult.total_vulnerability_count}</span> security findings
                      {completedScanResult.duration ? ` in ${completedScanResult.duration}` : ''}.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/scans/${completedScanResult.scan_id}`)}
                    className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-1.5 shrink-0 transition"
                  >
                    View Results <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
