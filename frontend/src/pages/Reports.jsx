import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { FileText, Download } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  isRealBackendToken,
  reportsApi,
  scanApi,
  websiteApi,
} from '../services/api';

function formatBytes(bytes) {
  if (!bytes) return 'Vector PDF';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function Reports() {
  const { scans: contextScans, websites: contextSites, showToast } = useSecurity();

  const [liveReports, setLiveReports] = useState([]);
  const [liveScans, setLiveScans] = useState([]);
  const [liveSites, setLiveSites] = useState([]);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [loading, setLoading] = useState(isRealBackendToken());
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadReports() {
      if (!isRealBackendToken()) {
        setIsLiveMode(false);
        setLoading(false);
        return;
      }

      try {
        const [reportsRes, scansRes, sitesRes] = await Promise.all([
          reportsApi.list().catch(() => []),
          scanApi.list({ skipAuthRedirect: true }),
          websiteApi.list(),
        ]);
        if (!active) return;
        setLiveReports(Array.isArray(reportsRes) ? reportsRes : []);
        setLiveScans(Array.isArray(scansRes) ? scansRes : []);
        setLiveSites(Array.isArray(sitesRes) ? sitesRes : []);
        setIsLiveMode(true);
      } catch {
        if (active) setIsLiveMode(false);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReports();
    return () => {
      active = false;
    };
  }, []);

  const reportCards = useMemo(() => {
    if (!isLiveMode) {
      return contextScans
        .filter((s) => String(s.status || '').toUpperCase() === 'COMPLETED')
        .map((scan) => ({
          scan_id: scan.scan_id,
          domain: scan.domain,
          security_score: scan.security_score ?? null,
          completed_at: scan.completed_at || scan.started_at,
          total_vulns: scan.total_vulnerability_count ?? scan.total_vulns ?? 0,
          discovered_url_count: scan.discovered_url_count ?? 0,
          file_size_bytes: null,
          compiled: false,
        }));
    }

    const siteMap = Object.fromEntries(liveSites.map((s) => [s.website_id, s]));
    const reportByScan = Object.fromEntries(liveReports.map((r) => [r.scan_id, r]));

    return liveScans
      .filter((s) => String(s.status || '').toUpperCase() === 'COMPLETED')
      .map((scan) => {
        const existingReport = reportByScan[scan.scan_id];
        return {
          scan_id: scan.scan_id,
          domain: scan.domain || siteMap[scan.website_id]?.domain || scan.website_id,
          security_score: scan.security_score ?? null,
          completed_at: scan.completed_at || scan.started_at || scan.created_at,
          total_vulns: scan.total_vulnerability_count ?? scan.total_vulns ?? null,
          discovered_url_count: scan.discovered_url_count ?? null,
          file_size_bytes: existingReport?.file_size_bytes || null,
          compiled: Boolean(existingReport),
        };
      });
  }, [isLiveMode, contextScans, liveSites, liveReports, liveScans]);

  const handleDownload = async (card) => {
    if (isLiveMode && !card.scan_id.startsWith('scan-')) {
      setDownloadingId(card.scan_id);
      try {
        showToast(`Compiling PDF report for ${card.domain}...`, 'info');
        const filename = await reportsApi.downloadScanPdf(
          card.scan_id,
          `SecureStart_Security_Report_${card.domain}.pdf`
        );
        showToast(`Downloaded ${filename}`, 'success');
        const refreshed = await reportsApi.list().catch(() => null);
        if (Array.isArray(refreshed)) setLiveReports(refreshed);
      } catch (err) {
        showToast(err.message || 'Failed to generate PDF report.', 'error');
      } finally {
        setDownloadingId(null);
      }
      return;
    }

    showToast(
      'Demo mode uses sample scans—sign in with a live backend account to compile ReportLab PDFs.',
      'info'
    );
  };

  if (loading) {
    return <LoadingSpinner message="Loading PDF security reports..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="pb-2 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Store Security Reports & Audits
          </h2>
          <p className="text-xs text-charcoal-400 mt-0.5">
            Download executive security summaries and developer fix sheets or inspect live OWASP ZAP findings.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-charcoal-800 border border-white/[0.08] text-charcoal-300">
          {isLiveMode ? 'Live API' : 'Signed Out'}
        </span>
      </div>

      {/* Reports Grid */}
      {reportCards.length === 0 ? (
        <div className="linear-card p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No completed scans available yet</p>
          <p className="text-xs text-charcoal-400">
            Run a security checkup on a verified website to view assessment findings and compile PDF reports.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {reportCards.map((card) => (
            <div key={card.scan_id} className="linear-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
                    PDF Assessment Export
                  </span>
                  <span className="text-xs font-bold text-white px-2 py-0.5 rounded-md bg-charcoal-900 border border-white/[0.06] metric-num">
                    {card.security_score !== null && card.security_score !== undefined
                      ? `${card.security_score}/100`
                      : 'Sprint 2'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 my-2">
                  <div className="w-8 h-8 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="overflow-hidden">
                    <h3 className="text-sm font-bold text-white truncate">{card.domain}</h3>
                    <p className="text-[11px] text-charcoal-400 font-medium">
                      OWASP ZAP Assessment Report
                    </p>
                  </div>
                </div>

                <div className="bg-charcoal-900/80 rounded-xl p-2.5 border border-white/[0.05] mt-3 space-y-1 text-xs text-charcoal-300">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-charcoal-400">Audit Date:</span>
                    <span className="font-medium text-white">
                      {card.completed_at ? new Date(card.completed_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  {card.total_vulns !== null && (
                    <div className="flex justify-between text-[11px]">
                      <span className="text-charcoal-400">Findings:</span>
                      <span className="font-bold text-peach">{card.total_vulns} issues</span>
                    </div>
                  )}
                  {card.discovered_url_count !== null && (
                    <div className="flex justify-between text-[11px]">
                      <span className="text-charcoal-400">Discovered URLs:</span>
                      <span className="font-mono text-charcoal-200">{card.discovered_url_count}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[11px]">
                    <span className="text-charcoal-400">Document Type:</span>
                    <span className="font-mono text-lavender font-medium">
                      {card.compiled ? `PDF (${formatBytes(card.file_size_bytes)})` : 'Vector PDF'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3.5 mt-4 border-t border-white/[0.06] flex items-center gap-2">
                <button
                  onClick={() => handleDownload(card)}
                  disabled={downloadingId === card.scan_id}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-3 h-3" />
                  {downloadingId === card.scan_id ? 'Compiling...' : 'Download PDF'}
                </button>
                <Link
                  to={`/scans/${card.scan_id}`}
                  className="py-1.5 px-3 rounded-lg border border-white/[0.08] hover:bg-white/[0.04] text-charcoal-300 hover:text-white text-xs font-semibold transition"
                >
                  Inspect
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
