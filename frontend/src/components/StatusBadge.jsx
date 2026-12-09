import React from 'react';
import { Check, Clock, AlertCircle } from 'lucide-react';

export default function StatusBadge({ status, type = 'verification' }) {
  if (type === 'verification') {
    const isVerified = Boolean(status);
    return isVerified ? (
      <span className="spectra-pill bg-cyber-green/10 text-cyber-green border border-cyber-green/25 font-semibold text-[11px]">
        <span className="w-1.5 h-1.5 rounded-full bg-cyber-green shadow-[0_0_6px_#10B981]"></span>
        Verified
      </span>
    ) : (
      <span className="spectra-pill bg-cyber-amber/10 text-cyber-amber border border-cyber-amber/25 font-semibold text-[11px]">
        <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber shadow-[0_0_6px_#F59E0B]"></span>
        Awaiting Verification
      </span>
    );
  }

  if (type === 'severity') {
    const map = {
      Critical: {
        bg: 'bg-cyber-red/12 text-cyber-red border-cyber-red/25',
        dot: 'bg-cyber-red shadow-[0_0_6px_#F43F5E]',
      },
      High: {
        bg: 'bg-peach/12 text-peach border-peach/25',
        dot: 'bg-peach shadow-[0_0_6px_#FF9B70]',
      },
      Medium: {
        bg: 'bg-cyber-amber/12 text-cyber-amber border-cyber-amber/25',
        dot: 'bg-cyber-amber shadow-[0_0_6px_#F59E0B]',
      },
      Low: {
        bg: 'bg-lavender/12 text-lavender border-lavender/25',
        dot: 'bg-lavender shadow-[0_0_6px_#A5A8FF]',
      },
      Informational: {
        bg: 'bg-charcoal-750 text-charcoal-300 border-white/[0.06]',
        dot: 'bg-charcoal-400',
      },
      Unknown: {
        bg: 'bg-charcoal-800 text-charcoal-400 border-white/[0.06]',
        dot: 'bg-charcoal-500',
      },
    };

    const style = map[status] || map.Low;
    return (
      <span className={`spectra-pill ${style.bg} border font-bold text-[11px]`}>
        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`}></span>
        {status}
      </span>
    );
  }

  if (type === 'status') {
    const norm = String(status || '').toUpperCase();
    const isCompleted = norm === 'COMPLETED';
    const isRunning = norm === 'RUNNING';
    const isPending = norm === 'PENDING' || norm === 'QUEUED';

    if (isCompleted) {
      return (
        <span className="spectra-pill bg-cyber-green/10 text-cyber-green border border-cyber-green/25 font-semibold text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full bg-cyber-green"></span> Completed
        </span>
      );
    }
    if (isRunning) {
      return (
        <span className="spectra-pill bg-lavender/15 text-lavender border border-lavender/30 font-semibold text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full bg-lavender animate-pulse"></span> Running
        </span>
      );
    }
    if (isPending) {
      return (
        <span className="spectra-pill bg-cyber-amber/10 text-cyber-amber border border-cyber-amber/25 font-semibold text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber"></span> Pending
        </span>
      );
    }
    return (
      <span className="spectra-pill bg-cyber-red/12 text-cyber-red border border-cyber-red/25 font-semibold text-[11px]">
        <AlertCircle className="w-3 h-3" /> Failed
      </span>
    );
  }

  return (
    <span className="spectra-pill bg-charcoal-750 text-charcoal-300 border border-white/[0.06] font-medium text-[11px]">
      {status}
    </span>
  );
}
