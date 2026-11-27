import React from 'react';

/**
 * RadialScoreGauge
 * Recreates the radial speedometer arc gauge from the Insighta design reference.
 * Composed of radiating tick bars arranged along an arc, with illuminated ticks
 * and central score metric.
 */
export default function RadialScoreGauge({ score, rating, title = 'Store Health Score' }) {
  const isAvailable = score !== null && score !== undefined;
  const numScore = isAvailable ? Math.min(100, Math.max(0, Number(score))) : 0;

  // Arc geometry configuration
  const totalTicks = 32;
  const startAngle = 145; // degrees
  const endAngle = 395;   // degrees (spanning 250 degrees arc)
  const cx = 120;
  const cy = 115;
  const rInner = 80;
  const rOuter = 98;

  const filledTicksCount = isAvailable ? Math.round((numScore / 100) * totalTicks) : 0;

  const ticks = [];
  for (let i = 0; i < totalTicks; i++) {
    const fraction = i / (totalTicks - 1);
    const angleDeg = startAngle + fraction * (endAngle - startAngle);
    const angleRad = (angleDeg * Math.PI) / 180;

    const x1 = cx + rInner * Math.cos(angleRad);
    const y1 = cy + rInner * Math.sin(angleRad);
    const x2 = cx + rOuter * Math.cos(angleRad);
    const y2 = cy + rOuter * Math.sin(angleRad);

    const isFilled = isAvailable && i < filledTicksCount;

    // Gradient transition for filled ticks
    let strokeColor = '#242633'; // Inactive tick
    if (isFilled) {
      if (numScore >= 80) {
        strokeColor = i > totalTicks * 0.7 ? '#A5A8FF' : '#8B5CF6';
      } else if (numScore >= 50) {
        strokeColor = i > totalTicks * 0.5 ? '#FF9B70' : '#F59E0B';
      } else {
        strokeColor = '#F43F5E';
      }
    }

    ticks.push({
      id: i,
      x1,
      y1,
      x2,
      y2,
      isFilled,
      strokeColor,
    });
  }

  // Determine badge styling based on score
  let badgeColor = 'bg-charcoal-800 text-charcoal-400 border-white/[0.08]';
  let badgeText = rating || (isAvailable ? 'Assessed' : 'Not Scanned');

  if (isAvailable) {
    if (numScore >= 80) {
      badgeColor = 'bg-cyber-green/15 text-cyber-green border-cyber-green/30';
      badgeText = rating || 'Good';
    } else if (numScore >= 50) {
      badgeColor = 'bg-cyber-amber/15 text-cyber-amber border-cyber-amber/30';
      badgeText = rating || 'Needs Attention';
    } else {
      badgeColor = 'bg-cyber-red/15 text-cyber-red border-cyber-red/30';
      badgeText = rating || 'At Risk';
    }
  }

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <svg
        viewBox="0 0 240 160"
        className="w-full max-w-[240px] overflow-visible"
        style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.4))' }}
      >
        <defs>
          <filter id="tickGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Radiating Ticks */}
        {ticks.map((t) => (
          <line
            key={t.id}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.strokeColor}
            strokeWidth={t.isFilled ? 3.5 : 2.5}
            strokeLinecap="round"
            filter={t.isFilled ? 'url(#tickGlow)' : undefined}
            className="transition-colors duration-300"
          />
        ))}
      </svg>

      {/* Central Score readout */}
      <div className="absolute top-14 flex flex-col items-center text-center">
        {isAvailable ? (
          <>
            <div className="flex items-baseline justify-center gap-0.5">
              <span className="text-3xl font-extrabold text-white tracking-tight metric-num">
                {numScore}
              </span>
              <span className="text-sm font-bold text-charcoal-400">%</span>
            </div>
            <span className="text-[10px] text-charcoal-400 font-semibold uppercase tracking-wider mt-0.5">
              Average Score
            </span>
          </>
        ) : (
          <>
            <span className="text-xl font-bold text-charcoal-400 tracking-tight">
              —
            </span>
            <span className="text-[10px] text-charcoal-500 font-semibold uppercase tracking-wider mt-0.5">
              Awaiting Audit
            </span>
          </>
        )}
      </div>

      {/* Status Pill beneath gauge */}
      <div className="mt-1">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeColor}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
          {badgeText}
        </span>
      </div>
    </div>
  );
}
