import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * AiInsightsCard
 * Preserves the Insighta gradient card visual container while clearly indicating
 * Module 3 AI Remediation integration status and linking to real scan findings.
 */
export default function AiInsightsCard({ website, findingsCount = 0, scanId }) {
  const hasRealScan = Boolean(scanId);
  const actionUrl = hasRealScan ? `/scans/${scanId}` : '/scans';

  return (
    <div className="relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br from-[#7C3AED] via-[#6366F1] to-[#4F46E5] text-white shadow-[0_8px_30px_rgba(124,58,237,0.35)] border border-white/20 flex flex-col justify-between min-h-[220px]">
      <div className="absolute top-0 right-0 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none transform translate-x-12 -translate-y-12"></div>
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-purple-900/30 rounded-full blur-xl pointer-events-none"></div>

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-bold text-white tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
          <span>AI Remediation Advisor</span>
        </div>

        <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full text-white/90">
          Module 3 Placeholder
        </span>
      </div>

      {/* Body */}
      <div className="relative z-10 my-3 space-y-1.5">
        <div className="text-[11px] font-semibold text-white/75 uppercase tracking-wider">
          {website ? `Target: ${website.domain}` : 'Module 3 Integration Ready'}
        </div>
        <h4 className="text-base sm:text-lg font-extrabold text-white leading-tight tracking-tight">
          {hasRealScan
            ? `${findingsCount} ZAP Finding${findingsCount === 1 ? '' : 's'} Ready for AI Analysis`
            : 'Run a ZAP Scan to Prepare Findings'}
        </h4>
        <p className="text-xs text-white/85 leading-relaxed line-clamp-2">
          Plain-English explanations and step-by-step developer fix sheets from Module 3 will appear here once Module 3 is integrated in Sprint 3.
        </p>
      </div>

      {/* Footer */}
      <div className="relative z-10 pt-2 flex items-center justify-between border-t border-white/15">
        <span className="text-[11px] text-white/80 font-medium">
          Normalized ZAP Alerts Ready
        </span>

        <Link
          to={actionUrl}
          className="inline-flex items-center gap-1 text-xs font-bold text-white hover:text-white/80 bg-white/15 hover:bg-white/25 backdrop-blur-sm px-3 py-1.5 rounded-xl transition border border-white/20"
        >
          <span>{hasRealScan ? 'View Scan Findings' : 'Go to Security Scan'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
