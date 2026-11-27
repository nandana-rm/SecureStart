import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  FileText,
  Download,
} from 'lucide-react';

export default function Reports() {
  const { scans, showToast } = useSecurity();

  const handleDownload = (domain, score) => {
    showToast(`Generating executive PDF for ${domain}...`, 'info');
    setTimeout(() => {
      const blob = new Blob([`Executive Security Report - ${domain}\nScore: ${score}/100\nCompliance: Baseline Assessed`], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SecureStart_Executive_Report_${domain}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded executive report successfully', 'success');
    }, 600);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="pb-2 border-b border-white/[0.06]">
        <h2 className="text-xl font-bold text-white tracking-tight">Store Security Reports & Audits</h2>
        <p className="text-xs text-charcoal-400 mt-0.5">
          Download executive security summaries and developer fix sheets to share with payment gateways (Stripe/Razorpay), freelance web developers, or cyber insurance.
        </p>
      </div>

      {/* Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {scans.slice(0, 3).map((scan) => (
          <div
            key={scan.scan_id}
            className="linear-card p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
                  PDF Assessment Export
                </span>
                <span className="text-xs font-bold text-white px-2 py-0.5 rounded-md bg-charcoal-900 border border-white/[0.06] metric-num">
                  {scan.security_score}/100
                </span>
              </div>

              <div className="flex items-center gap-2.5 my-2">
                <div className="w-8 h-8 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <h3 className="text-sm font-bold text-white truncate">{scan.domain}</h3>
                  <p className="text-[11px] text-charcoal-400 font-medium">Full Baseline Audit Report</p>
                </div>
              </div>

              <div className="bg-charcoal-900/80 rounded-xl p-2.5 border border-white/[0.05] mt-3 space-y-1 text-xs text-charcoal-300">
                <div className="flex justify-between text-[11px]">
                  <span className="text-charcoal-400">Audit Date:</span>
                  <span className="font-medium text-white">{new Date(scan.completed_at).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-charcoal-400">Findings:</span>
                  <span className="font-bold text-peach">{scan.total_vulns} issues</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-charcoal-400">Document Type:</span>
                  <span className="font-mono text-lavender font-medium">Vector PDF</span>
                </div>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-white/[0.06] flex items-center gap-2">
              <button
                onClick={() => handleDownload(scan.domain, scan.security_score)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
              >
                <Download className="w-3 h-3" /> Download PDF
              </button>
              <Link
                to={`/scans/${scan.scan_id}`}
                className="py-1.5 px-3 rounded-lg border border-white/[0.08] hover:bg-white/[0.04] text-charcoal-300 hover:text-white text-xs font-semibold transition"
              >
                Inspect
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
