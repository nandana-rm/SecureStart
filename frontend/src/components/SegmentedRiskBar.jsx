import React from 'react';

/**
 * SegmentedRiskBar
 * Recreates the segmented pill risk indicators from Fortexa.
 * Composed of 10 mini vertical pill marks that illuminate according to severity.
 */
export default function SegmentedRiskBar({ severity = 'Low', totalSegments = 10 }) {
  // Determine fill count and active styling based on severity level
  let filledCount = 2;
  let activeColor = '#A5A8FF'; // Lavender
  let glowColor = 'rgba(165, 168, 255, 0.4)';

  switch (severity?.toLowerCase()) {
    case 'critical':
      filledCount = 10;
      activeColor = '#F43F5E'; // Cyber Red
      glowColor = 'rgba(244, 63, 94, 0.5)';
      break;
    case 'high':
      filledCount = 8;
      activeColor = '#FF9B70'; // Peach
      glowColor = 'rgba(255, 155, 112, 0.5)';
      break;
    case 'medium':
      filledCount = 5;
      activeColor = '#F59E0B'; // Amber
      glowColor = 'rgba(245, 158, 11, 0.5)';
      break;
    case 'low':
      filledCount = 2;
      activeColor = '#A5A8FF'; // Lavender
      glowColor = 'rgba(165, 168, 255, 0.4)';
      break;
    default:
      filledCount = 1;
      activeColor = '#7E8299';
      glowColor = 'transparent';
      break;
  }

  const segments = Array.from({ length: totalSegments }, (_, i) => i);

  return (
    <div
      className="inline-flex items-center gap-[3px]"
      title={`Risk Level: ${severity} (${filledCount}/${totalSegments})`}
    >
      {segments.map((index) => {
        const isFilled = index < filledCount;
        return (
          <span
            key={index}
            className="w-[4px] h-[14px] rounded-[2px] transition-all duration-200"
            style={{
              backgroundColor: isFilled ? activeColor : '#252632',
              boxShadow: isFilled ? `0 0 6px ${glowColor}` : 'none',
            }}
          />
        );
      })}
    </div>
  );
}
