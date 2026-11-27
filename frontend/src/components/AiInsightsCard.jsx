import React, { useState, useEffect } from 'react';
import { Sparkles, ArrowRight, ShieldCheck, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * AiInsightsCard
 * Recreates the vibrant purple AI Insights gradient card from Insighta.
 * Highlights high-impact AI recommendations with interactive carousel pagination.
 */
export default function AiInsightsCard({ website, findingsCount = 6, scanId = 'scan-shopnova-latest' }) {
  const [activeSlide, setActiveSlide] = useState(0);

  const insights = [
    {
      id: 1,
      badge: 'Critical Exposure Alert',
      impact: 'Boosts Store Security +28%',
      heading: 'Block public access to /.env configuration file',
      description: 'Your production credentials and database passwords are exposed over HTTP. Blocking this file stops automated credential dumpers immediately.',
      ctaText: 'View Step-by-Step Fix',
      actionUrl: `/scans/${scanId}`,
    },
    {
      id: 2,
      badge: 'Checkout Protection',
      impact: 'Prevents Customer Eavesdropping',
      heading: 'Deploy HTTP Strict Transport Security (HSTS)',
      description: 'Add max-age=31536000 and includeSubDomains to force browsers to always use SSL, preventing SSL stripping during payment processing.',
      ctaText: 'View HSTS Fix Guide',
      actionUrl: `/scans/${scanId}`,
    },
    {
      id: 3,
      badge: 'Session Defense',
      impact: 'Mitigates Cart Hijacking',
      heading: 'Enforce HttpOnly and SameSite=Lax on cookies',
      description: 'Customer session tokens are currently accessible to JavaScript. Adding these flags prevents cross-site script theft and checkout session impersonation.',
      ctaText: 'View Cookie Guide',
      actionUrl: `/scans/${scanId}`,
    },
  ];

  // Auto-advance slides periodically
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % insights.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [insights.length]);

  const current = insights[activeSlide];

  return (
    <div className="relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br from-[#7C3AED] via-[#6366F1] to-[#4F46E5] text-white shadow-[0_8px_30px_rgba(124,58,237,0.35)] border border-white/20 flex flex-col justify-between min-h-[220px]">
      {/* Decorative ambient background sparkles */}
      <div className="absolute top-0 right-0 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none transform translate-x-12 -translate-y-12"></div>
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-purple-900/30 rounded-full blur-xl pointer-events-none"></div>

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-bold text-white tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-pulse" />
          <span>AI Remediation Advisor</span>
        </div>

        <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full text-white/90">
          {current.impact}
        </span>
      </div>

      {/* Content Slide */}
      <div className="relative z-10 my-3 space-y-1.5">
        <div className="text-[11px] font-semibold text-white/75 uppercase tracking-wider">
          {current.badge}
        </div>
        <h4 className="text-base sm:text-lg font-extrabold text-white leading-tight tracking-tight">
          {current.heading}
        </h4>
        <p className="text-xs text-white/85 leading-relaxed line-clamp-2">
          {current.description}
        </p>
      </div>

      {/* Bottom Footer: Carousel Dots & Action Link */}
      <div className="relative z-10 pt-2 flex items-center justify-between border-t border-white/15">
        {/* Carousel Pill Indicators */}
        <div className="flex items-center gap-1.5">
          {insights.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => setActiveSlide(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                activeSlide === idx
                  ? 'w-6 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]'
                  : 'w-2 bg-white/35 hover:bg-white/60'
              }`}
              title={`View insight ${idx + 1}`}
            />
          ))}
        </div>

        <Link
          to={current.actionUrl}
          className="inline-flex items-center gap-1 text-xs font-bold text-white hover:text-white/80 bg-white/15 hover:bg-white/25 backdrop-blur-sm px-3 py-1.5 rounded-xl transition border border-white/20"
        >
          <span>{current.ctaText}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
