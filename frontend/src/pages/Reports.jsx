import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowUpRight, Download } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { isRealBackendToken, reportsApi } from '../services/api';

export default function Reports() {
  const { scans, showToast } = useSecurity();
  const [compiledReports, setCompiledReports] = useState([]);
  const [loading, setLoading] = useState(isRealBackendToken());
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadReports() {
      if (!isRealBackendToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await reportsApi.list();
        if (active && Array.isArray(res)) {
          setCompiledReports(res);
        }
      } catch {
        // Keep empty list cleanly if reports endpoint returns no compiled reports
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReports();
    return () => {
      active = false;
    };
  }, []);

  const completedScans = scans.filter(
    (s) => String(s.status || '').toUpperCase() === 'COMPLETED'
  );

  const handleDownloadExisting = async (report) => {
    setDownloadingId(report.report_id);
    try {
      const filename = await reportsApi.downloadScanPdf(
        report.scan_id,
        report.file_name || `SecureStart_Report_${report.scan_id.slice(0, 8)}.pdf`
      );
      showToast(`Downloaded ${filename}`, 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to download report.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading reports..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Reports</h1>
        <p className="text-xs text-charcoal-400 mt-1">
          View available security reports and inspect completed scan findings.
        </p>
      </div>

      {/* Already Generated Reports (if any exist in DB) */}
      {compiledReports.length > 0 && (
        <div className="linear-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Generated Reports</h2>
          <div className="divide-y divide-white/[0.05]">
            {compiledReports.map((rep) => (
              <div key={rep.report_id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-lavender shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">
                      {rep.file_name || `Scan Report (${rep.scan_id.slice(0, 8)})`}
                    </p>
                    <p className="text-[11px] text-charcoal-400">
                      Generated {new Date(rep.generated_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadExisting(rep)}
                  disabled={downloadingId === rep.report_id}
                  className="px-3 py-1.5 rounded-lg bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingId === rep.report_id ? 'Downloading...' : 'Download'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Completed Scans Summary (with honest Sprint status for PDF export) */}
      <div className="linear-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Scan Summaries</h2>
            <p className="text-xs text-charcoal-400 mt-0.5">
              Downloadable PDF report generation is scheduled for Sprint 3 (Module 3).
            </p>
          </div>
        </div>

        {completedScans.length === 0 ? (
          <div className="py-10 text-center text-xs text-charcoal-400">
            No completed scans yet.{' '}
            <Link to="/scans" className="text-lavender hover:underline font-medium">
              Start a security scan
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium text-charcoal-400">
                  <th className="pb-3">Website</th>
                  <th className="pb-3">Completed Date</th>
                  <th className="pb-3">URLs Scanned</th>
                  <th className="pb-3">Findings</th>
                  <th className="pb-3 text-right">Results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {completedScans.map((scan) => (
                  <tr key={scan.scan_id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 font-medium text-white">{scan.domain}</td>
                    <td className="py-3.5 text-charcoal-400">
                      {scan.completed_at ? new Date(scan.completed_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3.5 text-charcoal-300 metric-num">
                      {scan.discovered_url_count ?? 0}
                    </td>
                    <td className="py-3.5 font-semibold text-white metric-num">
                      {scan.total_vulnerability_count ?? scan.total_vulns ?? 0}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link
                        to={`/scans/${scan.scan_id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-lavender hover:underline"
                      >
                        View Scan <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
