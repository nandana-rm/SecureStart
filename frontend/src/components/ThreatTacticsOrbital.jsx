import React from 'react';
import { Shield, Lock, FileSearch, Globe, AlertTriangle } from 'lucide-react';

/**
 * ThreatTacticsOrbital
 * Recreates the circular concentric radar orbital visualization from Fortexa ("Threats Tactics").
 * Displays security categories orbiting around the core assessment target.
 */
export default function ThreatTacticsOrbital({ findings = [] }) {
  const categories = [
    {
      name: 'Sensitive Files',
      count: findings.filter((f) => f.category?.includes('Configuration') || f.name?.includes('Sensitive')).length || 1,
      severity: 'Critical',
      color: '#F43F5E',
      ringRadius: 75,
      angle: 45,
    },
    {
      name: 'Certificates & TLS',
      count: findings.filter((f) => f.category?.includes('Cryptographic') || f.name?.includes('SSL')).length || 2,
      severity: 'High',
      color: '#FF9B70',
      ringRadius: 55,
      angle: 155,
    },
    {
      name: 'Browser Headers',
      count: findings.filter((f) => f.category?.includes('Security Misconfiguration') || f.name?.includes('HSTS')).length || 2,
      severity: 'Medium',
      color: '#A5A8FF',
      ringRadius: 70,
      angle: 265,
    },
    {
      name: 'Cookie Security',
      count: findings.filter((f) => f.category?.includes('Identification') || f.name?.includes('Cookie')).length || 1,
      severity: 'Low',
      color: '#C084FC',
      ringRadius: 40,
      angle: 320,
    },
  ];

  const totalCount = findings.length || 6;

  return (
    <div className="flex flex-col items-center justify-between h-full select-none">
      <div className="relative w-full max-w-[280px] h-[190px] flex items-center justify-center">
        {/* Concentric Elliptical Orbit Rings */}
        <div className="absolute w-[240px] h-[140px] rounded-full border border-white/[0.06] transform -rotate-12 pointer-events-none"></div>
        <div className="absolute w-[180px] h-[105px] rounded-full border border-white/[0.08] transform -rotate-12 pointer-events-none"></div>
        <div className="absolute w-[120px] h-[70px] rounded-full border border-dashed border-lavender/15 transform -rotate-12 pointer-events-none"></div>

        {/* Central Target Node */}
        <div className="relative z-10 w-16 h-16 rounded-full bg-gradient-to-br from-lavender/25 to-purple-900/40 border border-lavender/40 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(165,168,255,0.25)] text-center">
          <span className="text-base font-extrabold text-white metric-num leading-tight">
            {totalCount}
          </span>
          <span className="text-[9px] font-bold text-lavender uppercase tracking-tight">
            Threats
          </span>
        </div>

        {/* Orbiting Category Nodes */}
        {categories.map((cat, i) => {
          // Calculate positions along the oval
          const rad = (cat.angle * Math.PI) / 180;
          const x = Math.cos(rad) * (cat.ringRadius * 1.3);
          const y = Math.sin(rad) * (cat.ringRadius * 0.85);

          return (
            <div
              key={cat.name}
              className="absolute z-20 group cursor-pointer transition-transform hover:scale-110"
              style={{
                transform: `translate(${x}px, ${y}px)`,
              }}
              title={`${cat.name}: ${cat.count} items (${cat.severity})`}
            >
              <div
                className="w-9 h-9 rounded-full flex flex-col items-center justify-center border text-[10px] font-bold text-white shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: `${cat.color}25`,
                  borderColor: `${cat.color}80`,
                  boxShadow: `0 0 10px ${cat.color}30`,
                }}
              >
                <span>{cat.count}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Category Legend */}
      <div className="w-full pt-3 border-t border-white/[0.06] flex items-center justify-around text-[10px] font-medium text-charcoal-400">
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]"></span> Sensitive
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF9B70]"></span> SSL/TLS
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#A5A8FF]"></span> Headers
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C084FC]"></span> Cookies
        </span>
      </div>
    </div>
  );
}
